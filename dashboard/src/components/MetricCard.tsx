import type { JSX } from '@solidjs/web'

interface MetricCardProps {
  title: string
  value: string | number
  description?: string
  accent?: boolean
  icon?: JSX.Element
  class?: string
}

export function MetricCard(props: MetricCardProps) {
  return (
    <div
      class={`bg-theme-bg border border-theme-border/50 rounded-2xl p-4 flex flex-col justify-between gap-1.5 transition-colors duration-150 hover:border-theme-accent/60 ${props.class || ''}`}
    >
      <div class="flex justify-between items-center text-[10px] font-molengo text-theme-secondary uppercase tracking-widest">
        <span>{props.title}</span>
        {props.icon && <div class="text-theme-accent">{props.icon}</div>}
      </div>
      <div
        class={`font-montserrat text-2xl font-extrabold tracking-tight ${props.accent ? 'text-theme-accent' : 'text-theme-primary'}`}
      >
        {props.value}
      </div>
      {props.description && (
        <span class="text-[11px] text-theme-secondary font-hind">{props.description}</span>
      )}
    </div>
  )
}
