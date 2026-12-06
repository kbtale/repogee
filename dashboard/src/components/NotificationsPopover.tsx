import { For, Show } from 'solid-js'
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@ui-sdk/solid/popover'
import type { ActivityEvent, LeaderboardSourceMode } from '../types'
import { BellIcon, CloseIcon } from './BrandIcons'

interface NotificationsPopoverProps {
  events: ActivityEvent[]
  mode: LeaderboardSourceMode
  repoName: string
}

export function NotificationsPopover(props: NotificationsPopoverProps) {
  const recent = () => props.events.slice(0, 4)

  return (
    <Popover>
      <PopoverTrigger
        aria-label="Recent repository notifications"
        class="relative p-2 text-theme-glaucous hover:text-theme-accent transition-colors rounded-full hover:bg-theme-border-sub cursor-pointer flex items-center justify-center"
      >
        <BellIcon class="w-4 h-4" />
        <Show when={recent().length > 0}>
          <span class="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-theme-accent" />
        </Show>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="end"
        sideOffset={8}
        class="w-72 bg-theme-card border border-theme-border rounded-2xl p-4 shadow-2xl text-xs text-theme-primary"
      >
        <div class="flex items-center justify-between mb-3">
          <PopoverTitle class="font-montserrat font-bold uppercase tracking-wider text-theme-primary text-xs m-0">
            Activity Alerts
          </PopoverTitle>
          <PopoverClose
            aria-label="Close notifications"
            class="p-1 rounded-full text-theme-secondary hover:text-theme-primary hover:bg-theme-border-sub transition-colors"
          >
            <CloseIcon class="w-3.5 h-3.5" />
          </PopoverClose>
        </div>
        <div class="flex flex-col gap-2">
          <For
            each={recent()}
            fallback={
              <div class="p-3 bg-theme-bg rounded-xl border border-theme-border/40 text-theme-secondary">
                Connected to {props.repoName} ({props.mode}). New commits and PR merges will appear here.
              </div>
            }
          >
            {(item) => (
              <div class="p-2.5 bg-theme-bg rounded-xl border border-theme-border/40">
                <div class="flex justify-between items-center gap-2">
                  <span class="font-montserrat font-bold text-[10px] text-theme-accent">
                    @{item.contributor}
                  </span>
                  <span class="text-[10px] text-theme-secondary">{item.time}</span>
                </div>
                <p class="text-theme-primary mt-1 mb-0 line-clamp-2 leading-snug">{item.title}</p>
              </div>
            )}
          </For>
        </div>
      </PopoverContent>
    </Popover>
  )
}
