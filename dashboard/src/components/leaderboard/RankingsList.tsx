import { For } from 'solid-js'
import type { Contributor } from '../../types'
import { formatXPNumber } from '../../utils/rpg'

interface RankingsListProps {
  contributors: Contributor[]
  onSelectContributor: (contributor: Contributor, rankIndex: number) => void
}

function getRankBadgeClass(index: number): string {
  if (index === 0) return 'text-[#070A13] border-theme-accent bg-theme-accent'
  if (index === 1) return 'text-[#070A13] border-theme-secondary bg-theme-secondary'
  if (index === 2) return 'text-theme-primary border-theme-border bg-theme-glaucous'
  return 'text-theme-secondary border-theme-border/60 bg-theme-card'
}

export function RankingsList(props: RankingsListProps) {
  return (
    <div class="bg-theme-card border border-theme-border rounded-3xl p-5 sm:p-8 transition-colors duration-150">
      <div class="flex flex-wrap items-baseline justify-between gap-2 mb-6">
        <h2 class="font-montserrat text-base sm:text-lg font-extrabold tracking-widest uppercase text-theme-primary m-0">
          RPG Rankings
        </h2>
        <span class="text-xs text-theme-secondary font-hind">
          Select any contributor to inspect character sheet and badges
        </span>
      </div>

      <div class="flex flex-col gap-3">
        <For
          each={props.contributors}
          fallback={
            <div class="py-10 text-center border border-dashed border-theme-border rounded-3xl bg-theme-bg px-4">
              <p class="text-theme-secondary font-molengo text-sm italic m-0">
                No contributors found yet. Merge a PR or seed SCORE.md to populate rankings.
              </p>
            </div>
          }
        >
          {(contributor, index) => (
            <button
              type="button"
              onClick={() => props.onSelectContributor(contributor, index())}
              class="w-full text-left flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-theme-bg border border-theme-border/50 rounded-3xl sm:rounded-full hover:border-theme-accent transition-[border-color,transform] duration-150 active:scale-[0.995] gap-3 cursor-pointer"
            >
              <div class="flex items-center gap-3 min-w-0">
                <div
                  class={`w-7 h-7 rounded-full border flex items-center justify-center font-montserrat font-bold text-xs shrink-0 ${getRankBadgeClass(index())}`}
                >
                  {index() + 1}
                </div>

                <div class="w-9 h-9 rounded-full bg-theme-border-sub border border-theme-border/40 flex items-center justify-center text-theme-primary text-xs uppercase font-montserrat font-bold shrink-0">
                  {contributor.username.slice(0, 2)}
                </div>

                <div class="min-w-0">
                  <p class="font-montserrat font-bold text-xs sm:text-sm text-theme-primary truncate m-0">
                    @{contributor.username}
                  </p>
                  <p class="text-[11px] text-theme-secondary font-molengo tracking-wide mt-0.5 mb-0 truncate">
                    {contributor.class}: {contributor.subclass}
                  </p>
                </div>
              </div>

              <div class="flex items-center justify-between sm:justify-end gap-6 shrink-0 border-t sm:border-t-0 border-theme-border/15 pt-2 sm:pt-0">
                <div class="text-left sm:text-right">
                  <span class="block text-[10px] text-theme-secondary font-molengo uppercase tracking-wider">
                    Level
                  </span>
                  <div class="font-montserrat font-bold text-theme-primary text-xs sm:text-sm">
                    {contributor.level}
                  </div>
                </div>

                <div class="text-left sm:text-right min-w-[82px]">
                  <span class="block text-[10px] text-theme-secondary font-molengo uppercase tracking-wider">
                    Experience
                  </span>
                  <div class="font-montserrat font-bold text-theme-accent text-xs sm:text-sm">
                    {formatXPNumber(contributor.xp)} XP
                  </div>
                </div>
              </div>
            </button>
          )}
        </For>
      </div>
    </div>
  )
}
