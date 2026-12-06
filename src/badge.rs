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

pub fn generate_badge_svg(level: u32, class_name: &str) -> String {
    let left_text = "Repogee";
    let right_raw = format!("Lvl {} {}", level, class_name);
    let left_escaped = escape_xml(left_text);
    let right_escaped = escape_xml(&right_raw);

    let left_width = calculate_text_width(left_text) + 10;
    let right_width = calculate_text_width(&right_raw) + 10;
    let total_width = left_width + right_width;

    let right_color = match class_name {
        c if c.contains("Frontend") || c.contains("Artisan") || c.contains("Sculptor") => "#ff007f",
        c if c.contains("Backend") || c.contains("Systems") || c.contains("Architect") => "#00ffcc",
        c if c.contains("DevOps") || c.contains("IaC") || c.contains("Configurator") => "#9b59b6",
        c if c.contains("Database") || c.contains("NoSQL") || c.contains("Alchemist") => "#3498db",
        _ => "#007ec6",
    };

    format!(
        r##"<svg xmlns="http://www.w3.org/2000/svg" width="{}" height="20">
  <linearGradient id="smooth" x2="0" y2="100%">
    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
    <stop offset="1" stop-opacity=".1"/>
  </linearGradient>
  <mask id="round">
    <rect width="{}" height="20" rx="3" fill="#fff"/>
  </mask>
  <g mask="url(#round)">
    <rect width="{}" height="20" fill="#555"/>
    <rect x="{}" width="{}" height="20" fill="{}"/>
    <rect width="{}" height="20" fill="url(#smooth)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="DejaVu Sans,Verdana,Geneva,sans-serif" font-size="11">
    <text x="{}" y="15" fill="#010101" fill-opacity=".3">{}</text>
    <text x="{}" y="14">{}</text>
    <text x="{}" y="15" fill="#010101" fill-opacity=".3">{}</text>
    <text x="{}" y="14">{}</text>
  </g>
</svg>"##,
        total_width,
        total_width,
        left_width,
        left_width,
        right_width,
        right_color,
        total_width,
        left_width / 2,
        left_escaped,
        left_width / 2,
        left_escaped,
        left_width + right_width / 2,
        right_escaped,
        left_width + right_width / 2,
        right_escaped
    )
}

fn calculate_text_width(text: &str) -> u32 {
    let mut width = 0;
    for c in text.chars() {
        width += if c.is_uppercase() { 7 } else { 6 };
    }
    width
}

#[cfg(test)]
mod tests {
    use super::*;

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
}
