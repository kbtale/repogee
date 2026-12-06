import { createMemo, For, Show } from 'solid-js'
import type { ActivityEvent, Contributor } from '../../types'
import { formatXPNumber, getLevelProgress } from '../../utils/rpg'
import { SearchIcon } from '../BrandIcons'
import { ClassSprite } from '../ClassSprite'
import { ContributorAvatar } from '../ContributorAvatar'

interface RankingsListProps {
  contributors: Contributor[]
  events: ActivityEvent[]
  scorePath?: string
  searchQuery: string
  onSearchChange: (value: string) => void
  onSelectContributor: (contributor: Contributor, rankIndex: number) => void
  onInspectSource?: () => void
}

function getRankBadgeClass(index: number): string {
  if (index === 0) return 'text-[var(--theme-accent-ink)] border-theme-accent bg-theme-accent'
  if (index === 1) return 'text-theme-primary border-theme-border bg-[var(--theme-elevated)]'
  if (index === 2) return 'text-theme-primary border-theme-border bg-[var(--theme-elevated)]'
  return 'text-theme-secondary border-theme-borderSub bg-theme-card'
}

function buildSparklinePoints(buckets: number[]): string {
  const max = Math.max(...buckets, 1)
  const width = 64
  const height = 18
  const step = buckets.length > 1 ? width / (buckets.length - 1) : width
  return buckets
    .map((val, idx) => {
      const x = (idx * step).toFixed(1)
      const y = (height - (val / max) * (height - 4) - 2).toFixed(1)
      return `${x},${y}`
    })
    .join(' ')
}

export function RankingsList(props: RankingsListProps) {
  const topXp = createMemo(() =>
    props.contributors.reduce((max, item) => (item.xp > max ? item.xp : max), 1),
  )

  const sparklinesByUser = createMemo(() => {
    const map = new Map<string, { buckets: number[]; total: number }>()
    const now = Date.now()
    const dayMs = 24 * 60 * 60 * 1000
    for (const event of props.events) {
      const key = event.contributor.toLowerCase()
      const ts = event.rawDate ? new Date(event.rawDate).getTime() : NaN
      if (Number.isNaN(ts)) continue
      const daysAgo = Math.floor((now - ts) / dayMs)
      if (daysAgo < 0 || daysAgo >= 14) continue
      const entry = map.get(key) || { buckets: Array(14).fill(0), total: 0 }
      entry.buckets[13 - daysAgo] += 1
      entry.total += 1
      map.set(key, entry)
    }
    return map
  })

  return (
    <div class="bg-theme-card border border-theme-border rounded-3xl p-5 sm:p-7 transition-colors duration-150 flex flex-col gap-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-montserrat text-base sm:text-lg font-extrabold tracking-tight text-theme-primary m-0">
            RPG Rankings
          </h2>
          <p class="text-xs text-theme-secondary font-hind mt-0.5 mb-0">
            Click any contributor to open their character sheet and live README badges.
          </p>
        </div>

        <Show when={props.contributors.length > 0 || props.searchQuery.length > 0}>
          <div class="relative w-full sm:w-56 shrink-0">
            <span class="absolute left-3 top-1/2 -translate-y-1/2 text-theme-glaucous flex items-center">
              <SearchIcon class="w-3.5 h-3.5" />
            </span>
            <input
              id="filter-contributors"
              name="contributor_search"
              type="text"
              placeholder="Filter contributors..."
              aria-label="Filter contributors or classes"
              value={props.searchQuery}
              onInput={(e) => props.onSearchChange(e.currentTarget.value)}
              class="w-full pl-9 pr-3 py-2 bg-theme-bg border border-theme-border rounded-xl font-mono-code text-xs text-theme-primary placeholder-theme-glaucous/60 focus:border-theme-accent focus:outline-none"
            />
          </div>
        </Show>
      </div>

      <div class="flex flex-col gap-2.5">
        <For
          each={props.contributors}
          fallback={
            <div class="py-10 text-center border border-dashed border-theme-border rounded-2xl bg-theme-bg px-4">
              <p class="text-theme-secondary font-hind text-sm m-0">
                {props.searchQuery
                  ? `No contributors matching "${props.searchQuery}".`
                  : 'No ranked contributors found in SCORE.md yet.'}
              </p>
            </div>
          }
        >
          {(contributor, index) => {
            const progress = () => getLevelProgress(contributor.xp)
            const shareWidth = () => Math.max(4, Math.round((contributor.xp / topXp()) * 100))
            const spark = () => sparklinesByUser().get(contributor.username.toLowerCase())

            return (
              <button
                type="button"
                onClick={() => props.onSelectContributor(contributor, index())}
                class="group relative overflow-hidden w-full text-left flex flex-col sm:flex-row sm:items-center justify-between p-3.5 sm:px-4 bg-theme-bg border border-theme-borderSub rounded-2xl hover:border-theme-accent transition-[border-color,transform] duration-150 active:scale-[0.995] gap-3 cursor-pointer"
              >
                <div
                  aria-hidden="true"
                  class="pointer-events-none absolute inset-y-0 left-0 bg-[var(--theme-accent-soft)] opacity-45 group-hover:opacity-70 transition-[width,opacity] duration-200"
                  style={{ width: `${shareWidth()}%` }}
                />

                <div class="relative z-10 flex items-center gap-3 min-w-0 flex-1">
                  <div
                    class={`w-7 h-7 rounded-lg border flex items-center justify-center font-mono-code font-bold text-xs shrink-0 ${getRankBadgeClass(index())}`}
                  >
                    {index() + 1}
                  </div>

                  <ContributorAvatar username={contributor.username} sizeClass="w-9 h-9" />
                  <ClassSprite className={contributor.class} size={24} framed />

                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2">
                      <span class="font-montserrat font-bold text-xs sm:text-sm text-theme-primary group-hover:text-theme-accent transition-colors truncate">
                        @{contributor.username}
                      </span>
                    </div>
                    <div class="font-mono-code text-[11px] text-theme-secondary mt-0.5 truncate">
                      {contributor.class}:{' '}
                      <span class="text-theme-primary/90">{contributor.subclass}</span>
                    </div>
                  </div>
                </div>

                <div class="relative z-10 flex items-center justify-between sm:justify-end gap-4 sm:gap-5 shrink-0 border-t sm:border-t-0 border-theme-borderSub pt-2.5 sm:pt-0">
                  <div
                    class="hidden xl:flex flex-col items-end gap-0.5 w-[72px]"
                    title={
                      spark()?.total
                        ? `${spark()!.total} recent commits in the last 14 days`
                        : 'No commits in the last 14 days'
                    }
                  >
                    <svg class="w-16 h-5 overflow-visible" viewBox="0 0 64 18" aria-hidden="true">
                      <Show
                        when={spark() && spark()!.total > 0}
                        fallback={
                          <line
                            x1="0"
                            y1="14"
                            x2="64"
                            y2="14"
                            stroke="var(--theme-border)"
                            stroke-width="1.4"
                            stroke-dasharray="2 3"
                          />
                        }
                      >
                        <polyline
                          fill="none"
                          stroke="var(--theme-accent)"
                          stroke-width="1.8"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          points={buildSparklinePoints(spark()!.buckets)}
                        />
                      </Show>
                    </svg>
                    <span class="font-mono-code text-[9px] text-theme-glaucous">
                      {spark()?.total ? `${spark()!.total} / 14d` : '14d quiet'}
                    </span>
                  </div>

                  <div class="hidden md:flex flex-col w-24 gap-1">
                    <div class="flex items-center justify-between font-mono-code text-[10px] text-theme-glaucous">
                      <span>LVL {progress().level}</span>
                      <span>{progress().percent}%</span>
                    </div>
                    <div class="h-1.5 w-full rounded-full bg-theme-card overflow-hidden">
                      <div
                        class="h-full rounded-full bg-theme-accent"
                        style={{ width: `${Math.max(4, progress().percent)}%` }}
                      />
                    </div>
                  </div>

                  <div class="text-left sm:text-right">
                    <span class="block font-mono-code text-[10px] text-theme-glaucous uppercase tracking-wider">
                      Level
                    </span>
                    <div class="font-mono-code font-bold text-theme-primary text-xs sm:text-sm">
                      {contributor.level}
                    </div>
                  </div>

                  <div class="text-left sm:text-right min-w-[84px]">
                    <span class="block font-mono-code text-[10px] text-theme-glaucous uppercase tracking-wider">
                      XP
                    </span>
                    <div class="font-mono-code font-bold text-theme-accent text-xs sm:text-sm">
                      {formatXPNumber(contributor.xp)}
                    </div>
                  </div>
                </div>
              </button>
            )
          }}
        </For>
      </div>

      <div class="pt-3.5 border-t border-theme-borderSub flex flex-wrap items-center justify-between gap-2 font-mono-code text-[11px] text-theme-glaucous">
        <div class="flex items-center gap-2">
          <span class="w-1.5 h-1.5 rounded-full bg-theme-accent shrink-0" />
          <span>
            Bot shield active · Automated bot commits excluded · Backed by {props.scorePath || 'SCORE.md'}
          </span>
        </div>
        <Show when={props.onInspectSource}>
          {(inspect) => (
            <button
              type="button"
              onClick={inspect()}
              class="text-theme-secondary hover:text-theme-accent transition-colors cursor-pointer font-semibold"
            >
              ▸ Inspect {props.scorePath || 'SCORE.md'}
            </button>
          )}
        </Show>
      </div>
    </div>
  )
}
