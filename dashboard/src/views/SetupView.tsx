import { createMemo, createSignal, For, onSettled, Show } from 'solid-js'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/solid/menu'
import type { AuthUser, Repo, ThemeMode } from '../types'
import { validateRepoSlug } from '../utils/rpg'
import {
  CheckIcon,
  CopyIcon,
  DotsIcon,
  GitHubIcon,
  LogoutIcon,
  SearchIcon,
} from '../components/BrandIcons'
import { BrandMark, ThemeToggle } from '../components/UI'

type StatusFilter = 'all' | 'connected' | 'ready' | 'needs_app'

interface SetupViewProps {
  user: AuthUser
  repos: Repo[]
  theme: ThemeMode
  apiUrl: string
  onToggleTheme: () => void
  onOpenPalette: () => void
  onManageAppAccess: () => void
  onOnboard: (repoFullName: string) => Promise<void>
  onOffboard: (repoFullName: string) => Promise<void>
  onViewLeaderboard: (repoFullName: string) => void
  onExploreRepo: (repoFullName: string) => void
  onRefreshRepos: () => Promise<void>
  onNotify: (message: string) => void
  onLogout: () => void
}

export default function SetupView(props: SetupViewProps) {
  const [searchQuery, setSearchQuery] = createSignal('')
  const [statusFilter, setStatusFilter] = createSignal<StatusFilter>('all')
  const [loadingRepo, setLoadingRepo] = createSignal<string | null>(null)
  const [refreshing, setRefreshing] = createSignal(false)
  const [sortOrder, setSortOrder] = createSignal<'connected' | 'name' | 'contributors'>('connected')
  const [publicSlug, setPublicSlug] = createSignal('')
  const [publicError, setPublicError] = createSignal<string | null>(null)
  const [confirmDisconnect, setConfirmDisconnect] = createSignal<string | null>(null)
  const [copiedBadgeRepo, setCopiedBadgeRepo] = createSignal<string | null>(null)

  let searchInputRef: HTMLInputElement | undefined

  onSettled(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        event.preventDefault()
        searchInputRef?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const counts = createMemo(() => {
    let connected = 0
    let ready = 0
    let needsApp = 0
    let rankedDevs = 0
    for (const r of props.repos) {
      if (r.onboarded && r.installed) {
        connected += 1
        rankedDevs += r.contributors_count || 0
      } else if (r.installed) {
        ready += 1
      } else {
        needsApp += 1
      }
    }
    return { all: props.repos.length, connected, ready, needsApp, rankedDevs }
  })

  const copyRepoBadge = async (repoFullName: string) => {
    const [owner, repo] = repoFullName.split('/')
    if (!owner || !repo) return
    const badgeUrl = `${props.apiUrl}/api/badge/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(props.user.login)}`
    const snippet = `[![Repogee Rank](${badgeUrl})](https://github.com/${repoFullName}/blob/HEAD/SCORE.md)`
    try {
      await navigator.clipboard.writeText(snippet)
      setCopiedBadgeRepo(repoFullName)
      props.onNotify(`Copied README badge for ${repoFullName}`)
      window.setTimeout(() => setCopiedBadgeRepo(null), 1800)
    } catch {
      props.onNotify('Could not access clipboard.')
    }
  }

  const filteredRepos = createMemo(() => {
    const q = searchQuery().toLowerCase().trim()
    const filter = statusFilter()
    const list = props.repos.filter((repo) => {
      const isLive = repo.onboarded && repo.installed
      if (filter === 'connected' && !isLive) return false
      if (filter === 'ready' && (repo.onboarded || !repo.installed)) return false
      if (filter === 'needs_app' && repo.installed) return false
      if (!q) return true
      return (
        repo.full_name.toLowerCase().includes(q) ||
        (repo.description && repo.description.toLowerCase().includes(q))
      )
    })

    return [...list].sort((a, b) => {
      if (sortOrder() === 'connected') {
        const aLive = a.onboarded && a.installed
        const bLive = b.onboarded && b.installed
        if (aLive !== bLive) return aLive ? -1 : 1
        if (a.installed !== b.installed) return a.installed ? -1 : 1
        if (a.onboarded !== b.onboarded) return a.onboarded ? -1 : 1
        return a.full_name.localeCompare(b.full_name)
      }
      if (sortOrder() === 'contributors') {
        const countA = a.contributors_count || 0
        const countB = b.contributors_count || 0
        if (countA !== countB) return countB - countA
        return a.full_name.localeCompare(b.full_name)
      }
      return a.name.localeCompare(b.name)
    })
  })

  const handleSortCycle = () => {
    setSortOrder((prev) =>
      prev === 'connected' ? 'contributors' : prev === 'contributors' ? 'name' : 'connected',
    )
  }

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await props.onRefreshRepos()
      props.onNotify('Repositories refreshed')
    } finally {
      setRefreshing(false)
    }
  }

  const handleOnboard = async (repoFullName: string) => {
    setLoadingRepo(repoFullName)
    try {
      await props.onOnboard(repoFullName)
    } finally {
      setLoadingRepo(null)
    }
  }

  const handleOffboard = async (repoFullName: string) => {
    setLoadingRepo(`off_${repoFullName}`)
    setConfirmDisconnect(null)
    try {
      await props.onOffboard(repoFullName)
    } finally {
      setLoadingRepo(null)
    }
  }

  const handleInspectSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    const slug = validateRepoSlug(publicSlug())
    if (!slug) {
      setPublicError('Enter any public GitHub repository as owner/repo.')
      return
    }
    setPublicError(null)
    props.onExploreRepo(slug)
  }

  return (
    <div class="min-h-screen bg-theme-bg text-theme-primary font-hind flex flex-col transition-colors duration-150 overflow-x-hidden pb-16">
      <header class="sticky top-0 z-50 w-full border-b border-theme-border/70 bg-theme-bg/88 backdrop-blur-md">
        <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <BrandMark />

          <button
            type="button"
            onClick={props.onOpenPalette}
            class="hidden md:flex items-center justify-between gap-4 w-72 lg:w-80 px-3.5 py-2 rounded-xl border border-theme-border bg-theme-card hover:border-theme-accent/70 text-theme-secondary hover:text-theme-primary transition-colors cursor-pointer"
          >
            <span class="inline-flex items-center gap-2 font-mono-code text-xs truncate">
              <SearchIcon class="w-3.5 h-3.5 text-theme-glaucous shrink-0" />
              <span class="truncate">Search or jump to...</span>
            </span>
            <kbd class="px-1.5 py-0.5 rounded-md bg-theme-bg border border-theme-borderSub font-mono-code text-[10px] text-theme-glaucous shrink-0">
              Ctrl K
            </kbd>
          </button>

          <div class="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div class="flex items-center gap-2.5 border-r border-theme-border/40 pr-3 sm:pr-4">
              <img
                src={props.user.avatar_url}
                alt={props.user.login}
                class="w-8 h-8 rounded-xl border border-theme-border/70"
              />
              <div class="hidden sm:block text-left">
                <div class="font-montserrat text-xs font-bold leading-none text-theme-primary">
                  {props.user.name || props.user.login}
                </div>
                <div class="font-mono-code text-[10px] text-theme-secondary mt-1">
                  @{props.user.login}
                </div>
              </div>
            </div>

            <ThemeToggle theme={props.theme} onToggle={props.onToggleTheme} />

            <button
              type="button"
              onClick={props.onLogout}
              class="p-2 text-theme-glaucous hover:text-theme-accent transition-colors rounded-xl hover:bg-theme-border-sub flex items-center justify-center cursor-pointer"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogoutIcon class="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex flex-col gap-8">
        <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <h1 class="font-montserrat text-3xl sm:text-4xl font-extrabold tracking-tight m-0 text-theme-primary">
              Your Repositories
            </h1>
            <p class="font-molengo text-base sm:text-lg text-theme-secondary mt-2 mb-0">
              Pick a repository to seed SCORE.md automatically or jump into an active leaderboard.
            </p>
          </div>

          <form
            onSubmit={handleInspectSubmit}
            class="w-full lg:w-auto lg:min-w-[380px] rounded-2xl border border-theme-border bg-theme-card p-1.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 focus-within:border-theme-accent transition-colors"
          >
            <div class="flex-1 flex items-stretch min-w-0 rounded-xl overflow-hidden border border-theme-border bg-theme-card">
              <span class="inline-flex items-center gap-1.5 px-2.5 bg-[var(--theme-prefix-bg)] border-r border-theme-border text-[var(--theme-prefix-ink)] select-none shrink-0">
                <span class="font-mono-code text-[11px] font-semibold">github.com/</span>
              </span>
              <input
                id="setup-inspect-repo"
                name="public_repo"
                type="text"
                value={publicSlug()}
                onInput={(e) => {
                  setPublicSlug(e.currentTarget.value)
                  if (publicError()) setPublicError(null)
                }}
                placeholder="inspect any public repo"
                aria-label="Inspect any public GitHub repository"
                autocomplete="off"
                spellcheck={false}
                class="w-full py-2 px-2.5 bg-transparent border-none font-mono-code text-xs font-semibold text-theme-primary placeholder:font-normal placeholder:text-theme-glaucous/60 focus:outline-none min-w-0"
              />
            </div>
            <button
              type="submit"
              class="px-4 py-2 rounded-xl bg-theme-primary text-theme-bg hover:bg-theme-accent hover:text-[var(--theme-accent-ink)] font-montserrat font-bold text-[10px] uppercase tracking-widest transition-colors cursor-pointer shrink-0"
            >
              Inspect
            </button>
          </form>
        </div>

        <Show when={publicError()}>
          {(err) => (
            <p class="text-xs text-theme-accent font-hind -mt-5 mb-0" role="alert">
              {err()}
            </p>
          )}
        </Show>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => setStatusFilter('connected')}
            class={`text-left rounded-2xl border p-5 transition-colors cursor-pointer flex items-center justify-between gap-4 ${
              statusFilter() === 'connected'
                ? 'bg-[var(--theme-accent-soft)] border-[var(--theme-accent-border)]'
                : 'bg-theme-card border-theme-border hover:border-theme-accent/60'
            }`}
          >
            <div class="flex flex-col gap-1">
              <span class="font-mono-code text-[10px] font-bold uppercase tracking-widest text-theme-glaucous">
                Connected Repos
              </span>
              <span class="font-montserrat text-2xl sm:text-3xl font-extrabold text-theme-primary leading-none">
                {counts().connected}
              </span>
              <span class="font-hind text-xs text-theme-secondary">
                SCORE.md synced on GitHub
              </span>
            </div>
            <span class="w-2.5 h-2.5 rounded-full bg-theme-accent shrink-0 shadow-[0_0_10px_var(--theme-accent)]" />
          </button>

          <div class="rounded-2xl border border-theme-border bg-theme-card p-5 flex items-center justify-between gap-4">
            <div class="flex flex-col gap-1">
              <span class="font-mono-code text-[10px] font-bold uppercase tracking-widest text-theme-glaucous">
                Ranked Contributors
              </span>
              <span class="font-montserrat text-2xl sm:text-3xl font-extrabold text-theme-primary leading-none">
                {counts().rankedDevs}
              </span>
              <span class="font-hind text-xs text-theme-secondary">
                Tracked across your live repos
              </span>
            </div>
            <span class="px-2 py-1 rounded-lg bg-theme-bg border border-theme-borderSub font-mono-code text-[10px] font-bold text-theme-secondary shrink-0">
              LIVE
            </span>
          </div>

          <button
            type="button"
            onClick={() => setStatusFilter(counts().ready > 0 ? 'ready' : 'needs_app')}
            class={`text-left rounded-2xl border p-5 transition-colors cursor-pointer flex items-center justify-between gap-4 ${
              statusFilter() === 'ready'
                ? 'bg-[var(--theme-accent-soft)] border-[var(--theme-accent-border)]'
                : 'bg-theme-card border-theme-border hover:border-theme-accent/60'
            }`}
          >
            <div class="flex flex-col gap-1">
              <span class="font-mono-code text-[10px] font-bold uppercase tracking-widest text-theme-glaucous">
                Ready to Connect
              </span>
              <span class="font-montserrat text-2xl sm:text-3xl font-extrabold text-theme-primary leading-none">
                {counts().ready}
              </span>
              <span class="font-hind text-xs text-theme-secondary">
                {counts().needsApp} more available with App install
              </span>
            </div>
            <span class="px-2 py-1 rounded-lg bg-theme-bg border border-theme-borderSub font-mono-code text-[10px] font-bold text-theme-glaucous shrink-0">
              1-CLICK
            </span>
          </button>
        </div>

        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-theme-border/60">
          <div class="flex items-center gap-1.5 flex-wrap" role="tablist" aria-label="Filter repositories by status">
            {(
              [
                ['all', `All (${counts().all})`],
                ['connected', `Connected (${counts().connected})`],
                ['ready', `Ready (${counts().ready})`],
                ['needs_app', `Needs App (${counts().needsApp})`],
              ] as Array<[StatusFilter, string]>
            ).map(([key, label]) => (
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter() === key ? 'true' : 'false'}
                onClick={() => setStatusFilter(key)}
                class={`px-3.5 py-2 rounded-xl font-montserrat text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  statusFilter() === key
                    ? 'bg-theme-accent text-[var(--theme-accent-ink)]'
                    : 'bg-theme-card border border-theme-border text-theme-secondary hover:text-theme-primary'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div class="flex flex-col sm:flex-row gap-2.5 sm:items-center">
            <div class="relative w-full sm:w-64">
              <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-theme-glaucous flex items-center">
                <SearchIcon class="w-3.5 h-3.5" />
              </span>
              <input
                ref={searchInputRef}
                id="filter-your-repos"
                name="repo_filter"
                type="text"
                placeholder="Filter repos... (press /)"
                aria-label="Filter your repositories"
                value={searchQuery()}
                onInput={(e) => setSearchQuery(e.currentTarget.value)}
                class="w-full pl-9 pr-3.5 py-2 bg-theme-card border border-theme-border rounded-xl text-theme-primary placeholder-theme-glaucous/60 font-mono-code text-xs focus:border-theme-accent focus:outline-none"
              />
            </div>

            <div class="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={props.onManageAppAccess}
                class="inline-flex items-center gap-1.5 px-3.5 py-2 text-[10px] text-theme-accent bg-[var(--theme-accent-soft)] border border-[var(--theme-accent-border)] rounded-xl hover:bg-theme-accent hover:text-[var(--theme-accent-ink)] transition-colors uppercase tracking-widest font-montserrat font-bold cursor-pointer"
              >
                <GitHubIcon class="w-3.5 h-3.5" />
                <span>Add Repos</span>
              </button>
              <button
                type="button"
                onClick={handleSortCycle}
                class="px-3.5 py-2 text-[10px] text-theme-secondary bg-theme-card border border-theme-border rounded-xl hover:text-theme-primary hover:border-theme-glaucous transition-colors uppercase tracking-widest font-montserrat font-bold cursor-pointer"
              >
                Sort: {sortOrder()}
              </button>
              <button
                type="button"
                disabled={refreshing()}
                onClick={handleRefresh}
                class="px-3.5 py-2 text-[10px] text-theme-primary bg-theme-card border border-theme-border rounded-xl hover:border-theme-accent hover:text-theme-accent transition-colors uppercase tracking-widest font-montserrat font-bold cursor-pointer disabled:opacity-50"
              >
                {refreshing() ? 'Syncing...' : 'Refresh'}
              </button>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <For
            each={filteredRepos()}
            fallback={
              <div class="col-span-full py-16 text-center border border-dashed border-theme-border rounded-3xl bg-theme-card px-4 flex flex-col items-center gap-4">
                <p class="text-theme-primary font-montserrat font-bold text-base m-0">
                  {props.repos.length === 0
                    ? 'Grant Repogee access to your first repository'
                    : 'No matching repositories found'}
                </p>
                <p class="text-theme-secondary font-hind text-sm m-0 max-w-md">
                  {props.repos.length === 0
                    ? 'Install the Repogee GitHub App on any personal or organization repository, then switch back to this tab to seed SCORE.md in one click.'
                    : 'Try clearing your filter, granting access to additional repositories on GitHub, or inspecting any public repo above.'}
                </p>
                <button
                  type="button"
                  onClick={props.onManageAppAccess}
                  class="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-theme-accent text-[var(--theme-accent-ink)] hover:bg-theme-primary hover:text-theme-bg font-montserrat font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <GitHubIcon class="w-4 h-4" />
                  <span>
                    {props.repos.length === 0
                      ? 'Install Repogee GitHub App'
                      : 'Manage GitHub App Access'}
                  </span>
                </button>
              </div>
            }
          >
            {(repo) => {
              const ownerName = () => repo.full_name.split('/')[0] || ''
              const isConfirming = () => confirmDisconnect() === repo.full_name
              const isLive = () => repo.onboarded && repo.installed
              const isPaused = () => repo.onboarded && !repo.installed

              return (
                <div class="bg-theme-card border border-theme-border rounded-2xl p-6 flex flex-col justify-between gap-5 hover:border-theme-accent/80 transition-[border-color,transform] duration-150">
                  <div>
                    <div class="flex items-start justify-between gap-2 mb-3">
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5 font-mono-code text-[10px] text-theme-glaucous">
                          <span class="truncate">{ownerName()}/</span>
                          <span class="px-1.5 py-0.5 rounded bg-theme-bg border border-theme-borderSub uppercase text-[9px] shrink-0">
                            {repo.private ? 'Private' : 'Public'}
                          </span>
                        </div>
                        <div class="font-montserrat font-extrabold text-base tracking-tight truncate text-theme-primary mt-0.5">
                          {repo.name}
                        </div>
                      </div>

                      <div class="flex items-center gap-1.5 shrink-0">
                        <span
                          class={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono-code text-[10px] font-bold uppercase tracking-wider border ${
                            isLive()
                              ? 'bg-[var(--theme-accent-soft)] border-[var(--theme-accent-border)] text-theme-accent'
                              : isPaused()
                                ? 'bg-theme-bg border-theme-border text-theme-secondary'
                                : repo.installed
                                  ? 'bg-theme-bg border-theme-border text-theme-secondary'
                                  : 'bg-theme-bg border-theme-borderSub text-theme-glaucous'
                          }`}
                        >
                          <Show when={isLive()}>
                            <span class="w-1.5 h-1.5 rounded-full bg-theme-accent" />
                          </Show>
                          <span>
                            {isLive()
                              ? 'Live'
                              : isPaused()
                                ? 'Paused'
                                : repo.installed
                                  ? 'Ready'
                                  : 'Needs App'}
                          </span>
                        </span>

                        <Show when={isLive()}>
                          <Menu
                            onAction={(value) => {
                              if (value === 'sync') handleOnboard(repo.full_name)
                              if (value === 'disconnect') setConfirmDisconnect(repo.full_name)
                            }}
                          >
                            <MenuTrigger
                              aria-label={`Repository actions for ${repo.name}`}
                              class="p-1.5 rounded-lg hover:bg-theme-border-sub text-theme-secondary hover:text-theme-primary transition-colors cursor-pointer flex items-center justify-center"
                            >
                              <DotsIcon class="w-4 h-4" />
                            </MenuTrigger>
                            <MenuContent
                              side="bottom"
                              align="end"
                              sideOffset={6}
                              class="w-48 rounded-2xl bg-theme-card border border-theme-border shadow-2xl py-1.5 text-xs text-theme-primary"
                            >
                              <MenuItem
                                value="sync"
                                class="w-full text-left px-4 py-2 font-montserrat font-bold text-theme-secondary data-[highlighted]:text-theme-primary data-[highlighted]:bg-theme-border-sub transition-colors cursor-pointer"
                              >
                                Sync SCORE.md
                              </MenuItem>
                              <MenuSeparator class="my-1 border-t border-theme-border/40" />
                              <MenuItem
                                value="disconnect"
                                class="w-full text-left px-4 py-2 font-montserrat font-bold text-theme-accent data-[highlighted]:bg-theme-border-sub transition-colors cursor-pointer"
                              >
                                Disconnect Repo
                              </MenuItem>
                            </MenuContent>
                          </Menu>
                        </Show>
                      </div>
                    </div>

                    <p class="text-xs text-theme-secondary font-hind line-clamp-2 min-h-[34px] m-0 leading-relaxed">
                      {repo.description || `Track PRs, reviews, and RPG levels inside ${repo.full_name}/SCORE.md.`}
                    </p>

                    <Show when={repo.contributors_count !== undefined}>
                      <div class="mt-3 font-mono-code text-[11px] text-theme-secondary">
                        <span class="text-theme-primary font-bold">{repo.contributors_count || 0}</span>{' '}
                        ranked contributors
                      </div>
                    </Show>
                  </div>

                  <Show
                    when={!isConfirming()}
                    fallback={
                      <div class="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDisconnect(null)}
                          class="flex-1 py-2.5 px-3 rounded-xl font-montserrat font-bold text-[11px] uppercase tracking-wider border border-theme-border text-theme-secondary hover:text-theme-primary transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={loadingRepo() !== null}
                          onClick={() => handleOffboard(repo.full_name)}
                          class="flex-1 py-2.5 px-3 rounded-xl font-montserrat font-bold text-[11px] uppercase tracking-wider bg-theme-accent text-[var(--theme-accent-ink)] hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
                        >
                          Confirm Remove
                        </button>
                      </div>
                    }
                  >
                    <div class="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={loadingRepo() !== null}
                        onClick={() =>
                          isLive()
                            ? props.onViewLeaderboard(repo.full_name)
                            : handleOnboard(repo.full_name)
                        }
                        class={`flex-1 py-3 px-4 rounded-xl font-montserrat font-bold text-xs tracking-wider uppercase transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.98] disabled:opacity-50 cursor-pointer ${
                          isLive()
                            ? 'bg-theme-accent text-[var(--theme-accent-ink)] hover:bg-theme-primary hover:text-theme-bg'
                            : 'border border-theme-accent text-theme-accent hover:bg-theme-accent hover:text-[var(--theme-accent-ink)]'
                        }`}
                      >
                        {loadingRepo() === repo.full_name
                          ? 'Connecting...'
                          : loadingRepo() === `off_${repo.full_name}`
                            ? 'Disconnecting...'
                            : isLive()
                              ? 'Open Leaderboard'
                              : isPaused()
                                ? 'Reinstall App'
                                : repo.installed
                                  ? 'Connect Repo'
                                  : 'Install GitHub App'}
                      </button>

                      <Show when={isPaused()}>
                        <button
                          type="button"
                          onClick={() => props.onExploreRepo(repo.full_name)}
                          class="py-3 px-3.5 rounded-xl border border-theme-border bg-theme-bg hover:border-theme-accent text-theme-secondary hover:text-theme-primary font-montserrat font-bold text-[11px] uppercase tracking-wider transition-colors cursor-pointer shrink-0"
                        >
                          View
                        </button>
                      </Show>

                      <Show when={isLive()}>
                        <button
                          type="button"
                          onClick={() => copyRepoBadge(repo.full_name)}
                          aria-label={`Copy README badge for ${repo.name}`}
                          title="Copy README SVG badge"
                          class="py-3 px-3.5 rounded-xl border border-theme-border bg-theme-bg hover:border-theme-accent text-theme-secondary hover:text-theme-accent transition-colors cursor-pointer shrink-0 flex items-center justify-center"
                        >
                          {copiedBadgeRepo() === repo.full_name ? (
                            <CheckIcon class="w-4 h-4 text-theme-accent" />
                          ) : (
                            <CopyIcon class="w-4 h-4" />
                          )}
                        </button>
                      </Show>
                    </div>
                  </Show>
                </div>
              )
            }}
          </For>
        </div>
      </main>
    </div>
  )
}
