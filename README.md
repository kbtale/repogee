# Repogee

**Gamify your GitHub repository contributions with zero databases.**

Repogee turns pull requests, code reviews, issues, releases, and commits into a stateless, Git-backed RPG leaderboard. Contributors earn XP, level up, unlock feat bonuses, and gain dynamic `Class: Subclass` developer profiles across **27 classes** written directly into `SCORE.md` at the root of your repository.

No external database is required. Git remains your single source of truth, paired with an interactive dashboard (`repogee.com`) and live embeddable SVG badges.

## Quick Setup (3 Clicks)

Choose **either** Hosted GitHub App Mode **or** Zero-Server GitHub Action Mode for a repository (never enable both on the same repo to avoid duplicate updates).

### Option 1: Hosted GitHub App Mode (Recommended)
1. Click **Connect with GitHub** on the Repogee dashboard (or inspect any public repository `SCORE.md` directly with zero login).
2. Click **Connect Repo** on any repository where the Repogee GitHub App is installed.
3. Open the live leaderboard, inspect contributor character sheets, and copy live SVG badges into your `README.md`.

### Option 2: GitHub Action Mode (Zero Server, No Fork Required)
Add `.github/workflows/repogee.yml` to your repository:

```yaml
name: Repogee Leaderboard

on:
  pull_request:
    types: [opened, closed]
  issues:
    types: [opened, closed]
  issue_comment:
    types: [created]
  pull_request_review:
    types: [submitted]
  push:
    branches: [main]

permissions:
  contents: write

jobs:
  gamify:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout Code
        uses: actions/checkout@v7
        with:
          fetch-depth: 0

      - name: Run Repogee Leaderboard
        uses: kbtale/repogee@v1
```

Tagged releases (`@v1`) download a prebuilt Linux binary automatically for fast runs, falling back to a cached Cargo build on untagged branches.

## Customizing with `.repogee.yml`

Add an optional `.repogee.yml` file to your repository root to tailor scoring, bot filtering, and level-up notifications:

```yaml
mode: app
score_path: SCORE.md
ignore_bots: true
ignore_users:
  - release-automation
level_up_comments: true
xp_multiplier: 1.0
xp:
  merge_pr: 50
  open_pr: 10
  close_issue: 30
  open_issue: 10
  open_detailed_issue: 15
  approved_review: 25
  comment: 2
  push_main: 10
  release: 100
  wiki: 20
```

## Live SVG Badges & Profile Cards

Embed live contributor badges in any `README.md` or GitHub profile:

```markdown
![Repogee Badge](https://repogee.com/api/badge/<owner>/<repo>/<username>)
![Repogee Profile Card](https://repogee.com/api/card/<owner>/<repo>/<username>)
```

## Class System

Repogee assigns each developer a dynamic profile in the format `Class: Subclass` from the files they modify:

| Class | Thematic Focus | Role Suffix | Examples |
| --- | --- | --- | --- |
| `Systems Engineer` | Silicon Forge | `Vanguard` | `Rust Vanguard`, `C++ Vanguard` |
| `Compute Architect` | GPU Acceleration | `Accelerator` | `CUDA Accelerator`, `GLSL Accelerator` |
| `Backend Developer` | Enterprise Code | `Architect` | `Java Architect`, `C# Architect` |
| `Declarative Mathematician` | Functional Purity | `Purist` | `Haskell Purist`, `Elixir Purist` |
| `Logic Inquisitor` | Formal Verification | `Inquisitor` | `Prolog Inquisitor`, `Agda Inquisitor` |
| `Frontend Artisan` | Pixel Artistry | `Sculptor` | `TypeScript Sculptor`, `React/TSX Sculptor` |
| `Style Sculptor` | Visual Aesthetics | `Weaver` | `CSS Weaver`, `Sass Weaver` |
| `Data Alchemist` | Statistical Sorcery | `Sorcerer` | `Python Sorcerer`, `R Sorcerer` |
| `Bioinformatician` | Organic Computation | `Sequencer` | `FASTA/BAM Sequencer`, `PDB Sequencer` |
| `Database Administrator` | Data Sovereignty | `Archivist` | `SQL Archivist`, `SQLite Archivist` |
| `NoSQL Specialist` | Schemaless Void | `Indexer` | `MongoDB Indexer`, `Redis Indexer` |
| `Protocol Arbiter` | Interface Harmony | `Sentinel` | `GraphQL Sentinel`, `Protobuf Sentinel` |
| `Codec Keeper` | Data Crypts | `Keeper` | `JSON Keeper`, `YAML Keeper` |
| `DevOps Engineer` | Automation Void | `Commander` | `DevOps Commander` |
| `IaC Architect` | Declarative Systems | `Terraformer` | `Terraform Terraformer`, `Nix Terraformer` |
| `Mobile Developer` | Handheld Horizons | `Operator` | `Android Operator`, `Flutter Dart Operator` |
| `Virtual Architect` | Reality Forging | `Weaver` | `Unity Weaver`, `Godot Weaver` |
| `3D Designer` | Geometric Space | `Sculptor` | `Blender Sculptor`, `CAD Model Sculptor` |
| `Acoustic Designer` | Sonic Synthesis | `Composer` | `VST Plugin Composer`, `SuperCollider Composer` |
| `FPGA Engineer` | Gate Array Logic | `Alchemist` | `Verilog Alchemist`, `VHDL Alchemist` |
| `PCB Layout Engineer` | Copper Flow | `Circuit Weaver` | `KiCad Circuit Weaver`, `Altium Circuit Weaver` |
| `Red Team Operator` | Infiltration Tactics | `Infiltrator` | `Wireshark Infiltrator`, `Nmap Infiltrator` |
| `Blue Team Operator` | Shielding Signatures | `Specter` | `YARA Specter`, `Snort Rules Specter` |
| `QA Engineer` | Chaos Tamer | `Tester` | `Gherkin Feature Tester`, `Robot Framework Tester` |
| `Code Sanitarian` | Workspace Sanitation | `Purifier` | `Git/Linter Purifier` |
| `Chronicler` | Scribal Archives | `Scribe` | `Markdown Scribe`, `LaTeX Scribe` |
| `Desktop Configurator` | Desktop Ecosystem | `Integrator` | `Linux Desktop Integrator`, `Windows Registry Integrator` |

## Feats & XP Modifiers

### Core Actions
- **Publish a Production Release**: `+100 XP`
- **Merge a Pull Request**: `+50 XP`
- **Close an Issue (Completed)**: `+30 XP`
- **Submit an Approved PR Review**: `+25 XP`
- **Contribute to Wiki**: `+20 XP` per page
- **Answer a Discussion**: `+20 XP`
- **Open a Detailed Issue (>= 100 chars)**: `+15 XP`
- **Open a Pull Request / Issue / Discussion**: `+10 XP`
- **Inline PR Review / Commit Comment / Assignment / Review Request**: `+5 XP`
- **Discussion Comment**: `+3 XP`
- **Issue Comment**: `+2 XP`

### Bonus Feats & Streaks
- **The Colossal Contribution**: `+40 XP` for a merged PR altering `> 500` lines
- **The Refactoring Wizard**: `+25 XP` for a merged PR touching `> 5` files with `0` newly added files
- **The Heavy Lifter**: `+20 XP` for a merged PR altering `151-500` lines
- **The Precision Strike**: `+20 XP` for a surgical merged PR altering `1-3` lines
- **The Clean Slate**: `+20 XP` for a merged PR deleting more lines than it adds
- **The Epic Issue**: `+20 XP` for an issue with a description `> 500` characters
- **The Architect**: `+15 XP` for a merged PR introducing new files
- **The Documentation Evangelist**: `+15 XP` for a merged PR modifying only documentation files (`.md`, `.txt`, `.rst`, `.tex`, `.adoc`)
- **The Quick Merger**: `+15 XP` for a PR opened and merged in under `2` hours
- **The Squasher**: `+15 XP` for completing an issue labeled `bug`
- **The Thorough Mentor**: `+15 XP` for requesting changes with `> 150` characters of review feedback
- **The Batch Committer**: `+15 XP` for pushing `5+` commits together
- **The Direct Committer**: `+10 XP` for pushing directly to `main` or `master`
- **The Protocol Bonus**: `+10 XP` for updating both source and documentation/config files in one PR
- **Daily Streak**: `+15%` XP multiplier when active within the last 24 hours
- **3-Day Momentum**: `+10%` XP multiplier when active within the last 24-72 hours

## Leveling Formula

Levels are calculated using:
$$\text{Level} = \lfloor 0.25 \times \sqrt{\text{XP}} \rfloor$$

## Self-Hosting (Server Mode)

Copy `.env.example` to `.env` and configure your GitHub App credentials:

```env
GITHUB_APP_ID=123456
GITHUB_PRIVATE_KEY_PATH=/path/to/your/private-key.pem
GITHUB_WEBHOOK_SECRET=your_webhook_secret
GITHUB_CLIENT_ID=your_app_client_id
GITHUB_CLIENT_SECRET=your_app_client_secret
PORT=8080
HOST=0.0.0.0
BASE_URL=https://repogee.example.com
FRONTEND_URL=https://repogee.example.com
```

Run locally:

```bash
cargo run
```

## Verification

```bash
cargo fmt --check
cargo clippy --all-targets --all-features -- -D warnings
cargo test
npm --prefix dashboard run typecheck
npm --prefix dashboard test
npm --prefix dashboard run build
```
