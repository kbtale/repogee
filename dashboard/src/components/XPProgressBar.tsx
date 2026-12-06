import { formatXPNumber } from '../utils/rpg'

interface XPProgressBarProps {
  xp: number
  nextLevelXP: number
  percent?: number
  label?: string
  class?: string
}

export function XPProgressBar(props: XPProgressBarProps) {
  const percentage = () => {
    if (typeof props.percent === 'number') {
      return Math.min(100, Math.max(0, props.percent))
    }
    if (props.nextLevelXP <= 0) return 100
    return Math.min(100, Math.max(0, (props.xp / props.nextLevelXP) * 100))
  }

  return (
    <div class={`w-full flex flex-col gap-1.5 ${props.class || ''}`}>
      <div class="flex justify-between items-center text-[11px] font-bold font-montserrat text-theme-secondary uppercase tracking-wider">
        <span>{props.label || 'XP Progress'}</span>
        <span>
          {formatXPNumber(props.xp)} / {formatXPNumber(props.nextLevelXP)} XP
        </span>
      </div>
      <div class="w-full h-2.5 bg-theme-bg border border-theme-border rounded-full overflow-hidden p-0.5">
        <div
          class="h-full bg-theme-accent rounded-full transition-[width] duration-300 ease-out"
          style={{ width: `${percentage()}%` }}
        />
      </div>
    </div>
  )
}
