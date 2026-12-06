use crate::config::RepogeeConfig;
use crate::engine::constants::*;
use crate::engine::utils::clean_title;
use crate::types::{
    ChangedFile, IssueCommentEvent, IssuesEvent, PullRequestEvent, PullRequestReviewEvent,
    PushEvent,
};
use chrono::{DateTime, Utc};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum StreakTier {
    None,
    Tier1,
    Tier2,
}

impl StreakTier {
    pub fn multiplier(&self) -> f64 {
        match self {
            StreakTier::None => 0.0,
            StreakTier::Tier1 => STREAK_TIER_1_MULTIPLIER,
            StreakTier::Tier2 => STREAK_TIER_2_MULTIPLIER,
        }
    }
}

pub fn calculate_streak_tier(last_active: Option<DateTime<Utc>>) -> StreakTier {
    let Some(last_active) = last_active else {
        return StreakTier::None;
    };

    let elapsed = Utc::now() - last_active;
    if elapsed.num_seconds() < 0 {
        return StreakTier::None;
    }

    let hours = elapsed.num_hours();
    if hours < STREAK_TIER_1_HOURS {
        StreakTier::Tier1
    } else if hours < STREAK_TIER_2_HOURS {
        StreakTier::Tier2
    } else {
        StreakTier::None
    }
}

fn apply_streak_multiplier(base_xp: u32, streak: StreakTier) -> u32 {
    if base_xp == 0 || streak == StreakTier::None {
        return base_xp;
    }
    base_xp + ((base_xp as f64) * streak.multiplier()).round() as u32
}

pub fn apply_xp_multiplier(xp: u32, multiplier: f64) -> u32 {
    if xp == 0 {
        return 0;
    }
    ((xp as f64) * multiplier).round().max(1.0) as u32
}

pub fn calculate_level(total_xp: u32) -> u32 {
    if total_xp == 0 {
        return 0;
    }
    ((total_xp as f64).sqrt() * 0.25).floor() as u32
}

fn is_source_file(filename: &str) -> bool {
    let lower = filename.to_lowercase();
    let ext = lower.split('.').next_back().unwrap_or("");

    matches!(
        ext,
        "rs" | "py"
            | "go"
            | "java"
            | "js"
            | "ts"
            | "html"
            | "css"
            | "sh"
            | "bash"
            | "zsh"
            | "php"
            | "c"
            | "cpp"
            | "h"
            | "hpp"
            | "cs"
            | "swift"
            | "kt"
            | "sql"
            | "db"
            | "sqlite"
            | "prisma"
            | "graphql"
            | "proto"
            | "jsx"
            | "tsx"
            | "vue"
            | "svelte"
            | "rb"
            | "lua"
            | "pl"
            | "r"
            | "dart"
            | "scala"
            | "zig"
            | "ex"
            | "exs"
    )
}

fn is_documentation_file(filename: &str) -> bool {
    let lower = filename.to_lowercase();
    let ext = lower.split('.').next_back().unwrap_or("");
    matches!(
        ext,
        "md" | "markdown" | "mdx" | "txt" | "rst" | "tex" | "adoc"
    )
}

fn is_doc_config_file(filename: &str) -> bool {
    if is_documentation_file(filename) {
        return true;
    }
    let lower = filename.to_lowercase();
    let ext = lower.split('.').next_back().unwrap_or("");
    matches!(ext, "json" | "yaml" | "yml" | "toml" | "xml")
}

fn is_added_status(status: &str) -> bool {
    status.eq_ignore_ascii_case("added")
}

#[cfg(test)]
pub fn calculate_pr_xp(
    event: &PullRequestEvent,
    changed_files: &[ChangedFile],
    pr_body: &str,
    pr_title: &str,
    streak: StreakTier,
) -> u32 {
    calculate_pr_xp_with_config(
        event,
        changed_files,
        pr_body,
        pr_title,
        streak,
        &RepogeeConfig::default(),
    )
}

pub fn calculate_pr_xp_with_config(
    event: &PullRequestEvent,
    changed_files: &[ChangedFile],
    pr_body: &str,
    pr_title: &str,
    streak: StreakTier,
    config: &RepogeeConfig,
) -> u32 {
    let mut base_xp = 0;

    if event.action == "opened" {
        base_xp += config.open_pr_xp();
    } else if event.action == "assigned" {
        base_xp += XP_TASK_ASSIGNED;
    } else if event.action == "review_requested" {
        base_xp += XP_REVIEW_REQUESTED;
    } else if event.action == "closed" && event.pull_request.merged.unwrap_or(false) {
        base_xp += config.merge_pr_xp();

        let additions = event.pull_request.additions.unwrap_or(0);
        let deletions = event.pull_request.deletions.unwrap_or(0);
        let total_lines = additions + deletions;

        if total_lines > 500 {
            base_xp += BONUS_COLOSSAL_CONTRIBUTION;
        } else if total_lines > 150 {
            base_xp += BONUS_HEAVY_LIFTER;
        } else if total_lines <= 3 && total_lines > 0 {
            base_xp += BONUS_PRECISION_STRIKE;
        }

        if deletions > additions {
            base_xp += BONUS_CLEAN_SLATE;
        }

        let has_source = changed_files.iter().any(|f| is_source_file(&f.filename));
        let has_doc = changed_files
            .iter()
            .any(|f| is_doc_config_file(&f.filename));
        if has_source && has_doc {
            base_xp += BONUS_PROTOCOL;
        }

        let has_new_files = changed_files.iter().any(|f| is_added_status(&f.status));
        if has_new_files {
            base_xp += BONUS_ARCHITECT;
        }

        let lower_title = clean_title(pr_title);
        let lower_body = clean_title(pr_body);
        if lower_title.contains("conflict")
            || lower_body.contains("conflict")
            || lower_title.contains("merge branch")
        {
            base_xp += XP_RESOLVE_MERGE_CONFLICT;
        }

        if lower_body.contains("fixes #")
            || lower_body.contains("closes #")
            || lower_body.contains("resolves #")
            || lower_body.contains("fixes gh-")
        {
            base_xp += XP_LINK_ISSUE_TO_PR;
        }

        let refactor_wizard = changed_files.len() > 5 && !has_new_files;
        if refactor_wizard {
            base_xp += BONUS_REFACTORING_WIZARD;
        }

        let doc_evangelist = !changed_files.is_empty()
            && changed_files
                .iter()
                .all(|f| is_documentation_file(&f.filename));
        if doc_evangelist {
            base_xp += BONUS_DOC_EVANGELIST;
        }

        let quick_merger = match (
            &event.pull_request.created_at,
            &event.pull_request.merged_at,
        ) {
            (Some(c), Some(m)) => {
                if let (Ok(c_dt), Ok(m_dt)) = (
                    DateTime::parse_from_rfc3339(c),
                    DateTime::parse_from_rfc3339(m),
                ) {
                    let minutes = (m_dt - c_dt).num_minutes();
                    (0..120).contains(&minutes)
                } else {
                    false
                }
            }
            _ => false,
        };
        if quick_merger {
            base_xp += BONUS_QUICK_MERGER;
        }
    }

    let with_streak = apply_streak_multiplier(base_xp, streak);
    apply_xp_multiplier(with_streak, config.effective_multiplier())
}

#[cfg(test)]
pub fn calculate_issue_xp(event: &IssuesEvent, streak: StreakTier) -> u32 {
    calculate_issue_xp_with_config(event, streak, &RepogeeConfig::default())
}

pub fn calculate_issue_xp_with_config(
    event: &IssuesEvent,
    streak: StreakTier,
    config: &RepogeeConfig,
) -> u32 {
    let mut base_xp = 0;

    if event.action == "opened" {
        let body_len = event.issue.body.as_deref().unwrap_or("").trim().len();
        if body_len > 500 {
            base_xp += BONUS_EPIC_ISSUE;
        } else if body_len >= 100 {
            base_xp += config.open_detailed_issue_xp();
        } else {
            base_xp += config.open_issue_xp();
        }
    } else if event.action == "assigned" {
        base_xp += XP_TASK_ASSIGNED;
    } else if event.action == "closed" && event.issue.state_reason.as_deref() == Some("completed") {
        base_xp += config.close_issue_xp();

        let has_bug_label = event
            .issue
            .labels
            .iter()
            .any(|l| l.name.eq_ignore_ascii_case("bug"));
        if has_bug_label {
            base_xp += BONUS_SQUASHER;
        }
    }

    let with_streak = apply_streak_multiplier(base_xp, streak);
    apply_xp_multiplier(with_streak, config.effective_multiplier())
}

pub fn calculate_review_xp_with_config(
    event: &PullRequestReviewEvent,
    streak: StreakTier,
    config: &RepogeeConfig,
) -> u32 {
    let mut base_xp = 0;
    if event.action == "submitted" {
        if event.review.state.eq_ignore_ascii_case("approved") {
            base_xp += config.approved_review_xp();
        } else if event.review.state.eq_ignore_ascii_case("changes_requested") {
            let body_len = event.review.body.as_deref().unwrap_or("").trim().len();
            if body_len > 150 {
                base_xp += BONUS_THOROUGH_MENTOR;
            }
        }
    }
    let with_streak = apply_streak_multiplier(base_xp, streak);
    apply_xp_multiplier(with_streak, config.effective_multiplier())
}

pub fn calculate_comment_xp_with_config(
    event: &IssueCommentEvent,
    streak: StreakTier,
    config: &RepogeeConfig,
) -> u32 {
    let base_xp = if event.action == "created" {
        config.comment_xp()
    } else {
        0
    };
    let with_streak = apply_streak_multiplier(base_xp, streak);
    apply_xp_multiplier(with_streak, config.effective_multiplier())
}

pub fn calculate_wiki_xp_with_config(config: &RepogeeConfig) -> u32 {
    apply_xp_multiplier(config.wiki_xp(), config.effective_multiplier())
}

pub fn calculate_release_xp_with_config(action: &str, config: &RepogeeConfig) -> u32 {
    if action == "published" {
        apply_xp_multiplier(config.release_xp(), config.effective_multiplier())
    } else {
        0
    }
}

pub fn calculate_discussion_xp(action: &str) -> u32 {
    if action == "created" {
        XP_START_DISCUSSION
    } else if action == "answered" {
        XP_ANSWER_DISCUSSION
    } else {
        0
    }
}

pub fn calculate_discussion_comment_xp(action: &str) -> u32 {
    if action == "created" {
        XP_COMMENT_DISCUSSION
    } else {
        0
    }
}

pub fn calculate_inline_comment_xp(action: &str) -> u32 {
    if action == "created" {
        XP_INLINE_REVIEW_COMMENT
    } else {
        0
    }
}

pub fn calculate_commit_comment_xp(action: &str) -> u32 {
    if action == "created" {
        XP_COMMIT_COMMENT
    } else {
        0
    }
}

#[cfg(test)]
pub fn calculate_push_xp(event: &PushEvent) -> u32 {
    calculate_push_xp_with_config(event, &RepogeeConfig::default())
}

pub fn calculate_push_xp_with_config(event: &PushEvent, config: &RepogeeConfig) -> u32 {
    let mut base_xp = 0;
    let is_default_branch = event
        .repository
        .default_branch
        .as_deref()
        .filter(|b| !b.is_empty())
        .is_some_and(|branch| event.ref_field == format!("refs/heads/{}", branch));
    if is_default_branch
        || event.ref_field == "refs/heads/main"
        || event.ref_field == "refs/heads/master"
    {
        base_xp += config.xp.push_main.unwrap_or(BONUS_DIRECT_COMMIT);
    }
    if event.commits.len() >= 5 {
        base_xp += BONUS_BATCH_COMMIT;
    }
    apply_xp_multiplier(base_xp, config.effective_multiplier())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::XpOverrides;
    use crate::types::{
        CommitAuthor, Issue, IssuesEvent, PullRequest, PullRequestEvent, PushCommit, PushEvent,
        Repository, User,
    };

    fn sample_user() -> User {
        User {
            login: "user1".to_string(),
        }
    }

    fn sample_repo() -> Repository {
        Repository {
            name: "repo1".to_string(),
            owner: sample_user(),
            full_name: "user1/repo1".to_string(),
            default_branch: None,
        }
    }

    mod calculate_level {
        use super::*;

        #[test]
        fn returns_zero_when_xp_is_zero() {
            assert_eq!(calculate_level(0), 0);
        }

        #[test]
        fn returns_five_when_xp_is_four_hundred() {
            assert_eq!(calculate_level(400), 5);
        }

        #[test]
        fn returns_ten_when_xp_is_sixteen_hundred() {
            assert_eq!(calculate_level(1600), 10);
        }
    }

    mod calculate_push_xp {
        use super::*;

        #[test]
        fn returns_zero_for_non_main_branch_single_commit() {
            let commit = PushCommit {
                id: "123".to_string(),
                message: "feat: something".to_string(),
                author: CommitAuthor {
                    name: "User One".to_string(),
                    username: Some("user1".to_string()),
                },
                added: vec![],
                removed: vec![],
                modified: vec![],
            };
            let event = PushEvent {
                ref_field: "refs/heads/feature".to_string(),
                forced: false,
                commits: vec![commit],
                repository: sample_repo(),
                sender: sample_user(),
                installation: None,
            };
            assert_eq!(calculate_push_xp(&event), 0);
        }

        #[test]
        fn adds_direct_commit_bonus_when_pushed_to_main() {
            let commit = PushCommit {
                id: "123".to_string(),
                message: "feat: something".to_string(),
                author: CommitAuthor {
                    name: "User One".to_string(),
                    username: Some("user1".to_string()),
                },
                added: vec![],
                removed: vec![],
                modified: vec![],
            };
            let event = PushEvent {
                ref_field: "refs/heads/main".to_string(),
                forced: false,
                commits: vec![commit],
                repository: sample_repo(),
                sender: sample_user(),
                installation: None,
            };
            assert_eq!(calculate_push_xp(&event), BONUS_DIRECT_COMMIT);
        }

        #[test]
        fn adds_batch_commit_bonus_when_five_commits_pushed() {
            let commits = (0..5)
                .map(|i| PushCommit {
                    id: i.to_string(),
                    message: "feat: something".to_string(),
                    author: CommitAuthor {
                        name: "User One".to_string(),
                        username: Some("user1".to_string()),
                    },
                    added: vec![],
                    removed: vec![],
                    modified: vec![],
                })
                .collect();
            let event = PushEvent {
                ref_field: "refs/heads/feature".to_string(),
                forced: false,
                commits,
                repository: sample_repo(),
                sender: sample_user(),
                installation: None,
            };
            assert_eq!(calculate_push_xp(&event), BONUS_BATCH_COMMIT);
        }

        #[test]
        fn adds_direct_commit_bonus_for_custom_default_branch() {
            let mut repo = sample_repo();
            repo.default_branch = Some("develop".to_string());
            let commit = PushCommit {
                id: "123".to_string(),
                message: "feat: ship on develop".to_string(),
                author: CommitAuthor {
                    name: "User One".to_string(),
                    username: Some("user1".to_string()),
                },
                added: vec![],
                removed: vec![],
                modified: vec![],
            };
            let event = PushEvent {
                ref_field: "refs/heads/develop".to_string(),
                forced: false,
                commits: vec![commit],
                repository: repo,
                sender: sample_user(),
                installation: None,
            };
            assert_eq!(calculate_push_xp(&event), BONUS_DIRECT_COMMIT);
        }
    }

    mod calculate_issue_xp {
        use super::*;

        #[test]
        fn returns_zero_for_unsupported_action() {
            let issue = Issue {
                number: 1,
                user: sample_user(),
                labels: vec![],
                state_reason: None,
                body: None,
            };
            let event = IssuesEvent {
                action: "labeled".to_string(),
                issue,
                repository: sample_repo(),
                sender: sample_user(),
                assignee: None,
                installation: None,
            };
            assert_eq!(calculate_issue_xp(&event, StreakTier::None), 0);
        }

        #[test]
        fn returns_standard_ten_points_for_short_opened_issue() {
            let issue = Issue {
                number: 1,
                user: sample_user(),
                labels: vec![],
                state_reason: None,
                body: Some("very short body".to_string()),
            };
            let event = IssuesEvent {
                action: "opened".to_string(),
                issue,
                repository: sample_repo(),
                sender: sample_user(),
                assignee: None,
                installation: None,
            };
            assert_eq!(calculate_issue_xp(&event, StreakTier::None), XP_OPEN_ISSUE);
        }

        #[test]
        fn returns_additional_points_for_detailed_opened_issue() {
            let issue = Issue {
                number: 1,
                user: sample_user(),
                labels: vec![],
                state_reason: None,
                body: Some("a".repeat(120)),
            };
            let event = IssuesEvent {
                action: "opened".to_string(),
                issue,
                repository: sample_repo(),
                sender: sample_user(),
                assignee: None,
                installation: None,
            };
            let detailed_xp = calculate_issue_xp(&event, StreakTier::None);
            assert_eq!(detailed_xp, XP_OPEN_DETAILED_ISSUE);
            assert!(detailed_xp > XP_OPEN_ISSUE);
        }
    }

    mod calculate_pr_xp {
        use super::*;

        #[test]
        fn returns_basic_xp_for_opened_pr() {
            let pr = PullRequest {
                number: 1,
                title: Some("feat: implementation".to_string()),
                body: Some("detailed description".to_string()),
                merged: Some(false),
                additions: Some(10),
                deletions: Some(5),
                user: sample_user(),
                labels: vec![],
                created_at: None,
                merged_at: None,
            };
            let event = PullRequestEvent {
                action: "opened".to_string(),
                pull_request: pr,
                repository: sample_repo(),
                sender: sample_user(),
                assignee: None,
                requested_reviewer: None,
                installation: None,
            };
            let files = vec![];
            assert_eq!(
                calculate_pr_xp(&event, &files, "", "", StreakTier::None),
                XP_OPEN_PR
            );
        }

        #[test]
        fn applies_higher_streak_multiplier_for_tier1_than_tier2() {
            let pr = PullRequest {
                number: 1,
                title: Some("feat: implementation".to_string()),
                body: Some("detailed description".to_string()),
                merged: Some(true),
                additions: Some(10),
                deletions: Some(5),
                user: sample_user(),
                labels: vec![],
                created_at: None,
                merged_at: None,
            };
            let event = PullRequestEvent {
                action: "closed".to_string(),
                pull_request: pr,
                repository: sample_repo(),
                sender: sample_user(),
                assignee: None,
                requested_reviewer: None,
                installation: None,
            };
            let tier1 = calculate_pr_xp(&event, &[], "", "", StreakTier::Tier1);
            let tier2 = calculate_pr_xp(&event, &[], "", "", StreakTier::Tier2);
            let none = calculate_pr_xp(&event, &[], "", "", StreakTier::None);
            assert!(tier1 > tier2);
            assert!(tier2 > none);
        }

        #[test]
        fn recognizes_pascal_case_added_status_for_architect_and_not_refactoring_wizard() {
            let pr = PullRequest {
                number: 2,
                title: Some("feat: new modules".to_string()),
                body: None,
                merged: Some(true),
                additions: Some(40),
                deletions: Some(0),
                user: sample_user(),
                labels: vec![],
                created_at: None,
                merged_at: None,
            };
            let event = PullRequestEvent {
                action: "closed".to_string(),
                pull_request: pr,
                repository: sample_repo(),
                sender: sample_user(),
                assignee: None,
                requested_reviewer: None,
                installation: None,
            };
            let files: Vec<ChangedFile> = (0..6)
                .map(|i| ChangedFile {
                    filename: format!("src/mod_{}.rs", i),
                    status: "Added".to_string(),
                })
                .collect();
            let xp = calculate_pr_xp(&event, &files, "", "", StreakTier::None);
            assert_eq!(xp, XP_MERGE_PR + BONUS_ARCHITECT);
        }

        #[test]
        fn colossal_contribution_does_not_stack_heavy_lifter() {
            let pr = PullRequest {
                number: 3,
                title: Some("feat: big change".to_string()),
                body: None,
                merged: Some(true),
                additions: Some(600),
                deletions: Some(10),
                user: sample_user(),
                labels: vec![],
                created_at: None,
                merged_at: None,
            };
            let event = PullRequestEvent {
                action: "closed".to_string(),
                pull_request: pr,
                repository: sample_repo(),
                sender: sample_user(),
                assignee: None,
                requested_reviewer: None,
                installation: None,
            };
            let xp = calculate_pr_xp(&event, &[], "", "", StreakTier::None);
            assert_eq!(xp, XP_MERGE_PR + BONUS_COLOSSAL_CONTRIBUTION);
        }

        #[test]
        fn doc_evangelist_only_applies_to_documentation_files() {
            let pr = PullRequest {
                number: 4,
                title: Some("docs: update".to_string()),
                body: None,
                merged: Some(true),
                additions: Some(20),
                deletions: Some(5),
                user: sample_user(),
                labels: vec![],
                created_at: None,
                merged_at: None,
            };
            let event = PullRequestEvent {
                action: "closed".to_string(),
                pull_request: pr,
                repository: sample_repo(),
                sender: sample_user(),
                assignee: None,
                requested_reviewer: None,
                installation: None,
            };
            let json_only = vec![ChangedFile {
                filename: "package.json".to_string(),
                status: "modified".to_string(),
            }];
            let md_only = vec![ChangedFile {
                filename: "README.md".to_string(),
                status: "modified".to_string(),
            }];
            assert_eq!(
                calculate_pr_xp(&event, &json_only, "", "", StreakTier::None),
                XP_MERGE_PR
            );
            assert_eq!(
                calculate_pr_xp(&event, &md_only, "", "", StreakTier::None),
                XP_MERGE_PR + BONUS_DOC_EVANGELIST
            );
        }

        #[test]
        fn applies_custom_config_weights_and_multiplier() {
            let pr = PullRequest {
                number: 5,
                title: Some("feat: custom".to_string()),
                body: None,
                merged: Some(true),
                additions: Some(20),
                deletions: Some(5),
                user: sample_user(),
                labels: vec![],
                created_at: None,
                merged_at: None,
            };
            let event = PullRequestEvent {
                action: "closed".to_string(),
                pull_request: pr,
                repository: sample_repo(),
                sender: sample_user(),
                assignee: None,
                requested_reviewer: None,
                installation: None,
            };
            let cfg = RepogeeConfig {
                xp_multiplier: 2.0,
                xp: XpOverrides {
                    merge_pr: Some(80),
                    ..XpOverrides::default()
                },
                ..RepogeeConfig::default()
            };
            assert_eq!(
                calculate_pr_xp_with_config(&event, &[], "", "", StreakTier::None, &cfg),
                160
            );
        }
    }
}
