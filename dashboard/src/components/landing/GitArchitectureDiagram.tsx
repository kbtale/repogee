import { For } from 'solid-js'
import { ShieldIcon } from '../BrandIcons'

const REPOS = ['api', 'web', 'cli', 'core', 'docs', 'sdk']

export function GitArchitectureDiagram() {
  return (
    <div class="rounded-3xl border border-[var(--theme-invert-border)] bg-[var(--theme-invert-surface)] overflow-hidden">
      <div class="grid grid-cols-1 lg:grid-cols-2">
        <div class="p-6 sm:p-8 flex flex-col items-center justify-between gap-6 border-b lg:border-b-0 lg:border-r border-[var(--theme-invert-border)]">
          <div class="text-center flex flex-col gap-1">
            <div class="font-montserrat font-extrabold text-base sm:text-lg text-[var(--theme-invert-primary)] opacity-75">
              Centralized SaaS
            </div>
            <div class="font-mono-code text-xs text-[var(--theme-invert-secondary)] opacity-75">
              One shared vendor database
            </div>
          </div>

          <div class="w-full max-w-sm rounded-2xl border border-[var(--theme-invert-border)] bg-[var(--theme-invert-bg)]/70 p-4 flex flex-col gap-3 opacity-80">
            <div class="grid grid-cols-3 gap-2">
              <For each={REPOS}>
                {(name) => (
                  <div class="rounded-xl border border-[var(--theme-invert-border)] bg-[var(--theme-invert-surface)]/70 py-3 px-2 text-center font-mono-code text-xs font-semibold text-[var(--theme-invert-secondary)]">
                    {name}
                  </div>
                )}
              </For>
            </div>
            <div class="pt-2.5 border-t border-[var(--theme-invert-border)] flex items-center justify-between font-mono-code text-[10px] text-[var(--theme-invert-secondary)]">
              <span>SHARED_DB</span>
              <span>Vendor lock-in</span>
            </div>
          </div>

          <div class="font-mono-code text-[11px] text-[var(--theme-invert-secondary)] opacity-70 text-center">
            Fork a repo and its history vanishes.
          </div>
        </div>

        <div class="p-6 sm:p-8 flex flex-col items-center justify-between gap-5">
          <div class="text-center flex flex-col items-center gap-1">
            <div class="inline-flex items-center gap-2 font-montserrat font-extrabold text-base sm:text-lg text-[var(--theme-invert-primary)]">
              <ShieldIcon class="w-5 h-5 shrink-0" />
              <span>Repogee</span>
            </div>
            <div class="font-mono-code text-xs text-[var(--theme-invert-secondary)]">
              Isolated SCORE.md per repository
            </div>
          </div>

          <div class="w-full max-w-md flex flex-col items-center gap-2.5">
            <div class="w-full rounded-xl border border-[var(--theme-invert-border)] bg-[var(--theme-invert-bg)] px-4 py-2.5 flex items-center justify-between gap-3">
              <div class="flex items-center gap-2">
                <span class="w-2 h-2 rounded-full bg-theme-accent shrink-0" />
                <span class="font-montserrat font-bold text-xs text-[var(--theme-invert-primary)]">
                  Stateless Rust Engine
                </span>
              </div>
              <span class="font-mono-code text-[10px] font-semibold text-theme-accent">
                Zero DB · Bot Shield
              </span>
            </div>

            <div
              aria-hidden="true"
              class="h-4 border-l border-dashed border-[var(--theme-accent-border)]"
            />

            <div class="w-full rounded-2xl border border-dashed border-[var(--theme-accent-border)] bg-[var(--theme-invert-bg)]/60 p-3.5 sm:p-4 flex flex-col gap-3">
              <div class="text-center font-mono-code text-[10px] font-bold uppercase tracking-widest text-theme-accent">
                Git-Owned State Per Repo
              </div>
              <div class="grid grid-cols-3 gap-2">
                <For each={REPOS}>
                  {(name) => (
                    <div class="rounded-xl border border-[var(--theme-invert-border)] bg-[var(--theme-invert-surface)] hover:border-theme-accent transition-colors py-2.5 px-2 text-center flex flex-col items-center gap-0.5">
                      <span class="font-mono-code text-xs font-bold text-[var(--theme-invert-primary)]">
                        {name}
                      </span>
                      <span class="font-mono-code text-[10px] text-theme-accent">SCORE.md</span>
                    </div>
                  )}
                </For>
              </div>
            </div>
          </div>

          <div class="font-mono-code text-[11px] text-[var(--theme-invert-primary)] text-center">
            Fork-friendly, auditable, and versioned directly in Git.
          </div>
        </div>
      </div>

      <div class="px-6 py-4 border-t border-[var(--theme-invert-border)] flex flex-wrap items-center justify-between gap-3 font-mono-code text-[11px] text-[var(--theme-invert-secondary)]">
        <span class="inline-flex items-center gap-2">
          <span class="w-1.5 h-1.5 rounded-full bg-theme-accent" />
          <span>SCORE.md at repo root</span>
        </span>
        <span class="inline-flex items-center gap-2">
          <span class="w-1.5 h-1.5 rounded-full bg-theme-accent" />
          <span>Dependabot, Renovate &amp; CI bots ignored</span>
        </span>
        <span class="inline-flex items-center gap-2">
          <span class="w-1.5 h-1.5 rounded-full bg-theme-accent" />
          <span>Open source GNU GPL v3</span>
        </span>
      </div>
    </div>
  )
}
