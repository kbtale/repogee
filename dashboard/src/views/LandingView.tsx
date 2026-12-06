import { createSignal, Show } from 'solid-js'
import type { ThemeMode } from '../types'
import { validateRepoSlug } from '../utils/rpg'
import { GitHubIcon, SearchIcon, ShieldIcon } from '../components/BrandIcons'
import { BrandMark, Button, ThemeToggle } from '../components/UI'
import { HeroGitCanvas } from '../components/landing/HeroGitCanvas'
import { HeroActionArena } from '../components/landing/HeroActionArena'
import { ClassMarqueeStage } from '../components/landing/ClassMarqueeStage'
import { LaunchpadSection } from '../components/landing/LaunchpadSection'
import { GitHubConnectButton } from '../components/landing/GitHubConnectButton'

interface LandingViewProps {
  onLogin: () => void
  onExploreRepo: (repoFullName: string) => void
  onNotify?: (message: string) => void
  theme: ThemeMode
  onToggleTheme: () => void
}

export default function LandingView(props: LandingViewProps) {
  const [repoInput, setRepoInput] = createSignal('')
  const [inputError, setInputError] = createSignal<string | null>(null)
  const [pulseCount, setPulseCount] = createSignal(0)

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
    <div class="min-h-screen w-full flex flex-col bg-theme-bg text-theme-primary transition-colors duration-150 overflow-x-hidden">
      <header class="sticky top-0 z-50 w-full border-b border-theme-border/70 bg-theme-bg/88 backdrop-blur-md">
        <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <BrandMark onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />

          <nav class="hidden md:flex items-center gap-8" aria-label="Primary navigation">
            <button
              type="button"
              onClick={() => scrollToSection('classes')}
              class="text-xs font-montserrat uppercase font-bold tracking-widest text-theme-secondary hover:text-theme-primary transition-colors cursor-pointer"
            >
              Classes
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('install')}
              class="text-xs font-montserrat uppercase font-bold tracking-widest text-theme-secondary hover:text-theme-primary transition-colors cursor-pointer"
            >
              Install
            </button>
            <a
              href="https://github.com/kbtale/repogee"
              target="_blank"
              rel="noopener noreferrer"
              class="text-xs font-montserrat uppercase font-bold tracking-widest text-theme-secondary hover:text-theme-primary transition-colors no-underline"
            >
              GitHub
            </a>
          </nav>

          <div class="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <ThemeToggle theme={props.theme} onToggle={props.onToggleTheme} />
            <Button variant="secondary" onClick={props.onLogin} class="py-2 px-4 sm:px-5">
              <span>Sign in</span>
            </Button>
          </div>
        </div>
      </header>

      <main class="flex-1 w-full">
        <section class="relative landing-hero-surface w-full overflow-hidden">
          <HeroGitCanvas theme={props.theme} pulseCount={pulseCount()} />

          <div class="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div class="lg:col-span-6 flex flex-col gap-7">
                <h1 class="landing-enter font-montserrat text-5xl sm:text-6xl lg:text-[74px] font-extrabold tracking-tight leading-[0.98] m-0 text-theme-primary">
                  SHIP CODE.
                  <span class="block text-theme-accent mt-1">LEVEL UP.</span>
                </h1>

                <p class="landing-enter landing-enter-delay-1 font-molengo text-lg sm:text-2xl text-theme-secondary leading-snug max-w-lg m-0">
                  Turn your GitHub repo into a live RPG. Every PR, review, and release earns XP right inside SCORE.md.
                </p>

                <div class="landing-enter landing-enter-delay-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                  <GitHubConnectButton onClick={props.onLogin} class="w-full sm:w-auto sm:min-w-[272px]" />
                  <button
                    type="button"
                    onClick={() => scrollToSection('install')}
                    class="h-[57px] px-7 rounded-2xl border border-theme-border bg-theme-card/60 backdrop-blur-sm font-montserrat font-bold text-xs tracking-widest uppercase text-theme-primary hover:border-theme-accent hover:text-theme-accent transition-[border-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer"
                  >
                    3-Click Setup
                  </button>
                </div>

                <div class="landing-enter landing-enter-delay-2 max-w-lg pt-1">
                  <form
                    onSubmit={handleExploreSubmit}
                    class="w-full rounded-2xl border border-theme-border bg-theme-card/95 backdrop-blur-md p-1.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 focus-within:border-theme-accent transition-colors"
                  >
                    <div class="flex-1 flex items-stretch min-w-0 rounded-xl overflow-hidden border border-theme-border bg-theme-card">
                      <span class="inline-flex items-center gap-2 px-3 bg-[var(--theme-prefix-bg)] border-r border-theme-border text-[var(--theme-prefix-ink)] select-none shrink-0">
                        <SearchIcon class="w-3.5 h-3.5 shrink-0 opacity-85" />
                        <span class="font-mono-code text-xs font-semibold">
                          github.com/
                        </span>
                      </span>
                      <input
                        id="inspect-repo-input"
                        name="repo"
                        type="text"
                        value={repoInput()}
                        onInput={(e) => {
                          setRepoInput(e.currentTarget.value)
                          if (inputError()) setInputError(null)
                        }}
                        placeholder="owner/repo"
                        aria-label="Inspect any public repository SCORE.md (owner/repo)"
                        autocomplete="off"
                        spellcheck={false}
                        class="w-full py-2.5 px-3 bg-transparent border-none font-mono-code text-xs sm:text-sm font-semibold text-theme-primary placeholder:font-normal placeholder:text-theme-glaucous/60 focus:outline-none min-w-0"
                      />
                    </div>
                    <Button
                      type="submit"
                      variant="secondary"
                      class="w-full sm:w-auto py-2.5 px-5 rounded-xl shrink-0"
                    >
                      <span>Inspect</span>
                    </Button>
                  </form>

                  <Show when={inputError()}>
                    {(err) => (
                      <p class="text-xs text-theme-accent font-hind mt-2 mb-0" role="alert">
                        {err()}
                      </p>
                    )}
                  </Show>
                </div>
              </div>

              <div class="lg:col-span-6 landing-enter landing-enter-delay-2">
                <HeroActionArena onActionPulse={() => setPulseCount((n) => n + 1)} />
              </div>
            </div>
          </div>
        </section>

        <ClassMarqueeStage />

        <LaunchpadSection onLogin={props.onLogin} onNotify={props.onNotify} />

        <section class="landing-invert-band w-full py-20 sm:py-28 border-t border-[var(--theme-invert-border)]">
          <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-12">
            <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <h2 class="font-montserrat text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[0.98] m-0 text-[var(--theme-invert-primary)]">
                NO DATABASE.
                <span class="block text-theme-accent mt-1">JUST GIT.</span>
              </h2>

              <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 w-full sm:w-auto shrink-0">
                <GitHubConnectButton
                  onClick={props.onLogin}
                  inverted
                  class="w-full sm:w-auto sm:min-w-[272px]"
                />
                <a
                  href="https://github.com/kbtale/repogee"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="w-full sm:w-auto h-[57px] px-7 rounded-2xl font-montserrat font-bold text-xs tracking-widest uppercase border border-[var(--theme-invert-border)] text-[var(--theme-invert-primary)] hover:border-theme-accent hover:text-theme-accent transition-colors inline-flex items-center justify-center gap-2.5 no-underline"
                >
                  <GitHubIcon class="w-4 h-4 shrink-0" />
                  <span>Star on GitHub</span>
                </a>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 pt-8 border-t border-[var(--theme-invert-border)]">
              <div class="rounded-2xl border border-[var(--theme-invert-border)] bg-[var(--theme-invert-surface)] p-5 flex items-start gap-3.5">
                <span class="w-9 h-9 rounded-xl bg-[var(--theme-accent-soft)] border border-[var(--theme-accent-border)] text-theme-accent flex items-center justify-center shrink-0">
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <path d="M14 2v6h6" />
                    <path d="M8 13h8" />
                    <path d="M8 17h5" />
                  </svg>
                </span>
                <div>
                  <div class="font-montserrat font-bold text-sm text-[var(--theme-invert-primary)]">
                    SCORE.md at repo root
                  </div>
                  <p class="font-hind text-xs leading-relaxed mt-1 mb-0 text-[var(--theme-invert-secondary)]">
                    Every contributor rank and XP balance is versioned directly in Git. Fork-friendly and zero lock-in.
                  </p>
                </div>
              </div>

              <div class="rounded-2xl border border-[var(--theme-invert-border)] bg-[var(--theme-invert-surface)] p-5 flex items-start gap-3.5">
                <span class="w-9 h-9 rounded-xl bg-[var(--theme-accent-soft)] border border-[var(--theme-accent-border)] text-theme-accent flex items-center justify-center shrink-0">
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                </span>
                <div>
                  <div class="font-montserrat font-bold text-sm text-[var(--theme-invert-primary)]">
                    Automatic bot filtering
                  </div>
                  <p class="font-hind text-xs leading-relaxed mt-1 mb-0 text-[var(--theme-invert-secondary)]">
                    Dependabot, Renovate, and CI commits are filtered out automatically with built-in loop protection.
                  </p>
                </div>
              </div>

              <div class="rounded-2xl border border-[var(--theme-invert-border)] bg-[var(--theme-invert-surface)] p-5 flex items-start gap-3.5">
                <span class="w-9 h-9 rounded-xl bg-[var(--theme-accent-soft)] border border-[var(--theme-accent-border)] text-theme-accent flex items-center justify-center shrink-0">
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="m18 16 4-4-4-4" />
                    <path d="m6 8-4 4 4 4" />
                    <path d="m14.5 4-5 16" />
                  </svg>
                </span>
                <div>
                  <div class="font-montserrat font-bold text-sm text-[var(--theme-invert-primary)]">
                    Open source (GNU GPL v3)
                  </div>
                  <p class="font-hind text-xs leading-relaxed mt-1 mb-0 text-[var(--theme-invert-secondary)]">
                    Auditable Rust engine and SolidJS dashboard. Inspect every scoring rule straight in the repo.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer class="w-full border-t border-theme-border/60 bg-theme-bg">
        <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <BrandMark onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />

          <div class="flex items-center gap-5 flex-wrap justify-center text-xs font-mono-code text-theme-secondary">
            <a
              href="https://github.com/kbtale/repogee"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1.5 text-theme-primary hover:text-theme-accent transition-colors no-underline"
            >
              <GitHubIcon class="w-3.5 h-3.5" />
              <span>kbtale/repogee</span>
            </a>
            <span>GNU GPL v3</span>
            <span class="inline-flex items-center gap-1.5">
              <ShieldIcon class="w-3.5 h-3.5" />
              <span>v1.0</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}
