import { createSignal, Show } from 'solid-js'
import type { ThemeMode } from '../types'
import { validateRepoSlug } from '../utils/rpg'
import { GitHubIcon, SearchIcon, ShieldIcon } from '../components/BrandIcons'
import { BrandMark, Button, Card, PillHeader, ThemeToggle } from '../components/UI'

interface LandingViewProps {
  onLogin: () => void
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
      setInputError('Enter a public GitHub repository as owner/repo.')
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

      <section class="max-w-5xl w-full mx-auto px-4 sm:px-6 pt-14 sm:pt-24 pb-16 flex flex-col items-center text-center">
        <div
          style={{
            'background-color': 'var(--theme-accent-soft)',
            'border-color': 'var(--theme-accent-border)',
          }}
          class="w-16 h-16 rounded-full border flex items-center justify-center mb-7 text-theme-accent"
        >
          <ShieldIcon class="w-8 h-8" />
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
          <Button
            variant="outline"
            onClick={() => scrollToSection('how-it-works')}
            class="w-full sm:w-auto py-4 px-8"
          >
            <span>How It Works</span>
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
              placeholder="Inspect a public repository SCORE.md (owner/repo)"
              aria-label="Public GitHub repository owner and name"
              class="w-full py-2.5 pr-3 bg-transparent border-none text-sm text-theme-primary placeholder-theme-glaucous/70 font-hind focus:outline-none"
            />
          </div>
          <Button type="submit" variant="secondary" class="py-2.5 px-6 shrink-0">
            <span>Inspect Repo</span>
          </Button>
        </form>

        <Show when={inputError()}>
          {(err) => (
            <p class="text-xs text-theme-accent font-hind mt-2.5 mb-0" role="alert">
              {err()}
            </p>
          )}
        </Show>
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
                Authenticate securely with HttpOnly session cookies and minimal scopes, or inspect any public repository directly.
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
