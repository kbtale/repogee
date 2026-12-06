import { createSignal, For, Show } from 'solid-js'
import type { ActivityEvent } from '../../types'
import { ContributorAvatar } from '../ContributorAvatar'

interface ActivityFeedProps {
  events: ActivityEvent[]
}

export function ActivityFeed(props: ActivityFeedProps) {
  const [sortOrder, setSortOrder] = createSignal<'desc' | 'asc'>('desc')
  const [currentPage, setCurrentPage] = createSignal(1)
  const itemsPerPage = 6

  const sortedEvents = () =>
    [...props.events].sort((a, b) => {
      const timeA = a.rawDate ? a.rawDate.getTime() : 0
      const timeB = b.rawDate ? b.rawDate.getTime() : 0
      return sortOrder() === 'desc' ? timeB - timeA : timeA - timeB
    })

  const totalPages = () => Math.max(1, Math.ceil(props.events.length / itemsPerPage))

  const paginatedEvents = () => {
    const startIndex = (currentPage() - 1) * itemsPerPage
    return sortedEvents().slice(startIndex, startIndex + itemsPerPage)
  }

  const toggleSort = () => {
    setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))
    setCurrentPage(1)
  }

  return (
    <div class="bg-theme-card border border-theme-border rounded-3xl p-5 sm:p-7 transition-colors duration-150">
      <div class="flex justify-between items-center mb-5 gap-2">
        <h2 class="font-montserrat text-base sm:text-lg font-extrabold tracking-tight text-theme-primary m-0">
          Recent Activity
        </h2>
        <button
          type="button"
          onClick={toggleSort}
          class="font-mono-code text-[10px] font-bold text-theme-secondary border border-theme-border px-3 py-1.5 rounded-xl hover:bg-theme-border-sub hover:text-theme-primary transition-colors uppercase tracking-wider cursor-pointer"
        >
          {sortOrder() === 'desc' ? 'Newest First' : 'Oldest First'}
        </button>
      </div>

      <div class="flex flex-col gap-2.5">
        <For
          each={paginatedEvents()}
          fallback={
            <div class="py-8 text-center border border-dashed border-theme-border rounded-2xl bg-theme-bg">
              <p class="text-theme-secondary font-hind text-xs m-0">
                No recent repository commits detected.
              </p>
            </div>
          }
        >
          {(event) => (
            <div class="flex items-center justify-between p-3.5 bg-theme-bg border border-theme-borderSub rounded-2xl hover:border-theme-border transition-colors duration-150 gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <ContributorAvatar username={event.contributor} sizeClass="w-8 h-8" />
                <div class="min-w-0">
                  <p class="font-hind text-xs sm:text-sm font-semibold text-theme-primary truncate m-0">
                    {event.title}
                  </p>
                  <p class="font-mono-code text-[11px] text-theme-secondary mt-0.5 mb-0">
                    @{event.contributor}
                  </p>
                </div>
              </div>

              <span class="font-mono-code text-[11px] text-theme-glaucous shrink-0 hidden sm:inline">
                {event.time}
              </span>
            </div>
          )}
        </For>
      </div>

      <Show when={props.events.length > itemsPerPage}>
        <div class="flex justify-between items-center mt-5 pt-4 border-t border-theme-border/40">
          <button
            type="button"
            disabled={currentPage() === 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            class="px-3.5 py-2 bg-theme-bg border border-theme-border rounded-xl font-mono-code text-[10px] font-bold tracking-wider uppercase text-theme-primary disabled:opacity-45 disabled:cursor-not-allowed hover:border-theme-accent transition-colors cursor-pointer"
          >
            Prev
          </button>
          <span class="font-mono-code text-[11px] text-theme-secondary">
            Page {currentPage()} / {totalPages()}
          </span>
          <button
            type="button"
            disabled={currentPage() >= totalPages()}
            onClick={() => setCurrentPage((p) => Math.min(totalPages(), p + 1))}
            class="px-3.5 py-2 bg-theme-bg border border-theme-border rounded-xl font-mono-code text-[10px] font-bold tracking-wider uppercase text-theme-primary disabled:opacity-45 disabled:cursor-not-allowed hover:border-theme-accent transition-colors cursor-pointer"
          >
            Next
          </button>
        </div>
      </Show>
    </div>
  )
}
