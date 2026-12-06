import { For, Show } from 'solid-js'
import type { ActivityEvent, Contributor } from '../../types'
import { formatXPNumber, getClassComposition, getLevelProgress } from '../../utils/rpg'
import { ContributorAvatar } from '../ContributorAvatar'
import { XPProgressBar } from '../XPProgressBar'

interface AnalyticsPanelProps {
  contributors: Contributor[]
  events: ActivityEvent[]
  activeUser: Contributor
}

export function AnalyticsPanel(props: AnalyticsPanelProps) {
  const totalRepoXp = () => props.contributors.reduce((sum, c) => sum + c.xp, 0)

  const xpDistribution = () => {
    const total = totalRepoXp()
    if (total === 0) return []
    return props.contributors.slice(0, 8).map((c) => ({
      username: c.username,
      percent: Math.round((c.xp / total) * 100),
      xp: c.xp,
    }))
  }

  const commitDaysDistribution = () => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    const counts = [0, 0, 0, 0, 0, 0, 0]
    for (const event of props.events) {
      if (event.rawDate) {
        counts[new Date(event.rawDate).getDay()] += 1
      }
    }
    const max = Math.max(...counts, 1)
    return days.map((day, idx) => ({
      day,
      count: counts[idx],
      percent: Math.round((counts[idx] / max) * 100),
    }))
  }

  const composition = () => getClassComposition(props.contributors)
  const activeProgress = () => getLevelProgress(props.activeUser.xp)

  const legendItems = () => [
    { label: 'Systems / Backend', value: composition().backend, color: '#2FB380' },
    { label: 'Frontend / UI', value: composition().frontend, color: '#FE5F55' },
    { label: 'DevOps / Security', value: composition().devops, color: '#D97706' },
    { label: 'Data / Databases', value: composition().data, color: '#4A8FE7' },
    { label: 'Docs & Specialists', value: composition().other, color: '#577399' },
  ]

  return (
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <div class="flex flex-col gap-6">
        <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-7">
          <h2 class="font-montserrat text-base font-extrabold tracking-tight mb-1 mt-0 text-theme-primary">
            Team XP Balance
          </h2>
          <p class="font-mono-code text-[10px] text-theme-glaucous uppercase tracking-widest mb-5 mt-0">
            Experience Point Share
          </p>
          <div class="flex flex-col gap-4">
            <For
              each={xpDistribution()}
              fallback={
                <div class="py-6 text-center border border-dashed border-theme-border rounded-2xl bg-theme-bg">
                  <p class="text-theme-secondary font-hind text-xs m-0">No XP distributed yet.</p>
                </div>
              }
            >
              {(dist) => (
                <div class="flex flex-col">
                  <div class="flex justify-between items-center text-xs font-semibold">
                    <span class="font-mono-code text-theme-primary">@{dist.username}</span>
                    <span class="font-mono-code text-theme-accent">
                      {formatXPNumber(dist.xp)} XP ({dist.percent}%)
                    </span>
                  </div>
                  <div class="w-full bg-theme-bg border border-theme-borderSub rounded-full h-2 overflow-hidden mt-1.5">
                    <div
                      class="bg-theme-accent h-full rounded-full transition-[width] duration-300"
                      style={{ width: `${dist.percent}%` }}
                    />
                  </div>
                </div>
              )}
            </For>
          </div>
        </div>

        <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-7">
          <h2 class="font-montserrat text-base font-extrabold tracking-tight mb-1 mt-0 text-theme-primary">
            Activity Cadence
          </h2>
          <p class="font-mono-code text-[10px] text-theme-glaucous uppercase tracking-widest mb-5 mt-0">
            Commits by Weekday
          </p>
          <div class="flex flex-col gap-3">
            <For each={commitDaysDistribution()}>
              {(item) => (
                <div class="flex items-center gap-3">
                  <span class="font-mono-code text-[11px] font-bold text-theme-secondary w-9 uppercase shrink-0">
                    {item.day}
                  </span>
                  <div class="flex-1 bg-theme-bg border border-theme-borderSub rounded-full h-2 overflow-hidden">
                    <div
                      class="bg-theme-secondary h-full rounded-full transition-[width] duration-300"
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                  <span class="font-mono-code text-xs font-bold text-theme-primary w-6 text-right shrink-0">
                    {item.count}
                  </span>
                </div>
              )}
            </For>
          </div>
        </div>
      </div>

      <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-7 flex flex-col justify-between">
        <div>
          <h2 class="font-montserrat text-base font-extrabold tracking-tight mb-1 mt-0 text-theme-primary">
            Class Composition
          </h2>
          <p class="font-mono-code text-[10px] text-theme-glaucous uppercase tracking-widest mb-5 mt-0">
            Specialty Breakdown
          </p>

          <Show
            when={composition().total > 0}
            fallback={
              <div class="py-12 text-center border border-dashed border-theme-border rounded-2xl bg-theme-bg">
                <p class="text-theme-secondary font-hind text-xs m-0">
                  No contributors tracked yet.
                </p>
              </div>
            }
          >
            <div class="h-3.5 w-full bg-theme-bg border border-theme-borderSub rounded-full overflow-hidden flex mb-6">
              <For each={legendItems()}>
                {(segment) => (
                  <Show when={segment.value > 0}>
                    <div
                      class="h-full transition-[width] duration-300"
                      style={{ width: `${segment.value}%`, 'background-color': segment.color }}
                      title={`${segment.label}: ${segment.value}%`}
                    />
                  </Show>
                )}
              </For>
            </div>

            <div class="flex flex-col gap-3.5">
              <For each={legendItems()}>
                {(segment) => (
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2.5">
                      <span
                        class="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ 'background-color': segment.color }}
                      />
                      <span class="text-xs font-semibold text-theme-primary">{segment.label}</span>
                    </div>
                    <span class="font-mono-code text-xs font-bold text-theme-secondary">
                      {segment.value}%
                    </span>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </div>
      </div>

      <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-7 flex flex-col gap-5">
        <h2 class="font-montserrat text-base font-extrabold tracking-tight m-0 text-theme-primary">
          Spotlight Profile
        </h2>
        <div class="p-4 bg-theme-bg border border-theme-borderSub rounded-2xl flex items-center gap-3.5">
          <ContributorAvatar username={props.activeUser.username} sizeClass="w-12 h-12" />
          <div class="min-w-0">
            <div class="font-montserrat text-base font-extrabold text-theme-primary truncate">
              @{props.activeUser.username}
            </div>
            <div class="font-mono-code text-xs text-theme-secondary mt-0.5 truncate">
              {props.activeUser.class}: {props.activeUser.subclass}
            </div>
          </div>
        </div>
        <div class="p-4 bg-theme-bg border border-theme-borderSub rounded-2xl">
          <span class="font-mono-code text-[10px] text-theme-glaucous uppercase tracking-wider">
            Current Standing
          </span>
          <div class="font-mono-code text-lg font-extrabold text-theme-accent mt-1">
            Level {props.activeUser.level} ({formatXPNumber(props.activeUser.xp)} XP)
          </div>
        </div>
        <XPProgressBar
          xp={props.activeUser.xp}
          nextLevelXP={activeProgress().nextThreshold}
          percent={activeProgress().percent}
          label="Next Level"
        />
      </div>
    </div>
  )
}
