use crate::engine::calculator::{StreakTier, calculate_streak_tier};
use crate::engine::classes::FuturisticClass;
use crate::github::parser::UserStats;
use crate::sprite::{render_sprite_rects, sprite_accent_color};

pub fn escape_xml(input: &str) -> String {
    let mut escaped = String::with_capacity(input.len());
    for ch in input.chars() {
        match ch {
            '&' => escaped.push_str("&amp;"),
            '<' => escaped.push_str("&lt;"),
            '>' => escaped.push_str("&gt;"),
            '"' => escaped.push_str("&quot;"),
            '\'' => escaped.push_str("&#39;"),
            _ => escaped.push(ch),
        }
    }
    escaped
}

fn format_xp_commas(xp: u32) -> String {
    let digits = xp.to_string();
    let mut out = String::with_capacity(digits.len() + digits.len() / 3);
    for (idx, ch) in digits.chars().rev().enumerate() {
        if idx > 0 && idx % 3 == 0 {
            out.push(',');
        }
        out.push(ch);
    }
    out.chars().rev().collect()
}

fn xp_threshold_for_level(level: u32) -> u32 {
    if level == 0 {
        return 0;
    }
    let root = (level as f64) / 0.25;
    (root * root).ceil() as u32
}

fn level_progress_percent(level: u32, xp: u32) -> (u32, u32) {
    let floor = xp_threshold_for_level(level);
    let next = xp_threshold_for_level(level + 1);
    let span = next.saturating_sub(floor).max(1);
    let into = xp.saturating_sub(floor);
    let pct = ((into as f64 / span as f64) * 100.0)
        .round()
        .clamp(0.0, 100.0) as u32;
    (pct, next.saturating_sub(xp))
}

pub fn generate_badge_svg(level: u32, class_name: &str) -> String {
    let left_text = "Repogee";
    let right_raw = format!("Lvl {} {}", level, class_name);
    let left_escaped = escape_xml(left_text);
    let right_escaped = escape_xml(&right_raw);

    let left_width = calculate_text_width(left_text) + 14;
    let right_width = calculate_text_width(&right_raw) + 14;
    let total_width = left_width + right_width;

    let right_color = match class_name {
        c if c.contains("Frontend") || c.contains("Artisan") || c.contains("Sculptor") => "#FE5F55",
        c if c.contains("Backend") || c.contains("Systems") || c.contains("Architect") => "#00ffcc",
        c if c.contains("DevOps") || c.contains("IaC") || c.contains("Configurator") => "#D97706",
        c if c.contains("Database") || c.contains("NoSQL") || c.contains("Alchemist") => "#4A8FE7",
        _ => "#577399",
    };

    let right_ink = if right_color == "#00ffcc" || right_color == "#FE5F55" {
        "#070A13"
    } else {
        "#F7F7FF"
    };

    format!(
        r##"<svg xmlns="http://www.w3.org/2000/svg" width="{total_width}" height="22" role="img" aria-label="{left_escaped}: {right_escaped}">
  <clipPath id="r">
    <rect width="{total_width}" height="22" rx="5" fill="#fff"/>
  </clipPath>
  <g clip-path="url(#r)">
    <rect width="{left_width}" height="22" fill="#0E1322"/>
    <rect x="{left_width}" width="{right_width}" height="22" fill="{right_color}"/>
  </g>
  <g text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="11" font-weight="700">
    <text x="{left_x}" y="15" fill="#F7F7FF">{left_escaped}</text>
    <text x="{right_x}" y="15" fill="{right_ink}">{right_escaped}</text>
  </g>
</svg>"##,
        total_width = total_width,
        left_width = left_width,
        right_width = right_width,
        right_color = right_color,
        right_ink = right_ink,
        left_x = left_width / 2,
        right_x = left_width + right_width / 2,
        left_escaped = left_escaped,
        right_escaped = right_escaped,
    )
}

pub fn generate_contributor_badge_svg(
    username: &str,
    level: u32,
    class: FuturisticClass,
    subclass: &str,
    xp: u32,
) -> String {
    let clean_user = format!("@{}", username.trim_start_matches('@'));
    let lvl_text = format!("LVL {}", level);
    let detail_text = format!("{} · {} XP", subclass, format_xp_commas(xp));

    let user_w = calculate_text_width(&clean_user) + 32;
    let lvl_w = calculate_text_width(&lvl_text) + 16;
    let detail_w = calculate_text_width(&detail_text) + 18;
    let total_w = user_w + lvl_w + detail_w;

    let user_esc = escape_xml(&clean_user);
    let lvl_esc = escape_xml(&lvl_text);
    let detail_esc = escape_xml(&detail_text);
    let sprite_rects = render_sprite_rects(class);

    format!(
        r##"<svg xmlns="http://www.w3.org/2000/svg" width="{total_w}" height="26" role="img" aria-label="{user_esc} {lvl_esc} {detail_esc}">
  <clipPath id="b">
    <rect width="{total_w}" height="26" rx="6" fill="#fff"/>
  </clipPath>
  <g clip-path="url(#b)">
    <rect width="{user_w}" height="26" fill="#0E1322"/>
    <rect x="{user_w}" width="{lvl_w}" height="26" fill="#FE5F55"/>
    <rect x="{detail_x}" width="{detail_w}" height="26" fill="#161F2C"/>
  </g>
  <rect x="0.5" y="0.5" width="{border_w}" height="25" rx="5.5" fill="none" stroke="#2A3644"/>
  <g transform="translate(6 5)" shape-rendering="crispEdges">{sprite_rects}</g>
  <g font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="11">
    <text x="27" y="17" fill="#F7F7FF" font-weight="600">{user_esc}</text>
    <text x="{lvl_center}" y="17" text-anchor="middle" fill="#070A13" font-weight="800">{lvl_esc}</text>
    <text x="{detail_center}" y="17" text-anchor="middle" fill="#BDD5EA" font-weight="500">{detail_esc}</text>
  </g>
</svg>"##,
        total_w = total_w,
        border_w = total_w.saturating_sub(1),
        user_w = user_w,
        lvl_w = lvl_w,
        detail_w = detail_w,
        detail_x = user_w + lvl_w,
        lvl_center = user_w + lvl_w / 2,
        detail_center = user_w + lvl_w + detail_w / 2,
        user_esc = user_esc,
        lvl_esc = lvl_esc,
        detail_esc = detail_esc,
        sprite_rects = sprite_rects,
    )
}

pub fn generate_profile_card_svg(repo_full_name: &str, stats: &UserStats, rank: usize) -> String {
    let clean_user = format!("@{}", stats.username.trim_start_matches('@'));
    let class_line = format!("{}: {}", stats.class.as_str(), stats.subclass);
    let xp_formatted = format!("{} XP", format_xp_commas(stats.xp));
    let (pct, xp_remaining) = level_progress_percent(stats.level, stats.xp);
    let bar_fill_w = ((392.0 * (pct.max(4) as f64)) / 100.0).round() as u32;

    let streak_label = match calculate_streak_tier(stats.last_active) {
        StreakTier::Tier1 => "Daily Streak (+15% XP)",
        StreakTier::Tier2 => "3-Day Momentum (+10% XP)",
        StreakTier::None => "Git-Backed Rank",
    };

    let user_esc = escape_xml(&clean_user);
    let repo_esc = escape_xml(repo_full_name);
    let class_esc = escape_xml(&class_line);
    let xp_esc = escape_xml(&xp_formatted);
    let streak_esc = escape_xml(streak_label);
    let next_esc = escape_xml(&format!(
        "{} XP to LVL {}",
        format_xp_commas(xp_remaining),
        stats.level + 1
    ));

    let sprite_rects = render_sprite_rects(stats.class);
    let accent_color = sprite_accent_color(stats.class);

    format!(
        r##"<svg xmlns="http://www.w3.org/2000/svg" width="440" height="154" viewBox="0 0 440 154" role="img" aria-label="Repogee card for {user_esc} on {repo_esc}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0E1322"/>
      <stop offset="100%" stop-color="#070A13"/>
    </linearGradient>
    <radialGradient id="glow" cx="85%" cy="15%" r="55%">
      <stop offset="0%" stop-color="{accent_color}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="{accent_color}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="440" height="154" rx="16" fill="url(#bg)"/>
  <rect width="440" height="154" rx="16" fill="url(#glow)"/>
  <rect x="0.75" y="0.75" width="438.5" height="152.5" rx="15.25" fill="none" stroke="#2A3644" stroke-width="1.5"/>

  <g transform="translate(20 18)">
    <rect width="50" height="50" rx="12" fill="#0D1117" stroke="{accent_color}" stroke-opacity="0.55" stroke-width="1.25"/>
    <g transform="translate(9 9) scale(2)" shape-rendering="crispEdges">{sprite_rects}</g>
  </g>

  <g font-family="system-ui,-apple-system,Segoe UI,sans-serif">
    <text x="82" y="40" fill="#F7F7FF" font-size="17" font-weight="800">{user_esc}</text>
    <text x="82" y="59" fill="#BDD5EA" font-size="12" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">{class_esc}</text>
  </g>

  <g text-anchor="end" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">
    <text x="416" y="39" fill="#FE5F55" font-size="18" font-weight="800">LVL {level}</text>
    <text x="416" y="57" fill="#BDD5EA" font-size="11" font-weight="600">{xp_esc} · #{rank}</text>
  </g>

  <rect x="24" y="84" width="392" height="10" rx="5" fill="#161F2C" stroke="#2A3644"/>
  <rect x="24" y="84" width="{bar_fill_w}" height="10" rx="5" fill="#FE5F55"/>

  <g font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="11">
    <text x="24" y="114" fill="#BDD5EA">{streak_esc}</text>
    <text x="416" y="114" text-anchor="end" fill="#8FA8C6">{next_esc}</text>
  </g>

  <line x1="24" y1="126" x2="416" y2="126" stroke="#1E2A3B"/>
  <g font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="10" fill="#7F98B6">
    <text x="24" y="142">{repo_esc}</text>
    <text x="416" y="142" text-anchor="end">repogee.com</text>
  </g>
</svg>"##,
        user_esc = user_esc,
        repo_esc = repo_esc,
        class_esc = class_esc,
        level = stats.level,
        xp_esc = xp_esc,
        rank = rank,
        bar_fill_w = bar_fill_w,
        streak_esc = streak_esc,
        next_esc = next_esc,
        sprite_rects = sprite_rects,
        accent_color = accent_color,
    )
}

pub fn generate_not_found_card_svg(repo_full_name: &str, username: &str) -> String {
    let user_esc = escape_xml(&format!("@{}", username.trim_start_matches('@')));
    let repo_esc = escape_xml(repo_full_name);

    format!(
        r##"<svg xmlns="http://www.w3.org/2000/svg" width="440" height="110" viewBox="0 0 440 110" role="img" aria-label="Repogee profile not found">
  <rect width="440" height="110" rx="16" fill="#0E1322"/>
  <rect x="0.75" y="0.75" width="438.5" height="108.5" rx="15.25" fill="none" stroke="#2A3644" stroke-width="1.5"/>
  <g font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">
    <text x="24" y="42" fill="#FE5F55" font-size="13" font-weight="800">{user_esc}</text>
    <text x="24" y="64" fill="#BDD5EA" font-size="12">Not ranked yet in {repo_esc}</text>
    <text x="24" y="88" fill="#7F98B6" font-size="10">Connect repository at repogee.com to track SCORE.md</text>
  </g>
</svg>"##,
        user_esc = user_esc,
        repo_esc = repo_esc,
    )
}

fn calculate_text_width(text: &str) -> u32 {
    let mut width = 0;
    for c in text.chars() {
        width += if c.is_uppercase() { 8 } else { 7 };
    }
    width
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::engine::classes::FuturisticClass;
    use chrono::Utc;

    #[test]
    fn escapes_all_xml_special_characters() {
        let raw = r#"<script>alert("xss" & '1')</script>"#;
        let escaped = escape_xml(raw);
        assert_eq!(
            escaped,
            "&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;1&#39;)&lt;/script&gt;"
        );
    }

    #[test]
    fn badge_svg_escapes_malicious_class_name() {
        let svg = generate_badge_svg(7, r#"</text><script>alert('x')</script>"#);
        assert!(!svg.contains("<script>"));
        assert!(svg.contains("&lt;/text&gt;&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;"));
    }

    #[test]
    fn badge_svg_renders_level_and_class() {
        let svg = generate_badge_svg(12, "Systems Engineer");
        assert!(svg.contains("Lvl 12 Systems Engineer"));
        assert!(svg.contains("#00ffcc"));
    }

    #[test]
    fn contributor_badge_renders_formatted_xp_and_escapes_inputs() {
        let svg = generate_contributor_badge_svg(
            "alice<script>",
            14,
            FuturisticClass::SystemsEngineer,
            "Rust & Vanguard",
            3640,
        );
        assert!(!svg.contains("<script>"));
        assert!(svg.contains("LVL 14"));
        assert!(svg.contains("Rust &amp; Vanguard · 3,640 XP"));
        assert!(svg.contains(r#"shape-rendering="crispEdges""#));
    }

    #[test]
    fn profile_card_renders_progress_and_streak() {
        let stats = UserStats {
            username: "torvalds".to_string(),
            class: FuturisticClass::SystemsEngineer,
            subclass: "C Vanguard".to_string(),
            level: 12,
            xp: 2500,
            last_active: Some(Utc::now()),
        };
        let svg = generate_profile_card_svg("torvalds/linux", &stats, 1);
        assert!(svg.contains("@torvalds"));
        assert!(svg.contains("LVL 12"));
        assert!(svg.contains("2,500 XP · #1"));
        assert!(svg.contains("Daily Streak (+15% XP)"));
        assert!(svg.contains("torvalds/linux"));
        assert!(svg.contains(r#"shape-rendering="crispEdges""#));
    }
}
