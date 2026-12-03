import { createSignal, For, Show } from 'solid-js'
import type { ActivityEvent } from '../../types'

interface ActivityFeedProps {
  events: ActivityEvent[]
}

export function ActivityFeed(props: ActivityFeedProps) {
  const [sortOrder, setSortOrder] = createSignal<'desc' | 'asc'>('desc')
  const [currentPage, setCurrentPage] = createSignal(1)
  const itemsPerPage = 5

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
    <div class="bg-theme-card border border-theme-border rounded-3xl p-5 sm:p-8 transition-colors duration-150">
      <div class="flex justify-between items-center mb-6 gap-2">
        <h2 class="font-montserrat text-base sm:text-lg font-extrabold tracking-widest uppercase text-theme-primary m-0">
          Recent Activity
        </h2>
        <button
          type="button"
          onClick={toggleSort}
          class="flex items-center gap-1.5 text-[10px] text-theme-secondary border border-theme-border px-3.5 py-1.5 rounded-full hover:bg-theme-border-sub hover:text-theme-primary transition-colors uppercase tracking-widest font-bold cursor-pointer"
        >
          <span>{sortOrder() === 'desc' ? 'Newest First' : 'Oldest First'}</span>
        </button>
      </div>

      <div class="flex flex-col gap-3">
        <For
          each={paginatedEvents()}
          fallback={
            <div class="py-8 text-center border border-dashed border-theme-border rounded-3xl bg-theme-bg">
              <p class="text-theme-secondary font-molengo text-xs italic m-0">
                No recent repository commits detected
              </p>
            </div>
          }
        >
          {(event) => (
            <div class="flex items-center justify-between p-4 bg-theme-bg border border-theme-border/45 rounded-2xl sm:rounded-full hover:border-theme-accent/60 transition-colors duration-150 gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-theme-border-sub text-theme-accent font-montserrat font-bold text-[10px] uppercase">
                  {event.contributor.slice(0, 2)}
                </div>
                <div class="min-w-0">
                  <p class="font-hind text-xs sm:text-sm font-semibold text-theme-primary truncate m-0">
                    {event.title}
                  </p>
                  <p class="text-[11px] text-theme-secondary font-molengo tracking-wide mt-0.5 mb-0">
                    @{event.contributor}
                  </p>
                </div>
              </div>

              <span class="text-[11px] text-theme-secondary font-hind shrink-0 hidden sm:inline">
                {event.time}
              </span>
            </div>
          )}
        </For>
      </div>

      <Show when={props.events.length > itemsPerPage}>
        <div class="flex justify-between items-center mt-6 pt-4 border-t border-theme-border/25">
          <button
            type="button"
            disabled={currentPage() === 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            class="px-4 py-2 bg-theme-bg border border-theme-border rounded-full text-[10px] font-bold tracking-wider uppercase text-theme-primary disabled:opacity-45 disabled:cursor-not-allowed hover:bg-theme-border-sub transition-colors cursor-pointer"
          >
            Prev
          </button>
          <span class="text-[10px] text-theme-secondary font-montserrat uppercase tracking-wider">
            Page {currentPage()} of {totalPages()}
          </span>
          <button
            type="button"
            disabled={currentPage() >= totalPages()}
            onClick={() => setCurrentPage((p) => Math.min(totalPages(), p + 1))}
            class="px-4 py-2 bg-theme-bg border border-theme-border rounded-full text-[10px] font-bold tracking-wider uppercase text-theme-primary disabled:opacity-45 disabled:cursor-not-allowed hover:bg-theme-border-sub transition-colors cursor-pointer"
          >
            Next
          </button>
        </div>
      </Show>
    </div>
  )
}
