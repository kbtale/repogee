use crate::badge::escape_xml;
use crate::engine::classes::FuturisticClass;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SpriteArchetype {
    Vanguard,
    Sculptor,
    Architect,
    Alchemist,
    Sentinel,
    Archivist,
    Operator,
    Scribe,
}

type PixelRect = (u8, u8, u8, u8, &'static str);

pub fn archetype_for_class(class: FuturisticClass) -> SpriteArchetype {
    match class {
        FuturisticClass::SystemsEngineer
        | FuturisticClass::ComputeArchitect
        | FuturisticClass::FpgaEngineer => SpriteArchetype::Vanguard,
        FuturisticClass::FrontendArtisan
        | FuturisticClass::StyleSculptor
        | FuturisticClass::VirtualArchitect
        | FuturisticClass::Assets3DDesigner => SpriteArchetype::Sculptor,
        FuturisticClass::IaCArchitect
        | FuturisticClass::DevOpsEngineer
        | FuturisticClass::DesktopConfigurator => SpriteArchetype::Architect,
        FuturisticClass::DataAlchemist
        | FuturisticClass::Bioinformatician
        | FuturisticClass::DeclarativeMathematician
        | FuturisticClass::LogicInquisitor => SpriteArchetype::Alchemist,
        FuturisticClass::BackendDeveloper
        | FuturisticClass::ProtocolArbiter
        | FuturisticClass::MobileDeveloper => SpriteArchetype::Sentinel,
        FuturisticClass::DatabaseAdministrator
        | FuturisticClass::NoSqlSpecialist
        | FuturisticClass::CodecKeeper
        | FuturisticClass::AcousticDesigner => SpriteArchetype::Archivist,
        FuturisticClass::RedTeamOperator
        | FuturisticClass::BlueTeamOperator
        | FuturisticClass::QaEngineer
        | FuturisticClass::CodeSanitarian => SpriteArchetype::Operator,
        FuturisticClass::Chronicler | FuturisticClass::PcbLayoutEngineer => SpriteArchetype::Scribe,
    }
}

pub fn sprite_accent_color(class: FuturisticClass) -> &'static str {
    match archetype_for_class(class) {
        SpriteArchetype::Vanguard => "#FE5F55",
        SpriteArchetype::Sculptor => "#58A6FF",
        SpriteArchetype::Architect => "#3FB950",
        SpriteArchetype::Alchemist => "#F59E0B",
        SpriteArchetype::Sentinel => "#2DD4BF",
        SpriteArchetype::Archivist => "#818CF8",
        SpriteArchetype::Operator => "#FB7185",
        SpriteArchetype::Scribe => "#FBBF24",
    }
}

fn sprite_pixels(archetype: SpriteArchetype) -> &'static [PixelRect] {
    match archetype {
        SpriteArchetype::Vanguard => &[
            (5, 1, 6, 1, "#2A3548"),
            (4, 2, 8, 1, "#1D2636"),
            (3, 3, 2, 2, "#2A3548"),
            (11, 3, 2, 2, "#2A3548"),
            (4, 3, 8, 5, "#171E2C"),
            (5, 4, 6, 3, "#0A0E17"),
            (5, 5, 6, 1, "#FE5F55"),
            (6, 5, 2, 1, "#FFB3AD"),
            (4, 8, 8, 1, "#3A475E"),
            (3, 9, 10, 4, "#222C3E"),
            (5, 9, 6, 3, "#2F3C52"),
            (7, 10, 2, 2, "#FE5F55"),
            (2, 9, 2, 3, "#FE5F55"),
            (1, 10, 1, 2, "#D94840"),
            (12, 9, 2, 3, "#3A475E"),
            (13, 6, 1, 4, "#BDD5EA"),
            (12, 5, 3, 1, "#FE5F55"),
            (13, 3, 1, 2, "#F8FAFC"),
            (4, 13, 3, 2, "#171E2C"),
            (9, 13, 3, 2, "#171E2C"),
            (4, 15, 3, 1, "#FE5F55"),
            (9, 15, 3, 1, "#FE5F55"),
        ],
        SpriteArchetype::Sculptor => &[
            (4, 1, 8, 1, "#3178C6"),
            (3, 2, 10, 1, "#263348"),
            (3, 3, 10, 5, "#1A2334"),
            (4, 4, 8, 3, "#0A0E17"),
            (5, 5, 2, 2, "#BDD5EA"),
            (9, 5, 2, 2, "#BDD5EA"),
            (5, 8, 6, 1, "#58A6FF"),
            (3, 9, 10, 4, "#1E293D"),
            (5, 9, 6, 4, "#283752"),
            (6, 10, 4, 2, "#3178C6"),
            (2, 10, 1, 3, "#58A6FF"),
            (13, 10, 1, 3, "#58A6FF"),
            (14, 3, 2, 2, "#58A6FF"),
            (0, 5, 2, 2, "#FE5F55"),
            (4, 13, 3, 2, "#171E2C"),
            (9, 13, 3, 2, "#171E2C"),
            (4, 15, 3, 1, "#BDD5EA"),
            (9, 15, 3, 1, "#BDD5EA"),
        ],
        SpriteArchetype::Architect => &[
            (7, 0, 2, 1, "#3FB950"),
            (7, 1, 2, 1, "#4A5A75"),
            (4, 2, 8, 1, "#2B364A"),
            (3, 3, 10, 5, "#1C2434"),
            (4, 4, 8, 3, "#0A0E17"),
            (5, 5, 2, 2, "#3FB950"),
            (9, 5, 2, 2, "#3FB950"),
            (4, 8, 8, 1, "#8957E5"),
            (3, 9, 10, 4, "#202A3D"),
            (5, 9, 6, 3, "#2E3B54"),
            (6, 10, 4, 1, "#8957E5"),
            (7, 11, 2, 1, "#3FB950"),
            (2, 9, 1, 4, "#8957E5"),
            (13, 9, 1, 4, "#8957E5"),
            (14, 4, 2, 2, "#8957E5"),
            (0, 4, 2, 2, "#BDD5EA"),
            (4, 13, 3, 2, "#171E2C"),
            (9, 13, 3, 2, "#171E2C"),
            (4, 15, 3, 1, "#3FB950"),
            (9, 15, 3, 1, "#3FB950"),
        ],
        SpriteArchetype::Alchemist => &[
            (6, 0, 4, 1, "#F59E0B"),
            (5, 1, 6, 1, "#312E81"),
            (3, 2, 10, 1, "#3730A3"),
            (4, 3, 8, 5, "#1E1B4B"),
            (5, 4, 6, 3, "#0A0E17"),
            (5, 5, 2, 2, "#FBBF24"),
            (9, 5, 2, 2, "#FBBF24"),
            (4, 8, 8, 1, "#F59E0B"),
            (3, 9, 10, 4, "#1E1B4B"),
            (5, 9, 6, 4, "#312E81"),
            (7, 10, 2, 2, "#FBBF24"),
            (1, 8, 2, 3, "#F59E0B"),
            (1, 7, 2, 1, "#FEF08A"),
            (13, 9, 2, 3, "#3730A3"),
            (14, 4, 2, 2, "#FBBF24"),
            (4, 13, 3, 2, "#171E2C"),
            (9, 13, 3, 2, "#171E2C"),
            (4, 15, 3, 1, "#F59E0B"),
            (9, 15, 3, 1, "#F59E0B"),
        ],
        SpriteArchetype::Sentinel => &[
            (5, 1, 6, 1, "#2DD4BF"),
            (4, 2, 8, 1, "#1E293B"),
            (3, 3, 10, 5, "#172033"),
            (4, 4, 8, 3, "#0A0E17"),
            (5, 5, 6, 1, "#2DD4BF"),
            (6, 5, 4, 1, "#99F6E4"),
            (4, 8, 8, 1, "#334155"),
            (3, 9, 10, 4, "#1E293B"),
            (5, 9, 6, 3, "#334155"),
            (6, 10, 4, 2, "#2DD4BF"),
            (2, 9, 1, 4, "#2DD4BF"),
            (13, 9, 1, 4, "#2DD4BF"),
            (1, 7, 1, 4, "#99F6E4"),
            (4, 13, 3, 2, "#171E2C"),
            (9, 13, 3, 2, "#171E2C"),
            (4, 15, 3, 1, "#2DD4BF"),
            (9, 15, 3, 1, "#2DD4BF"),
        ],
        SpriteArchetype::Archivist => &[
            (4, 1, 8, 1, "#6366F1"),
            (3, 2, 10, 1, "#252B42"),
            (3, 3, 10, 5, "#1A2036"),
            (4, 4, 8, 3, "#0A0E17"),
            (5, 5, 2, 1, "#818CF8"),
            (9, 5, 2, 1, "#818CF8"),
            (6, 6, 4, 1, "#C7D2FE"),
            (4, 8, 8, 1, "#6366F1"),
            (3, 9, 10, 4, "#1E243B"),
            (5, 9, 6, 4, "#2C3554"),
            (6, 10, 4, 1, "#818CF8"),
            (6, 12, 4, 1, "#818CF8"),
            (13, 8, 2, 4, "#6366F1"),
            (13, 9, 2, 1, "#C7D2FE"),
            (13, 11, 2, 1, "#C7D2FE"),
            (4, 13, 3, 2, "#171E2C"),
            (9, 13, 3, 2, "#171E2C"),
            (4, 15, 3, 1, "#818CF8"),
            (9, 15, 3, 1, "#818CF8"),
        ],
        SpriteArchetype::Operator => &[
            (5, 1, 6, 1, "#3F1D2E"),
            (4, 2, 8, 1, "#271824"),
            (3, 3, 10, 5, "#191522"),
            (4, 4, 8, 3, "#0A0E17"),
            (5, 5, 2, 2, "#FB7185"),
            (9, 5, 2, 1, "#38BDF8"),
            (4, 8, 8, 1, "#FB7185"),
            (3, 9, 10, 4, "#1F1A2B"),
            (5, 9, 6, 3, "#2D253E"),
            (7, 10, 2, 2, "#38BDF8"),
            (2, 9, 1, 3, "#FB7185"),
            (13, 9, 1, 3, "#38BDF8"),
            (14, 5, 1, 5, "#FB7185"),
            (4, 13, 3, 2, "#171E2C"),
            (9, 13, 3, 2, "#171E2C"),
            (4, 15, 3, 1, "#FB7185"),
            (9, 15, 3, 1, "#38BDF8"),
        ],
        SpriteArchetype::Scribe => &[
            (5, 1, 6, 1, "#453322"),
            (4, 2, 8, 1, "#2E241C"),
            (3, 3, 10, 5, "#1D1A18"),
            (4, 4, 8, 3, "#0A0E17"),
            (5, 5, 2, 2, "#FBBF24"),
            (9, 5, 2, 2, "#FBBF24"),
            (4, 8, 8, 1, "#FE5F55"),
            (3, 9, 10, 4, "#24201E"),
            (5, 9, 6, 4, "#362F2B"),
            (6, 10, 4, 2, "#FDE68A"),
            (13, 6, 1, 5, "#FBBF24"),
            (14, 5, 1, 2, "#FE5F55"),
            (2, 10, 1, 3, "#FBBF24"),
            (4, 13, 3, 2, "#171E2C"),
            (9, 13, 3, 2, "#171E2C"),
            (4, 15, 3, 1, "#FBBF24"),
            (9, 15, 3, 1, "#FBBF24"),
        ],
    }
}

pub fn render_sprite_rects(class: FuturisticClass) -> String {
    let pixels = sprite_pixels(archetype_for_class(class));
    let mut out = String::with_capacity(pixels.len() * 48);
    for &(x, y, w, h, fill) in pixels {
        out.push_str(&format!(
            r#"<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}"/>"#
        ));
    }
    out
}

pub fn generate_sprite_svg(class: FuturisticClass, size: u32) -> String {
    let clamped = size.clamp(16, 256);
    let label = escape_xml(class.as_str());
    let accent = sprite_accent_color(class);
    let rects = render_sprite_rects(class);

    format!(
        r##"<svg xmlns="http://www.w3.org/2000/svg" width="{clamped}" height="{clamped}" viewBox="0 0 22 22" shape-rendering="crispEdges" role="img" aria-label="{label} pixel character">
  <rect width="22" height="22" rx="4" fill="#0D1117"/>
  <rect x="0.5" y="0.5" width="21" height="21" rx="3.5" fill="none" stroke="{accent}" stroke-opacity="0.45"/>
  <g transform="translate(3 3)">{rects}</g>
</svg>"##,
        clamped = clamped,
        label = label,
        accent = accent,
        rects = rects,
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    const ALL_CLASSES: [FuturisticClass; 27] = [
        FuturisticClass::SystemsEngineer,
        FuturisticClass::ComputeArchitect,
        FuturisticClass::BackendDeveloper,
        FuturisticClass::DeclarativeMathematician,
        FuturisticClass::LogicInquisitor,
        FuturisticClass::FrontendArtisan,
        FuturisticClass::StyleSculptor,
        FuturisticClass::DataAlchemist,
        FuturisticClass::Bioinformatician,
        FuturisticClass::DatabaseAdministrator,
        FuturisticClass::NoSqlSpecialist,
        FuturisticClass::ProtocolArbiter,
        FuturisticClass::CodecKeeper,
        FuturisticClass::DevOpsEngineer,
        FuturisticClass::IaCArchitect,
        FuturisticClass::MobileDeveloper,
        FuturisticClass::VirtualArchitect,
        FuturisticClass::Assets3DDesigner,
        FuturisticClass::AcousticDesigner,
        FuturisticClass::FpgaEngineer,
        FuturisticClass::PcbLayoutEngineer,
        FuturisticClass::RedTeamOperator,
        FuturisticClass::BlueTeamOperator,
        FuturisticClass::QaEngineer,
        FuturisticClass::CodeSanitarian,
        FuturisticClass::Chronicler,
        FuturisticClass::DesktopConfigurator,
    ];

    #[test]
    fn every_class_generates_valid_pixel_svg_and_roundtrips_slug() {
        for cls in ALL_CLASSES {
            let slug = cls.slug();
            assert_eq!(FuturisticClass::from_slug(slug), Some(cls));
            let svg = generate_sprite_svg(cls, 32);
            assert!(svg.contains(r#"shape-rendering="crispEdges""#));
            assert!(svg.contains("<rect "));
            assert!(svg.contains(cls.as_str()));
        }
    }
}
