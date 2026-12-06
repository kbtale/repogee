use crate::engine::calculator::calculate_level;
use crate::engine::classes::FuturisticClass;
use crate::github::parser::{UserStats, get_default_score_file};
use chrono::{DateTime, Utc};
use octocrab::Octocrab;
use tracing::info;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StatUpdateResult {
    pub old_level: u32,
    pub new_level: u32,
    pub total_xp: u32,
    pub class: FuturisticClass,
    pub subclass: String,
}

impl StatUpdateResult {
    pub fn leveled_up(&self) -> bool {
        self.new_level > self.old_level
    }

    pub fn class_label(&self) -> String {
        format!("{}: {}", self.class.as_str(), self.subclass)
    }
}

fn should_update_class_profile(
    existing_class: FuturisticClass,
    existing_subclass: &str,
    incoming_class: FuturisticClass,
) -> bool {
    let is_generic_existing = existing_subclass.eq_ignore_ascii_case("General Developer");
    if is_generic_existing || existing_class.is_utility_class() {
        return true;
    }
    !incoming_class.is_utility_class()
}

pub fn update_user_stats(
    stats: &mut Vec<UserStats>,
    username: &str,
    xp_to_add: u32,
    new_class_profile: Option<(FuturisticClass, String)>,
    last_active_time: DateTime<Utc>,
) -> StatUpdateResult {
    let normalized = username.trim().trim_start_matches('@').to_string();

    let mut result = None;
    for user in stats.iter_mut() {
        if user.username.eq_ignore_ascii_case(&normalized) {
            let old_level = user.level;
            user.xp += xp_to_add;
            user.level = calculate_level(user.xp);
            user.last_active = Some(last_active_time);
            if let Some((class, subclass)) = new_class_profile.clone()
                && should_update_class_profile(user.class, &user.subclass, class)
            {
                user.class = class;
                user.subclass = subclass;
            }
            result = Some(StatUpdateResult {
                old_level,
                new_level: user.level,
                total_xp: user.xp,
                class: user.class,
                subclass: user.subclass.clone(),
            });
            break;
        }
    }

    let final_result = match result {
        Some(res) => res,
        None => {
            let (class, subclass) = match new_class_profile {
                Some((class, subclass)) => (class, subclass),
                None => (
                    FuturisticClass::BackendDeveloper,
                    "General Developer".to_string(),
                ),
            };
            let level = calculate_level(xp_to_add);
            stats.push(UserStats {
                username: normalized,
                class,
                subclass: subclass.clone(),
                level,
                xp: xp_to_add,
                last_active: Some(last_active_time),
            });
            StatUpdateResult {
                old_level: 0,
                new_level: level,
                total_xp: xp_to_add,
                class,
                subclass,
            }
        }
    };

    stats.sort_by_key(|a| std::cmp::Reverse(a.xp));
    final_result
}

pub async fn fetch_score_file(
    client: &Octocrab,
    owner: &str,
    repo: &str,
) -> Result<(String, Option<String>), anyhow::Error> {
    fetch_score_file_at(client, owner, repo, "SCORE.md").await
}

pub async fn fetch_score_file_at(
    client: &Octocrab,
    owner: &str,
    repo: &str,
    score_path: &str,
) -> Result<(String, Option<String>), anyhow::Error> {
    info!("Fetching {} for {}/{}", score_path, owner, repo);

    let content_result = client
        .repos(owner, repo)
        .get_content()
        .path(score_path)
        .send()
        .await;

    match content_result {
        Ok(content_items) => {
            if let Some(file_content) = content_items.items.first() {
                let decoded = file_content.decoded_content().ok_or_else(|| {
                    anyhow::anyhow!("Failed to decode base64 content of {}", score_path)
                })?;
                Ok((decoded, Some(file_content.sha.clone())))
            } else {
                Err(anyhow::anyhow!(
                    "{} returned an empty list of items",
                    score_path
                ))
            }
        }
        Err(octocrab::Error::GitHub { source, .. }) if source.status_code.as_u16() == 404 => {
            info!(
                "{} not found in {}/{} - initializing new file",
                score_path, owner, repo
            );
            Ok((get_default_score_file(), None))
        }
        Err(e) => Err(e.into()),
    }
}

pub async fn commit_score_file_at(
    client: &Octocrab,
    owner: &str,
    repo: &str,
    score_path: &str,
    content: &str,
    sha: Option<&str>,
) -> Result<(), anyhow::Error> {
    info!("Committing {} to {}/{}", score_path, owner, repo);
    let commit_message = "chore: update repogee leaderboard [skip ci]";

    if let Some(sha_str) = sha {
        client
            .repos(owner, repo)
            .update_file(score_path, commit_message, content, sha_str.to_string())
            .send()
            .await?;
    } else {
        client
            .repos(owner, repo)
            .create_file(score_path, commit_message, content)
            .send()
            .await?;
    }

    info!(
        "Successfully committed {} to {}/{}",
        score_path, owner, repo
    );
    Ok(())
}

pub async fn update_leaderboard_with_retry_at<F>(
    client: &Octocrab,
    owner: &str,
    repo: &str,
    score_path: &str,
    username: &str,
    mut update_fn: F,
) -> Result<Option<StatUpdateResult>, anyhow::Error>
where
    F: FnMut(&[UserStats]) -> (u32, Option<(FuturisticClass, String)>),
{
    let mut attempts = 0;
    let max_attempts = 5;

    loop {
        attempts += 1;
        info!(
            "Attempt {} of {} to update {} for user @{}",
            attempts, max_attempts, score_path, username
        );

        let (score_content, sha) = fetch_score_file_at(client, owner, repo, score_path).await?;
        let mut stats = crate::github::parser::parse_score_file(&score_content);

        let (xp_to_add, new_class) = update_fn(&stats);

        if xp_to_add == 0 && new_class.is_none() {
            info!(
                "No XP earned and no class updates for @{} from this event",
                username
            );
            return Ok(None);
        }

        let now = Utc::now();
        let update_result = update_user_stats(&mut stats, username, xp_to_add, new_class, now);

        let new_score_content = crate::github::parser::generate_score_file(&stats);

        if new_score_content == score_content {
            info!("No changes to {}, skipping commit", score_path);
            return Ok(None);
        }

        match commit_score_file_at(
            client,
            owner,
            repo,
            score_path,
            &new_score_content,
            sha.as_deref(),
        )
        .await
        {
            Ok(_) => {
                info!(
                    "Successfully committed {} after {} attempts",
                    score_path, attempts
                );
                return Ok(Some(update_result));
            }
            Err(e) => {
                if attempts >= max_attempts {
                    tracing::error!(
                        "Failed to commit {} after {} attempts: {:?}",
                        score_path,
                        attempts,
                        e
                    );
                    return Err(e);
                }

                let is_transient = if let Some(octocrab::Error::GitHub { source, .. }) =
                    e.downcast_ref::<octocrab::Error>()
                {
                    let status = source.status_code.as_u16();
                    status == 409 || status == 422 || (500..600).contains(&status)
                } else {
                    false
                };

                if is_transient {
                    let delay_ms = 100 * (1 << attempts)
                        + (Utc::now().timestamp_nanos_opt().unwrap_or(0) as u64 % 100);
                    tracing::warn!(
                        "Transient error/conflict updating {}: {:?}. Retrying in {}ms...",
                        score_path,
                        e,
                        delay_ms
                    );
                    tokio::time::sleep(std::time::Duration::from_millis(delay_ms)).await;
                } else {
                    return Err(e);
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preserves_coding_class_against_single_readme_edit() {
        let mut stats = vec![UserStats {
            username: "alice".to_string(),
            class: FuturisticClass::SystemsEngineer,
            subclass: "Rust Vanguard".to_string(),
            level: 4,
            xp: 350,
            last_active: None,
        }];

        let res = update_user_stats(
            &mut stats,
            "alice",
            60,
            Some((FuturisticClass::Chronicler, "Markdown Scribe".to_string())),
            Utc::now(),
        );

        assert_eq!(stats[0].class, FuturisticClass::SystemsEngineer);
        assert_eq!(stats[0].subclass, "Rust Vanguard");
        assert_eq!(res.old_level, 4);
        assert_eq!(res.new_level, 5);
        assert!(res.leveled_up());
    }

    #[test]
    fn upgrades_generic_developer_class_on_first_real_contribution() {
        let mut stats = vec![UserStats {
            username: "bob".to_string(),
            class: FuturisticClass::BackendDeveloper,
            subclass: "General Developer".to_string(),
            level: 1,
            xp: 20,
            last_active: None,
        }];

        update_user_stats(
            &mut stats,
            "bob",
            50,
            Some((FuturisticClass::Chronicler, "Markdown Scribe".to_string())),
            Utc::now(),
        );

        assert_eq!(stats[0].class, FuturisticClass::Chronicler);
        assert_eq!(stats[0].subclass, "Markdown Scribe");
    }
}
