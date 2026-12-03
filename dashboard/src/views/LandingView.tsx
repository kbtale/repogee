import { createSignal, For, Show } from 'solid-js'
import { DEMO_CONTRIBUTORS, DEMO_REPO_NAME } from '../data/demoRepo'
import type { ThemeMode } from '../types'
import { formatXPNumber, validateRepoSlug } from '../utils/rpg'
import { GitHubIcon, SearchIcon, ShieldIcon, TrophyIcon } from '../components/BrandIcons'
import { BrandMark, Button, Card, PillHeader, ThemeToggle } from '../components/UI'

interface LandingViewProps {
  onLogin: () => void
  onOpenDemo: () => void
  onExploreRepo: (repoFullName: string) => void
  theme: ThemeMode
  onToggleTheme: () => void
}

export default function LandingView(props: LandingViewProps) {
  const [repoInput, setRepoInput] = createSignal('')
  const [inputError, setInputError] = createSignal<string | null>(null)

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
    }
  }

  const handleExploreSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    const slug = validateRepoSlug(repoInput())
    if (!slug) {
      setInputError('Enter a public GitHub repository as owner/repo (for example, kbtale/repogee).')
      return
    }
    setInputError(null)
    props.onExploreRepo(slug)
  }

  return (
    <div class="min-h-screen w-full flex flex-col bg-theme-bg transition-colors duration-150 overflow-x-hidden pb-16">
      <PillHeader>
        <BrandMark />

        <div class="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => scrollToSection('how-it-works')}
            class="hidden md:block text-xs font-montserrat uppercase font-semibold text-theme-secondary hover:text-theme-primary px-3 py-1 cursor-pointer transition-colors"
          >
            How it works
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('features-section')}
            class="hidden md:block text-xs font-montserrat uppercase font-semibold text-theme-secondary hover:text-theme-primary px-3 py-1 cursor-pointer transition-colors"
          >
            Features
          </button>
          <ThemeToggle theme={props.theme} onToggle={props.onToggleTheme} />
          <Button variant="secondary" onClick={props.onLogin} class="py-2 px-4 sm:px-5">
            <span>Sign in</span>
          </Button>
        </div>
      </PillHeader>

      <section class="max-w-5xl w-full mx-auto px-4 sm:px-6 pt-12 sm:pt-20 pb-14 flex flex-col items-center text-center">
        <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-theme-border bg-theme-card text-[11px] font-montserrat font-bold uppercase tracking-widest text-theme-secondary mb-6">
          <span class="w-2 h-2 rounded-full bg-theme-accent" />
          <span>Stateless SCORE.md RPG Engine</span>
        </div>

        <h1 class="font-montserrat text-4xl sm:text-6xl font-extrabold text-theme-primary tracking-tight leading-[1.08] max-w-4xl mb-5 mt-0">
          Turn every GitHub repo into a live RPG leaderboard
        </h1>

        <p class="font-molengo text-lg sm:text-xl text-theme-secondary max-w-2xl mb-9 mt-0 leading-relaxed">
          Award XP for merged PRs, reviews, and issues. Assign 27 developer classes directly in SCORE.md with zero databases and 3-click setup.
        </p>

        <div class="flex flex-col sm:flex-row items-center gap-3.5 w-full sm:w-auto justify-center mb-10">
          <Button variant="primary" onClick={props.onLogin} class="w-full sm:w-auto py-4 px-8">
            <GitHubIcon class="w-4 h-4 shrink-0" />
            <span>Connect with GitHub</span>
          </Button>
          <Button variant="outline" onClick={props.onOpenDemo} class="w-full sm:w-auto py-4 px-8">
            <TrophyIcon class="w-4 h-4 shrink-0" />
            <span>Try Live Demo</span>
          </Button>
        </div>

        <form
          onSubmit={handleExploreSubmit}
          class="w-full max-w-2xl bg-theme-card border border-theme-border rounded-3xl sm:rounded-full p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shadow-sm"
        >
          <div class="relative flex-1 flex items-center">
            <span class="pl-3.5 pr-2 text-theme-glaucous flex items-center">
              <SearchIcon class="w-4 h-4" />
            </span>
            <input
              type="text"
              value={repoInput()}
              onInput={(e) => {
                setRepoInput(e.currentTarget.value)
                if (inputError()) setInputError(null)
              }}
              placeholder="Explore any public repo (e.g. kbtale/repogee) without login"
              aria-label="Public GitHub repository owner and name"
              class="w-full py-2.5 pr-3 bg-transparent border-none text-sm text-theme-primary placeholder-theme-glaucous/70 font-hind focus:outline-none"
            />
          </div>
          <Button type="submit" variant="secondary" class="py-2.5 px-6 shrink-0">
            <span>Explore Repo</span>
          </Button>
        </form>

        <Show when={inputError()}>
          {(err) => (
            <p class="text-xs text-theme-accent font-hind mt-2.5 mb-0" role="alert">
              {err()}
            </p>
          )}
        </Show>

        <div class="mt-3 flex items-center justify-center gap-2 flex-wrap text-xs text-theme-secondary font-hind">
          <span>Quick preview:</span>
          <button
            type="button"
            onClick={props.onOpenDemo}
            class="underline underline-offset-4 hover:text-theme-accent transition-colors cursor-pointer font-semibold"
          >
            {DEMO_REPO_NAME} (Live Showcase)
          </button>
        </div>

        <div class="w-full mt-12 bg-theme-card border border-theme-border rounded-3xl p-5 sm:p-7 text-left shadow-lg">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-theme-border/40">
            <div class="flex items-center gap-2.5">
              <div
                style={{
                  'background-color': 'var(--theme-accent-soft)',
                  'border-color': 'var(--theme-accent-border)',
                }}
                class="w-7 h-7 rounded-full border flex items-center justify-center text-theme-accent shrink-0"
              >
                <ShieldIcon class="w-3.5 h-3.5" />
              </div>
              <div>
                <div class="font-montserrat font-extrabold text-xs uppercase tracking-widest text-theme-primary">
                  {DEMO_REPO_NAME} / SCORE.md
                </div>
                <div class="text-[11px] text-theme-secondary font-hind">
                  Live RPG Guild Snapshot
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={props.onOpenDemo}
              class="badge badge-accent cursor-pointer hover:opacity-85 transition-opacity"
            >
              Open Full Board
            </button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            <For each={DEMO_CONTRIBUTORS.slice(0, 3)}>
              {(member, idx) => (
                <button
                  type="button"
                  onClick={props.onOpenDemo}
                  class="text-left p-4 rounded-2xl bg-theme-bg border border-theme-border/50 hover:border-theme-accent transition-colors flex flex-col gap-2 cursor-pointer"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-montserrat font-bold text-xs text-theme-primary truncate">
                      #{idx() + 1} @{member.username}
                    </span>
                    <span class="font-montserrat font-extrabold text-xs text-theme-accent">
                      LVL {member.level}
                    </span>
                  </div>
                  <div class="text-[11px] text-theme-secondary font-molengo truncate">
                    {member.class}: {member.subclass}
                  </div>
                  <div class="text-[11px] text-theme-primary/80 font-montserrat font-bold">
                    {formatXPNumber(member.xp)} XP
                  </div>
                </button>
              )}
            </For>
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        class="max-w-6xl w-full mx-auto px-4 sm:px-6 py-14 border-t border-theme-border/40"
      >
        <div class="text-center mb-12">
          <h2 class="font-montserrat text-2xl sm:text-4xl font-extrabold text-theme-primary tracking-tight mb-2 mt-0">
            Live in 3 Clicks
          </h2>
          <p class="font-molengo text-base sm:text-lg text-theme-secondary m-0">
            Zero databases, zero external lock-in, Git stays the source of truth
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card class="flex flex-col justify-between gap-6">
            <div>
              <div class="text-[11px] text-theme-accent font-montserrat uppercase tracking-widest font-extrabold mb-3">
                Click 01
              </div>
              <h3 class="font-montserrat font-bold text-base text-theme-primary mb-2 mt-0 uppercase tracking-wide">
                Sign In with GitHub
              </h3>
              <p class="text-sm text-theme-secondary font-hind leading-relaxed m-0">
                Authenticate securely with HttpOnly session cookies and minimal scopes, or explore any public repo first with no account.
              </p>
            </div>
          </Card>

          <Card class="flex flex-col justify-between gap-6">
            <div>
              <div class="text-[11px] text-theme-accent font-montserrat uppercase tracking-widest font-extrabold mb-3">
                Click 02
              </div>
              <h3 class="font-montserrat font-bold text-base text-theme-primary mb-2 mt-0 uppercase tracking-wide">
                Connect Your Repo
              </h3>
              <p class="text-sm text-theme-secondary font-hind leading-relaxed m-0">
                Pick a repository to seed SCORE.md with contributor XP and language-aware RPG classes, or copy the 1-file GitHub Action YAML.
              </p>
            </div>
          </Card>

          <Card class="flex flex-col justify-between gap-6">
            <div>
              <div class="text-[11px] text-theme-accent font-montserrat uppercase tracking-widest font-extrabold mb-3">
                Click 03
              </div>
              <h3 class="font-montserrat font-bold text-base text-theme-primary mb-2 mt-0 uppercase tracking-wide">
                Share Live Badges
              </h3>
              <p class="text-sm text-theme-secondary font-hind leading-relaxed m-0">
                Inspect contributor character sheets, track team cadence, and copy live SVG badges and profile cards straight into README.md.
              </p>
            </div>
          </Card>
        </div>
      </section>

      <section
        id="features-section"
        class="max-w-6xl w-full mx-auto px-4 sm:px-6 py-14 border-t border-theme-border/40"
      >
        <div class="text-center mb-12">
          <h2 class="font-montserrat text-2xl sm:text-4xl font-extrabold text-theme-primary tracking-tight m-0">
            Built for Real Maintainers
          </h2>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card class="flex flex-col gap-2">
            <h3 class="font-montserrat font-bold text-base text-theme-primary m-0 uppercase tracking-wide">
              Stateless SCORE.md Storage
            </h3>
            <p class="text-sm text-theme-secondary font-hind leading-relaxed m-0">
              Every contributor level, class, and XP balance lives in a clean Markdown table at your repository root with optimistic concurrency retries.
            </p>
          </Card>

          <Card class="flex flex-col gap-2">
            <h3 class="font-montserrat font-bold text-base text-theme-primary m-0 uppercase tracking-wide">
              27 Dynamic RPG Classes
            </h3>
            <p class="text-sm text-theme-secondary font-hind leading-relaxed m-0">
              From Systems Engineer: Rust Vanguard to Frontend Artisan: TypeScript Sculptor and IaC Architect: Terraform Terraformer.
            </p>
          </Card>

          <Card class="flex flex-col gap-2">
            <h3 class="font-montserrat font-bold text-base text-theme-primary m-0 uppercase tracking-wide">
              Customizable .repogee.yml
            </h3>
            <p class="text-sm text-theme-secondary font-hind leading-relaxed m-0">
              Filter bots automatically, tune XP multipliers per event, choose App or Action mode, and toggle opt-in PR level-up comments.
            </p>
          </Card>

          <Card class="flex flex-col gap-2">
            <h3 class="font-montserrat font-bold text-base text-theme-primary m-0 uppercase tracking-wide">
              Clickable Character Sheets
            </h3>
            <p class="text-sm text-theme-secondary font-hind leading-relaxed m-0">
              Inspect level progress, active streak multipliers, earned feats, and 1-click copyable SVG badge embeds for any contributor.
            </p>
          </Card>
        </div>
      </section>

      <footer class="max-w-6xl w-full mx-auto px-4 sm:px-6 mt-8 border-t border-theme-border/30 pt-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-theme-secondary font-hind">
        <BrandMark />
        <div class="flex items-center gap-5 flex-wrap justify-center">
          <Button
            href="https://github.com/kbtale/repogee"
            target="_blank"
            variant="outline"
            class="py-2 px-4 text-[10px]"
          >
            <GitHubIcon class="w-3.5 h-3.5" />
            <span>GitHub</span>
          </Button>
          <span>Open Source under GNU GPL v3.</span>
        </div>
      </footer>
    </div>
  )
}
