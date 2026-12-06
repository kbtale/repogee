import { formatXPNumber } from '../utils/rpg'

interface LevelBadgeProps {
  level: number
  xp: number
  class?: string
}

export function LevelBadge(props: LevelBadgeProps) {
  return (
    <div
      style={{
        'background-color': 'var(--theme-accent-soft)',
        'border-color': 'var(--theme-accent-border)',
      }}
      class={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-theme-accent text-xs font-bold font-montserrat uppercase tracking-wider ${props.class || ''}`}
    >
      <span class="w-2 h-2 rounded-full bg-theme-accent" />
      <span>LVL {props.level}</span>
      <span class="text-theme-secondary font-normal">({formatXPNumber(props.xp)} XP)</span>
    </div>
  )
}
