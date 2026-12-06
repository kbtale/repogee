import { createSignal, For, Match, Show, Switch } from 'solid-js'
import { ShieldIcon } from '../BrandIcons'
import { ClassSprite } from '../ClassSprite'

type ActiveFile = 'score' | 'readme'
type ScoreTab = 'preview' | 'raw' | 'log'

const SCORE_ROWS = [
  {
    rank: 1,
    username: 'maya',
    role: 'Systems Engineer',
    subclass: 'Rust Vanguard',
    level: 14,
    xp: 3240,
    barWidth: 100,
    lastActive: '2026-12-06T14:22:00Z',
  },
  {
    rank: 2,
    username: 'devon',
    role: 'Frontend Artisan',
    subclass: 'TypeScript Sculptor',
    level: 11,
    xp: 2080,
    barWidth: 64,
    lastActive: '2026-12-06T10:05:00Z',
  },
  {
    rank: 3,
    username: 'sara',
    role: 'IaC Architect',
    subclass: 'Terraform Terraformer',
    level: 8,
    xp: 1120,
    barWidth: 35,
    lastActive: '2026-12-05T18:40:00Z',
  },
]

const RAW_LINES = [
  '# Repogee Leaderboard',
  '',
  '| Character | Username | Class | Level | XP | Last Active |',
  '| :---: | --- | --- | :---: | :---: | --- |',
  '| <img src="https://repogee.com/api/sprite/systems-engineer.svg" width="28" height="28" alt="Systems Engineer" /> | @maya | Systems Engineer: Rust Vanguard | 14 | 3240 | 2026-12-06T14:22:00Z |',
  '| <img src="https://repogee.com/api/sprite/frontend-artisan.svg" width="28" height="28" alt="Frontend Artisan" /> | @devon | Frontend Artisan: TypeScript Sculptor | 11 | 2080 | 2026-12-06T10:05:00Z |',
  '| <img src="https://repogee.com/api/sprite/iac-architect.svg" width="28" height="28" alt="IaC Architect" /> | @sara | IaC Architect: Terraform Terraformer | 8 | 1120 | 2026-12-05T18:40:00Z |',
]

const GIT_LOG_ROWS = [
  {
    sha: 'a4f91c2',
    message: 'chore: update repogee leaderboard [skip ci]',
    detail: '@maya merged PR #418',
    delta: '+58 XP',
    when: '2m ago',
  },
  {
    sha: '8b2d014',
    message: 'chore: update repogee leaderboard [skip ci]',
    detail: '@devon approved PR #415',
    delta: '+29 XP',
    when: '4h ago',
  },
  {
    sha: '1c0e44a',
    message: 'chore: initialize repogee SCORE.md [skip ci]',
    detail: 'Seeded 3 contributors from Git history',
    delta: 'Init',
    when: '2d ago',
  },
]

export function GitArchitectureDiagram() {
  const [activeFile, setActiveFile] = createSignal<ActiveFile>('score')
  const [scoreTab, setScoreTab] = createSignal<ScoreTab>('preview')

  return (
    <div class="rounded-3xl border border-[var(--theme-invert-border)] bg-[var(--theme-invert-surface)] overflow-hidden shadow-2xl">
      <div class="px-5 sm:px-6 py-3.5 border-b border-[var(--theme-invert-border)] bg-[var(--theme-invert-bg)]/60 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="w-6 h-6 rounded-lg bg-[var(--theme-accent-soft)] border border-[var(--theme-accent-border)] text-theme-accent flex items-center justify-center shrink-0">
            <svg
              class="w-3.5 h-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
            </svg>
          </span>
          <span class="font-mono-code text-xs sm:text-sm font-bold text-[var(--theme-invert-primary)] truncate">
            your-org / your-repo
          </span>
          <span class="px-2 py-0.5 rounded-md border border-[var(--theme-invert-border)] bg-[var(--theme-invert-surface)] font-mono-code text-[10px] font-semibold text-[var(--theme-invert-secondary)] shrink-0">
            main
          </span>
        </div>

        <Show when={activeFile() === 'score'}>
          <div
            class="inline-flex items-center p-1 rounded-xl border border-[var(--theme-invert-border)] bg-[var(--theme-invert-surface)]"
            role="tablist"
            aria-label="Inspect SCORE.md views"
          >
            {(
              [
                ['preview', 'Preview'],
                ['raw', 'Raw'],
                ['log', 'git log'],
              ] as Array<[ScoreTab, string]>
            ).map(([key, label]) => (
              <button
                type="button"
                role="tab"
                aria-selected={scoreTab() === key ? 'true' : 'false'}
                onClick={() => setScoreTab(key)}
                class={`px-3 py-1 rounded-lg font-mono-code text-[11px] font-bold transition-colors cursor-pointer ${
                  scoreTab() === key
                    ? 'bg-theme-accent text-[var(--theme-accent-ink)]'
                    : 'text-[var(--theme-invert-secondary)] hover:text-[var(--theme-invert-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </Show>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12">
        <aside class="lg:col-span-3 p-4 sm:p-5 border-b lg:border-b-0 lg:border-r border-[var(--theme-invert-border)] bg-[var(--theme-invert-bg)]/35 flex flex-col gap-1.5">
          <div class="px-2.5 pb-1.5 font-mono-code text-[10px] font-bold uppercase tracking-widest text-[var(--theme-invert-secondary)]">
            Repo Files
          </div>

          <div class="px-3 py-2 rounded-xl flex items-center gap-2.5 font-mono-code text-xs text-[var(--theme-invert-secondary)] opacity-70 select-none">
            <svg
              class="w-3.5 h-3.5 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
            </svg>
            <span>src/</span>
          </div>

          <button
            type="button"
            onClick={() => setActiveFile('score')}
            class={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 transition-colors cursor-pointer border ${
              activeFile() === 'score'
                ? 'bg-[var(--theme-accent-soft)] border-[var(--theme-accent-border)] text-[var(--theme-invert-primary)]'
                : 'border-transparent text-[var(--theme-invert-secondary)] hover:bg-[var(--theme-invert-surface)] hover:text-[var(--theme-invert-primary)]'
            }`}
          >
            <span class="inline-flex items-center gap-2.5 font-mono-code text-xs font-bold min-w-0">
              <span
                class={`w-2 h-2 rounded-full shrink-0 ${
                  activeFile() === 'score' ? 'bg-theme-accent' : 'bg-[var(--theme-invert-border)]'
                }`}
              />
              <span class="truncate">SCORE.md</span>
            </span>
            <span class="font-mono-code text-[9px] font-bold uppercase tracking-wider text-theme-accent shrink-0">
              Auto
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveFile('readme')}
            class={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 transition-colors cursor-pointer border ${
              activeFile() === 'readme'
                ? 'bg-[var(--theme-accent-soft)] border-[var(--theme-accent-border)] text-[var(--theme-invert-primary)]'
                : 'border-transparent text-[var(--theme-invert-secondary)] hover:bg-[var(--theme-invert-surface)] hover:text-[var(--theme-invert-primary)]'
            }`}
          >
            <span class="inline-flex items-center gap-2.5 font-mono-code text-xs font-semibold min-w-0">
              <svg
                class="w-3.5 h-3.5 shrink-0 opacity-75"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
              </svg>
              <span class="truncate">README.md</span>
            </span>
            <span class="font-mono-code text-[9px] uppercase tracking-wider text-[var(--theme-invert-secondary)] shrink-0">
              Badge
            </span>
          </button>
        </aside>

        <div class="lg:col-span-9 p-5 sm:p-7 flex flex-col justify-between gap-4 min-h-[290px]">
          <Switch>
            <Match when={activeFile() === 'readme'}>
              <div class="flex flex-col gap-5">
                <div class="flex items-center justify-between gap-2 pb-3 border-b border-[var(--theme-invert-border)]">
                  <span class="font-montserrat font-extrabold text-lg text-[var(--theme-invert-primary)]">
                    your-repo
                  </span>
                  <span class="font-mono-code text-[11px] text-[var(--theme-invert-secondary)]">
                    README.md
                  </span>
                </div>

                <p class="font-hind text-sm text-[var(--theme-invert-secondary)] m-0 leading-relaxed">
                  Drop live contributor badges into your README. Every SVG updates straight from SCORE.md.
                </p>

                <div class="flex flex-wrap items-center gap-2.5">
                  <For each={SCORE_ROWS.slice(0, 2)}>
                    {(row) => (
                      <div class="inline-flex items-stretch rounded-lg overflow-hidden border border-[#2A3644] font-mono-code text-[11px]">
                        <span class="px-2.5 py-1.5 bg-[#0E1322] text-[#F7F7FF] font-semibold flex items-center gap-1.5">
                          <ClassSprite className={row.role} size={15} />
                          <span>@{row.username}</span>
                        </span>
                        <span class="px-2.5 py-1.5 bg-[#FE5F55] text-[#070A13] font-extrabold">
                          LVL {row.level}
                        </span>
                        <span class="px-2.5 py-1.5 bg-[#161F2C] text-[#BDD5EA]">
                          {row.subclass}
                        </span>
                      </div>
                    )}
                  </For>
                </div>

                <pre class="m-0 p-3.5 rounded-2xl bg-[#070A13] border border-[#223045] font-mono-code text-[11px] text-[#E6EEF8] overflow-x-auto">
                  <code>
                    [![Repogee](https://repogee.com/api/badge/your-org/your-repo/maya)](./SCORE.md)
                  </code>
                </pre>
              </div>
            </Match>

            <Match when={activeFile() === 'score' && scoreTab() === 'preview'}>
              <div class="flex flex-col gap-4">
                <div class="flex items-center justify-between gap-3 flex-wrap">
                  <div class="flex items-center gap-2.5">
                    <ShieldIcon class="w-5 h-5 shrink-0" />
                    <span class="font-montserrat font-extrabold text-base sm:text-lg text-[var(--theme-invert-primary)]">
                      Repogee Leaderboard
                    </span>
                  </div>
                  <span class="font-mono-code text-[11px] text-[var(--theme-invert-secondary)]">
                    Updated automatically on every merged PR
                  </span>
                </div>

                <div class="flex flex-col gap-2">
                  <For each={SCORE_ROWS}>
                    {(row) => (
                      <div class="relative overflow-hidden rounded-2xl border border-[var(--theme-invert-border)] bg-[var(--theme-invert-bg)]/55 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div
                          aria-hidden="true"
                          class="pointer-events-none absolute inset-y-0 left-0 bg-[var(--theme-accent-soft)] opacity-55"
                          style={{ width: `${row.barWidth}%` }}
                        />
                        <div class="relative z-10 flex items-center gap-3 min-w-0">
                          <span
                            class={`w-6 h-6 rounded-md font-mono-code text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                              row.rank === 1
                                ? 'bg-theme-accent text-[var(--theme-accent-ink)]'
                                : 'bg-[var(--theme-invert-surface)] border border-[var(--theme-invert-border)] text-[var(--theme-invert-secondary)]'
                            }`}
                          >
                            {row.rank}
                          </span>
                          <ClassSprite className={row.role} size={22} framed />
                          <div class="min-w-0">
                            <div class="font-mono-code text-xs sm:text-sm font-bold text-[var(--theme-invert-primary)] truncate">
                              @{row.username}
                            </div>
                            <div class="font-mono-code text-[11px] text-[var(--theme-invert-secondary)] truncate">
                              {row.role}: {row.subclass}
                            </div>
                          </div>
                        </div>

                        <div class="relative z-10 flex items-center gap-4 font-mono-code text-xs shrink-0 pl-9 sm:pl-0">
                          <span class="font-bold text-[var(--theme-invert-primary)]">
                            LVL {row.level}
                          </span>
                          <span class="font-extrabold text-theme-accent min-w-[74px] text-right">
                            {row.xp.toLocaleString()} XP
                          </span>
                        </div>
                      </div>
                    )}
                  </For>
                </div>
              </div>
            </Match>

            <Match when={activeFile() === 'score' && scoreTab() === 'raw'}>
              <div class="rounded-2xl bg-[#070A13] border border-[#223045] p-4 sm:p-5 overflow-x-auto">
                <div class="flex flex-col gap-1 font-mono-code text-[11px] sm:text-xs leading-relaxed">
                  <For each={RAW_LINES}>
                    {(line, idx) => (
                      <div class="flex items-start gap-4 whitespace-nowrap">
                        <span class="w-4 text-right text-[#577399] select-none shrink-0">
                          {idx() + 1}
                        </span>
                        <span class={idx() === 0 ? 'text-[#FE5F55] font-bold' : 'text-[#E6EEF8]'}>
                          {line || ' '}
                        </span>
                      </div>
                    )}
                  </For>
                </div>
              </div>
            </Match>

            <Match when={activeFile() === 'score' && scoreTab() === 'log'}>
              <div class="flex flex-col gap-2.5">
                <For each={GIT_LOG_ROWS}>
                  {(commit) => (
                    <div class="rounded-2xl border border-[var(--theme-invert-border)] bg-[var(--theme-invert-bg)]/55 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div class="flex flex-col gap-0.5 min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                          <span class="px-2 py-0.5 rounded-md bg-[var(--theme-invert-surface)] border border-[var(--theme-invert-border)] font-mono-code text-[11px] font-bold text-theme-accent">
                            {commit.sha}
                          </span>
                          <span class="font-mono-code text-xs font-bold text-[var(--theme-invert-primary)] truncate">
                            {commit.message}
                          </span>
                        </div>
                        <span class="font-hind text-xs text-[var(--theme-invert-secondary)]">
                          {commit.detail}
                        </span>
                      </div>

                      <div class="flex items-center gap-3 shrink-0 font-mono-code text-[11px]">
                        <span class="px-2 py-0.5 rounded-md bg-[var(--theme-accent-soft)] border border-[var(--theme-accent-border)] text-theme-accent font-bold">
                          {commit.delta}
                        </span>
                        <span class="text-[var(--theme-invert-secondary)]">{commit.when}</span>
                      </div>
                    </div>
                  )}
                </For>
              </div>
            </Match>
          </Switch>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 border-t border-[var(--theme-invert-border)]">
        <div class="px-6 py-4 border-b md:border-b-0 md:border-r border-[var(--theme-invert-border)] flex flex-col gap-0.5">
          <div class="font-montserrat font-bold text-xs text-[var(--theme-invert-primary)]">
            One plain Markdown file
          </div>
          <div class="font-hind text-xs text-[var(--theme-invert-secondary)]">
            Your entire leaderboard lives in SCORE.md inside your repo.
          </div>
        </div>

        <div class="px-6 py-4 border-b md:border-b-0 md:border-r border-[var(--theme-invert-border)] flex flex-col gap-0.5">
          <div class="font-montserrat font-bold text-xs text-[var(--theme-invert-primary)]">
            Zero bot noise
          </div>
          <div class="font-hind text-xs text-[var(--theme-invert-secondary)]">
            Dependabot, Renovate, and CI commits are skipped automatically.
          </div>
        </div>

        <div class="px-6 py-4 flex flex-col gap-0.5">
          <div class="font-montserrat font-bold text-xs text-[var(--theme-invert-primary)]">
            Yours forever
          </div>
          <div class="font-hind text-xs text-[var(--theme-invert-secondary)]">
            Open source (GNU GPL v3). Uninstall anytime and keep your file.
          </div>
        </div>
      </div>
    </div>
  )
}
