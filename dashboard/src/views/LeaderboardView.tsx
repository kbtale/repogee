import { createSignal, onSettled, Show } from 'solid-js'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/solid/tabs'
import { DEMO_CONTRIBUTORS, DEMO_EVENTS } from '../data/demoRepo'
import type {
  ActivityEvent,
  AuthUser,
  Contributor,
  LeaderboardSourceMode,
  ThemeMode,
} from '../types'
import { parseScoreMarkdown, rankContributors } from '../utils/rpg'
import {
  ChartIcon,
  FolderIcon,
  GitHubIcon,
  LogoutIcon,
  SearchIcon,
  SettingsIcon,
  ShieldIcon,
  TrophyIcon,
} from '../components/BrandIcons'
import { CharacterSheetDialog } from '../components/CharacterSheetDialog'
import { NotificationsPopover } from '../components/NotificationsPopover'
import { ThemeToggle } from '../components/UI'
import { ActivityFeed } from '../components/leaderboard/ActivityFeed'
import { AnalyticsPanel } from '../components/leaderboard/AnalyticsPanel'
import { GuildSidebar } from '../components/leaderboard/GuildSidebar'
import { RankingsList } from '../components/leaderboard/RankingsList'
import { SettingsPanel } from '../components/leaderboard/SettingsPanel'

interface LeaderboardViewProps {
  user: AuthUser | null
  selectedRepo: string
  mode: LeaderboardSourceMode
  theme: ThemeMode
  apiUrl: string
  onToggleTheme: () => void
  onBack: () => void
  onLogin: () => void
  onLogout: () => void
  onNotify: (message: string) => void
}

function mapGitHubCommits(commits: Array<Record<string, unknown>>): ActivityEvent[] {
  const today = new Date()
  return commits.map((item, index) => {
    const commitObj = (item.commit || {}) as Record<string, unknown>
    const authorObj = (commitObj.author || {}) as Record<string, unknown>
    const ghAuthor = (item.author || {}) as Record<string, unknown>
    const rawDate = new Date(String(authorObj.date || Date.now()))
    const isToday =
      rawDate.getDate() === today.getDate() &&
      rawDate.getMonth() === today.getMonth() &&
      rawDate.getFullYear() === today.getFullYear()
    const timeStr = isToday
      ? rawDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : `${rawDate.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${rawDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    const fullMessage = String(commitObj.message || 'Repository commit')

    return {
      id: String(item.sha || index),
      title: fullMessage.split('\n')[0],
      contributor: String(ghAuthor.login || authorObj.name || 'contributor'),
      time: timeStr,
      rawDate,
      type: 'push',
    }
  })
}

export default function LeaderboardView(props: LeaderboardViewProps) {
  const [activeTab, setActiveTab] = createSignal('leaderboard')
  const [contributors, setContributors] = createSignal<Contributor[]>([])
  const [events, setEvents] = createSignal<ActivityEvent[]>([])
  const [loading, setLoading] = createSignal(true)
  const [searchQuery, setSearchQuery] = createSignal('')
  const [selectedMember, setSelectedMember] = createSignal<{
    contributor: Contributor
    rankIndex: number
  } | null>(null)

  onSettled(() => {
    let cancelled = false

    const loadData = async () => {
      if (props.mode === 'demo') {
        setContributors(DEMO_CONTRIBUTORS)
        setEvents(DEMO_EVENTS)
        setLoading(false)
        return
      }

      const [owner, repo] = props.selectedRepo.split('/')
      let loadedStats: Contributor[] = []

      try {
        const endpoint =
          props.mode === 'authenticated'
            ? `${props.apiUrl}/api/leaderboard?repo=${encodeURIComponent(props.selectedRepo)}`
            : `${props.apiUrl}/api/public/leaderboard/${encodeURIComponent(owner || '')}/${encodeURIComponent(repo || '')}`
        const res = await fetch(endpoint, {
          credentials: props.mode === 'authenticated' ? 'include' : 'omit',
        })
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data)) {
            loadedStats = rankContributors(data)
          }
        }
      } catch {
        loadedStats = []
      }

      if (loadedStats.length === 0 && props.mode === 'public' && owner && repo) {
        try {
          const rawRes = await fetch(
            `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/HEAD/SCORE.md`,
          )
          if (rawRes.ok) {
            loadedStats = parseScoreMarkdown(await rawRes.text())
          }
        } catch {
          loadedStats = []
        }
      }

      let loadedEvents: ActivityEvent[] = []
      try {
        const activityEndpoint =
          props.mode === 'authenticated'
            ? `${props.apiUrl}/api/activity?repo=${encodeURIComponent(props.selectedRepo)}`
            : `${props.apiUrl}/api/public/activity/${encodeURIComponent(owner || '')}/${encodeURIComponent(repo || '')}`
        const actRes = await fetch(activityEndpoint, {
          credentials: props.mode === 'authenticated' ? 'include' : 'omit',
        })
        if (actRes.ok) {
          const data = await actRes.json()
          if (Array.isArray(data)) {
            loadedEvents = data.map((entry: Record<string, unknown>, idx: number) => ({
              id: String(entry.id || idx),
              title: String(entry.title || 'Commit'),
              contributor: String(entry.contributor || 'contributor'),
              time: String(entry.time || ''),
              rawDate: new Date(String(entry.timestamp || Date.now())),
              type: 'push' as const,
            }))
          }
        }
      } catch {
        loadedEvents = []
      }

      if (loadedEvents.length === 0 && owner && repo) {
        try {
          const ghRes = await fetch(
            `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=20`,
          )
          if (ghRes.ok) {
            const commits = await ghRes.json()
            if (Array.isArray(commits)) {
              loadedEvents = mapGitHubCommits(commits)
            }
          }
        } catch {
          loadedEvents = []
        }
      }

      if (!cancelled) {
        setContributors(loadedStats)
        setEvents(loadedEvents)
        setLoading(false)
      }
    }

    loadData()
    return () => {
      cancelled = true
    }
  })

  const filteredContributors = () => {
    const query = searchQuery().toLowerCase().trim()
    if (!query) return contributors()
    return contributors().filter(
      (c) =>
        c.username.toLowerCase().includes(query) ||
        c.class.toLowerCase().includes(query) ||
        c.subclass.toLowerCase().includes(query),
    )
  }

  const activeUser = (): Contributor => {
    const list = contributors()
    const currentLogin = props.user?.login
    if (currentLogin) {
      const found = list.find((c) => c.username.toLowerCase() === currentLogin.toLowerCase())
      if (found) return found
    }
    return (
      list[0] || {
        username: currentLogin || 'explorer',
        xp: 0,
        level: 0,
        class: 'Initiate',
        subclass: 'Unranked',
        last_active: null,
      }
    )
  }

  return (
    <Tabs
      value={activeTab()}
      onValueChange={(next) => {
        if (next) setActiveTab(next)
      }}
      class="min-h-screen bg-theme-bg text-theme-primary font-hind flex flex-col lg:flex-row transition-colors duration-150 pb-24 lg:pb-0 overflow-x-hidden"
    >
      <aside class="py-6 pl-6 sticky top-0 h-screen hidden lg:flex flex-col z-40">
        <div class="w-20 border border-theme-border rounded-full flex flex-col justify-between items-center py-7 bg-theme-card h-[calc(100vh-3rem)]">
          <div class="flex flex-col items-center gap-10">
            <button
              type="button"
              onClick={props.onBack}
              aria-label="Back to repositories"
              class="w-10 h-10 rounded-full bg-theme-accent flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ShieldIcon class="w-5 h-5 text-[#070A13]" />
            </button>

            <TabsList aria-label="Dashboard sections" class="flex flex-col gap-5">
              <TabsTab
                value="leaderboard"
                aria-label="Leaderboard"
                title="Leaderboard"
                class="w-12 h-12 rounded-full flex items-center justify-center text-theme-glaucous hover:text-theme-primary hover:bg-theme-border-sub data-selected:bg-theme-accent data-selected:text-[#070A13] transition-colors cursor-pointer"
              >
                <TrophyIcon class="w-5 h-5" />
              </TabsTab>
              <TabsTab
                value="analytics"
                aria-label="Analytics"
                title="Analytics"
                class="w-12 h-12 rounded-full flex items-center justify-center text-theme-glaucous hover:text-theme-primary hover:bg-theme-border-sub data-selected:bg-theme-accent data-selected:text-[#070A13] transition-colors cursor-pointer"
              >
                <ChartIcon class="w-5 h-5" />
              </TabsTab>
              <TabsTab
                value="settings"
                aria-label="Settings and workflow config"
                title="Settings"
                class="w-12 h-12 rounded-full flex items-center justify-center text-theme-glaucous hover:text-theme-primary hover:bg-theme-border-sub data-selected:bg-theme-accent data-selected:text-[#070A13] transition-colors cursor-pointer"
              >
                <SettingsIcon class="w-5 h-5" />
              </TabsTab>
            </TabsList>

            <button
              type="button"
              onClick={props.onBack}
              aria-label={props.user ? 'Switch repository' : 'Back to home'}
              title={props.user ? 'Repositories' : 'Home'}
              class="w-12 h-12 rounded-full flex items-center justify-center text-theme-glaucous hover:text-theme-primary hover:bg-theme-border-sub transition-colors cursor-pointer"
            >
              <FolderIcon class="w-5 h-5" />
            </button>
          </div>

          <Show
            when={props.user}
            fallback={
              <button
                type="button"
                onClick={props.onLogin}
                aria-label="Connect with GitHub"
                title="Connect with GitHub"
                class="w-12 h-12 rounded-full flex items-center justify-center text-theme-glaucous hover:text-theme-accent hover:bg-theme-border-sub transition-colors cursor-pointer"
              >
                <GitHubIcon class="w-5 h-5" />
              </button>
            }
          >
            <button
              type="button"
              onClick={props.onLogout}
              aria-label="Sign out"
              title="Sign out"
              class="w-12 h-12 rounded-full flex items-center justify-center text-theme-glaucous hover:text-theme-accent hover:bg-theme-border-sub transition-colors cursor-pointer"
            >
              <LogoutIcon class="w-5 h-5" />
            </button>
          </Show>
        </div>
      </aside>

      <div class="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 lg:hidden w-[92%] max-w-sm">
        <div class="border border-theme-border rounded-full py-2 px-4 flex justify-around items-center bg-theme-card/95 backdrop-blur shadow-xl">
          <button
            type="button"
            onClick={() => setActiveTab('leaderboard')}
            aria-label="Leaderboard"
            class={`p-3 rounded-full transition-colors cursor-pointer ${activeTab() === 'leaderboard' ? 'bg-theme-accent text-[#070A13]' : 'text-theme-glaucous'}`}
          >
            <TrophyIcon class="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            aria-label="Analytics"
            class={`p-3 rounded-full transition-colors cursor-pointer ${activeTab() === 'analytics' ? 'bg-theme-accent text-[#070A13]' : 'text-theme-glaucous'}`}
          >
            <ChartIcon class="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            aria-label="Settings"
            class={`p-3 rounded-full transition-colors cursor-pointer ${activeTab() === 'settings' ? 'bg-theme-accent text-[#070A13]' : 'text-theme-glaucous'}`}
          >
            <SettingsIcon class="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={props.onBack}
            aria-label="Back"
            class="p-3 rounded-full text-theme-glaucous hover:text-theme-primary transition-colors cursor-pointer"
          >
            <FolderIcon class="w-5 h-5" />
          </button>
        </div>
      </div>

      <div class="flex-1 flex flex-col min-w-0">
        <header class="px-4 sm:px-6 pt-4 sm:pt-6 sticky top-0 z-30">
          <div class="border border-theme-border rounded-full min-h-16 px-4 sm:px-7 py-2 flex justify-between items-center gap-3 bg-theme-card/95 backdrop-blur">
            <div class="min-w-0 flex items-center gap-2.5">
              <div class="min-w-0">
                <h1 class="font-montserrat text-xs sm:text-base font-extrabold tracking-widest uppercase truncate text-theme-primary m-0">
                  {props.selectedRepo}
                </h1>
                <p class="text-[10px] text-theme-secondary font-molengo uppercase tracking-wider mt-0.5 mb-0 leading-none">
                  Contributor RPG Progression
                </p>
              </div>
              <Show when={props.mode !== 'authenticated'}>
                <span class="hidden sm:inline-flex shrink-0">
                  <span class="badge badge-accent">
                    {props.mode === 'demo' ? 'Live Demo' : 'Public Preview'}
                  </span>
                </span>
              </Show>
            </div>

            <div class="flex items-center gap-2 sm:gap-3 shrink-0">
              <div class="relative hidden md:block w-48">
                <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-theme-glaucous flex items-center">
                  <SearchIcon class="w-3.5 h-3.5" />
                </span>
                <input
                  type="text"
                  placeholder="Search heroes..."
                  aria-label="Search contributors or classes"
                  value={searchQuery()}
                  onInput={(e) => setSearchQuery(e.currentTarget.value)}
                  class="w-full pl-9 pr-3 py-1.5 bg-theme-bg border border-theme-border rounded-full text-xs text-theme-primary placeholder-theme-glaucous/60"
                />
              </div>

              <ThemeToggle theme={props.theme} onToggle={props.onToggleTheme} />

              <NotificationsPopover
                events={events()}
                mode={props.mode}
                repoName={props.selectedRepo}
              />

              <Show
                when={props.user}
                fallback={
                  <button
                    type="button"
                    onClick={props.onLogin}
                    class="px-4 py-2 rounded-full bg-theme-accent text-[#070A13] font-montserrat font-bold text-[10px] uppercase tracking-widest hover:bg-theme-primary hover:text-theme-bg transition-colors cursor-pointer"
                  >
                    Connect Repo
                  </button>
                }
              >
                {(u) => (
                  <div class="flex items-center gap-2.5 pl-2 border-l border-theme-border/30">
                    <div class="hidden sm:block text-right">
                      <div class="font-montserrat text-xs font-bold text-theme-primary leading-none">
                        {u().name || u().login}
                      </div>
                      <div class="text-[10px] text-theme-secondary font-molengo mt-0.5">
                        LVL {activeUser().level} {activeUser().subclass}
                      </div>
                    </div>
                    <img
                      src={u().avatar_url}
                      alt={u().login}
                      class="w-8 h-8 rounded-full border border-theme-border/50 shrink-0"
                    />
                  </div>
                )}
              </Show>
            </div>
          </div>
        </header>

        <Show
          when={!loading()}
          fallback={
            <div class="flex-1 flex flex-col items-center justify-center py-24 gap-3">
              <div class="w-8 h-8 rounded-full border-2 border-theme-border border-t-theme-accent animate-spin" />
              <p class="text-theme-secondary font-molengo text-sm m-0">
                Loading RPG leaderboard...
              </p>
            </div>
          }
        >
          <main class="flex-1 px-4 sm:px-6 py-6">
            <TabsPanel value="leaderboard">
              <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div class="lg:col-span-2 flex flex-col gap-6">
                  <RankingsList
                    contributors={filteredContributors()}
                    onSelectContributor={(contributor, rankIndex) =>
                      setSelectedMember({ contributor, rankIndex })
                    }
                  />
                  <ActivityFeed events={events()} />
                </div>
                <GuildSidebar contributors={contributors()} events={events()} />
              </div>
            </TabsPanel>

            <TabsPanel value="analytics">
              <AnalyticsPanel
                contributors={contributors()}
                events={events()}
                activeUser={activeUser()}
              />
            </TabsPanel>

            <TabsPanel value="settings">
              <SettingsPanel mode={props.mode} onNotify={props.onNotify} />
            </TabsPanel>
          </main>
        </Show>
      </div>

      <CharacterSheetDialog
        contributor={selectedMember()?.contributor ?? null}
        rankIndex={selectedMember()?.rankIndex ?? 0}
        repoFullName={props.selectedRepo}
        apiUrl={props.apiUrl}
        onClose={() => setSelectedMember(null)}
        onNotify={props.onNotify}
      />
    </Tabs>
  )
}
