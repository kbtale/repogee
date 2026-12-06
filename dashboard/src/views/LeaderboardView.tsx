import { createEffect, createMemo, createSignal, For, Match, Show, Switch } from 'solid-js'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/solid/tabs'
import type {
  ActivityEvent,
  AuthUser,
  Contributor,
  LeaderboardSourceMode,
  ThemeMode,
} from '../types'
import {
  extractScorePathFromConfig,
  formatXPNumber,
  getRepoGuildStats,
  parseScoreMarkdown,
  rankContributors,
  validateRepoSlug,
} from '../utils/rpg'
import {
  ChartIcon,
  CheckIcon,
  CopyIcon,
  FolderIcon,
  GitHubIcon,
  LogoutIcon,
  SearchIcon,
  SettingsIcon,
  TrophyIcon,
} from '../components/BrandIcons'
import { CharacterSheetDialog } from '../components/CharacterSheetDialog'
import { ContributorAvatar } from '../components/ContributorAvatar'
import { NotificationsPopover } from '../components/NotificationsPopover'
import { BrandMark, ThemeToggle } from '../components/UI'
import { GitHubConnectButton } from '../components/landing/GitHubConnectButton'
import { ActivityFeed } from '../components/leaderboard/ActivityFeed'
import { AnalyticsPanel } from '../components/leaderboard/AnalyticsPanel'
import { GuildSidebar } from '../components/leaderboard/GuildSidebar'
import { RankingsList } from '../components/leaderboard/RankingsList'
import { ScoreSourceDrawer } from '../components/leaderboard/ScoreSourceDrawer'
import { SettingsPanel } from '../components/leaderboard/SettingsPanel'

type RepoLoadState = 'loading' | 'ready' | 'untracked' | 'not_found' | 'rate_limited'

interface RepoMeta {
  description: string | null
  language: string | null
  stars: number
  defaultBranch: string
  scorePath: string
}

interface LeaderboardViewProps {
  user: AuthUser | null
  selectedRepo: string
  mode: LeaderboardSourceMode
  theme: ThemeMode
  apiUrl: string
  onToggleTheme: () => void
  onBack: () => void
  onExploreRepo: (repoFullName: string) => void
  onOnboardRepo: (repoFullName: string) => Promise<void>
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

function formatCanonicalScoreMarkdown(contributors: Contributor[]): string {
  const header = [
    '# Repogee RPG Leaderboard',
    '',
    '| Rank | Contributor | Class | Level | XP | Last Active |',
    '| :--- | :--- | :--- | :---: | :---: | :--- |',
  ]
  const rows = contributors.map(
    (c, idx) =>
      `| #${idx + 1} | @${c.username} | ${c.class}: ${c.subclass} | ${c.level} | ${c.xp} | ${c.last_active || '-'} |`,
  )
  return [...header, ...rows].join('\n')
}

export default function LeaderboardView(props: LeaderboardViewProps) {
  const [activeTab, setActiveTab] = createSignal('leaderboard')
  const [contributors, setContributors] = createSignal<Contributor[]>([])
  const [events, setEvents] = createSignal<ActivityEvent[]>([])
  const [repoState, setRepoState] = createSignal<RepoLoadState>('loading')
  const [repoMeta, setRepoMeta] = createSignal<RepoMeta>({
    description: null,
    language: null,
    stars: 0,
    defaultBranch: 'HEAD',
    scorePath: 'SCORE.md',
  })
  const [searchQuery, setSearchQuery] = createSignal('')
  const [switchInput, setSwitchInput] = createSignal('')
  const [switchError, setSwitchError] = createSignal<string | null>(null)
  const [syncing, setSyncing] = createSignal(false)
  const [copiedLink, setCopiedLink] = createSignal(false)
  const [reloadTick, setReloadTick] = createSignal(0)
  const [rawScoreMarkdown, setRawScoreMarkdown] = createSignal('')
  const [sourceOpen, setSourceOpen] = createSignal(false)
  const [selectedMember, setSelectedMember] = createSignal<{
    contributor: Contributor
    rankIndex: number
  } | null>(null)

  createEffect(
    () => ({
      repoSlug: props.selectedRepo,
      mode: props.mode,
      apiUrl: props.apiUrl,
      tick: reloadTick(),
    }),
    ({ repoSlug, mode, apiUrl }) => {
      let cancelled = false
      setRepoState('loading')
      setSelectedMember(null)

    const loadData = async () => {
      const [owner, repo] = repoSlug.split('/')
      let loadedStats: Contributor[] = []
      let loadedMarkdown = ''
      let scoreFound = false
      let nextState: RepoLoadState = 'ready'
      const meta: RepoMeta = {
        description: null,
        language: null,
        stars: 0,
        defaultBranch: 'HEAD',
        scorePath: 'SCORE.md',
      }

      try {
        const endpoint =
          mode === 'authenticated'
            ? `${apiUrl}/api/leaderboard?repo=${encodeURIComponent(repoSlug)}`
            : `${apiUrl}/api/public/leaderboard/${encodeURIComponent(owner || '')}/${encodeURIComponent(repo || '')}`
        const res = await fetch(endpoint, {
          credentials: mode === 'authenticated' ? 'include' : 'omit',
        })
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data) && data.length > 0) {
            loadedStats = rankContributors(data)
            scoreFound = true
          }
        }
      } catch {
        loadedStats = []
      }

      if (owner && repo) {
        try {
          const ghMetaRes = await fetch(
            `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
          )
          if (ghMetaRes.ok) {
            const ghMeta = await ghMetaRes.json()
            meta.description = typeof ghMeta.description === 'string' ? ghMeta.description : null
            meta.language = typeof ghMeta.language === 'string' ? ghMeta.language : null
            meta.stars = typeof ghMeta.stargazers_count === 'number' ? ghMeta.stargazers_count : 0
            if (typeof ghMeta.default_branch === 'string' && ghMeta.default_branch) {
              meta.defaultBranch = ghMeta.default_branch
            }
          } else if (ghMetaRes.status === 404 && !scoreFound && mode === 'public') {
            nextState = 'not_found'
          } else if (ghMetaRes.status === 403 && !scoreFound && mode === 'public') {
            nextState = 'rate_limited'
          }
        } catch {
          meta.defaultBranch = 'HEAD'
        }
      }

      if (!scoreFound && mode === 'public' && owner && repo && nextState === 'ready') {
        const branchRef = encodeURIComponent(meta.defaultBranch || 'HEAD')
        try {
          const cfgRes = await fetch(
            `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${branchRef}/.repogee.yml`,
          )
          if (cfgRes.ok) {
            meta.scorePath = extractScorePathFromConfig(await cfgRes.text())
          }
        } catch {
          meta.scorePath = 'SCORE.md'
        }

        try {
          const rawRes = await fetch(
            `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${branchRef}/${meta.scorePath}`,
          )
          if (rawRes.ok) {
            loadedMarkdown = await rawRes.text()
            loadedStats = parseScoreMarkdown(loadedMarkdown)
            scoreFound = true
          } else if (rawRes.status === 404) {
            nextState = 'untracked'
          }
        } catch {
          loadedStats = []
        }
      }

      let loadedEvents: ActivityEvent[] = []
      if (nextState !== 'not_found' && nextState !== 'rate_limited') {
        try {
          const activityEndpoint =
            mode === 'authenticated'
              ? `${apiUrl}/api/activity?repo=${encodeURIComponent(repoSlug)}`
              : `${apiUrl}/api/public/activity/${encodeURIComponent(owner || '')}/${encodeURIComponent(repo || '')}`
          const actRes = await fetch(activityEndpoint, {
            credentials: mode === 'authenticated' ? 'include' : 'omit',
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
      }

      if (!loadedMarkdown && scoreFound && owner && repo) {
        try {
          const branchRef = encodeURIComponent(meta.defaultBranch || 'HEAD')
          const rawRes = await fetch(
            `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${branchRef}/${meta.scorePath}`,
          )
          if (rawRes.ok) {
            loadedMarkdown = await rawRes.text()
          }
        } catch {
          loadedMarkdown = ''
        }
      }

      if (!loadedMarkdown && loadedStats.length > 0) {
        loadedMarkdown = formatCanonicalScoreMarkdown(loadedStats)
      }

      if (!cancelled) {
        setRepoMeta(meta)
        setContributors(loadedStats)
        setRawScoreMarkdown(loadedMarkdown)
        setEvents(loadedEvents)
        setRepoState(scoreFound ? 'ready' : nextState)
      }
    }

      loadData()
      return () => {
        cancelled = true
      }
    },
  )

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

  const handleCopyShareLink = async () => {
    try {
      const shareUrl = `${window.location.origin}${window.location.pathname}?repo=${encodeURIComponent(props.selectedRepo)}`
      await navigator.clipboard.writeText(shareUrl)
      setCopiedLink(true)
      props.onNotify('Shareable leaderboard link copied')
      setTimeout(() => setCopiedLink(false), 1800)
    } catch {
      props.onNotify('Could not copy link')
    }
  }

  const handleSyncNow = async () => {
    if (!props.user) {
      props.onLogin()
      return
    }
    setSyncing(true)
    try {
      await props.onOnboardRepo(props.selectedRepo)
      setReloadTick((n) => n + 1)
    } finally {
      setSyncing(false)
    }
  }

  const handleSwitchSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    const slug = validateRepoSlug(switchInput())
    if (!slug) {
      setSwitchError('Enter a valid public GitHub repository as owner/repo.')
      return
    }
    setSwitchError(null)
    setSwitchInput('')
    props.onExploreRepo(slug)
  }

  const repoOwner = () => props.selectedRepo.split('/')[0] || ''
  const repoName = () => props.selectedRepo.split('/')[1] || props.selectedRepo

  const guildSummary = createMemo(() => {
    const list = contributors()
    const totalXp = list.reduce((sum, item) => sum + item.xp, 0)
    const stats = getRepoGuildStats(totalXp)
    return {
      totalXp,
      guildLevel: stats.level,
      guildTier: stats.tier,
      podium: list.slice(0, 3),
    }
  })

  return (
    <Tabs
      value={activeTab()}
      onValueChange={(next) => {
        if (next) setActiveTab(next)
      }}
      class="min-h-screen bg-theme-bg text-theme-primary font-hind flex flex-col transition-colors duration-150 pb-24 lg:pb-12 overflow-x-hidden"
    >
      <header class="sticky top-0 z-50 w-full border-b border-theme-border/70 bg-theme-bg/90 backdrop-blur-md">
        <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <BrandMark onClick={props.onBack} />
            <span class="hidden sm:inline text-theme-border font-mono-code">/</span>
            <a
              href={`https://github.com/${props.selectedRepo}`}
              target="_blank"
              rel="noopener noreferrer"
              class="hidden sm:inline-flex items-center gap-1.5 font-mono-code text-xs sm:text-sm font-semibold text-theme-secondary hover:text-theme-accent transition-colors truncate no-underline"
            >
              <span class="opacity-75">{repoOwner()}/</span>
              <span class="text-theme-primary font-bold">{repoName()}</span>
            </a>
          </div>

          <div class="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyShareLink}
              class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-theme-border bg-theme-card text-theme-secondary hover:text-theme-primary hover:border-theme-accent font-mono-code text-[11px] font-semibold transition-colors cursor-pointer"
            >
              {copiedLink() ? <CheckIcon class="w-3.5 h-3.5 text-theme-accent" /> : <CopyIcon class="w-3.5 h-3.5" />}
              <span>{copiedLink() ? 'Copied' : 'Share'}</span>
            </button>

            <Show when={props.mode === 'authenticated'}>
              <button
                type="button"
                disabled={syncing()}
                onClick={handleSyncNow}
                class="hidden sm:inline-flex items-center px-3 py-1.5 rounded-xl border border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] text-theme-accent hover:bg-theme-accent hover:text-[var(--theme-accent-ink)] font-mono-code text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                {syncing() ? 'Syncing...' : 'Sync SCORE.md'}
              </button>
            </Show>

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
                  class="px-4 py-2 rounded-full bg-theme-primary text-theme-bg hover:bg-theme-accent hover:text-[var(--theme-accent-ink)] font-montserrat font-bold text-xs uppercase tracking-widest transition-colors cursor-pointer"
                >
                  Sign in
                </button>
              }
            >
              {(u) => (
                <div class="flex items-center gap-2 pl-2 border-l border-theme-border/40">
                  <img
                    src={u().avatar_url}
                    alt={u().login}
                    class="w-8 h-8 rounded-xl border border-theme-border/70 shrink-0"
                  />
                  <button
                    type="button"
                    onClick={props.onLogout}
                    aria-label="Sign out"
                    title="Sign out"
                    class="p-2 rounded-xl text-theme-glaucous hover:text-theme-accent hover:bg-theme-border-sub transition-colors cursor-pointer hidden sm:flex items-center justify-center"
                  >
                    <LogoutIcon class="w-4 h-4" />
                  </button>
                </div>
              )}
            </Show>
          </div>
        </div>
      </header>

      <div class="w-full border-b border-theme-border/60 bg-theme-card/60">
        <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div class="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={props.onBack}
              class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-theme-border bg-theme-bg text-theme-secondary hover:text-theme-primary hover:border-theme-glaucous font-mono-code text-xs font-semibold transition-colors cursor-pointer"
            >
              <FolderIcon class="w-3.5 h-3.5" />
              <span>{props.user ? 'Repos' : 'Home'}</span>
            </button>

            <TabsList
              aria-label="Dashboard sections"
              class="hidden lg:inline-flex items-center gap-1 p-1 rounded-xl border border-theme-border bg-theme-bg"
            >
              <TabsTab
                value="leaderboard"
                class={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg font-montserrat text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  activeTab() === 'leaderboard'
                    ? 'bg-theme-accent text-[var(--theme-accent-ink)]'
                    : 'text-theme-secondary hover:text-theme-primary'
                }`}
              >
                <TrophyIcon class="w-3.5 h-3.5" />
                <span>Leaderboard</span>
              </TabsTab>
              <TabsTab
                value="analytics"
                class={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg font-montserrat text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  activeTab() === 'analytics'
                    ? 'bg-theme-accent text-[var(--theme-accent-ink)]'
                    : 'text-theme-secondary hover:text-theme-primary'
                }`}
              >
                <ChartIcon class="w-3.5 h-3.5" />
                <span>Analytics</span>
              </TabsTab>
              <TabsTab
                value="settings"
                class={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg font-montserrat text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  activeTab() === 'settings'
                    ? 'bg-theme-accent text-[var(--theme-accent-ink)]'
                    : 'text-theme-secondary hover:text-theme-primary'
                }`}
              >
                <SettingsIcon class="w-3.5 h-3.5" />
                <span>Setup &amp; Rules</span>
              </TabsTab>
            </TabsList>

            <div class="sm:hidden font-mono-code text-xs font-bold text-theme-primary truncate">
              {props.selectedRepo}
            </div>
          </div>

          <form
            onSubmit={handleSwitchSubmit}
            class="w-full lg:w-auto lg:min-w-[340px] flex items-stretch gap-2"
          >
            <div class="flex-1 flex items-stretch min-w-0 rounded-xl overflow-hidden border border-theme-border bg-theme-card">
              <span class="inline-flex items-center gap-1.5 px-2.5 bg-[var(--theme-prefix-bg)] border-r border-theme-border text-[var(--theme-prefix-ink)] select-none shrink-0">
                <SearchIcon class="w-3 h-3 opacity-80 shrink-0" />
                <span class="font-mono-code text-[11px] font-semibold">github.com/</span>
              </span>
              <input
                id="dashboard-switch-repo"
                name="switch_repo"
                type="text"
                value={switchInput()}
                onInput={(e) => {
                  setSwitchInput(e.currentTarget.value)
                  if (switchError()) setSwitchError(null)
                }}
                placeholder="switch owner/repo"
                aria-label="Inspect another public repository"
                autocomplete="off"
                spellcheck={false}
                class="w-full py-2 px-2.5 bg-transparent border-none font-mono-code text-xs font-semibold text-theme-primary placeholder:font-normal placeholder:text-theme-glaucous/60 focus:outline-none min-w-0"
              />
            </div>
            <button
              type="submit"
              class="px-4 py-2 rounded-xl bg-theme-primary text-theme-bg hover:bg-theme-accent hover:text-[var(--theme-accent-ink)] font-montserrat font-bold text-[10px] uppercase tracking-widest transition-colors cursor-pointer shrink-0"
            >
              Go
            </button>
          </form>
        </div>

        <Show when={switchError()}>
          {(err) => (
            <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-3">
              <p class="text-xs text-theme-accent font-hind m-0" role="alert">
                {err()}
              </p>
            </div>
          )}
        </Show>
      </div>

      <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7">
        <Switch>
          <Match when={repoState() === 'loading'}>
            <div class="py-24 flex flex-col items-center justify-center gap-3">
              <div class="w-8 h-8 rounded-full border-2 border-theme-border border-t-theme-accent animate-spin" />
              <p class="text-theme-secondary font-mono-code text-xs m-0">
                Inspecting {props.selectedRepo}...
              </p>
            </div>
          </Match>

          <Match when={repoState() === 'not_found'}>
            <div class="max-w-2xl mx-auto rounded-3xl border border-theme-border bg-theme-card p-8 sm:p-10 text-center flex flex-col gap-6">
              <div class="flex flex-col gap-2">
                <div class="font-mono-code text-xs font-bold uppercase tracking-widest text-theme-accent">
                  Repository Unavailable
                </div>
                <h1 class="font-montserrat text-2xl sm:text-3xl font-extrabold text-theme-primary m-0">
                  Could not access {props.selectedRepo}
                </h1>
                <p class="font-hind text-sm text-theme-secondary leading-relaxed max-w-md mx-auto m-0">
                  This repository either does not exist on GitHub or is private. Sign in with GitHub to connect private repositories you have push access to.
                </p>
              </div>
              <div class="flex flex-col sm:flex-row items-center justify-center gap-3">
                <GitHubConnectButton onClick={props.onLogin} class="w-full sm:w-auto sm:min-w-[260px]" />
                <button
                  type="button"
                  onClick={props.onBack}
                  class="h-[57px] px-6 rounded-2xl border border-theme-border text-theme-primary hover:border-theme-accent font-montserrat font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer w-full sm:w-auto"
                >
                  Back
                </button>
              </div>
            </div>
          </Match>

          <Match when={repoState() === 'rate_limited'}>
            <div class="max-w-2xl mx-auto rounded-3xl border border-theme-border bg-theme-card p-8 sm:p-10 text-center flex flex-col gap-6">
              <div class="flex flex-col gap-2">
                <div class="font-mono-code text-xs font-bold uppercase tracking-widest text-theme-accent">
                  GitHub API Limit
                </div>
                <h1 class="font-montserrat text-2xl sm:text-3xl font-extrabold text-theme-primary m-0">
                  Public rate limit reached
                </h1>
                <p class="font-hind text-sm text-theme-secondary leading-relaxed max-w-md mx-auto m-0">
                  GitHub caps unauthenticated public API requests per hour. Sign in with GitHub to inspect and connect repositories without rate limits.
                </p>
              </div>
              <div class="flex justify-center">
                <GitHubConnectButton onClick={props.onLogin} class="w-full sm:w-auto sm:min-w-[260px]" />
              </div>
            </div>
          </Match>

          <Match when={repoState() === 'untracked' || repoState() === 'ready'}>
            <Show when={repoState() === 'untracked'}>
              <div class="mb-6 rounded-3xl border border-[var(--theme-accent-border)] bg-theme-card p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div class="flex flex-col gap-2.5 max-w-2xl">
                  <div class="flex flex-wrap items-center gap-2 font-mono-code text-[11px]">
                    <span class="px-2.5 py-0.5 rounded-lg bg-[var(--theme-accent-soft)] text-theme-accent font-bold uppercase">
                      No {repoMeta().scorePath} yet
                    </span>
                    <Show when={repoMeta().language}>
                      <span class="px-2.5 py-0.5 rounded-lg bg-theme-bg border border-theme-border text-theme-secondary">
                        {repoMeta().language}
                      </span>
                    </Show>
                    <Show when={repoMeta().stars > 0}>
                      <span class="px-2.5 py-0.5 rounded-lg bg-theme-bg border border-theme-border text-theme-secondary">
                        {repoMeta().stars.toLocaleString()} stars
                      </span>
                    </Show>
                    <span class="px-2.5 py-0.5 rounded-lg bg-theme-bg border border-theme-border text-theme-glaucous">
                      branch: {repoMeta().defaultBranch}
                    </span>
                  </div>
                  <h2 class="font-montserrat text-xl sm:text-2xl font-extrabold text-theme-primary m-0">
                    {props.selectedRepo} is not tracked by Repogee yet
                  </h2>
                  <p class="font-hind text-sm text-theme-secondary m-0 leading-relaxed">
                    {repoMeta().description || 'Connect this repository in 3 clicks to generate SCORE.md with contributor XP, classes, and live README badges.'}
                  </p>
                </div>

                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                  <Show
                    when={props.user}
                    fallback={
                      <GitHubConnectButton
                        onClick={props.onLogin}
                        class="w-full sm:w-auto sm:min-w-[260px]"
                      />
                    }
                  >
                    <button
                      type="button"
                      disabled={syncing()}
                      onClick={handleSyncNow}
                      class="px-6 py-3.5 rounded-2xl bg-theme-accent text-[var(--theme-accent-ink)] font-montserrat font-extrabold text-xs uppercase tracking-wider hover:bg-theme-primary hover:text-theme-bg transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {syncing() ? 'Seeding SCORE.md...' : 'Seed SCORE.md Now'}
                    </button>
                  </Show>
                  <a
                    href={`https://github.com/${props.selectedRepo}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="h-[54px] px-5 rounded-2xl border border-theme-border bg-theme-bg text-theme-primary hover:border-theme-accent inline-flex items-center justify-center gap-2 font-montserrat font-bold text-xs uppercase tracking-wider transition-colors no-underline"
                  >
                    <GitHubIcon class="w-4 h-4" />
                    <span>GitHub</span>
                  </a>
                </div>
              </div>
            </Show>

            <TabsPanel value="leaderboard">
              <div class="flex flex-col gap-6">
                <Show when={repoState() === 'ready' && contributors().length > 0}>
                  <div class="relative overflow-hidden rounded-3xl border border-theme-border bg-theme-card p-6 sm:p-8 flex flex-col gap-6">
                    <div
                      aria-hidden="true"
                      class="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[480px] h-56 rounded-full opacity-55 blur-3xl"
                      style={{
                        background:
                          'radial-gradient(circle, var(--theme-accent-soft) 0%, transparent 72%)',
                      }}
                    />

                    <div class="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
                      <div class="flex flex-col gap-2">
                        <div class="flex flex-wrap items-center gap-2 font-mono-code text-[11px] text-theme-glaucous">
                          <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[var(--theme-accent-soft)] border border-[var(--theme-accent-border)] text-theme-accent font-bold">
                            <span class="w-1.5 h-1.5 rounded-full bg-theme-accent" />
                            GUILD LVL {guildSummary().guildLevel} · {guildSummary().guildTier}
                          </span>
                          <span>{contributors().length} ranked contributors</span>
                          <Show when={repoMeta().language}>
                            <span>· {repoMeta().language}</span>
                          </Show>
                        </div>

                        <div class="flex items-baseline gap-3 flex-wrap">
                          <span class="font-montserrat text-4xl sm:text-5xl font-extrabold tracking-tight leading-none text-theme-primary">
                            {formatXPNumber(guildSummary().totalXp)}
                          </span>
                          <span class="font-mono-code text-sm sm:text-base font-bold uppercase tracking-wider text-theme-accent">
                            Total Guild XP
                          </span>
                        </div>
                      </div>

                      <div class="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setSourceOpen(true)}
                          class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-theme-border bg-theme-bg hover:border-theme-accent hover:text-theme-accent font-mono-code text-xs font-bold text-theme-primary transition-colors cursor-pointer"
                        >
                          <span>▸ Inspect {repoMeta().scorePath}</span>
                        </button>
                      </div>
                    </div>

                    <div class="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-5 border-t border-theme-border/70">
                      <For each={guildSummary().podium}>
                        {(leader, idx) => (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedMember({ contributor: leader, rankIndex: idx() })
                            }
                            class="group text-left p-3.5 rounded-2xl border border-theme-borderSub bg-theme-bg/90 hover:border-theme-accent transition-colors flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div class="flex items-center gap-3 min-w-0">
                              <span
                                class={`w-6 h-6 rounded-md font-mono-code text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                                  idx() === 0
                                    ? 'bg-theme-accent text-[var(--theme-accent-ink)]'
                                    : 'bg-theme-card border border-theme-border text-theme-secondary'
                                }`}
                              >
                                #{idx() + 1}
                              </span>
                              <ContributorAvatar username={leader.username} sizeClass="w-8 h-8" />
                              <div class="min-w-0">
                                <div class="font-montserrat font-bold text-xs text-theme-primary group-hover:text-theme-accent transition-colors truncate">
                                  @{leader.username}
                                </div>
                                <div class="font-mono-code text-[10px] text-theme-secondary truncate">
                                  {leader.subclass}
                                </div>
                              </div>
                            </div>
                            <span class="font-mono-code text-xs font-bold text-theme-accent shrink-0">
                              {formatXPNumber(leader.xp)}
                            </span>
                          </button>
                        )}
                      </For>
                    </div>
                  </div>
                </Show>

                <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div class="lg:col-span-2 flex flex-col gap-6">
                    <Show when={repoState() === 'ready'}>
                      <RankingsList
                        contributors={filteredContributors()}
                        events={events()}
                        scorePath={repoMeta().scorePath}
                        searchQuery={searchQuery()}
                        onSearchChange={setSearchQuery}
                        onSelectContributor={(contributor, rankIndex) =>
                          setSelectedMember({ contributor, rankIndex })
                        }
                        onInspectSource={() => setSourceOpen(true)}
                      />
                    </Show>
                    <ActivityFeed events={events()} />
                  </div>
                  <GuildSidebar contributors={contributors()} events={events()} />
                </div>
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
              <SettingsPanel
                mode={props.mode}
                defaultBranch={repoMeta().defaultBranch === 'HEAD' ? undefined : repoMeta().defaultBranch}
                scorePath={repoMeta().scorePath}
                onNotify={props.onNotify}
              />
            </TabsPanel>
          </Match>
        </Switch>
      </main>

      <div class="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 lg:hidden w-[92%] max-w-sm">
        <div class="border border-theme-border rounded-2xl py-1.5 px-3 flex justify-around items-center bg-theme-card/95 backdrop-blur shadow-xl">
          <button
            type="button"
            onClick={() => setActiveTab('leaderboard')}
            aria-label="Leaderboard"
            class={`p-3 rounded-xl transition-colors cursor-pointer ${
              activeTab() === 'leaderboard'
                ? 'bg-theme-accent text-[var(--theme-accent-ink)]'
                : 'text-theme-glaucous'
            }`}
          >
            <TrophyIcon class="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            aria-label="Analytics"
            class={`p-3 rounded-xl transition-colors cursor-pointer ${
              activeTab() === 'analytics'
                ? 'bg-theme-accent text-[var(--theme-accent-ink)]'
                : 'text-theme-glaucous'
            }`}
          >
            <ChartIcon class="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            aria-label="Settings"
            class={`p-3 rounded-xl transition-colors cursor-pointer ${
              activeTab() === 'settings'
                ? 'bg-theme-accent text-[var(--theme-accent-ink)]'
                : 'text-theme-glaucous'
            }`}
          >
            <SettingsIcon class="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={props.onBack}
            aria-label="Back"
            class="p-3 rounded-xl text-theme-glaucous hover:text-theme-primary transition-colors cursor-pointer"
          >
            <FolderIcon class="w-5 h-5" />
          </button>
        </div>
      </div>

      <ScoreSourceDrawer
        open={sourceOpen()}
        repoFullName={props.selectedRepo}
        defaultBranch={repoMeta().defaultBranch}
        scorePath={repoMeta().scorePath}
        markdown={rawScoreMarkdown()}
        onClose={() => setSourceOpen(false)}
        onNotify={props.onNotify}
      />

      <CharacterSheetDialog
        contributor={selectedMember()?.contributor ?? null}
        rankIndex={selectedMember()?.rankIndex ?? 0}
        repoFullName={props.selectedRepo}
        defaultBranch={repoMeta().defaultBranch}
        scorePath={repoMeta().scorePath}
        apiUrl={props.apiUrl}
        onClose={() => setSelectedMember(null)}
        onNotify={props.onNotify}
      />
    </Tabs>
  )
}
