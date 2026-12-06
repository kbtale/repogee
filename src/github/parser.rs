use crate::engine::classes::FuturisticClass;
use chrono::{DateTime, Utc};
use tracing::info;

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct UserStats {
    pub username: String,
    pub class: FuturisticClass,
    pub subclass: String,
    pub level: u32,
    pub xp: u32,
    pub last_active: Option<DateTime<Utc>>,
}

fn is_markdown_separator_cell(cell: &str) -> bool {
    !cell.is_empty() && cell.chars().all(|c| c == '-' || c == ':')
}

fn sanitize_table_cell(value: &str) -> String {
    value
        .replace('|', " ")
        .replace(['\r', '\n'], " ")
        .trim()
        .to_string()
}

fn sprite_base_url() -> String {
    std::env::var("PUBLIC_URL")
        .ok()
        .map(|v| v.trim().trim_end_matches('/').to_string())
        .filter(|v| v.starts_with("http://") || v.starts_with("https://"))
        .unwrap_or_else(|| "https://repogee.com".to_string())
}

fn is_character_cell(cell: &str) -> bool {
    let trimmed = cell.trim();
    trimmed.eq_ignore_ascii_case("character")
        || trimmed.starts_with("<img")
        || trimmed.starts_with("![")
}

pub fn parse_score_file(content: &str) -> Vec<UserStats> {
    let mut stats = Vec::new();

    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with('|') && trimmed.ends_with('|') {
            let parts: Vec<&str> = trimmed.split('|').map(|s| s.trim()).collect();
            if parts.len() < 6 {
                continue;
            }

            let has_character_col = parts.len() >= 7 && is_character_cell(parts[1]);
            let offset = if has_character_col { 1 } else { 0 };

            let username_raw = parts[1 + offset];
            let class_raw = parts[2 + offset];
            let level_raw = parts[3 + offset];
            let xp_raw = parts[4 + offset];
            let last_active_raw = parts.get(5 + offset).copied().unwrap_or("N/A");

            if username_raw.eq_ignore_ascii_case("username")
                || is_markdown_separator_cell(username_raw)
                || is_markdown_separator_cell(parts[1])
                || username_raw.is_empty()
            {
                continue;
            }

            let username = username_raw
                .strip_prefix('@')
                .unwrap_or(username_raw)
                .to_string();

            let mut class = FuturisticClass::BackendDeveloper;
            let mut subclass = "General Developer".to_string();

            if class_raw.contains(':') {
                let bits: Vec<&str> = class_raw.split(':').map(|s| s.trim()).collect();
                if let Some(c) = FuturisticClass::from_str(bits[0]) {
                    class = c;
                }
                if bits.len() > 1 {
                    subclass = bits[1].to_string();
                }
            } else if let Some(c) = FuturisticClass::from_str(class_raw) {
                class = c;
                subclass = format!("General {}", c.role_suffix());
            }

            let level = level_raw.parse::<u32>().unwrap_or(0);
            let xp = xp_raw.parse::<u32>().unwrap_or(0);

            let last_active = if last_active_raw == "N/A" || last_active_raw.is_empty() {
                None
            } else {
                DateTime::parse_from_rfc3339(last_active_raw)
                    .map(|dt| dt.with_timezone(&Utc))
                    .ok()
            };

            stats.push(UserStats {
                username,
                class,
                subclass,
                level,
                xp,
                last_active,
            });
        }
    }

    info!("Successfully parsed {} user(s) from SCORE.md", stats.len());
    stats
}

pub fn generate_score_file(stats: &[UserStats]) -> String {
    let mut md = String::new();
    let base_url = sprite_base_url();

    md.push_str("# 🏆 Repogee Leaderboard\n\n");
    md.push_str(
        "Gamifying repository activity using Rust, serverless architecture, and GitHub webhooks.\n\n",
    );

    md.push_str("| Character | Username | Class | Level | XP | Last Active |\n");
    md.push_str("| :---: | --- | --- | :---: | :---: | --- |\n");

    for user in stats {
        let last_active_str = match user.last_active {
            Some(dt) => dt.to_rfc3339_opts(chrono::SecondsFormat::Secs, true),
            None => "N/A".to_string(),
        };

        let safe_username = sanitize_table_cell(&user.username);
        let safe_subclass = sanitize_table_cell(&user.subclass);
        let sprite_img = format!(
            r#"<img src="{}/api/sprite/{}.svg" width="28" height="28" alt="{}" />"#,
            base_url,
            user.class.slug(),
            user.class.as_str()
        );

        md.push_str(&format!(
            "| {} | @{} | {}: {} | {} | {} | {} |\n",
            sprite_img,
            safe_username,
            user.class.as_str(),
            safe_subclass,
            user.level,
            user.xp,
            last_active_str
        ));
    }

    md
}

pub fn get_default_score_file() -> String {
    generate_score_file(&[])
}

#[cfg(test)]
mod tests {
    use super::*;

    mod score_file {
        use super::*;

        #[test]
        fn generates_default_empty_leaderboard() {
            let default_md = get_default_score_file();
            assert!(default_md.contains("# 🏆 Repogee Leaderboard"));
            assert!(
                default_md.contains("| Character | Username | Class | Level | XP | Last Active |")
            );
        }

        #[test]
        fn roundtrips_character_sprite_score_file() {
            let original = vec![
                UserStats {
                    username: "maya".to_string(),
                    class: FuturisticClass::SystemsEngineer,
                    subclass: "Rust Vanguard".to_string(),
                    level: 14,
                    xp: 3240,
                    last_active: None,
                },
                UserStats {
                    username: "devon".to_string(),
                    class: FuturisticClass::FrontendArtisan,
                    subclass: "TypeScript Sculptor".to_string(),
                    level: 11,
                    xp: 2080,
                    last_active: None,
                },
            ];
            let md = generate_score_file(&original);
            assert!(md.contains("/api/sprite/systems-engineer.svg"));
            assert!(md.contains("/api/sprite/frontend-artisan.svg"));

            let parsed = parse_score_file(&md);
            assert_eq!(parsed.len(), 2);
            assert_eq!(parsed[0].username, "maya");
            assert_eq!(parsed[0].class, FuturisticClass::SystemsEngineer);
            assert_eq!(parsed[0].subclass, "Rust Vanguard");
            assert_eq!(parsed[0].level, 14);
            assert_eq!(parsed[0].xp, 3240);
            assert_eq!(parsed[1].username, "devon");
            assert_eq!(parsed[1].class, FuturisticClass::FrontendArtisan);
        }

        #[test]
        fn parses_valid_score_file_rows() {
            let content = "\
# Repogee Leaderboard

| Username | Class | Level | XP | Last Active |
| --- | --- | --- | --- | --- |
| @alice | Backend Developer: Database | 5 | 500 | 2026-06-03T23:53:22Z |
| @bob | Frontend Engineer: UI | 3 | 300 | N/A |
";
            let stats = parse_score_file(content);
            assert_eq!(stats.len(), 2);
            assert_eq!(stats[0].username, "alice");
            assert_eq!(stats[0].subclass, "Database");
            assert_eq!(stats[0].level, 5);
            assert_eq!(stats[0].xp, 500);
            assert_eq!(stats[1].username, "bob");
            assert_eq!(stats[1].subclass, "UI");
            assert_eq!(stats[1].level, 3);
            assert_eq!(stats[1].xp, 300);
        }

        #[test]
        fn ignores_aligned_markdown_separator_rows() {
            let content = "\
# Repogee Leaderboard

| Username | Class | Level | XP | Last Active |
| :--- | :---: | ---: | ---: | :--- |
| @alice | Systems Engineer: Rust Vanguard | 6 | 600 | N/A |
";
            let stats = parse_score_file(content);
            assert_eq!(stats.len(), 1);
            assert_eq!(stats[0].username, "alice");
        }

        #[test]
        fn generates_correct_markdown_for_stats() {
            let stats = vec![UserStats {
                username: "charlie".to_string(),
                class: FuturisticClass::FrontendArtisan,
                subclass: "Architecture".to_string(),
                level: 2,
                xp: 200,
                last_active: None,
            }];
            let generated = generate_score_file(&stats);
            assert!(
                generated.contains("| @charlie | Frontend Artisan: Architecture | 2 | 200 | N/A |")
            );
        }

        #[test]
        fn sanitizes_pipes_and_newlines_in_generated_rows() {
            let stats = vec![UserStats {
                username: "bad|user\nname".to_string(),
                class: FuturisticClass::SystemsEngineer,
                subclass: "Rust|Vanguard".to_string(),
                level: 1,
                xp: 20,
                last_active: None,
            }];
            let generated = generate_score_file(&stats);
            let parsed = parse_score_file(&generated);
            assert_eq!(parsed.len(), 1);
            assert_eq!(parsed[0].username, "bad user name");
        }
    }
}
