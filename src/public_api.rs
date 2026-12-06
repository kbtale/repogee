use crate::AppState;
use crate::badges_api::fetch_public_raw_leaderboard;
use crate::security::validate_repo_slug;
use axum::{
    Json,
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    response::IntoResponse,
};
use chrono::{DateTime, Utc};
use std::sync::Arc;
use tokio::sync::Semaphore;
use tracing::error;

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize, PartialEq, Eq)]
pub struct ActivityEntry {
    pub id: String,
    pub title: String,
    pub contributor: String,
    pub time: String,
    pub timestamp: String,
}

#[derive(serde::Deserialize)]
pub struct ActivityQuery {
    pub repo: String,
}

#[derive(serde::Deserialize)]
struct RawGitHubCommit {
    sha: Option<String>,
    commit: Option<RawCommitDetails>,
    author: Option<RawCommitUser>,
}

#[derive(serde::Deserialize)]
struct RawCommitDetails {
    message: Option<String>,
    author: Option<RawCommitAuthor>,
}

#[derive(serde::Deserialize)]
struct RawCommitAuthor {
    name: Option<String>,
    date: Option<String>,
}

#[derive(serde::Deserialize)]
struct RawCommitUser {
    login: Option<String>,
}

fn format_activity_time(timestamp: &str) -> String {
    if let Ok(dt) = DateTime::parse_from_rfc3339(timestamp) {
        let utc = dt.with_timezone(&Utc);
        let now = Utc::now();
        if utc.date_naive() == now.date_naive() {
            return utc.format("%H:%M UTC").to_string();
        }
        return utc.format("%b %d %H:%M").to_string();
    }
    timestamp.to_string()
}

fn map_raw_commits(items: Vec<RawGitHubCommit>) -> Vec<ActivityEntry> {
    items
        .into_iter()
        .enumerate()
        .map(|(idx, item)| {
            let details = item.commit;
            let raw_message = details
                .as_ref()
                .and_then(|c| c.message.as_deref())
                .unwrap_or("Repository commit");
            let title = raw_message
                .lines()
                .next()
                .unwrap_or("Repository commit")
                .trim()
                .to_string();
            let author_name = details
                .as_ref()
                .and_then(|c| c.author.as_ref())
                .and_then(|a| a.name.clone());
            let contributor = item
                .author
                .and_then(|u| u.login)
                .or(author_name)
                .unwrap_or_else(|| "contributor".to_string());
            let timestamp = details
                .as_ref()
                .and_then(|c| c.author.as_ref())
                .and_then(|a| a.date.clone())
                .unwrap_or_else(|| Utc::now().to_rfc3339());
            let time = format_activity_time(&timestamp);
            ActivityEntry {
                id: item.sha.unwrap_or_else(|| idx.to_string()),
                title,
                contributor,
                time,
                timestamp,
            }
        })
        .collect()
}

async fn fetch_commits_via_octocrab(
    client: &octocrab::Octocrab,
    owner: &str,
    repo: &str,
) -> Result<Vec<ActivityEntry>, anyhow::Error> {
    let url = format!("/repos/{}/{}/commits?per_page=20", owner, repo);
    let commits: Vec<RawGitHubCommit> = client.get(&url, None::<&()>).await?;
    Ok(map_raw_commits(commits))
}

async fn fetch_public_commits(
    owner: &str,
    repo: &str,
) -> Result<Vec<ActivityEntry>, anyhow::Error> {
    let http = reqwest::Client::builder()
        .user_agent("repogee-server")
        .build()?;
    let url = format!(
        "https://api.github.com/repos/{}/{}/commits?per_page=20",
        owner, repo
    );
    let resp = http
        .get(&url)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await?;
    if !resp.status().is_success() {
        return Ok(Vec::new());
    }
    let commits: Vec<RawGitHubCommit> = resp.json().await?;
    Ok(map_raw_commits(commits))
}

async fn is_installation_repo_public(client: &octocrab::Octocrab, owner: &str, repo: &str) -> bool {
    match client.repos(owner, repo).get().await {
        Ok(meta) => !meta.private.unwrap_or(true),
        Err(_) => false,
    }
}

pub async fn public_leaderboard_handler(
    State(state): State<AppState>,
    Path((owner, repo)): Path<(String, String)>,
) -> Result<impl IntoResponse, (StatusCode, String)> {
    let slug = format!("{}/{}", owner, repo);
    let Some((valid_owner, valid_repo)) = validate_repo_slug(&slug) else {
        return Err((
            StatusCode::BAD_REQUEST,
            "Invalid repository format".to_string(),
        ));
    };

    if let Ok(installation) = state
        .app_client
        .apps()
        .get_repository_installation(valid_owner, valid_repo)
        .await
        && let Ok(client) = state.app_client.installation(installation.id)
    {
        if !is_installation_repo_public(&client, valid_owner, valid_repo).await {
            return Err((
                StatusCode::NOT_FOUND,
                "Public repository not found".to_string(),
            ));
        }
        let cfg = crate::config::fetch_repo_config(&client, valid_owner, valid_repo).await;
        if let Ok((content, Some(_))) = crate::github::state::fetch_score_file_at(
            &client,
            valid_owner,
            valid_repo,
            &cfg.score_path,
        )
        .await
        {
            let mut stats = crate::github::parser::parse_score_file(&content);
            stats.sort_by_key(|u| std::cmp::Reverse(u.xp));
            return Ok(Json(stats));
        }
    }

    let stats = fetch_public_raw_leaderboard(valid_owner, valid_repo)
        .await
        .unwrap_or_default();
    Ok(Json(stats))
}

pub async fn public_activity_handler(
    State(state): State<AppState>,
    Path((owner, repo)): Path<(String, String)>,
) -> Result<impl IntoResponse, (StatusCode, String)> {
    let slug = format!("{}/{}", owner, repo);
    let Some((valid_owner, valid_repo)) = validate_repo_slug(&slug) else {
        return Err((
            StatusCode::BAD_REQUEST,
            "Invalid repository format".to_string(),
        ));
    };

    if let Ok(installation) = state
        .app_client
        .apps()
        .get_repository_installation(valid_owner, valid_repo)
        .await
        && let Ok(client) = state.app_client.installation(installation.id)
    {
        if !is_installation_repo_public(&client, valid_owner, valid_repo).await {
            return Err((
                StatusCode::NOT_FOUND,
                "Public repository not found".to_string(),
            ));
        }
        if let Ok(entries) = fetch_commits_via_octocrab(&client, valid_owner, valid_repo).await {
            return Ok(Json(entries));
        }
    }

    let entries = fetch_public_commits(valid_owner, valid_repo)
        .await
        .unwrap_or_default();
    Ok(Json(entries))
}

pub async fn authenticated_activity_handler(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<ActivityQuery>,
) -> Result<impl IntoResponse, (StatusCode, String)> {
    let token = crate::extract_caller_token(&state, &headers).ok_or_else(|| {
        (
            StatusCode::UNAUTHORIZED,
            "Authentication required".to_string(),
        )
    })?;

    let Some((owner, repo)) = validate_repo_slug(&query.repo) else {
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

    if let Ok(entries) = fetch_commits_via_octocrab(&octo, owner, repo).await {
        return Ok(Json(entries));
    }

    let caller_can_read = octo.repos(owner, repo).get().await.is_ok();
    if caller_can_read
        && let Ok(installation) = state
            .app_client
            .apps()
            .get_repository_installation(owner, repo)
            .await
        && let Ok(client) = state.app_client.installation(installation.id)
        && let Ok(entries) = fetch_commits_via_octocrab(&client, owner, repo).await
    {
        return Ok(Json(entries));
    }

    Ok(Json(Vec::<ActivityEntry>::new()))
}

#[derive(serde::Deserialize)]
struct PaginatedUserRepo {
    id: u64,
    name: String,
    full_name: String,
    description: Option<String>,
    private: bool,
    archived: Option<bool>,
    permissions: Option<RepoPermissions>,
}

#[derive(serde::Deserialize)]
struct RepoPermissions {
    admin: Option<bool>,
    push: Option<bool>,
}

#[derive(serde::Deserialize)]
struct UserInstallationsResponse {
    installations: Vec<serde_json::Value>,
}

#[derive(serde::Deserialize)]
struct InstallationReposResponse {
    repositories: Vec<serde_json::Value>,
}

pub async fn fetch_accessible_repos(
    state: &AppState,
    octo: &octocrab::Octocrab,
) -> Result<Vec<crate::GithubRepoInfo>, anyhow::Error> {
    let mut raw_repos: Vec<PaginatedUserRepo> = Vec::new();
    for page_num in 1..=5 {
        let url = format!(
            "/user/repos?affiliation=owner,collaborator,organization_member&sort=updated&per_page=100&page={}",
            page_num
        );
        let page: Vec<PaginatedUserRepo> = octo.get(&url, None::<&()>).await?;
        let fetched = page.len();
        raw_repos.extend(page);
        if fetched < 100 {
            break;
        }
    }

    let mut installed_repos = std::collections::HashSet::new();
    let mut installations_endpoint_ok = false;
    if let Ok(inst_res) = octo
        .get::<UserInstallationsResponse, _, _>("/user/installations?per_page=100", None::<&()>)
        .await
    {
        installations_endpoint_ok = true;
        for inst in inst_res.installations {
            if let Some(inst_id) = inst.get("id").and_then(|id| id.as_u64()) {
                for page_num in 1..=5 {
                    let url = format!(
                        "/user/installations/{}/repositories?per_page=100&page={}",
                        inst_id, page_num
                    );
                    match octo
                        .get::<InstallationReposResponse, _, _>(&url, None::<&()>)
                        .await
                    {
                        Ok(repos_res) => {
                            let count = repos_res.repositories.len();
                            for r in repos_res.repositories {
                                if let Some(r_id) = r.get("id").and_then(|id| id.as_u64()) {
                                    installed_repos.insert(r_id);
                                }
                            }
                            if count < 100 {
                                break;
                            }
                        }
                        Err(_) => break,
                    }
                }
            }
        }
    }

    let semaphore = Arc::new(Semaphore::new(8));
    let mut join_set = tokio::task::JoinSet::new();

    for repo in raw_repos {
        if repo.archived.unwrap_or(false) {
            continue;
        }
        let can_manage = repo
            .permissions
            .as_ref()
            .map(|p| p.admin.unwrap_or(false) || p.push.unwrap_or(false))
            .unwrap_or(true);
        if !can_manage {
            continue;
        }

        let mut installed = installed_repos.contains(&repo.id);
        let octo = octo.clone();
        let app_client = state.app_client.clone();
        let permit_sem = semaphore.clone();

        join_set.spawn(async move {
            let _permit = permit_sem.acquire_owned().await.ok();
            let mut onboarded = false;
            let mut contributors_count = None;

            if let Some((owner, r_name)) = validate_repo_slug(&repo.full_name) {
                let mut reader = octo.clone();
                if (installed || !installations_endpoint_ok)
                    && let Ok(inst) = app_client
                        .apps()
                        .get_repository_installation(owner, r_name)
                        .await
                {
                    installed = true;
                    if let Ok(inst_client) = app_client.installation(inst.id) {
                        reader = inst_client;
                    }
                }

                let cfg = crate::config::fetch_repo_config(&reader, owner, r_name).await;
                if let Ok((content, Some(_))) = crate::github::state::fetch_score_file_at(
                    &reader,
                    owner,
                    r_name,
                    &cfg.score_path,
                )
                .await
                {
                    onboarded = true;
                    let stats = crate::github::parser::parse_score_file(&content);
                    contributors_count = Some(stats.len() as u32);
                }

                if !onboarded
                    && let Ok(contrib_page) =
                        reader.repos(owner, r_name).list_contributors().send().await
                {
                    contributors_count = Some(contrib_page.items.len() as u32);
                }
            }

            crate::GithubRepoInfo {
                id: repo.id,
                name: repo.name,
                full_name: repo.full_name,
                description: repo.description,
                private: repo.private,
                onboarded,
                installed,
                contributors_count,
            }
        });
    }

    let mut repos = Vec::new();
    while let Some(res) = join_set.join_next().await {
        if let Ok(info) = res {
            repos.push(info);
        }
    }
    repos.sort_by(|a, b| {
        b.onboarded
            .cmp(&a.onboarded)
            .then_with(|| b.installed.cmp(&a.installed))
            .then_with(|| a.full_name.cmp(&b.full_name))
    });
    Ok(repos)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_raw_github_commits_taking_first_line_and_login_fallback() {
        let raw = vec![
            RawGitHubCommit {
                sha: Some("abc123".to_string()),
                commit: Some(RawCommitDetails {
                    message: Some("feat: add live badges\n\nDetailed body".to_string()),
                    author: Some(RawCommitAuthor {
                        name: Some("Alice Dev".to_string()),
                        date: Some("2026-05-01T14:30:00Z".to_string()),
                    }),
                }),
                author: Some(RawCommitUser {
                    login: Some("alice".to_string()),
                }),
            },
            RawGitHubCommit {
                sha: None,
                commit: Some(RawCommitDetails {
                    message: Some("fix: fallback author".to_string()),
                    author: Some(RawCommitAuthor {
                        name: Some("Linus".to_string()),
                        date: Some("2026-05-02T09:15:00Z".to_string()),
                    }),
                }),
                author: None,
            },
        ];

        let mapped = map_raw_commits(raw);
        assert_eq!(mapped.len(), 2);
        assert_eq!(mapped[0].id, "abc123");
        assert_eq!(mapped[0].title, "feat: add live badges");
        assert_eq!(mapped[0].contributor, "alice");
        assert_eq!(mapped[1].id, "1");
        assert_eq!(mapped[1].contributor, "Linus");
    }
}
