mod badge;
mod badges_api;
mod config;
mod engine;
mod github;
mod public_api;
mod security;
mod sprite;
mod types;

use axum::{
    Router,
    extract::{Query, State},
    http::{
        HeaderMap, HeaderValue, StatusCode,
        header::{
            AUTHORIZATION, CACHE_CONTROL, CONTENT_SECURITY_POLICY, CONTENT_TYPE, COOKIE,
            SET_COOKIE, X_CONTENT_TYPE_OPTIONS,
        },
    },
    response::{IntoResponse, Redirect, Response},
    routing::{get, post},
};
use chrono::Utc;
use std::net::SocketAddr;
use tracing::{error, info, warn};

use security::{
    OAUTH_STATE_COOKIE_NAME, OAUTH_STATE_TTL_SECS, OAuthStateStore, SESSION_COOKIE_NAME,
    SESSION_TTL_SECS, SessionStore, VerifiedWebhookPayload, WebhookDeliveryCache,
    build_cookie_header, extract_cookie_value, is_bot_account, is_repogee_only_push_for_path,
    issue_signed_oauth_state, open_session_token, seal_session_token, validate_repo_slug,
    verify_signed_oauth_state,
};
use types::{
    CommitCommentEvent, DiscussionCommentEvent, DiscussionEvent, GollumEvent, IssueCommentEvent,
    IssuesEvent, PullRequestEvent, PullRequestReviewCommentEvent, PullRequestReviewEvent,
    PushEvent, ReleaseEvent,
};

#[derive(Clone)]
pub struct AppState {
    pub webhook_secret: String,
    pub session_secret: String,
    pub app_client: octocrab::Octocrab,
    pub app_install_url: String,
    pub client_id: String,
    pub client_secret: String,
    pub base_url: String,
    pub frontend_url: String,
    pub oauth_states: OAuthStateStore,
    pub sessions: SessionStore,
    pub deliveries: WebhookDeliveryCache,
}

impl AppState {
    fn uses_secure_cookies(&self) -> bool {
        self.base_url.starts_with("https://") || self.frontend_url.starts_with("https://")
    }
}

fn percent_encode_uri(input: &str) -> String {
    let mut encoded = String::with_capacity(input.len());
    for byte in input.bytes() {
        if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'~') {
            encoded.push(byte as char);
        } else {
            encoded.push_str(&format!("%{:02X}", byte));
        }
    }
    encoded
}

fn classify_score_write_error(err: &octocrab::Error) -> (StatusCode, String) {
    if let octocrab::Error::GitHub { source, .. } = err {
        let code = source.status_code.as_u16();
        let lower_msg = source.message.to_ascii_lowercase();
        if code == 403
            || code == 409
            || code == 422
                && (lower_msg.contains("protected")
                    || lower_msg.contains("rule")
                    || lower_msg.contains("violation")
                    || lower_msg.contains("permission"))
        {
            return (
                StatusCode::CONFLICT,
                "Could not commit SCORE.md because the default branch is protected or blocks app pushes. Add Repogee to your branch protection bypass list or use GitHub Action mode.".to_string(),
            );
        }
    }
    (
        StatusCode::INTERNAL_SERVER_ERROR,
        "Failed to save leaderboard file".to_string(),
    )
}

pub(crate) fn extract_caller_token(state: &AppState, headers: &HeaderMap) -> Option<String> {
    if let Some(cookie_val) = extract_cookie_value(headers, SESSION_COOKIE_NAME)
        && !state.sessions.is_revoked(&cookie_val)
    {
        if let Some(token) = open_session_token(&state.session_secret, &cookie_val) {
            return Some(token);
        }
        if let Some(token) = state.sessions.get_token(&cookie_val) {
            return Some(token);
        }
    }

    headers
        .get(AUTHORIZATION)
        .and_then(|h| h.to_str().ok())
        .and_then(|h| h.strip_prefix("Bearer "))
        .map(str::trim)
        .filter(|t| !t.is_empty())
        .map(ToString::to_string)
}

async fn verify_repo_write_permission(
    token: &str,
    owner: &str,
    repo: &str,
) -> Result<String, (StatusCode, String)> {
    let user_client = octocrab::Octocrab::builder()
        .personal_token(token.to_string())
        .build()
        .map_err(|e| {
            error!("Failed to build user GitHub client: {}", e);
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                "Internal authentication error".to_string(),
            )
        })?;

    let current_user = user_client.current().user().await.map_err(|_| {
        (
            StatusCode::UNAUTHORIZED,
            "Invalid or expired GitHub session".to_string(),
        )
    })?;

    let repo_info = user_client.repos(owner, repo).get().await.map_err(|e| {
        warn!(
            "User @{} failed repository permission lookup for {}/{}: {}",
            current_user.login, owner, repo, e
        );
        (
            StatusCode::FORBIDDEN,
            "You do not have write access to this repository".to_string(),
        )
    })?;

    let has_write_access = repo_info
        .permissions
        .as_ref()
        .is_some_and(|p| p.admin || p.push);

    if !has_write_access {
        warn!(
            "Denied mutation on {}/{} for @{}: missing admin/push permission",
            owner, repo, current_user.login
        );
        return Err((
            StatusCode::FORBIDDEN,
            "Admin or push permission on this repository is required".to_string(),
        ));
    }

    Ok(current_user.login)
}

fn parse_git_name_status(stdout: &str) -> Vec<types::ChangedFile> {
    let mut changed = Vec::new();
    for line in stdout.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let parts: Vec<&str> = trimmed.split('\t').collect();
        if parts.len() < 2 {
            continue;
        }
        let code = parts[0].trim();
        let (status, filename) = if code.starts_with('R') || code.starts_with('C') {
            if parts.len() >= 3 {
                ("modified".to_string(), parts[2].trim().to_string())
            } else {
                continue;
            }
        } else {
            let status = match code {
                "A" => "added".to_string(),
                "M" => "modified".to_string(),
                "D" => "deleted".to_string(),
                other => other.to_ascii_lowercase(),
            };
            (status, parts[1].trim().to_string())
        };
        if !filename.is_empty() {
            changed.push(types::ChangedFile { filename, status });
        }
    }
    changed
}

fn resolve_local_score_path(env_override: Option<String>, configured: &str) -> String {
    env_override
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty() && !v.contains(".."))
        .unwrap_or_else(|| configured.to_string())
}

fn write_github_action_output(key: &str, value: &str) {
    if let Ok(output_path) = std::env::var("GITHUB_OUTPUT")
        && !output_path.trim().is_empty()
        && let Ok(mut file) = std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(output_path)
    {
        use std::io::Write;
        let _ = writeln!(file, "{}={}", key, value);
    }
}

fn get_local_changed_files() -> Vec<types::ChangedFile> {
    if let Ok(file_path) = std::env::var("REPOGEE_CHANGED_FILES_FILE")
        && !file_path.trim().is_empty()
        && let Ok(content) = std::fs::read_to_string(&file_path)
    {
        let parsed = parse_git_name_status(&content);
        if !parsed.is_empty() {
            return parsed;
        }
    }

    let output = std::process::Command::new("git")
        .args(["diff", "--name-status", "HEAD~1", "HEAD"])
        .output();

    let stdout = match output {
        Ok(out) if out.status.success() => String::from_utf8_lossy(&out.stdout).to_string(),
        _ => {
            let fb = std::process::Command::new("git")
                .args(["show", "--name-status", "--format=", "HEAD"])
                .output();
            match fb {
                Ok(out) if out.status.success() => String::from_utf8_lossy(&out.stdout).to_string(),
                _ => return Vec::new(),
            }
        }
    };

    parse_git_name_status(&stdout)
}

fn resolve_pr_actor(event: &PullRequestEvent) -> String {
    match event.action.as_str() {
        "assigned" => event
            .assignee
            .as_ref()
            .map(|u| u.login.clone())
            .unwrap_or_else(|| event.sender.login.clone()),
        "review_requested" => event
            .requested_reviewer
            .as_ref()
            .map(|u| u.login.clone())
            .unwrap_or_else(|| event.sender.login.clone()),
        _ => event.pull_request.user.login.clone(),
    }
}

fn resolve_issue_actor(event: &IssuesEvent) -> String {
    if event.action == "assigned"
        && let Some(assignee) = &event.assignee
    {
        return assignee.login.clone();
    }
    event.sender.login.clone()
}

async fn run_local_cli() -> Result<(), anyhow::Error> {
    info!("Running Repogee in local CLI mode");

    let cfg = config::load_local_config(std::path::Path::new("."));
    if !cfg.should_run_in_mode(config::TrackingMode::Action) {
        info!("Repository config disables Action mode, exiting");
        return Ok(());
    }

    let event_name = std::env::var("GITHUB_EVENT_NAME")
        .map_err(|_| anyhow::anyhow!("GITHUB_EVENT_NAME environment variable not set"))?;
    let event_path = std::env::var("GITHUB_EVENT_PATH")
        .map_err(|_| anyhow::anyhow!("GITHUB_EVENT_PATH environment variable not set"))?;
    let score_path =
        resolve_local_score_path(std::env::var("REPOGEE_SCORE_PATH").ok(), &cfg.score_path);
    write_github_action_output("score_path", &score_path);

    info!("Event Name: {}", event_name);
    info!("Event Path: {}", event_path);
    info!("Score Path: {}", score_path);

    let payload_bytes = std::fs::read(&event_path)
        .map_err(|e| anyhow::anyhow!("Failed to read event payload file: {:?}", e))?;

    let score_content = if std::path::Path::new(&score_path).exists() {
        std::fs::read_to_string(&score_path)
            .map_err(|e| anyhow::anyhow!("Failed to read SCORE.md: {:?}", e))?
    } else {
        github::parser::get_default_score_file()
    };
    let mut stats = github::parser::parse_score_file(&score_content);

    let (username, xp_to_add, dominant_class) = match event_name.as_str() {
        "pull_request" => {
            let event: PullRequestEvent = serde_json::from_slice(&payload_bytes)
                .map_err(|e| anyhow::anyhow!("Failed to parse PullRequestEvent: {:?}", e))?;
            let action = &event.action;
            let is_merged = event.pull_request.merged.unwrap_or(false);
            let username = resolve_pr_actor(&event);

            if cfg.should_ignore_actor(&username) || is_bot_account(&username, &[]) {
                info!("Ignoring configured actor @{}", username);
                return Ok(());
            }

            if action != "opened"
                && action != "assigned"
                && action != "review_requested"
                && !(action == "closed" && is_merged)
            {
                info!("PR action '{}' is not tracked for XP, exiting", action);
                return Ok(());
            }

            let changed_files = get_local_changed_files();
            let file_names: Vec<String> =
                changed_files.iter().map(|f| f.filename.clone()).collect();
            let dominant_class = engine::classes::classify_dominant_class(&file_names);

            let pr_body = event.pull_request.body.as_deref().unwrap_or("");
            let pr_title = event.pull_request.title.as_deref().unwrap_or("");

            let streak = if action == "closed" && is_merged {
                let last_active = stats
                    .iter()
                    .find(|u| u.username.eq_ignore_ascii_case(&username))
                    .and_then(|u| u.last_active);
                engine::calculator::calculate_streak_tier(last_active)
            } else {
                engine::calculator::StreakTier::None
            };

            let xp_to_add = engine::calculator::calculate_pr_xp_with_config(
                &event,
                &changed_files,
                pr_body,
                pr_title,
                streak,
                &cfg,
            );

            (username, xp_to_add, dominant_class)
        }
        "issues" => {
            let event: IssuesEvent = serde_json::from_slice(&payload_bytes)
                .map_err(|e| anyhow::anyhow!("Failed to parse IssuesEvent: {:?}", e))?;
            let action = &event.action;
            let username = resolve_issue_actor(&event);
            let is_completed = event.issue.state_reason.as_deref() == Some("completed");

            if cfg.should_ignore_actor(&username) || is_bot_account(&username, &[]) {
                info!("Ignoring configured actor @{}", username);
                return Ok(());
            }

            if action != "opened" && action != "assigned" && !(action == "closed" && is_completed) {
                info!("Issue action '{}' not tracked for XP, exiting", action);
                return Ok(());
            }

            let last_active = stats
                .iter()
                .find(|u| u.username.eq_ignore_ascii_case(&username))
                .and_then(|u| u.last_active);
            let streak = engine::calculator::calculate_streak_tier(last_active);
            let xp_to_add =
                engine::calculator::calculate_issue_xp_with_config(&event, streak, &cfg);
            (username, xp_to_add, None)
        }
        "issue_comment" => {
            let event: IssueCommentEvent = serde_json::from_slice(&payload_bytes)
                .map_err(|e| anyhow::anyhow!("Failed to parse IssueCommentEvent: {:?}", e))?;

            if event.action != "created" {
                info!(
                    "Issue comment action '{}' is not tracked for XP, exiting",
                    event.action
                );
                return Ok(());
            }

            let username = event.comment.user.login.clone();
            if cfg.should_ignore_actor(&username) || is_bot_account(&username, &[]) {
                return Ok(());
            }

            let last_active = stats
                .iter()
                .find(|u| u.username.eq_ignore_ascii_case(&username))
                .and_then(|u| u.last_active);
            let streak = engine::calculator::calculate_streak_tier(last_active);
            let xp_to_add =
                engine::calculator::calculate_comment_xp_with_config(&event, streak, &cfg);
            (username, xp_to_add, None)
        }
        "pull_request_review" => {
            let event: PullRequestReviewEvent = serde_json::from_slice(&payload_bytes)
                .map_err(|e| anyhow::anyhow!("Failed to parse PullRequestReviewEvent: {:?}", e))?;

            if event.action != "submitted" {
                return Ok(());
            }

            let username = event.review.user.login.clone();
            if cfg.should_ignore_actor(&username) || is_bot_account(&username, &[]) {
                return Ok(());
            }

            let last_active = stats
                .iter()
                .find(|u| u.username.eq_ignore_ascii_case(&username))
                .and_then(|u| u.last_active);
            let streak = engine::calculator::calculate_streak_tier(last_active);
            let xp_to_add =
                engine::calculator::calculate_review_xp_with_config(&event, streak, &cfg);
            (username, xp_to_add, None)
        }
        "push" => {
            let event: PushEvent = serde_json::from_slice(&payload_bytes)
                .map_err(|e| anyhow::anyhow!("Failed to parse PushEvent: {:?}", e))?;

            let username = event.sender.login.clone();
            if cfg.should_ignore_actor(&username)
                || is_bot_account(&username, &[])
                || is_repogee_only_push_for_path(&event.commits, &score_path)
            {
                info!(
                    "Ignoring bot or Repogee-only push from @{}, exiting",
                    username
                );
                return Ok(());
            }

            let mut touched_files = std::collections::HashSet::new();
            for commit in &event.commits {
                for file in &commit.added {
                    touched_files.insert(file.clone());
                }
                for file in &commit.modified {
                    touched_files.insert(file.clone());
                }
                for file in &commit.removed {
                    touched_files.insert(file.clone());
                }
            }

            if touched_files.is_empty() {
                info!("No files changed in push commit, exiting");
                return Ok(());
            }

            let files_list: Vec<String> = touched_files.into_iter().collect();
            let dominant_class = engine::classes::classify_dominant_class(&files_list);
            let xp_to_add = engine::calculator::calculate_push_xp_with_config(&event, &cfg);

            (username, xp_to_add, dominant_class)
        }
        "release" => {
            let event: ReleaseEvent = serde_json::from_slice(&payload_bytes)
                .map_err(|e| anyhow::anyhow!("Failed to parse ReleaseEvent: {:?}", e))?;
            let username = event.sender.login.clone();
            if cfg.should_ignore_actor(&username) || is_bot_account(&username, &[]) {
                return Ok(());
            }
            let xp_to_add =
                engine::calculator::calculate_release_xp_with_config(&event.action, &cfg);
            (username, xp_to_add, None)
        }
        "gollum" => {
            let event: GollumEvent = serde_json::from_slice(&payload_bytes)
                .map_err(|e| anyhow::anyhow!("Failed to parse GollumEvent: {:?}", e))?;
            let username = event.sender.login.clone();
            if cfg.should_ignore_actor(&username) || is_bot_account(&username, &[]) {
                return Ok(());
            }
            let xp_to_add =
                engine::calculator::calculate_wiki_xp_with_config(&cfg) * event.pages.len() as u32;
            (username, xp_to_add, None)
        }
        "pull_request_review_comment" => {
            let event: PullRequestReviewCommentEvent = serde_json::from_slice(&payload_bytes)
                .map_err(|e| {
                    anyhow::anyhow!("Failed to parse PullRequestReviewCommentEvent: {:?}", e)
                })?;
            let username = event.sender.login.clone();
            if cfg.should_ignore_actor(&username) || is_bot_account(&username, &[]) {
                return Ok(());
            }
            let xp_to_add = engine::calculator::calculate_inline_comment_xp(&event.action);
            (username, xp_to_add, None)
        }
        "commit_comment" => {
            let event: CommitCommentEvent = serde_json::from_slice(&payload_bytes)
                .map_err(|e| anyhow::anyhow!("Failed to parse CommitCommentEvent: {:?}", e))?;
            let username = event.sender.login.clone();
            if cfg.should_ignore_actor(&username) || is_bot_account(&username, &[]) {
                return Ok(());
            }
            let xp_to_add = engine::calculator::calculate_commit_comment_xp(&event.action);
            (username, xp_to_add, None)
        }
        "discussion" => {
            let event: DiscussionEvent = serde_json::from_slice(&payload_bytes)
                .map_err(|e| anyhow::anyhow!("Failed to parse DiscussionEvent: {:?}", e))?;
            let username = event.sender.login.clone();
            if cfg.should_ignore_actor(&username) || is_bot_account(&username, &[]) {
                return Ok(());
            }
            let xp_to_add = engine::calculator::calculate_discussion_xp(&event.action);
            (username, xp_to_add, None)
        }
        "discussion_comment" => {
            let event: DiscussionCommentEvent = serde_json::from_slice(&payload_bytes)
                .map_err(|e| anyhow::anyhow!("Failed to parse DiscussionCommentEvent: {:?}", e))?;
            let username = event.sender.login.clone();
            if cfg.should_ignore_actor(&username) || is_bot_account(&username, &[]) {
                return Ok(());
            }
            let xp_to_add = engine::calculator::calculate_discussion_comment_xp(&event.action);
            (username, xp_to_add, None)
        }
        unsupported => {
            info!("Received unsupported GitHub event: {}", unsupported);
            return Ok(());
        }
    };

    if xp_to_add == 0 && dominant_class.is_none() {
        info!(
            "No XP earned and no class updates for @{} from this event",
            username
        );
        return Ok(());
    }

    let now = Utc::now();
    github::state::update_user_stats(&mut stats, &username, xp_to_add, dominant_class, now);

    let new_score_content = github::parser::generate_score_file(&stats);
    if let Some(parent) = std::path::Path::new(&score_path).parent()
        && !parent.as_os_str().is_empty()
    {
        std::fs::create_dir_all(parent)
            .map_err(|e| anyhow::anyhow!("Failed to create score directory: {:?}", e))?;
    }
    std::fs::write(&score_path, new_score_content)
        .map_err(|e| anyhow::anyhow!("Failed to write to {}: {:?}", score_path, e))?;

    info!(
        "Successfully updated SCORE.md locally for @{} (+{} XP)",
        username, xp_to_add
    );
    Ok(())
}

#[tokio::main]
async fn main() {
    rustls::crypto::aws_lc_rs::default_provider()
        .install_default()
        .expect("Failed to install default CryptoProvider");

    if let (Err(e), Err(_)) = (dotenvy::dotenv(), std::env::var("GITHUB_ACTIONS")) {
        eprintln!("Warning: Failed to load .env file: {}", e);
    }

    tracing_subscriber::fmt::init();

    let args: Vec<String> = std::env::args().collect();
    let is_local = args.contains(&"--local".to_string())
        || args.contains(&"-l".to_string())
        || std::env::var("GITHUB_ACTIONS")
            .map(|val| val == "true")
            .unwrap_or(false);

    if is_local {
        if let Err(e) = run_local_cli().await {
            error!("Error in local CLI execution: {:?}", e);
            std::process::exit(1);
        }
        std::process::exit(0);
    }

    info!("Validating configuration and private key on startup...");
    let webhook_secret = std::env::var("GITHUB_WEBHOOK_SECRET")
        .expect("GITHUB_WEBHOOK_SECRET environment variable must be set");

    let app_client = github::client::init_app_client()
        .expect("Failed to initialize Octocrab App client during startup");

    let port = std::env::var("PORT").unwrap_or_else(|_| "8080".to_string());
    let client_id = std::env::var("GITHUB_CLIENT_ID").unwrap_or_default();
    let client_secret = std::env::var("GITHUB_CLIENT_SECRET").unwrap_or_default();
    let base_url =
        std::env::var("BASE_URL").unwrap_or_else(|_| format!("http://localhost:{}", port));
    let frontend_url = std::env::var("FRONTEND_URL").unwrap_or_else(|_| base_url.clone());
    let dashboard_dist =
        std::env::var("DASHBOARD_DIST_DIR").unwrap_or_else(|_| "dashboard/dist".to_string());
    let session_secret = std::env::var("SESSION_SECRET")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .or_else(|| {
            if !client_secret.trim().is_empty() {
                Some(client_secret.clone())
            } else {
                None
            }
        })
        .unwrap_or_else(|| webhook_secret.clone());

    let mut app_install_url = std::env::var("GITHUB_APP_INSTALL_URL")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "https://github.com/apps/repogee/installations/new".to_string());
    if std::env::var("GITHUB_APP_INSTALL_URL")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .is_none()
        && let Ok(app_info) = app_client
            .get::<serde_json::Value, _, _>("/app", None::<&()>)
            .await
        && let Some(html_url) = app_info.get("html_url").and_then(|v| v.as_str())
    {
        app_install_url = format!("{}/installations/new", html_url.trim_end_matches('/'));
    }

    let state = AppState {
        webhook_secret,
        session_secret,
        app_client,
        app_install_url,
        client_id,
        client_secret,
        base_url: base_url.clone(),
        frontend_url: frontend_url.clone(),
        oauth_states: OAuthStateStore::new(),
        sessions: SessionStore::new(),
        deliveries: WebhookDeliveryCache::new(),
    };

    let mut allowed_origins = vec![HeaderValue::from_static("http://localhost:5173")];
    for origin in [&frontend_url, &base_url] {
        if let Ok(parsed_origin) = origin.parse::<HeaderValue>()
            && !allowed_origins.contains(&parsed_origin)
        {
            allowed_origins.push(parsed_origin);
        }
    }

    let cors = tower_http::cors::CorsLayer::new()
        .allow_origin(allowed_origins)
        .allow_methods(vec![
            axum::http::Method::GET,
            axum::http::Method::POST,
            axum::http::Method::DELETE,
        ])
        .allow_headers(vec![AUTHORIZATION, CONTENT_TYPE, COOKIE])
        .allow_credentials(true);

    let mut app = Router::new()
        .route("/health", get(health_check))
        .route("/webhook", post(handle_webhook))
        .route("/login", get(login_handler))
        .route("/callback", get(callback_handler))
        .route("/api/me", get(me_handler))
        .route("/api/logout", post(logout_handler))
        .route("/api/leaderboard", get(leaderboard_handler))
        .route(
            "/api/activity",
            get(public_api::authenticated_activity_handler),
        )
        .route(
            "/api/public/leaderboard/{owner}/{repo}",
            get(public_api::public_leaderboard_handler),
        )
        .route(
            "/api/public/activity/{owner}/{repo}",
            get(public_api::public_activity_handler),
        )
        .route("/api/repos", get(repos_handler))
        .route("/api/onboard", post(onboard_handler))
        .route("/api/offboard", post(offboard_handler))
        .route("/api/badge/{username}", get(badge_handler))
        .route(
            "/api/badge/{owner}/{repo}/{username}",
            get(badges_api::repo_badge_handler),
        )
        .route(
            "/api/card/{owner}/{repo}/{username}",
            get(badges_api::repo_card_handler),
        )
        .route("/api/sprite/{slug}", get(badges_api::class_sprite_handler))
        .layer(cors)
        .with_state(state);

    let dist_path = std::path::PathBuf::from(&dashboard_dist);
    let index_path = dist_path.join("index.html");
    if index_path.exists() {
        info!("Serving dashboard SPA from {}", dist_path.display());
        let spa_service = tower_http::services::ServeDir::new(&dist_path)
            .not_found_service(tower_http::services::ServeFile::new(index_path));
        app = app.fallback_service(spa_service);
    }

    let addr_str = format!("0.0.0.0:{}", port);
    let addr: SocketAddr = addr_str.parse().expect("Invalid bind address");

    info!("Starting Repogee HTTP server on {}...", addr);
    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("Server failed to run");
}

async fn login_handler(State(state): State<AppState>) -> Result<Response, (StatusCode, String)> {
    if state.client_id.trim().is_empty() {
        return Err((
            StatusCode::SERVICE_UNAVAILABLE,
            "GitHub OAuth is not configured on this server".to_string(),
        ));
    }

    let oauth_state = issue_signed_oauth_state(&state.session_secret, OAUTH_STATE_TTL_SECS)
        .map_err(|e| {
            error!("Failed to generate OAuth state: {}", e);
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                "Failed to initialize login flow".to_string(),
            )
        })?;

    let scopes = std::env::var("GITHUB_OAUTH_SCOPES").unwrap_or_else(|_| "read:user".to_string());
    let encoded_scopes = percent_encode_uri(&scopes);
    let callback_url = format!("{}/callback", state.base_url.trim_end_matches('/'));
    let encoded_redirect = percent_encode_uri(&callback_url);
    let url = format!(
        "https://github.com/login/oauth/authorize?client_id={}&redirect_uri={}&state={}&scope={}",
        state.client_id, encoded_redirect, oauth_state, encoded_scopes
    );

    let state_cookie = build_cookie_header(
        OAUTH_STATE_COOKIE_NAME,
        &oauth_state,
        OAUTH_STATE_TTL_SECS,
        state.uses_secure_cookies(),
    );

    let mut response = Redirect::temporary(&url).into_response();
    if let Ok(cookie_val) = HeaderValue::from_str(&state_cookie) {
        response.headers_mut().append(SET_COOKIE, cookie_val);
    }
    Ok(response)
}

#[derive(serde::Deserialize)]
pub struct CallbackQuery {
    pub code: Option<String>,
    pub state: Option<String>,
}

#[derive(serde::Serialize)]
pub struct TokenRequest {
    pub client_id: String,
    pub client_secret: String,
    pub code: String,
    pub redirect_uri: String,
}

#[derive(serde::Deserialize)]
pub struct AccessTokenResponse {
    pub access_token: String,
}

async fn callback_handler(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): axum::extract::Query<CallbackQuery>,
) -> Response {
    let secure = state.uses_secure_cookies();
    let clear_state_cookie = build_cookie_header(OAUTH_STATE_COOKIE_NAME, "", 0, secure);

    let Some(code) = query.code.filter(|c| !c.is_empty()) else {
        return redirect_with_cookies(
            &format!("{}/?error=missing_code", state.frontend_url),
            &[clear_state_cookie],
        );
    };

    let Some(returned_state) = query.state.filter(|s| !s.is_empty()) else {
        return redirect_with_cookies(
            &format!("{}/?error=invalid_state", state.frontend_url),
            &[clear_state_cookie],
        );
    };

    let cookie_state = extract_cookie_value(&headers, OAUTH_STATE_COOKIE_NAME);
    let valid_signed = verify_signed_oauth_state(&state.session_secret, &returned_state);
    let valid_stored = state.oauth_states.consume(&returned_state);
    if cookie_state.as_deref() != Some(returned_state.as_str()) || (!valid_signed && !valid_stored)
    {
        warn!("Rejected OAuth callback with invalid or mismatched CSRF state");
        return redirect_with_cookies(
            &format!("{}/?error=invalid_state", state.frontend_url),
            &[clear_state_cookie],
        );
    }

    let callback_url = format!("{}/callback", state.base_url.trim_end_matches('/'));
    let client = reqwest::Client::new();
    let res = client
        .post("https://github.com/login/oauth/access_token")
        .header("Accept", "application/json")
        .json(&TokenRequest {
            client_id: state.client_id.clone(),
            client_secret: state.client_secret.clone(),
            code,
            redirect_uri: callback_url,
        })
        .send()
        .await;

    match res {
        Ok(response) => match response.json::<AccessTokenResponse>().await {
            Ok(token_res) => match seal_session_token(
                &state.session_secret,
                &token_res.access_token,
                SESSION_TTL_SECS,
            ) {
                Ok(sealed_session) => {
                    let session_cookie = build_cookie_header(
                        SESSION_COOKIE_NAME,
                        &sealed_session,
                        SESSION_TTL_SECS,
                        secure,
                    );
                    redirect_with_cookies(
                        &format!("{}/", state.frontend_url.trim_end_matches('/')),
                        &[clear_state_cookie, session_cookie],
                    )
                }
                Err(e) => {
                    error!("Failed to create user session: {}", e);
                    redirect_with_cookies(
                        &format!("{}/?error=session_failed", state.frontend_url),
                        &[clear_state_cookie],
                    )
                }
            },
            Err(_) => redirect_with_cookies(
                &format!("{}/?error=token_parsing_failed", state.frontend_url),
                &[clear_state_cookie],
            ),
        },
        Err(_) => redirect_with_cookies(
            &format!("{}/?error=auth_failed", state.frontend_url),
            &[clear_state_cookie],
        ),
    }
}

fn redirect_with_cookies(target: &str, cookies: &[String]) -> Response {
    let mut response = Redirect::temporary(target).into_response();
    for cookie in cookies {
        if let Ok(val) = HeaderValue::from_str(cookie) {
            response.headers_mut().append(SET_COOKIE, val);
        }
    }
    response
}

async fn me_handler(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<impl IntoResponse, (StatusCode, String)> {
    let token = extract_caller_token(&state, &headers)
        .ok_or_else(|| (StatusCode::UNAUTHORIZED, "Not authenticated".to_string()))?;

    let octo = octocrab::Octocrab::builder()
        .personal_token(token)
        .build()
        .map_err(|e| {
            error!("Octocrab build failed: {}", e);
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                "Internal authentication error".to_string(),
            )
        })?;

    let user = octo.current().user().await.map_err(|_| {
        (
            StatusCode::UNAUTHORIZED,
            "Invalid or expired GitHub session".to_string(),
        )
    })?;

    Ok(axum::Json(serde_json::json!({
        "login": user.login,
        "avatar_url": user.avatar_url.to_string(),
        "name": user.name,
        "app_install_url": state.app_install_url,
    })))
}

async fn logout_handler(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Some(session_id) = extract_cookie_value(&headers, SESSION_COOKIE_NAME) {
        state.sessions.remove(&session_id);
    }
    let clear_cookie = build_cookie_header(SESSION_COOKIE_NAME, "", 0, state.uses_secure_cookies());
    let mut response = (
        StatusCode::OK,
        axum::Json(serde_json::json!({ "status": "logged_out" })),
    )
        .into_response();
    if let Ok(val) = HeaderValue::from_str(&clear_cookie) {
        response.headers_mut().append(SET_COOKIE, val);
    }
    response
}

#[derive(serde::Deserialize)]
pub struct LeaderboardQuery {
    pub repo: Option<String>,
}

async fn leaderboard_handler(
    State(state): State<AppState>,
    headers: HeaderMap,
    axum::extract::Query(query): axum::extract::Query<LeaderboardQuery>,
) -> Result<impl IntoResponse, (StatusCode, String)> {
    let score_content = if let (Some(repo_full_name), Some(token)) =
        (query.repo, extract_caller_token(&state, &headers))
    {
        let Some((owner, repo)) = validate_repo_slug(&repo_full_name) else {
            return Err((
                StatusCode::BAD_REQUEST,
                "Invalid repository format".to_string(),
            ));
        };
        let octo = octocrab::Octocrab::builder()
            .personal_token(token)
            .build()
            .map_err(|e| {
                error!("Octocrab build failed: {}", e);
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "Internal authentication error".to_string(),
                )
            })?;
        let cfg = config::fetch_repo_config(&octo, owner, repo).await;
        match github::state::fetch_score_file_at(&octo, owner, repo, &cfg.score_path).await {
            Ok((content, Some(_))) => content,
            _ => {
                let caller_can_read = octo.repos(owner, repo).get().await.is_ok();
                if caller_can_read
                    && let Ok(installation) = state
                        .app_client
                        .apps()
                        .get_repository_installation(owner, repo)
                        .await
                    && let Ok(inst_client) = state.app_client.installation(installation.id)
                {
                    let inst_cfg = config::fetch_repo_config(&inst_client, owner, repo).await;
                    match github::state::fetch_score_file_at(
                        &inst_client,
                        owner,
                        repo,
                        &inst_cfg.score_path,
                    )
                    .await
                    {
                        Ok((content, _)) => content,
                        Err(_) => github::parser::get_default_score_file(),
                    }
                } else {
                    github::parser::get_default_score_file()
                }
            }
        }
    } else {
        let score_path =
            std::env::var("REPOGEE_SCORE_PATH").unwrap_or_else(|_| "SCORE.md".to_string());
        if std::path::Path::new(&score_path).exists() {
            std::fs::read_to_string(&score_path)
                .unwrap_or_else(|_| github::parser::get_default_score_file())
        } else {
            github::parser::get_default_score_file()
        }
    };

    let stats = github::parser::parse_score_file(&score_content);
    Ok(axum::Json(stats))
}

#[derive(serde::Serialize, serde::Deserialize)]
pub struct GithubRepoInfo {
    pub id: u64,
    pub name: String,
    pub full_name: String,
    pub description: Option<String>,
    pub private: bool,
    pub onboarded: bool,
    pub installed: bool,
    pub contributors_count: Option<u32>,
}

async fn repos_handler(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<impl IntoResponse, (StatusCode, String)> {
    let token = extract_caller_token(&state, &headers).ok_or_else(|| {
        (
            StatusCode::UNAUTHORIZED,
            "Authentication required".to_string(),
        )
    })?;

    let octo = octocrab::Octocrab::builder()
        .personal_token(token)
        .build()
        .map_err(|e| {
            error!("Octocrab build failed: {}", e);
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                "Internal authentication error".to_string(),
            )
        })?;

    let repos = public_api::fetch_accessible_repos(&state, &octo)
        .await
        .map_err(|e| {
            error!("Failed to fetch user repos: {}", e);
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                "Failed to fetch repositories".to_string(),
            )
        })?;

    Ok((StatusCode::OK, axum::Json(repos)))
}

#[derive(serde::Deserialize)]
pub struct OnboardPayload {
    pub repo_full_name: String,
    #[serde(default)]
    pub mode: Option<String>,
}

async fn onboard_handler(
    State(state): State<AppState>,
    headers: HeaderMap,
    axum::Json(payload): axum::Json<OnboardPayload>,
) -> Result<impl IntoResponse, (StatusCode, String)> {
    let token = extract_caller_token(&state, &headers).ok_or_else(|| {
        (
            StatusCode::UNAUTHORIZED,
            "Authentication required".to_string(),
        )
    })?;

    let Some((owner, repo)) = validate_repo_slug(&payload.repo_full_name) else {
        return Err((
            StatusCode::BAD_REQUEST,
            "Invalid repo_full_name format".to_string(),
        ));
    };

    let caller_login = verify_repo_write_permission(&token, owner, repo).await?;

    let app_client = &state.app_client;
    let installation = match app_client
        .apps()
        .get_repository_installation(owner, repo)
        .await
    {
        Ok(inst) => inst,
        Err(e) => {
            let is_404 = if let octocrab::Error::GitHub { source, .. } = &e {
                source.status_code.as_u16() == 404
            } else {
                false
            };
            if is_404 {
                let mut install_url = state.app_install_url.clone();
                if let Ok(app_info) = app_client
                    .get::<serde_json::Value, _, _>("/app", None::<&()>)
                    .await
                    && let Some(html_url) = app_info.get("html_url").and_then(|v| v.as_str())
                {
                    install_url = format!("{}/installations/new", html_url.trim_end_matches('/'));
                }
                if let Ok(inst_page) = app_client.apps().installations().send().await
                    && let Some(matching_inst) = inst_page
                        .items
                        .into_iter()
                        .find(|inst| inst.account.login.eq_ignore_ascii_case(owner))
                {
                    install_url = matching_inst.html_url.clone().unwrap_or(install_url);
                }
                let body = serde_json::json!({
                    "error": "not_installed",
                    "message": "The GitHub App is not installed on this repository.",
                    "install_url": install_url
                })
                .to_string();
                return Err((StatusCode::FORBIDDEN, body));
            }
            error!("Failed to get repository installation: {}", e);
            return Err((
                StatusCode::INTERNAL_SERVER_ERROR,
                "Failed to retrieve repository installation details".to_string(),
            ));
        }
    };

    let octo = app_client.installation(installation.id).map_err(|e| {
        error!("Failed to build installation client: {}", e);
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            "Internal configuration error".to_string(),
        )
    })?;

    let cfg = config::fetch_repo_config(&octo, owner, repo).await;
    let content_path = cfg.score_path.as_str();
    let (mut user_stats, existing_sha) =
        match github::state::fetch_score_file_at(&octo, owner, repo, content_path).await {
            Ok((content, sha)) => {
                let parsed = github::parser::parse_score_file(&content);
                if parsed.is_empty() {
                    warn!(
                        "Fetched {} was empty or failed to parse for {}/{}",
                        content_path, owner, repo
                    );
                }
                (parsed, sha)
            }
            Err(e) => {
                info!(
                    "No existing {} found or failed to fetch for {}/{}: {}",
                    content_path, owner, repo, e
                );
                (Vec::new(), None)
            }
        };

    let (default_seed_profile, repo_default_branch) = match octo.repos(owner, repo).get().await {
        Ok(repo_meta) => {
            let profile = repo_meta
                .language
                .and_then(|v| v.as_str().map(ToString::to_string))
                .and_then(|lang| engine::classes::classify_primary_language(&lang));
            let branch = repo_meta
                .default_branch
                .filter(|b| !b.trim().is_empty())
                .unwrap_or_else(|| "main".to_string());
            (profile, branch)
        }
        Err(_) => (None, "main".to_string()),
    };
    let default_seed_profile = default_seed_profile.unwrap_or_else(|| {
        (
            engine::classes::FuturisticClass::BackendDeveloper,
            "General Developer".to_string(),
        )
    });

    match octo.repos(owner, repo).list_contributors().send().await {
        Ok(contrib_page) => {
            info!(
                "Fetched {} contributors from GitHub API for {}/{}",
                contrib_page.items.len(),
                owner,
                repo
            );
            for contributor in contrib_page.items {
                let username = contributor.author.login.clone();
                if cfg.should_ignore_actor(&username) || is_bot_account(&username, &[]) {
                    continue;
                }
                let api_contributions = contributor.contributions;
                let api_xp = api_contributions * 20;

                if let Some(existing_user) = user_stats
                    .iter_mut()
                    .find(|u| u.username.eq_ignore_ascii_case(&username))
                {
                    if api_xp > existing_user.xp {
                        existing_user.xp = api_xp;
                        existing_user.level = engine::calculator::calculate_level(api_xp);
                    }
                } else {
                    let level = engine::calculator::calculate_level(api_xp);
                    user_stats.push(github::parser::UserStats {
                        username,
                        class: default_seed_profile.0,
                        subclass: default_seed_profile.1.clone(),
                        level,
                        xp: api_xp,
                        last_active: None,
                    });
                }
            }
        }
        Err(e) => {
            warn!(
                "Failed to fetch contributors list from GitHub API for {}/{}: {}",
                owner, repo, e
            );
        }
    }

    if user_stats.is_empty() {
        info!(
            "User stats is empty after contributors fetch; seeding with onboarding user {}",
            caller_login
        );
        user_stats.push(github::parser::UserStats {
            username: caller_login,
            class: default_seed_profile.0,
            subclass: default_seed_profile.1,
            level: 1,
            xp: 20,
            last_active: None,
        });
    }

    user_stats.sort_by_key(|a| std::cmp::Reverse(a.xp));
    let updated_score = github::parser::generate_score_file(&user_stats);

    let score_created = existing_sha.is_none();
    let save_res = match existing_sha {
        Some(sha) => {
            octo.repos(owner, repo)
                .update_file(
                    content_path,
                    "chore: update repogee SCORE.md [skip ci]",
                    updated_score,
                    sha,
                )
                .send()
                .await
        }
        None => {
            octo.repos(owner, repo)
                .create_file(
                    content_path,
                    "chore: initialize repogee SCORE.md [skip ci]",
                    updated_score,
                )
                .send()
                .await
        }
    };

    if let Err(e) = save_res {
        error!("Failed to save SCORE.md in {}/{}: {}", owner, repo, e);
        return Err(classify_score_write_error(&e));
    }

    let selected_mode = payload.mode.as_deref().unwrap_or("app");
    if selected_mode == "action" {
        let workflow_path = ".github/workflows/repogee.yml";
        let workflow_content = format!(
            "name: Repogee Leaderboard\n\non:\n  pull_request:\n    types: [opened, closed]\n  issues:\n    types: [opened, closed]\n  issue_comment:\n    types: [created]\n  pull_request_review:\n    types: [submitted]\n  push:\n    branches: [{}]\n\npermissions:\n  contents: write\n\njobs:\n  gamify:\n    runs-on: ubuntu-latest\n    steps:\n      - name: Checkout Code\n        uses: actions/checkout@v7\n        with:\n          fetch-depth: 0\n\n      - name: Run Repogee Leaderboard\n        uses: kbtale/repogee@v1\n",
            repo_default_branch
        );

        let workflow_res = octo
            .repos(owner, repo)
            .get_content()
            .path(workflow_path)
            .send()
            .await;

        match workflow_res {
            Ok(content_items) => {
                if let Some(file_content) = content_items.items.first() {
                    let current_content = file_content.decoded_content();
                    let needs_update = match current_content {
                        Some(decoded) => decoded != workflow_content,
                        None => true,
                    };
                    if needs_update
                        && let Err(e) = octo
                            .repos(owner, repo)
                            .update_file(
                                workflow_path,
                                "chore: update repogee workflow",
                                workflow_content.as_str(),
                                file_content.sha.clone(),
                            )
                            .send()
                            .await
                    {
                        error!("Failed to update repogee.yml in {}/{}: {}", owner, repo, e);
                        return Err((
                            StatusCode::INTERNAL_SERVER_ERROR,
                            "Failed to update repository integration workflow".to_string(),
                        ));
                    }
                }
            }
            Err(_) => {
                if let Err(e) = octo
                    .repos(owner, repo)
                    .create_file(
                        workflow_path,
                        "chore: create repogee workflow",
                        workflow_content.as_str(),
                    )
                    .send()
                    .await
                {
                    error!("Failed to create repogee.yml in {}/{}: {}", owner, repo, e);
                    return Err((
                        StatusCode::INTERNAL_SERVER_ERROR,
                        "Failed to create repository integration workflow".to_string(),
                    ));
                }
            }
        }
    }

    Ok((
        StatusCode::OK,
        axum::Json(serde_json::json!({
            "status": "success",
            "mode": selected_mode,
            "score_created": score_created,
        })),
    ))
}

async fn offboard_handler(
    State(state): State<AppState>,
    headers: HeaderMap,
    axum::Json(payload): axum::Json<OnboardPayload>,
) -> Result<impl IntoResponse, (StatusCode, String)> {
    let token = extract_caller_token(&state, &headers).ok_or_else(|| {
        (
            StatusCode::UNAUTHORIZED,
            "Authentication required".to_string(),
        )
    })?;

    let Some((owner, repo)) = validate_repo_slug(&payload.repo_full_name) else {
        return Err((
            StatusCode::BAD_REQUEST,
            "Invalid repo_full_name format".to_string(),
        ));
    };

    verify_repo_write_permission(&token, owner, repo).await?;

    let app_client = &state.app_client;
    let installation = match app_client
        .apps()
        .get_repository_installation(owner, repo)
        .await
    {
        Ok(inst) => inst,
        Err(e) => {
            error!("Failed to get repository installation: {}", e);
            return Err((
                StatusCode::INTERNAL_SERVER_ERROR,
                "Failed to retrieve repository installation details".to_string(),
            ));
        }
    };
    let octo = app_client.installation(installation.id).map_err(|e| {
        error!("Failed to build installation client: {}", e);
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            "Internal configuration error".to_string(),
        )
    })?;

    let webhook_url = format!("{}/webhook", state.base_url);
    let hooks_url = format!("/repos/{}/{}/hooks", owner, repo);
    if let Ok(hooks) = octo
        .get::<Vec<serde_json::Value>, _, _>(&hooks_url, None::<&()>)
        .await
    {
        for hook in hooks {
            if let Some(config) = hook.get("config")
                && let Some(url) = config.get("url").and_then(|u| u.as_str())
                && url == webhook_url
                && let Some(hook_id) = hook.get("id").and_then(|id| id.as_u64())
            {
                let delete_url = format!("/repos/{}/{}/hooks/{}", owner, repo, hook_id);
                let _: Result<serde_json::Value, _> = octo.delete(&delete_url, None::<&()>).await;
                info!("Deleted webhook {} in {}/{}", hook_id, owner, repo);
            }
        }
    }

    let cfg = config::fetch_repo_config(&octo, owner, repo).await;
    let content_path = cfg.score_path.as_str();
    if let Ok(content_items) = octo
        .repos(owner, repo)
        .get_content()
        .path(content_path)
        .send()
        .await
        && let Some(file_content) = content_items.items.first()
    {
        let delete_res = octo
            .repos(owner, repo)
            .delete_file(
                content_path,
                format!("chore: remove repogee {} [skip ci]", content_path),
                file_content.sha.clone(),
            )
            .send()
            .await;
        if let Err(e) = delete_res {
            warn!(
                "Failed to delete {} in {}/{}: {}",
                content_path, owner, repo, e
            );
        } else {
            info!("Deleted {} in {}/{}", content_path, owner, repo);
        }
    }

    let workflow_path = ".github/workflows/repogee.yml";
    if let Ok(content_items) = octo
        .repos(owner, repo)
        .get_content()
        .path(workflow_path)
        .send()
        .await
        && let Some(file_content) = content_items.items.first()
    {
        let delete_res = octo
            .repos(owner, repo)
            .delete_file(
                workflow_path,
                "chore: remove repogee workflow",
                file_content.sha.clone(),
            )
            .send()
            .await;
        if let Err(e) = delete_res {
            warn!("Failed to delete repogee.yml in {}/{}: {}", owner, repo, e);
        } else {
            info!("Deleted repogee.yml in {}/{}", owner, repo);
        }
    }

    Ok((
        StatusCode::OK,
        axum::Json(serde_json::json!({
            "status": "success",
            "message": "Repository disconnected successfully"
        })),
    ))
}

async fn health_check() -> &'static str {
    "OK"
}

async fn shutdown_signal() {
    let ctrl_c = async {
        tokio::signal::ctrl_c()
            .await
            .expect("failed to install Ctrl+C handler");
    };

    #[cfg(unix)]
    let terminate = async {
        tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            .expect("failed to install signal handler")
            .recv()
            .await;
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }

    info!("Signal received, starting graceful shutdown...");
}

async fn handle_webhook(
    State(state): State<AppState>,
    headers: HeaderMap,
    VerifiedWebhookPayload(bytes): VerifiedWebhookPayload,
) -> Result<impl IntoResponse, (StatusCode, String)> {
    let event_name = headers
        .get("x-github-event")
        .and_then(|h| h.to_str().ok())
        .ok_or_else(|| {
            warn!("Missing X-GitHub-Event header");
            (
                StatusCode::BAD_REQUEST,
                "Missing X-GitHub-Event header".to_string(),
            )
        })?;

    if let Some(delivery_id) = headers
        .get("x-github-delivery")
        .and_then(|h| h.to_str().ok())
        && !state.deliveries.record_if_new(delivery_id)
    {
        info!("Ignoring duplicate webhook delivery {}", delivery_id);
        return Ok((
            StatusCode::ACCEPTED,
            "Duplicate webhook delivery ignored".to_string(),
        ));
    }

    info!("Received X-GitHub-Event: {}", event_name);

    match event_name {
        "pull_request" => {
            let event: PullRequestEvent = serde_json::from_slice(&bytes).map_err(|e| {
                error!("Failed to parse PullRequestEvent: {:?}", e);
                (StatusCode::BAD_REQUEST, format!("Invalid payload: {}", e))
            })?;

            if let Some(ref inst) = event.installation {
                let inst_id = inst.id;
                let state_clone = state.clone();
                tokio::spawn(async move {
                    if let Err(e) = process_pull_request_event(state_clone, event, inst_id).await {
                        error!("Error processing PullRequestEvent: {:?}", e);
                    }
                });
            } else {
                warn!("Missing installation ID in pull_request event, ignoring");
            }
        }
        "issues" => {
            let event: IssuesEvent = serde_json::from_slice(&bytes).map_err(|e| {
                error!("Failed to parse IssuesEvent: {:?}", e);
                (StatusCode::BAD_REQUEST, format!("Invalid payload: {}", e))
            })?;

            if let Some(ref inst) = event.installation {
                let inst_id = inst.id;
                let state_clone = state.clone();
                tokio::spawn(async move {
                    if let Err(e) = process_issues_event(state_clone, event, inst_id).await {
                        error!("Error processing IssuesEvent: {:?}", e);
                    }
                });
            } else {
                warn!("Missing installation ID in issues event, ignoring");
            }
        }
        "issue_comment" => {
            let event: IssueCommentEvent = serde_json::from_slice(&bytes).map_err(|e| {
                error!("Failed to parse IssueCommentEvent: {:?}", e);
                (StatusCode::BAD_REQUEST, format!("Invalid payload: {}", e))
            })?;

            if let Some(ref inst) = event.installation {
                let inst_id = inst.id;
                let state_clone = state.clone();
                tokio::spawn(async move {
                    if let Err(e) = process_issue_comment_event(state_clone, event, inst_id).await {
                        error!("Error processing IssueCommentEvent: {:?}", e);
                    }
                });
            } else {
                warn!("Missing installation ID in issue_comment event, ignoring");
            }
        }
        "pull_request_review" => {
            let event: PullRequestReviewEvent = serde_json::from_slice(&bytes).map_err(|e| {
                error!("Failed to parse PullRequestReviewEvent: {:?}", e);
                (StatusCode::BAD_REQUEST, format!("Invalid payload: {}", e))
            })?;

            if let Some(ref inst) = event.installation {
                let inst_id = inst.id;
                let state_clone = state.clone();
                tokio::spawn(async move {
                    if let Err(e) = process_pr_review_event(state_clone, event, inst_id).await {
                        error!("Error processing PullRequestReviewEvent: {:?}", e);
                    }
                });
            } else {
                warn!("Missing installation ID in pull_request_review event, ignoring");
            }
        }
        "push" => {
            let event: PushEvent = serde_json::from_slice(&bytes).map_err(|e| {
                error!("Failed to parse PushEvent: {:?}", e);
                (StatusCode::BAD_REQUEST, format!("Invalid payload: {}", e))
            })?;

            if let Some(ref inst) = event.installation {
                let inst_id = inst.id;
                let state_clone = state.clone();
                tokio::spawn(async move {
                    if let Err(e) = process_push_event(state_clone, event, inst_id).await {
                        error!("Error processing PushEvent: {:?}", e);
                    }
                });
            } else {
                warn!("Missing installation ID in push event, ignoring");
            }
        }
        "release" => {
            let event: ReleaseEvent = serde_json::from_slice(&bytes).map_err(|e| {
                error!("Failed to parse ReleaseEvent: {:?}", e);
                (StatusCode::BAD_REQUEST, format!("Invalid payload: {}", e))
            })?;
            if let Some(ref inst) = event.installation {
                let inst_id = inst.id;
                let state_clone = state.clone();
                tokio::spawn(async move {
                    if let Err(e) = process_release_event(state_clone, event, inst_id).await {
                        error!("Error processing ReleaseEvent: {:?}", e);
                    }
                });
            }
        }
        "gollum" => {
            let event: GollumEvent = serde_json::from_slice(&bytes).map_err(|e| {
                error!("Failed to parse GollumEvent: {:?}", e);
                (StatusCode::BAD_REQUEST, format!("Invalid payload: {}", e))
            })?;
            if let Some(ref inst) = event.installation {
                let inst_id = inst.id;
                let state_clone = state.clone();
                tokio::spawn(async move {
                    if let Err(e) = process_gollum_event(state_clone, event, inst_id).await {
                        error!("Error processing GollumEvent: {:?}", e);
                    }
                });
            }
        }
        "pull_request_review_comment" => {
            let event: PullRequestReviewCommentEvent =
                serde_json::from_slice(&bytes).map_err(|e| {
                    error!("Failed to parse PullRequestReviewCommentEvent: {:?}", e);
                    (StatusCode::BAD_REQUEST, format!("Invalid payload: {}", e))
                })?;
            if let Some(ref inst) = event.installation {
                let inst_id = inst.id;
                let state_clone = state.clone();
                tokio::spawn(async move {
                    if let Err(e) =
                        process_pr_review_comment_event(state_clone, event, inst_id).await
                    {
                        error!("Error processing PullRequestReviewCommentEvent: {:?}", e);
                    }
                });
            }
        }
        "commit_comment" => {
            let event: CommitCommentEvent = serde_json::from_slice(&bytes).map_err(|e| {
                error!("Failed to parse CommitCommentEvent: {:?}", e);
                (StatusCode::BAD_REQUEST, format!("Invalid payload: {}", e))
            })?;
            if let Some(ref inst) = event.installation {
                let inst_id = inst.id;
                let state_clone = state.clone();
                tokio::spawn(async move {
                    if let Err(e) = process_commit_comment_event(state_clone, event, inst_id).await
                    {
                        error!("Error processing CommitCommentEvent: {:?}", e);
                    }
                });
            }
        }
        "discussion" => {
            let event: DiscussionEvent = serde_json::from_slice(&bytes).map_err(|e| {
                error!("Failed to parse DiscussionEvent: {:?}", e);
                (StatusCode::BAD_REQUEST, format!("Invalid payload: {}", e))
            })?;
            if let Some(ref inst) = event.installation {
                let inst_id = inst.id;
                let state_clone = state.clone();
                tokio::spawn(async move {
                    if let Err(e) = process_discussion_event(state_clone, event, inst_id).await {
                        error!("Error processing DiscussionEvent: {:?}", e);
                    }
                });
            }
        }
        "discussion_comment" => {
            let event: DiscussionCommentEvent = serde_json::from_slice(&bytes).map_err(|e| {
                error!("Failed to parse DiscussionCommentEvent: {:?}", e);
                (StatusCode::BAD_REQUEST, format!("Invalid payload: {}", e))
            })?;
            if let Some(ref inst) = event.installation {
                let inst_id = inst.id;
                let state_clone = state.clone();
                tokio::spawn(async move {
                    if let Err(e) =
                        process_discussion_comment_event(state_clone, event, inst_id).await
                    {
                        error!("Error processing DiscussionCommentEvent: {:?}", e);
                    }
                });
            }
        }
        _ => {
            info!("Received unsupported GitHub event: {}", event_name);
            return Ok((
                StatusCode::ACCEPTED,
                "Event received but unsupported".to_string(),
            ));
        }
    }

    Ok((
        StatusCode::ACCEPTED,
        "Webhook event accepted for background processing".to_string(),
    ))
}

async fn maybe_post_level_up_comment(
    client: &octocrab::Octocrab,
    cfg: &config::RepogeeConfig,
    owner: &str,
    repo: &str,
    issue_number: u64,
    username: &str,
    update: Option<github::state::StatUpdateResult>,
) {
    if !cfg.level_up_comments {
        return;
    }
    let Some(res) = update else {
        return;
    };
    if !res.leveled_up() {
        return;
    }
    let body = config::format_level_up_comment(
        username,
        res.old_level,
        res.new_level,
        res.total_xp,
        &res.class_label(),
    );
    if let Err(e) = client
        .issues(owner, repo)
        .create_comment(issue_number, body)
        .await
    {
        warn!(
            "Failed to post level-up comment on {}/{} #{}: {:?}",
            owner, repo, issue_number, e
        );
    }
}

async fn process_pull_request_event(
    state: AppState,
    event: PullRequestEvent,
    inst_id: u64,
) -> Result<(), anyhow::Error> {
    let action = &event.action;
    let is_merged = event.pull_request.merged.unwrap_or(false);
    let username = resolve_pr_actor(&event);
    let owner = &event.repository.owner.login;
    let repo = &event.repository.name;

    if is_bot_account(&username, &[]) {
        info!("Ignoring bot pull_request actor @{}", username);
        return Ok(());
    }

    if action != "opened"
        && action != "assigned"
        && action != "review_requested"
        && !(action == "closed" && is_merged)
    {
        info!("PR action '{}' is not tracked for XP, ignoring", action);
        return Ok(());
    }

    let client = github::client::get_installation_client(&state.app_client, inst_id).await?;
    let cfg = config::fetch_repo_config(&client, owner, repo).await;
    if !cfg.should_run_in_mode(config::TrackingMode::App) || cfg.should_ignore_actor(&username) {
        return Ok(());
    }

    info!("Processing PR action '{}' for user @{}", action, username);

    let mut changed_files = Vec::new();
    let mut dominant_class = None;
    if action == "closed" && is_merged {
        info!("Fetching file diffs for PR #{}", event.pull_request.number);
        match client
            .pulls(owner, repo)
            .list_files(event.pull_request.number)
            .await
        {
            Ok(page) => {
                let file_names: Vec<String> =
                    page.items.iter().map(|f| f.filename.clone()).collect();
                dominant_class = engine::classes::classify_dominant_class(&file_names);

                changed_files = page
                    .items
                    .into_iter()
                    .map(|f| types::ChangedFile {
                        filename: f.filename,
                        status: format!("{:?}", f.status).to_ascii_lowercase(),
                    })
                    .collect();
            }
            Err(e) => {
                warn!(
                    "Failed to list files for PR #{}: {:?}",
                    event.pull_request.number, e
                );
            }
        }
    }

    let pr_body = event.pull_request.body.as_deref().unwrap_or("");
    let pr_title = event.pull_request.title.as_deref().unwrap_or("");

    let update = github::state::update_leaderboard_with_retry_at(
        &client,
        owner,
        repo,
        &cfg.score_path,
        &username,
        |stats| {
            let streak = if action == "closed" && is_merged {
                let last_active = stats
                    .iter()
                    .find(|u| u.username.eq_ignore_ascii_case(&username))
                    .and_then(|u| u.last_active);
                let tier = engine::calculator::calculate_streak_tier(last_active);
                if tier != engine::calculator::StreakTier::None {
                    info!("Streak bonus active for @{}! (Tier: {:?})", username, tier);
                }
                tier
            } else {
                engine::calculator::StreakTier::None
            };

            let xp_to_add = engine::calculator::calculate_pr_xp_with_config(
                &event,
                &changed_files,
                pr_body,
                pr_title,
                streak,
                &cfg,
            );

            (xp_to_add, dominant_class.clone())
        },
    )
    .await?;

    if action == "closed" && is_merged {
        maybe_post_level_up_comment(
            &client,
            &cfg,
            owner,
            repo,
            event.pull_request.number,
            &username,
            update,
        )
        .await;
    }

    Ok(())
}

async fn process_issues_event(
    state: AppState,
    event: IssuesEvent,
    inst_id: u64,
) -> Result<(), anyhow::Error> {
    let action = &event.action;
    let username = resolve_issue_actor(&event);
    let owner = &event.repository.owner.login;
    let repo = &event.repository.name;
    let is_completed = event.issue.state_reason.as_deref() == Some("completed");

    if is_bot_account(&username, &[]) {
        info!("Ignoring bot issues actor @{}", username);
        return Ok(());
    }

    if action != "opened" && action != "assigned" && !(action == "closed" && is_completed) {
        info!(
            "Issue action '{}' (completed={}) not tracked for XP, ignoring",
            action, is_completed
        );
        return Ok(());
    }

    let client = github::client::get_installation_client(&state.app_client, inst_id).await?;
    let cfg = config::fetch_repo_config(&client, owner, repo).await;
    if !cfg.should_run_in_mode(config::TrackingMode::App) || cfg.should_ignore_actor(&username) {
        return Ok(());
    }

    info!(
        "Processing Issue action '{}' for user @{}",
        action, username
    );

    let update = github::state::update_leaderboard_with_retry_at(
        &client,
        owner,
        repo,
        &cfg.score_path,
        &username,
        |stats| {
            let last_active = stats
                .iter()
                .find(|u| u.username.eq_ignore_ascii_case(&username))
                .and_then(|u| u.last_active);
            let streak = engine::calculator::calculate_streak_tier(last_active);
            let xp_to_add =
                engine::calculator::calculate_issue_xp_with_config(&event, streak, &cfg);
            (xp_to_add, None)
        },
    )
    .await?;

    if action == "closed" && is_completed {
        maybe_post_level_up_comment(
            &client,
            &cfg,
            owner,
            repo,
            event.issue.number,
            &username,
            update,
        )
        .await;
    }

    Ok(())
}

async fn process_issue_comment_event(
    state: AppState,
    event: IssueCommentEvent,
    inst_id: u64,
) -> Result<(), anyhow::Error> {
    if event.action != "created" {
        return Ok(());
    }

    let username = &event.comment.user.login;
    if is_bot_account(username, &[]) {
        info!("Ignoring bot issue_comment actor @{}", username);
        return Ok(());
    }

    let owner = &event.repository.owner.login;
    let repo = &event.repository.name;

    let client = github::client::get_installation_client(&state.app_client, inst_id).await?;
    let cfg = config::fetch_repo_config(&client, owner, repo).await;
    if !cfg.should_run_in_mode(config::TrackingMode::App) || cfg.should_ignore_actor(username) {
        return Ok(());
    }

    info!(
        "Processing Issue Comment action 'created' for user @{}",
        username
    );

    github::state::update_leaderboard_with_retry_at(
        &client,
        owner,
        repo,
        &cfg.score_path,
        username,
        |stats| {
            let last_active = stats
                .iter()
                .find(|u| u.username.eq_ignore_ascii_case(username))
                .and_then(|u| u.last_active);
            let streak = engine::calculator::calculate_streak_tier(last_active);
            let xp_to_add =
                engine::calculator::calculate_comment_xp_with_config(&event, streak, &cfg);
            (xp_to_add, None)
        },
    )
    .await?;
    Ok(())
}

async fn process_pr_review_event(
    state: AppState,
    event: PullRequestReviewEvent,
    inst_id: u64,
) -> Result<(), anyhow::Error> {
    if event.action != "submitted" {
        return Ok(());
    }

    let username = &event.review.user.login;
    if is_bot_account(username, &[]) {
        info!("Ignoring bot review actor @{}", username);
        return Ok(());
    }

    let owner = &event.repository.owner.login;
    let repo = &event.repository.name;

    let client = github::client::get_installation_client(&state.app_client, inst_id).await?;
    let cfg = config::fetch_repo_config(&client, owner, repo).await;
    if !cfg.should_run_in_mode(config::TrackingMode::App) || cfg.should_ignore_actor(username) {
        return Ok(());
    }

    info!("Processing PR Review submission for user @{}", username);

    github::state::update_leaderboard_with_retry_at(
        &client,
        owner,
        repo,
        &cfg.score_path,
        username,
        |stats| {
            let last_active = stats
                .iter()
                .find(|u| u.username.eq_ignore_ascii_case(username))
                .and_then(|u| u.last_active);
            let streak = engine::calculator::calculate_streak_tier(last_active);
            let xp_to_add =
                engine::calculator::calculate_review_xp_with_config(&event, streak, &cfg);
            (xp_to_add, None)
        },
    )
    .await?;
    Ok(())
}

async fn process_push_event(
    state: AppState,
    event: PushEvent,
    inst_id: u64,
) -> Result<(), anyhow::Error> {
    let username = &event.sender.login;
    let owner = &event.repository.owner.login;
    let repo = &event.repository.name;

    if is_bot_account(username, &[]) {
        info!("Ignoring bot push in {}/{} from @{}", owner, repo, username);
        return Ok(());
    }

    let mut touched_files = std::collections::HashSet::new();
    for commit in &event.commits {
        for file in &commit.added {
            touched_files.insert(file.clone());
        }
        for file in &commit.modified {
            touched_files.insert(file.clone());
        }
        for file in &commit.removed {
            touched_files.insert(file.clone());
        }
    }

    if touched_files.is_empty() {
        return Ok(());
    }

    let client = github::client::get_installation_client(&state.app_client, inst_id).await?;
    let cfg = config::fetch_repo_config(&client, owner, repo).await;
    if !cfg.should_run_in_mode(config::TrackingMode::App)
        || cfg.should_ignore_actor(username)
        || is_repogee_only_push_for_path(&event.commits, &cfg.score_path)
    {
        return Ok(());
    }

    let files_list: Vec<String> = touched_files.into_iter().collect();
    let dominant_class = engine::classes::classify_dominant_class(&files_list);
    let xp_to_add = engine::calculator::calculate_push_xp_with_config(&event, &cfg);

    if xp_to_add == 0 && dominant_class.is_none() {
        return Ok(());
    }

    info!(
        "Processing push event for @{}. Dominant class based on pushed files: {:?}",
        username, dominant_class
    );

    github::state::update_leaderboard_with_retry_at(
        &client,
        owner,
        repo,
        &cfg.score_path,
        username,
        |_stats| (xp_to_add, dominant_class.clone()),
    )
    .await?;

    Ok(())
}

async fn process_release_event(
    state: AppState,
    event: ReleaseEvent,
    inst_id: u64,
) -> Result<(), anyhow::Error> {
    let action = &event.action;
    if action != "published" {
        return Ok(());
    }
    let username = &event.sender.login;
    if is_bot_account(username, &[]) {
        return Ok(());
    }
    let owner = &event.repository.owner.login;
    let repo = &event.repository.name;
    let client = github::client::get_installation_client(&state.app_client, inst_id).await?;
    let cfg = config::fetch_repo_config(&client, owner, repo).await;
    if !cfg.should_run_in_mode(config::TrackingMode::App) || cfg.should_ignore_actor(username) {
        return Ok(());
    }
    info!("Processing Release published event for @{}", username);
    github::state::update_leaderboard_with_retry_at(
        &client,
        owner,
        repo,
        &cfg.score_path,
        username,
        |_stats| {
            let xp_to_add = engine::calculator::calculate_release_xp_with_config(action, &cfg);
            (xp_to_add, None)
        },
    )
    .await?;
    Ok(())
}

async fn process_gollum_event(
    state: AppState,
    event: GollumEvent,
    inst_id: u64,
) -> Result<(), anyhow::Error> {
    let username = &event.sender.login;
    if is_bot_account(username, &[]) {
        return Ok(());
    }
    let owner = &event.repository.owner.login;
    let repo = &event.repository.name;
    let client = github::client::get_installation_client(&state.app_client, inst_id).await?;
    let cfg = config::fetch_repo_config(&client, owner, repo).await;
    if !cfg.should_run_in_mode(config::TrackingMode::App) || cfg.should_ignore_actor(username) {
        return Ok(());
    }
    info!("Processing Gollum wiki event for @{}", username);
    github::state::update_leaderboard_with_retry_at(
        &client,
        owner,
        repo,
        &cfg.score_path,
        username,
        |_stats| {
            let xp_to_add =
                engine::calculator::calculate_wiki_xp_with_config(&cfg) * event.pages.len() as u32;
            (xp_to_add, None)
        },
    )
    .await?;
    Ok(())
}

async fn process_pr_review_comment_event(
    state: AppState,
    event: PullRequestReviewCommentEvent,
    inst_id: u64,
) -> Result<(), anyhow::Error> {
    let action = &event.action;
    if action != "created" {
        return Ok(());
    }
    let username = &event.sender.login;
    if is_bot_account(username, &[]) {
        return Ok(());
    }
    let owner = &event.repository.owner.login;
    let repo = &event.repository.name;
    let client = github::client::get_installation_client(&state.app_client, inst_id).await?;
    let cfg = config::fetch_repo_config(&client, owner, repo).await;
    if !cfg.should_run_in_mode(config::TrackingMode::App) || cfg.should_ignore_actor(username) {
        return Ok(());
    }
    info!(
        "Processing PR review comment created event for @{}",
        username
    );
    github::state::update_leaderboard_with_retry_at(
        &client,
        owner,
        repo,
        &cfg.score_path,
        username,
        |_stats| {
            let xp_to_add = engine::calculator::calculate_inline_comment_xp(action);
            (xp_to_add, None)
        },
    )
    .await?;
    Ok(())
}

async fn process_commit_comment_event(
    state: AppState,
    event: CommitCommentEvent,
    inst_id: u64,
) -> Result<(), anyhow::Error> {
    let action = &event.action;
    if action != "created" {
        return Ok(());
    }
    let username = &event.sender.login;
    if is_bot_account(username, &[]) {
        return Ok(());
    }
    let owner = &event.repository.owner.login;
    let repo = &event.repository.name;
    let client = github::client::get_installation_client(&state.app_client, inst_id).await?;
    let cfg = config::fetch_repo_config(&client, owner, repo).await;
    if !cfg.should_run_in_mode(config::TrackingMode::App) || cfg.should_ignore_actor(username) {
        return Ok(());
    }
    info!("Processing Commit comment created event for @{}", username);
    github::state::update_leaderboard_with_retry_at(
        &client,
        owner,
        repo,
        &cfg.score_path,
        username,
        |_stats| {
            let xp_to_add = engine::calculator::calculate_commit_comment_xp(action);
            (xp_to_add, None)
        },
    )
    .await?;
    Ok(())
}

async fn process_discussion_event(
    state: AppState,
    event: DiscussionEvent,
    inst_id: u64,
) -> Result<(), anyhow::Error> {
    let action = &event.action;
    if action != "created" && action != "answered" {
        return Ok(());
    }
    let username = &event.sender.login;
    if is_bot_account(username, &[]) {
        return Ok(());
    }
    let owner = &event.repository.owner.login;
    let repo = &event.repository.name;
    let client = github::client::get_installation_client(&state.app_client, inst_id).await?;
    let cfg = config::fetch_repo_config(&client, owner, repo).await;
    if !cfg.should_run_in_mode(config::TrackingMode::App) || cfg.should_ignore_actor(username) {
        return Ok(());
    }
    info!(
        "Processing Discussion action '{}' event for @{}",
        action, username
    );
    github::state::update_leaderboard_with_retry_at(
        &client,
        owner,
        repo,
        &cfg.score_path,
        username,
        |_stats| {
            let xp_to_add = engine::calculator::calculate_discussion_xp(action);
            (xp_to_add, None)
        },
    )
    .await?;
    Ok(())
}

async fn process_discussion_comment_event(
    state: AppState,
    event: DiscussionCommentEvent,
    inst_id: u64,
) -> Result<(), anyhow::Error> {
    let action = &event.action;
    if action != "created" {
        return Ok(());
    }
    let username = &event.sender.login;
    if is_bot_account(username, &[]) {
        return Ok(());
    }
    let owner = &event.repository.owner.login;
    let repo = &event.repository.name;
    let client = github::client::get_installation_client(&state.app_client, inst_id).await?;
    let cfg = config::fetch_repo_config(&client, owner, repo).await;
    if !cfg.should_run_in_mode(config::TrackingMode::App) || cfg.should_ignore_actor(username) {
        return Ok(());
    }
    info!(
        "Processing Discussion comment created event for @{}",
        username
    );
    github::state::update_leaderboard_with_retry_at(
        &client,
        owner,
        repo,
        &cfg.score_path,
        username,
        |_stats| {
            let xp_to_add = engine::calculator::calculate_discussion_comment_xp(action);
            (xp_to_add, None)
        },
    )
    .await?;
    Ok(())
}

async fn badge_handler(
    axum::extract::Path(username): axum::extract::Path<String>,
) -> impl IntoResponse {
    let score_path = std::env::var("REPOGEE_SCORE_PATH").unwrap_or_else(|_| "SCORE.md".to_string());
    let score_content = if std::path::Path::new(&score_path).exists() {
        match std::fs::read_to_string(&score_path) {
            Ok(content) => content,
            Err(_) => github::parser::get_default_score_file(),
        }
    } else {
        github::parser::get_default_score_file()
    };

    let stats = github::parser::parse_score_file(&score_content);
    let normalized = username.trim_start_matches('@');

    let user = stats
        .iter()
        .find(|u| u.username.eq_ignore_ascii_case(normalized));

    let svg = match user {
        Some(u) => badge::generate_badge_svg(u.level, u.class.as_str()),
        None => badge::generate_badge_svg(0, "Not Found"),
    };

    (
        [
            (CONTENT_TYPE, "image/svg+xml"),
            (CACHE_CONTROL, "max-age=300"),
            (X_CONTENT_TYPE_OPTIONS, "nosniff"),
            (
                CONTENT_SECURITY_POLICY,
                "default-src 'none'; style-src 'unsafe-inline'",
            ),
        ],
        svg,
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_git_name_status_with_spaces_and_renames() {
        let raw = "A\tsrc/my new file.rs\nM\tREADME.md\nR100\told/path.ts\tnew/path with spaces.ts\nD\tremoved.txt\n";
        let files = parse_git_name_status(raw);
        assert_eq!(files.len(), 4);
        assert_eq!(files[0].filename, "src/my new file.rs");
        assert_eq!(files[0].status, "added");
        assert_eq!(files[1].filename, "README.md");
        assert_eq!(files[1].status, "modified");
        assert_eq!(files[2].filename, "new/path with spaces.ts");
        assert_eq!(files[2].status, "modified");
        assert_eq!(files[3].filename, "removed.txt");
        assert_eq!(files[3].status, "deleted");
    }

    #[test]
    fn resolves_pr_and_issue_actors_for_assignments_and_reviews() {
        let author = types::User {
            login: "author".to_string(),
        };
        let reviewer = types::User {
            login: "reviewer".to_string(),
        };
        let assignee = types::User {
            login: "assignee".to_string(),
        };
        let repo = types::Repository {
            name: "repogee".to_string(),
            owner: author.clone(),
            full_name: "author/repogee".to_string(),
            default_branch: None,
        };
        let pr = types::PullRequest {
            number: 10,
            title: None,
            body: None,
            merged: Some(false),
            additions: None,
            deletions: None,
            user: author.clone(),
            labels: vec![],
            created_at: None,
            merged_at: None,
        };

        let review_req_event = PullRequestEvent {
            action: "review_requested".to_string(),
            pull_request: pr.clone(),
            repository: repo.clone(),
            sender: author.clone(),
            assignee: None,
            requested_reviewer: Some(reviewer),
            installation: None,
        };
        assert_eq!(resolve_pr_actor(&review_req_event), "reviewer");

        let assigned_pr_event = PullRequestEvent {
            action: "assigned".to_string(),
            pull_request: pr,
            repository: repo.clone(),
            sender: author.clone(),
            assignee: Some(assignee.clone()),
            requested_reviewer: None,
            installation: None,
        };
        assert_eq!(resolve_pr_actor(&assigned_pr_event), "assignee");

        let issue_event = IssuesEvent {
            action: "assigned".to_string(),
            issue: types::Issue {
                number: 1,
                user: author.clone(),
                labels: vec![],
                state_reason: None,
                body: None,
            },
            repository: repo,
            sender: author,
            assignee: Some(assignee),
            installation: None,
        };
        assert_eq!(resolve_issue_actor(&issue_event), "assignee");
    }

    #[test]
    fn resolves_local_score_path_honoring_config_when_env_is_empty() {
        assert_eq!(
            resolve_local_score_path(Some("".to_string()), "docs/LEADERBOARD.md"),
            "docs/LEADERBOARD.md"
        );
        assert_eq!(
            resolve_local_score_path(Some("   ".to_string()), "docs/LEADERBOARD.md"),
            "docs/LEADERBOARD.md"
        );
        assert_eq!(
            resolve_local_score_path(Some("../escape.md".to_string()), "docs/LEADERBOARD.md"),
            "docs/LEADERBOARD.md"
        );
        assert_eq!(
            resolve_local_score_path(Some("custom/SCORE.md".to_string()), "docs/LEADERBOARD.md"),
            "custom/SCORE.md"
        );
    }
}
