import { createSignal, Show } from 'solid-js'
import { buildActionWorkflowYaml, buildRepogeeConfigYaml } from '../../utils/rpg'
import { CheckIcon, CopyIcon } from '../BrandIcons'
import { GitHubConnectButton } from './GitHubConnectButton'

interface LaunchpadSectionProps {
  onLogin: () => void
  onNotify?: (message: string) => void
}

export function LaunchpadSection(props: LaunchpadSectionProps) {
  const [showAdvanced, setShowAdvanced] = createSignal(false)
  const [advancedTab, setAdvancedTab] = createSignal<'action' | 'config'>('action')
  const [copiedKey, setCopiedKey] = createSignal<string | null>(null)

  const actionYaml = buildActionWorkflowYaml()
  const configYaml = buildRepogeeConfigYaml()

  const copyCode = async (key: string, text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      props.onNotify?.(message)
      setTimeout(() => setCopiedKey(null), 1800)
    } catch {
      props.onNotify?.('Could not access clipboard.')
    }
  }

  return (
    <section
      id="install"
      class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 border-t border-theme-border/60"
    >
      <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
        <h2 class="font-montserrat text-4xl sm:text-5xl lg:text-6xl font-extrabold text-theme-primary tracking-tight leading-[1.04] m-0">
          Live in 3 clicks.
        </h2>
        <p class="font-molengo text-lg text-theme-secondary m-0 max-w-md">
          Fully automated through the GitHub App. No servers to host, no YAML required.
        </p>
      </div>

      <div class="rounded-3xl border border-theme-border bg-theme-card p-6 sm:p-10 flex flex-col gap-8">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div class="rounded-2xl border border-theme-borderSub bg-theme-bg p-6">
            <div class="font-mono-code text-3xl font-extrabold text-theme-accent">01</div>
            <h3 class="font-montserrat font-extrabold text-xl text-theme-primary mt-4 mb-2">
              Sign in with GitHub
            </h3>
            <p class="font-hind text-sm text-theme-secondary m-0 leading-relaxed">
              One OAuth click with minimal scopes and secure HttpOnly session cookies.
            </p>
          </div>

          <div class="rounded-2xl border border-theme-borderSub bg-theme-bg p-6">
            <div class="font-mono-code text-3xl font-extrabold text-theme-accent">02</div>
            <h3 class="font-montserrat font-extrabold text-xl text-theme-primary mt-4 mb-2">
              Pick your repository
            </h3>
            <p class="font-hind text-sm text-theme-secondary m-0 leading-relaxed">
              Repogee seeds SCORE.md automatically with contributor XP and language-aware classes.
            </p>
          </div>

          <div class="rounded-2xl border border-theme-borderSub bg-theme-bg p-6">
            <div class="font-mono-code text-3xl font-extrabold text-theme-accent">03</div>
            <h3 class="font-montserrat font-extrabold text-xl text-theme-primary mt-4 mb-2">
              Share live badges
            </h3>
            <p class="font-hind text-sm text-theme-secondary m-0 leading-relaxed">
              Open character sheets and copy live SVG badges and profile cards into README.md.
            </p>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 border-t border-theme-border">
          <div class="font-mono-code text-xs text-theme-secondary">
            Webhooks keep SCORE.md updated on every PR, review, issue, and release.
          </div>
          <GitHubConnectButton onClick={props.onLogin} class="w-full sm:w-auto sm:min-w-[272px]" />
        </div>
      </div>

      <div class="mt-6">
        <button
          type="button"
          onClick={() => setShowAdvanced((open) => !open)}
          aria-expanded={showAdvanced() ? 'true' : 'false'}
          class="inline-flex items-center gap-2 font-mono-code text-xs text-theme-secondary hover:text-theme-primary transition-colors cursor-pointer"
        >
          <span>Prefer self-hosted GitHub Actions or custom .repogee.yml rules?</span>
          <svg
            class={`w-4 h-4 text-theme-accent transition-transform duration-150 ${showAdvanced() ? 'rotate-180' : ''}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>

        <Show when={showAdvanced()}>
          <div class="mt-4 rounded-3xl border border-theme-border bg-[#070A13] text-[#F7F7FF] overflow-hidden shadow-2xl">
            <div class="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#223045] bg-[#0E1322]">
              <div class="flex items-center gap-2" role="tablist" aria-label="Self-hosted and config templates">
                <button
                  type="button"
                  role="tab"
                  aria-selected={advancedTab() === 'action' ? 'true' : 'false'}
                  onClick={() => setAdvancedTab('action')}
                  class={`px-3 py-1.5 rounded-lg font-mono-code text-xs font-semibold transition-colors cursor-pointer ${
                    advancedTab() === 'action'
                      ? 'bg-[#FE5F55] text-[#070A13]'
                      : 'text-[#BDD5EA] hover:text-[#F7F7FF]'
                  }`}
                >
                  .github/workflows/repogee.yml
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={advancedTab() === 'config' ? 'true' : 'false'}
                  onClick={() => setAdvancedTab('config')}
                  class={`px-3 py-1.5 rounded-lg font-mono-code text-xs font-semibold transition-colors cursor-pointer ${
                    advancedTab() === 'config'
                      ? 'bg-[#FE5F55] text-[#070A13]'
                      : 'text-[#BDD5EA] hover:text-[#F7F7FF]'
                  }`}
                >
                  .repogee.yml
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  advancedTab() === 'action'
                    ? copyCode('action', actionYaml, 'GitHub Action workflow copied!')
                    : copyCode('config', configYaml, '.repogee.yml copied!')
                }
                class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#161F2C] border border-[#2A3644] text-[#F7F7FF] font-montserrat text-[11px] font-bold uppercase tracking-wider hover:border-[#FE5F55] transition-colors cursor-pointer"
              >
                {copiedKey() === advancedTab() ? (
                  <CheckIcon class="w-3.5 h-3.5 text-[#FE5F55]" />
                ) : (
                  <CopyIcon class="w-3.5 h-3.5" />
                )}
                <span>{copiedKey() === advancedTab() ? 'Copied' : 'Copy YAML'}</span>
              </button>
            </div>

            <pre class="m-0 p-6 overflow-x-auto font-mono-code text-xs sm:text-sm leading-[1.7] text-[#E6EEF8]">
              <code>{advancedTab() === 'action' ? actionYaml : configYaml}</code>
            </pre>
          </div>
        </Show>
      </div>
    </section>
  )
}
