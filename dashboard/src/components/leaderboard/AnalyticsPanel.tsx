import { createMemo, For, Show } from 'solid-js'
import type { ActivityEvent, Contributor } from '../../types'
import { formatXPNumber, getClassComposition, getLevelProgress } from '../../utils/rpg'
import { ContributorAvatar } from '../ContributorAvatar'
import { XPProgressBar } from '../XPProgressBar'

interface AnalyticsPanelProps {
  contributors: Contributor[]
  events: ActivityEvent[]
  activeUser: Contributor
}

interface DayBucket {
  key: string
  label: string
  count: number
  topAuthor: string | null
  extraAuthors: number
}

function formatDayKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function AnalyticsPanel(props: AnalyticsPanelProps) {
  const totalRepoXp = createMemo(() => props.contributors.reduce((sum, c) => sum + c.xp, 0))

  const avgLevel = createMemo(() => {
    if (props.contributors.length === 0) return 0
    const total = props.contributors.reduce((sum, c) => sum + c.level, 0)
    return (total / props.contributors.length).toFixed(1)
  })

  const uniqueClasses = createMemo(() => {
    const set = new Set<string>()
    for (const c of props.contributors) {
      if (c.subclass) set.add(c.subclass)
    }
    return set.size
  })

  const velocitySeries = createMemo<DayBucket[]>(() => {
    const datedEvents = props.events
      .map((event) => ({
        date: event.rawDate ? new Date(event.rawDate) : null,
        author: event.contributor,
      }))
      .filter(
        (item): item is { date: Date; author: string } =>
          item.date !== null && !Number.isNaN(item.date.getTime()),
      )

    if (datedEvents.length === 0) return []

    const latestTs = Math.max(...datedEvents.map((e) => e.date.getTime()))
    const latestDay = new Date(latestTs)
    latestDay.setHours(0, 0, 0, 0)

    const buckets: Array<{
      key: string
      label: string
      count: number
      authors: Map<string, number>
    }> = []
    const lookup = new Map<string, (typeof buckets)[number]>()

    for (let offset = 13; offset >= 0; offset -= 1) {
      const d = new Date(latestDay.getTime() - offset * 24 * 60 * 60 * 1000)
      const key = formatDayKey(d)
      const label = d.toLocaleDateString([], { month: 'short', day: 'numeric' })
      const entry = { key, label, count: 0, authors: new Map<string, number>() }
      buckets.push(entry)
      lookup.set(key, entry)
    }

    for (const item of datedEvents) {
      const key = formatDayKey(item.date)
      const bucket = lookup.get(key)
      if (!bucket) continue
      bucket.count += 1
      bucket.authors.set(item.author, (bucket.authors.get(item.author) || 0) + 1)
    }

    return buckets.map((b) => {
      let topAuthor: string | null = null
      let topCount = 0
      for (const [author, count] of b.authors.entries()) {
        if (count > topCount) {
          topCount = count
          topAuthor = author
        }
      }
      return {
        key: b.key,
        label: b.label,
        count: b.count,
        topAuthor,
        extraAuthors: Math.max(0, b.authors.size - 1),
      }
    })
  })

  const chartGeometry = createMemo(() => {
    const series = velocitySeries()
    const maxCount = Math.max(...series.map((d) => d.count), 1)
    const chartW = 960
    const chartH = 220
    const padLeft = 24
    const padRight = 24
    const padTop = 46
    const padBottom = 28
    const innerW = chartW - padLeft - padRight
    const innerH = chartH - padTop - padBottom
    const slotW = series.length > 0 ? innerW / series.length : innerW

    const points = series.map((bucket, idx) => {
      const cx = padLeft + idx * slotW + slotW / 2
      const barH = (bucket.count / maxCount) * innerH
      const y = padTop + innerH - barH
      return {
        bucket,
        idx,
        cx,
        barX: cx - Math.min(16, slotW * 0.34),
        barW: Math.min(32, slotW * 0.68),
        barH: Math.max(bucket.count > 0 ? 4 : 2, barH),
        y,
      }
    })

    const peakIndices = new Set(
      [...points]
        .filter((p) => p.bucket.count > 0 && p.bucket.topAuthor)
        .sort((a, b) => b.bucket.count - a.bucket.count)
        .slice(0, 3)
        .map((p) => p.idx),
    )

    const linePath = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.cx.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ')

    return {
      chartW,
      chartH,
      padLeft,
      padRight,
      padTop,
      padBottom,
      innerH,
      maxCount,
      points,
      peakIndices,
      linePath,
    }
  })

  const xpDistribution = createMemo(() => {
    const total = totalRepoXp()
    if (total === 0) return []
    const topXp = Math.max(...props.contributors.map((c) => c.xp), 1)
    return props.contributors.slice(0, 8).map((c) => ({
      username: c.username,
      subclass: c.subclass,
      percent: Math.round((c.xp / total) * 100),
      barWidth: Math.max(8, Math.round((c.xp / topXp) * 100)),
      xp: c.xp,
    }))
  })

  const composition = createMemo(() => getClassComposition(props.contributors))
  const activeProgress = createMemo(() => getLevelProgress(props.activeUser.xp))

  const legendItems = createMemo(() => [
    { label: 'Systems / Backend', value: composition().backend, color: '#2FB380' },
    { label: 'Frontend / UI', value: composition().frontend, color: '#FE5F55' },
    { label: 'DevOps / Security', value: composition().devops, color: '#D97706' },
    { label: 'Data / Databases', value: composition().data, color: '#4A8FE7' },
    { label: 'Docs & Specialists', value: composition().other, color: '#577399' },
  ])

  return (
    <div class="flex flex-col gap-6">
      <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-7 flex flex-col gap-6">
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 pb-5 border-b border-theme-borderSub">
          <div class="flex flex-col gap-1">
            <span class="font-mono-code text-[10px] font-bold uppercase tracking-widest text-theme-glaucous">
              Guild Total XP
            </span>
            <span class="font-montserrat text-2xl sm:text-3xl font-extrabold text-theme-primary leading-none">
              {formatXPNumber(totalRepoXp())}
            </span>
          </div>

          <div class="flex flex-col gap-1">
            <span class="font-mono-code text-[10px] font-bold uppercase tracking-widest text-theme-glaucous">
              Recent Commits
            </span>
            <span class="font-montserrat text-2xl sm:text-3xl font-extrabold text-theme-accent leading-none">
              {props.events.length}
            </span>
          </div>

          <div class="flex flex-col gap-1">
            <span class="font-mono-code text-[10px] font-bold uppercase tracking-widest text-theme-glaucous">
              Average Level
            </span>
            <span class="font-montserrat text-2xl sm:text-3xl font-extrabold text-theme-primary leading-none">
              {avgLevel()}
            </span>
          </div>

          <div class="flex flex-col gap-1">
            <span class="font-mono-code text-[10px] font-bold uppercase tracking-widest text-theme-glaucous">
              Active Specialties
            </span>
            <span class="font-montserrat text-2xl sm:text-3xl font-extrabold text-theme-primary leading-none">
              {uniqueClasses()}
            </span>
          </div>
        </div>

        <div class="flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="font-montserrat text-base font-extrabold tracking-tight m-0 text-theme-primary">
                Shipping Velocity
              </h2>
              <p class="font-mono-code text-[10px] text-theme-glaucous uppercase tracking-widest mt-0.5 mb-0">
                14-Day Commit Cadence with Peak Contributor Markers
              </p>
            </div>
            <span class="font-mono-code text-[11px] text-theme-secondary">
              Peak: {chartGeometry().maxCount} commits/day
            </span>
          </div>

          <Show
            when={velocitySeries().length > 0}
            fallback={
              <div class="py-12 text-center border border-dashed border-theme-border rounded-2xl bg-theme-bg">
                <p class="text-theme-secondary font-hind text-xs m-0">
                  No recent commit timestamps available to chart yet.
                </p>
              </div>
            }
          >
            <div class="relative w-full rounded-2xl border border-theme-borderSub bg-theme-bg p-3 sm:p-4 overflow-x-auto">
              <div class="relative min-w-[540px]">
                <svg
                  class="w-full h-auto block"
                  viewBox={`0 0 ${chartGeometry().chartW} ${chartGeometry().chartH}`}
                  role="img"
                  aria-label="14-day repository commit velocity chart"
                >
                  <line
                    x1={chartGeometry().padLeft}
                    y1={chartGeometry().padTop + chartGeometry().innerH}
                    x2={chartGeometry().chartW - chartGeometry().padRight}
                    y2={chartGeometry().padTop + chartGeometry().innerH}
                    stroke="var(--theme-border)"
                    stroke-width="1"
                  />
                  <line
                    x1={chartGeometry().padLeft}
                    y1={chartGeometry().padTop + chartGeometry().innerH / 2}
                    x2={chartGeometry().chartW - chartGeometry().padRight}
                    y2={chartGeometry().padTop + chartGeometry().innerH / 2}
                    stroke="var(--theme-border-sub)"
                    stroke-dasharray="4 4"
                    stroke-width="1"
                  />

                  <For each={chartGeometry().points}>
                    {(pt) => (
                      <g>
                        <rect
                          x={pt.barX}
                          y={pt.y}
                          width={pt.barW}
                          height={pt.barH}
                          rx="6"
                          fill={
                            chartGeometry().peakIndices.has(pt.idx)
                              ? 'var(--theme-accent)'
                              : 'var(--theme-border)'
                          }
                          opacity={chartGeometry().peakIndices.has(pt.idx) ? '0.85' : '0.55'}
                        >
                          <title>
                            {pt.bucket.label}: {pt.bucket.count} commits
                            {pt.bucket.topAuthor ? ` (top: @${pt.bucket.topAuthor})` : ''}
                          </title>
                        </rect>

                        <Show when={pt.idx % 3 === 0 || pt.idx === chartGeometry().points.length - 1}>
                          <text
                            x={pt.cx}
                            y={chartGeometry().chartH - 6}
                            text-anchor="middle"
                            fill="var(--theme-glaucous)"
                            font-size="10"
                            font-family="JetBrains Mono, monospace"
                          >
                            {pt.bucket.label}
                          </text>
                        </Show>
                      </g>
                    )}
                  </For>

                  <path
                    d={chartGeometry().linePath}
                    fill="none"
                    stroke="var(--theme-accent)"
                    stroke-width="2.2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />

                  <For each={chartGeometry().points}>
                    {(pt) => (
                      <Show when={pt.bucket.count > 0}>
                        <circle
                          cx={pt.cx}
                          cy={pt.y}
                          r={chartGeometry().peakIndices.has(pt.idx) ? '4' : '2.8'}
                          fill="var(--theme-bg)"
                          stroke="var(--theme-accent)"
                          stroke-width="2"
                        />
                      </Show>
                    )}
                  </For>
                </svg>

                <div class="pointer-events-none absolute inset-0">
                  <For each={chartGeometry().points}>
                    {(pt) => (
                      <Show when={chartGeometry().peakIndices.has(pt.idx) && pt.bucket.topAuthor}>
                        <div
                          class="absolute -translate-x-1/2 -translate-y-full flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-theme-card border border-theme-accent shadow-md"
                          style={{
                            left: `${(pt.cx / chartGeometry().chartW) * 100}%`,
                            top: `${Math.max(14, (pt.y / chartGeometry().chartH) * 100 - 3)}%`,
                          }}
                        >
                          <ContributorAvatar
                            username={pt.bucket.topAuthor!}
                            sizeClass="w-4 h-4 rounded-full"
                          />
                          <span class="font-mono-code text-[9px] font-bold text-theme-primary">
                            {pt.bucket.count}
                            {pt.bucket.extraAuthors > 0 ? `+${pt.bucket.extraAuthors}` : ''}
                          </span>
                        </div>
                      </Show>
                    )}
                  </For>
                </div>
              </div>
            </div>
          </Show>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div class="bg-theme-card border border-theme-border rounded-3xl p-6 flex flex-col gap-4">
            <div>
              <h2 class="font-montserrat text-base font-extrabold tracking-tight m-0 text-theme-primary">
                XP Share by Contributor
              </h2>
              <p class="font-mono-code text-[10px] text-theme-glaucous uppercase tracking-widest mt-0.5 mb-0">
                Proportional Impact
              </p>
            </div>

            <div class="flex flex-col gap-2">
              <For
                each={xpDistribution()}
                fallback={
                  <div class="py-8 text-center border border-dashed border-theme-border rounded-2xl bg-theme-bg">
                    <p class="text-theme-secondary font-hind text-xs m-0">No XP distributed yet.</p>
                  </div>
                }
              >
                {(dist) => (
                  <div class="relative overflow-hidden rounded-xl border border-theme-borderSub bg-theme-bg px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div
                      aria-hidden="true"
                      class="pointer-events-none absolute inset-y-0 left-0 bg-[var(--theme-accent-soft)] opacity-75"
                      style={{ width: `${dist.barWidth}%` }}
                    />
                    <div class="relative z-10 flex items-center gap-2.5 min-w-0">
                      <ContributorAvatar username={dist.username} sizeClass="w-6 h-6" />
                      <span class="font-mono-code text-xs font-bold text-theme-primary truncate">
                        @{dist.username}
                      </span>
                    </div>
                    <span class="relative z-10 font-mono-code text-xs font-bold text-theme-accent shrink-0">
                      {formatXPNumber(dist.xp)} ({dist.percent}%)
                    </span>
                  </div>
                )}
              </For>
            </div>
          </div>

          <div class="bg-theme-card border border-theme-border rounded-3xl p-6 flex flex-col gap-4">
            <div>
              <h2 class="font-montserrat text-base font-extrabold tracking-tight m-0 text-theme-primary">
                Class Composition
              </h2>
              <p class="font-mono-code text-[10px] text-theme-glaucous uppercase tracking-widest mt-0.5 mb-0">
                Specialty Distribution
              </p>
            </div>

            <Show
              when={composition().total > 0}
              fallback={
                <div class="py-10 text-center border border-dashed border-theme-border rounded-2xl bg-theme-bg">
                  <p class="text-theme-secondary font-hind text-xs m-0">
                    No contributors tracked yet.
                  </p>
                </div>
              }
            >
              <div class="h-3 w-full bg-theme-bg border border-theme-borderSub rounded-full overflow-hidden flex">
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

              <div class="flex flex-col gap-2">
                <For each={legendItems()}>
                  {(segment) => (
                    <div class="relative overflow-hidden rounded-xl border border-theme-borderSub bg-theme-bg px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <div
                        aria-hidden="true"
                        class="pointer-events-none absolute inset-y-0 left-0 opacity-15"
                        style={{
                          width: `${segment.value}%`,
                          'background-color': segment.color,
                        }}
                      />
                      <div class="relative z-10 flex items-center gap-2.5 min-w-0">
                        <span
                          class="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ 'background-color': segment.color }}
                        />
                        <span class="text-xs font-semibold text-theme-primary truncate">
                          {segment.label}
                        </span>
                      </div>
                      <span class="relative z-10 font-mono-code text-xs font-bold text-theme-secondary shrink-0">
                        {segment.value}%
                      </span>
                    </div>
                  )}
                </For>
              </div>
            </Show>
          </div>
        </div>

        <div class="bg-theme-card border border-theme-border rounded-3xl p-6 flex flex-col gap-5">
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
    </div>
  )
}
