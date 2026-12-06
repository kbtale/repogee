use crate::engine::constants::{
    XP_CLOSE_ISSUE, XP_COMMENT_ACTIVE_ISSUE, XP_MERGE_PR, XP_OPEN_DETAILED_ISSUE, XP_OPEN_ISSUE,
    XP_OPEN_PR, XP_PUBLISH_RELEASE, XP_SUBMIT_APPROVED_REVIEW, XP_WIKI_UPDATE,
};
use crate::engine::utils::format_progress_bar;
use octocrab::Octocrab;
use serde::Deserialize;
use std::path::Path;
use tracing::{info, warn};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TrackingMode {
    #[default]
    Auto,
    App,
    Action,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(default)]
pub struct XpOverrides {
    pub merge_pr: Option<u32>,
    pub open_pr: Option<u32>,
    pub close_issue: Option<u32>,
    pub open_issue: Option<u32>,
    pub open_detailed_issue: Option<u32>,
    pub approved_review: Option<u32>,
    pub comment: Option<u32>,
    pub push_main: Option<u32>,
    pub release: Option<u32>,
    pub wiki: Option<u32>,
}

fn default_score_path() -> String {
    "SCORE.md".to_string()
}

fn default_true() -> bool {
    true
}

fn default_xp_multiplier() -> f64 {
    1.0
}

#[derive(Debug, Clone, Deserialize)]
#[serde(default)]
pub struct RepogeeConfig {
    pub mode: TrackingMode,
    #[serde(default = "default_score_path")]
    pub score_path: String,
    #[serde(default = "default_true")]
    pub ignore_bots: bool,
    pub ignore_users: Vec<String>,
    pub level_up_comments: bool,
    pub public_badges: bool,
    #[serde(default = "default_xp_multiplier")]
    pub xp_multiplier: f64,
    pub xp: XpOverrides,
}

impl Default for RepogeeConfig {
    fn default() -> Self {
        Self {
            mode: TrackingMode::Auto,
            score_path: default_score_path(),
            ignore_bots: true,
            ignore_users: Vec::new(),
            level_up_comments: false,
            public_badges: false,
            xp_multiplier: 1.0,
            xp: XpOverrides::default(),
        }
    }
}

impl RepogeeConfig {
    pub fn effective_multiplier(&self) -> f64 {
        if !self.xp_multiplier.is_finite() {
            return 1.0;
        }
        self.xp_multiplier.clamp(0.1, 10.0)
    }

    pub fn should_run_in_mode(&self, runtime_mode: TrackingMode) -> bool {
        match self.mode {
            TrackingMode::Auto => true,
            configured => configured == runtime_mode,
        }
    }

    pub fn should_ignore_actor(&self, username: &str) -> bool {
        let normalized = username.trim().trim_start_matches('@').to_ascii_lowercase();
        if normalized.is_empty() {
            return true;
        }
        if self.ignore_bots
            && (normalized.ends_with("[bot]")
                || matches!(
                    normalized.as_str(),
                    "repogee-bot"
                        | "repogee"
                        | "github-actions"
                        | "dependabot"
                        | "renovate"
                        | "codecov"
                ))
        {
            return true;
        }
        self.ignore_users.iter().any(|ignored| {
            ignored
                .trim()
                .trim_start_matches('@')
                .eq_ignore_ascii_case(&normalized)
        })
    }

    pub fn merge_pr_xp(&self) -> u32 {
        self.xp.merge_pr.unwrap_or(XP_MERGE_PR)
    }

    pub fn open_pr_xp(&self) -> u32 {
        self.xp.open_pr.unwrap_or(XP_OPEN_PR)
    }

    pub fn close_issue_xp(&self) -> u32 {
        self.xp.close_issue.unwrap_or(XP_CLOSE_ISSUE)
    }

    pub fn open_issue_xp(&self) -> u32 {
        self.xp.open_issue.unwrap_or(XP_OPEN_ISSUE)
    }

    pub fn open_detailed_issue_xp(&self) -> u32 {
        self.xp
            .open_detailed_issue
            .unwrap_or(XP_OPEN_DETAILED_ISSUE)
    }

    pub fn approved_review_xp(&self) -> u32 {
        self.xp.approved_review.unwrap_or(XP_SUBMIT_APPROVED_REVIEW)
    }

    pub fn comment_xp(&self) -> u32 {
        self.xp.comment.unwrap_or(XP_COMMENT_ACTIVE_ISSUE)
    }

    pub fn release_xp(&self) -> u32 {
        self.xp.release.unwrap_or(XP_PUBLISH_RELEASE)
    }

    pub fn wiki_xp(&self) -> u32 {
        self.xp.wiki.unwrap_or(XP_WIKI_UPDATE)
    }
}

pub fn parse_config(yaml: &str) -> Result<RepogeeConfig, anyhow::Error> {
    if yaml.trim().is_empty() {
        return Ok(RepogeeConfig::default());
    }
    let mut cfg: RepogeeConfig = serde_saphyr::from_str(yaml)
        .map_err(|e| anyhow::anyhow!("Failed to parse .repogee.yml: {}", e))?;
    if cfg.score_path.trim().is_empty() || cfg.score_path.contains("..") {
        cfg.score_path = default_score_path();
    }
    Ok(cfg)
}

pub fn load_local_config(dir: &Path) -> RepogeeConfig {
    for candidate in [".repogee.yml", ".repogee.yaml"] {
        let path = dir.join(candidate);
        if path.exists() {
            match std::fs::read_to_string(&path) {
                Ok(content) => match parse_config(&content) {
                    Ok(cfg) => {
                        info!("Loaded repository config from {}", path.display());
                        return cfg;
                    }
                    Err(e) => {
                        warn!(
                            "Invalid config at {}: {}; using defaults",
                            path.display(),
                            e
                        );
                        return RepogeeConfig::default();
                    }
                },
                Err(e) => {
                    warn!("Failed reading {}: {}; using defaults", path.display(), e);
                }
            }
        }
    }
    RepogeeConfig::default()
}

pub async fn fetch_repo_config(client: &Octocrab, owner: &str, repo: &str) -> RepogeeConfig {
    for candidate in [".repogee.yml", ".repogee.yaml"] {
        let res = client
            .repos(owner, repo)
            .get_content()
            .path(candidate)
            .send()
            .await;
        if let Ok(items) = res
            && let Some(file) = items.items.first()
            && let Some(decoded) = file.decoded_content()
        {
            match parse_config(&decoded) {
                Ok(cfg) => {
                    info!("Loaded {} for {}/{}", candidate, owner, repo);
                    return cfg;
                }
                Err(e) => {
                    warn!(
                        "Invalid {} in {}/{}: {}; using defaults",
                        candidate, owner, repo, e
                    );
                    return RepogeeConfig::default();
                }
            }
        }
    }
    RepogeeConfig::default()
}

pub fn next_level_xp(level: u32) -> u32 {
    let next = (level + 1) as f64;
    ((next / 0.25).powi(2)).ceil() as u32
}

pub fn format_level_up_comment(
    username: &str,
    old_level: u32,
    new_level: u32,
    total_xp: u32,
    class_label: &str,
) -> String {
    let target = next_level_xp(new_level);
    let bar = format_progress_bar(total_xp, target);
    format!(
        "### Level Up!\n\n@{} reached **Level {}** (up from Level {}) as **{}**.\n\n- Total XP: **{} XP**\n- Next Level Progress: `{}`\n",
        username.trim_start_matches('@'),
        new_level,
        old_level,
        class_label,
        total_xp,
        bar
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_custom_repogee_yaml() {
        let yaml = r#"
mode: action
score_path: docs/LEADERBOARD.md
ignore_bots: true
ignore_users:
  - release-automation
  - "@mirror-bot"
level_up_comments: true
public_badges: true
xp_multiplier: 1.5
xp:
  merge_pr: 80
  approved_review: 40
"#;
        let cfg = parse_config(yaml).unwrap();
        assert_eq!(cfg.mode, TrackingMode::Action);
        assert_eq!(cfg.score_path, "docs/LEADERBOARD.md");
        assert!(cfg.level_up_comments);
        assert!(cfg.public_badges);
        assert_eq!(cfg.effective_multiplier(), 1.5);
        assert_eq!(cfg.merge_pr_xp(), 80);
        assert_eq!(cfg.approved_review_xp(), 40);
        assert_eq!(cfg.open_pr_xp(), XP_OPEN_PR);
        assert!(cfg.should_ignore_actor("dependabot[bot]"));
        assert!(cfg.should_ignore_actor("release-automation"));
        assert!(cfg.should_ignore_actor("mirror-bot"));
        assert!(!cfg.should_ignore_actor("alice"));
        assert!(cfg.should_run_in_mode(TrackingMode::Action));
        assert!(!cfg.should_run_in_mode(TrackingMode::App));
    }

    #[test]
    fn defaults_and_clamps_invalid_values_safely() {
        let yaml = r#"
score_path: ../escape.md
xp_multiplier: 99.0
"#;
        let cfg = parse_config(yaml).unwrap();
        assert_eq!(cfg.score_path, "SCORE.md");
        assert_eq!(cfg.effective_multiplier(), 10.0);
        assert!(!cfg.public_badges);
        assert!(cfg.should_run_in_mode(TrackingMode::App));
        assert!(cfg.should_run_in_mode(TrackingMode::Action));
    }

    #[test]
    fn formats_level_up_comment_with_progress_bar() {
        let body = format_level_up_comment("@alice", 4, 5, 420, "Systems Engineer: Rust Vanguard");
        assert!(body.contains("@alice reached **Level 5** (up from Level 4)"));
        assert!(body.contains("Systems Engineer: Rust Vanguard"));
        assert!(body.contains("420 XP"));
        assert!(body.contains("%"));
    }
}
