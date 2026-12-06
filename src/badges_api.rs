use crate::AppState;
use crate::badge::{
    generate_badge_svg, generate_contributor_badge_svg, generate_not_found_card_svg,
    generate_profile_card_svg,
};
use crate::config;
use crate::engine::classes::FuturisticClass;
use crate::github;
use crate::github::parser::UserStats;
use crate::security::validate_repo_slug;
use crate::sprite::generate_sprite_svg;
use axum::{
    extract::{Path, State},
    http::header::{CACHE_CONTROL, CONTENT_SECURITY_POLICY, CONTENT_TYPE, X_CONTENT_TYPE_OPTIONS},
    response::IntoResponse,
};

fn svg_headers() -> [(axum::http::HeaderName, &'static str); 4] {
    [
        (CONTENT_TYPE, "image/svg+xml"),
        (CACHE_CONTROL, "public, max-age=300"),
        (X_CONTENT_TYPE_OPTIONS, "nosniff"),
        (
            CONTENT_SECURITY_POLICY,
            "default-src 'none'; style-src 'unsafe-inline'",
        ),
    ]
}

pub async fn fetch_public_raw_leaderboard(
    owner: &str,
    repo: &str,
) -> Result<Vec<UserStats>, anyhow::Error> {
    let http = reqwest::Client::builder()
        .user_agent("repogee-server")
        .build()?;

    let mut score_path = "SCORE.md".to_string();
    for cfg_name in [".repogee.yml", ".repogee.yaml"] {
        let cfg_url = format!(
            "https://raw.githubusercontent.com/{}/{}/HEAD/{}",
            owner, repo, cfg_name
        );
        if let Ok(resp) = http.get(&cfg_url).send().await
            && resp.status().is_success()
            && let Ok(text) = resp.text().await
            && let Ok(parsed_cfg) = config::parse_config(&text)
        {
            score_path = parsed_cfg.score_path;
            break;
        }
    }

    let score_url = format!(
        "https://raw.githubusercontent.com/{}/{}/HEAD/{}",
        owner, repo, score_path
    );
    let resp = http.get(&score_url).send().await?;
    if !resp.status().is_success() {
        return Ok(Vec::new());
    }
    let content = resp.text().await?;
    let mut stats = github::parser::parse_score_file(&content);
    stats.sort_by_key(|u| std::cmp::Reverse(u.xp));
    Ok(stats)
}

pub async fn fetch_live_repo_leaderboard(
    state: &AppState,
    owner: &str,
    repo: &str,
) -> Result<Vec<UserStats>, anyhow::Error> {
    if let Ok(installation) = state
        .app_client
        .apps()
        .get_repository_installation(owner, repo)
        .await
        && let Ok(client) = state.app_client.installation(installation.id)
    {
        let is_public = match client.repos(owner, repo).get().await {
            Ok(meta) => !meta.private.unwrap_or(true),
            Err(_) => false,
        };
        let cfg = config::fetch_repo_config(&client, owner, repo).await;
        if !is_public && !cfg.public_badges {
            return Ok(Vec::new());
        }
        if let Ok((content, Some(_))) =
            github::state::fetch_score_file_at(&client, owner, repo, &cfg.score_path).await
        {
            let mut stats = github::parser::parse_score_file(&content);
            stats.sort_by_key(|u| std::cmp::Reverse(u.xp));
            return Ok(stats);
        }
    }

    fetch_public_raw_leaderboard(owner, repo).await
}

pub async fn repo_badge_handler(
    State(state): State<AppState>,
    Path((owner, repo, username)): Path<(String, String, String)>,
) -> impl IntoResponse {
    let repo_slug = format!("{}/{}", owner, repo);
    let Some((valid_owner, valid_repo)) = validate_repo_slug(&repo_slug) else {
        return (svg_headers(), generate_badge_svg(0, "Invalid Repo"));
    };

    let normalized = username.trim().trim_start_matches('@');
    let stats = fetch_live_repo_leaderboard(&state, valid_owner, valid_repo)
        .await
        .unwrap_or_default();

    let svg = match stats
        .iter()
        .find(|u| u.username.eq_ignore_ascii_case(normalized))
    {
        Some(user) => generate_contributor_badge_svg(
            &user.username,
            user.level,
            user.class,
            &user.subclass,
            user.xp,
        ),
        None => generate_badge_svg(0, "Not Ranked"),
    };

    (svg_headers(), svg)
}

pub async fn repo_card_handler(
    State(state): State<AppState>,
    Path((owner, repo, username)): Path<(String, String, String)>,
) -> impl IntoResponse {
    let repo_slug = format!("{}/{}", owner, repo);
    let Some((valid_owner, valid_repo)) = validate_repo_slug(&repo_slug) else {
        return (
            svg_headers(),
            generate_not_found_card_svg("invalid/repo", &username),
        );
    };

    let normalized = username.trim().trim_start_matches('@');
    let stats = fetch_live_repo_leaderboard(&state, valid_owner, valid_repo)
        .await
        .unwrap_or_default();

    let svg = match stats
        .iter()
        .enumerate()
        .find(|(_, u)| u.username.eq_ignore_ascii_case(normalized))
    {
        Some((idx, user)) => generate_profile_card_svg(&repo_slug, user, idx + 1),
        None => generate_not_found_card_svg(&repo_slug, normalized),
    };

    (svg_headers(), svg)
}

pub async fn class_sprite_handler(Path(slug): Path<String>) -> impl IntoResponse {
    let class = FuturisticClass::from_slug(&slug).unwrap_or(FuturisticClass::BackendDeveloper);
    let headers = [
        (CONTENT_TYPE, "image/svg+xml"),
        (CACHE_CONTROL, "public, max-age=86400"),
        (X_CONTENT_TYPE_OPTIONS, "nosniff"),
        (
            CONTENT_SECURITY_POLICY,
            "default-src 'none'; style-src 'unsafe-inline'",
        ),
    ];
    (headers, generate_sprite_svg(class, 32))
}
