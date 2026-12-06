import type { ActivityEvent, Contributor } from '../../types'
import { formatXPNumber, getRepoGuildStats } from '../../utils/rpg'
import { MetricCard } from '../MetricCard'
import { XPProgressBar } from '../XPProgressBar'

interface GuildSidebarProps {
  contributors: Contributor[]
  events: ActivityEvent[]
}

const MILESTONES = [
  { level: 5, label: 'Beta Tier: Team momentum established' },
  { level: 10, label: 'Production Tier: Core guild standing' },
  { level: 15, label: 'Enterprise Tier: Veteran repository rank' },
  { level: 20, label: 'Elite Tier: Hall of Fame status' },
]

export function GuildSidebar(props: GuildSidebarProps) {
  const totalRepoXp = () => props.contributors.reduce((sum, c) => sum + c.xp, 0)
  const guild = () => getRepoGuildStats(totalRepoXp())

  const weeklyPace = () => {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
    const count = props.events.filter((e) => e.rawDate && e.rawDate.getTime() >= sevenDaysAgo).length
    if (count === 0) return 'Quiet'
    if (count < 3) return 'Steady'
    if (count < 10) return 'Active'
    return 'High Velocity'
  }

  return (
    <div class="flex flex-col gap-6">
      <div class="bg-theme-card border border-theme-border rounded-3xl p-6 transition-colors duration-150">
        <h2 class="font-montserrat text-sm font-extrabold tracking-tight text-theme-primary mb-4 mt-0">
          Repository Activity
        </h2>
        <div class="flex flex-col gap-3">
          <MetricCard title="Cumulative Experience" value={`${formatXPNumber(totalRepoXp())} XP`} />
          <MetricCard title="Active Developers" value={props.contributors.length} />
          <MetricCard title="Weekly Pace" value={weeklyPace()} accent />
        </div>
      </div>

      <div class="bg-theme-card border border-theme-border rounded-3xl p-6 flex-1 transition-colors duration-150 flex flex-col justify-between gap-6">
        <div>
          <h2 class="font-montserrat text-sm font-extrabold tracking-tight text-theme-primary mb-1 mt-0">
            Repository Guild Level
          </h2>
          <p class="font-mono-code text-[10px] text-theme-glaucous uppercase tracking-widest mb-5 mt-0">
            Collective Rank &amp; Milestones
          </p>

          <div class="flex items-center gap-4 mb-5">
            <div class="w-16 h-16 rounded-2xl border-2 border-theme-accent flex flex-col items-center justify-center bg-theme-bg shrink-0">
              <span class="font-mono-code text-[9px] uppercase tracking-widest text-theme-secondary leading-none">
                LVL
              </span>
              <span class="font-montserrat text-xl font-extrabold text-theme-primary mt-1 leading-none">
                {guild().level}
              </span>
            </div>
            <div>
              <div class="font-montserrat font-bold text-sm text-theme-primary">{guild().tier}</div>
              <div class="font-mono-code text-xs text-theme-secondary mt-1">
                {formatXPNumber(totalRepoXp())} / {formatXPNumber(guild().nextThreshold)} XP
              </div>
            </div>
          </div>

          <XPProgressBar
            xp={totalRepoXp()}
            nextLevelXP={guild().nextThreshold}
            percent={guild().percent}
            label="Guild Progress"
            class="mb-6"
          />

          <div class="flex flex-col gap-3">
            {MILESTONES.map((milestone) => (
              <div
                class={`flex items-center gap-3 text-xs ${guild().level >= milestone.level ? 'text-theme-primary font-medium' : 'text-theme-secondary/75'}`}
              >
                <span
                  class={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 font-mono-code text-[10px] font-bold ${
                    guild().level >= milestone.level
                      ? 'border-theme-accent bg-theme-accent text-[var(--theme-accent-ink)]'
                      : 'border-theme-border text-theme-glaucous'
                  }`}
                >
                  {guild().level >= milestone.level ? '✓' : milestone.level}
                </span>
                <span>{milestone.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
