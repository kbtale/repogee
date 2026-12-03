import { createSignal, For, Show } from 'solid-js'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/solid/menu'
import type { AuthUser, Repo, ThemeMode } from '../types'
import { buildActionWorkflowYaml } from '../utils/rpg'
import {
  CheckIcon,
  CopyIcon,
  DotsIcon,
  LogoutIcon,
  SearchIcon,
} from '../components/BrandIcons'
import { BrandMark, PillHeader, ThemeToggle } from '../components/UI'

interface SetupViewProps {
  user: AuthUser
  repos: Repo[]
  theme: ThemeMode
  onToggleTheme: () => void
  onOnboard: (repoFullName: string) => Promise<void>
  onOffboard: (repoFullName: string) => Promise<void>
  onViewLeaderboard: (repoFullName: string) => void
  onOpenDemo: () => void
  onNotify: (message: string) => void
  onLogout: () => void
}

export default function SetupView(props: SetupViewProps) {
  const [searchQuery, setSearchQuery] = createSignal('')
  const [loadingRepo, setLoadingRepo] = createSignal<string | null>(null)
  const [sortOrder, setSortOrder] = createSignal<'connected' | 'name' | 'contributors'>('connected')
  const [sortAsc, setSortAsc] = createSignal(false)
  const [copiedYaml, setCopiedYaml] = createSignal(false)

  const handleSortToggle = () => {
    setSortOrder((prev) =>
      prev === 'connected' ? 'name' : prev === 'name' ? 'contributors' : 'connected',
    )
  }

  const copyActionYaml = async () => {
    try {
      await navigator.clipboard.writeText(buildActionWorkflowYaml())
      setCopiedYaml(true)
      props.onNotify('Action workflow YAML copied to clipboard')
      setTimeout(() => setCopiedYaml(false), 2000)
    } catch {
      props.onNotify('Clipboard unavailable in this browser context')
    }
  }

  const filteredRepos = () => {
    const q = searchQuery().toLowerCase().trim()
    let list = props.repos
    if (q) {
      list = props.repos.filter(
        (repo) =>
          repo.full_name.toLowerCase().includes(q) ||
          (repo.description && repo.description.toLowerCase().includes(q)),
      )
    }
    return [...list].sort((a, b) => {
      let res = 0
      if (sortOrder() === 'connected') {
        if (a.onboarded && !b.onboarded) res = -1
        else if (!a.onboarded && b.onboarded) res = 1
        else res = a.name.localeCompare(b.name)
      } else if (sortOrder() === 'contributors') {
        const countA = a.contributors_count || 0
        const countB = b.contributors_count || 0
        if (countA !== countB) res = countB - countA
        else res = a.name.localeCompare(b.name)
      } else {
        res = a.name.localeCompare(b.name)
      }
      return sortAsc() ? -res : res
    })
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
    try {
      await props.onOffboard(repoFullName)
    } finally {
      setLoadingRepo(null)
    }
  }

  return (
    <div class="min-h-screen bg-theme-bg text-theme-primary font-hind flex flex-col transition-colors duration-150 overflow-x-hidden pb-14">
      <PillHeader>
        <BrandMark />

        <div class="flex items-center gap-2 sm:gap-3">
          <div class="flex items-center gap-2.5 border-r border-theme-border/30 pr-2.5 sm:pr-4">
            <img
              src={props.user.avatar_url}
              alt={props.user.login}
              class="w-7 h-7 rounded-full border border-theme-border/50"
            />
            <div class="hidden sm:block text-left">
              <div class="font-montserrat text-xs font-bold leading-none text-theme-primary">
                {props.user.name || props.user.login}
              </div>
              <div class="text-[10px] text-theme-secondary font-molengo mt-0.5">
                @{props.user.login}
              </div>
            </div>
          </div>

          <ThemeToggle theme={props.theme} onToggle={props.onToggleTheme} />

          <button
            type="button"
            onClick={props.onLogout}
            class="p-2 text-theme-glaucous hover:text-theme-accent transition-colors rounded-full hover:bg-theme-border-sub flex items-center justify-center cursor-pointer"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogoutIcon class="w-4 h-4" />
          </button>
        </div>
      </PillHeader>

      <main class="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <h1 class="font-montserrat text-2xl sm:text-3xl font-extrabold tracking-tight mb-2 mt-0 text-theme-primary">
              Repositories
            </h1>
            <p class="font-molengo text-base text-theme-secondary m-0">
              Connect a repository in one click or copy the GitHub Action workflow.
            </p>
          </div>

          <div class="flex flex-col sm:flex-row gap-3 w-full lg:w-auto sm:items-center">
            <div class="relative w-full sm:w-72">
              <span class="absolute left-4 top-1/2 -translate-y-1/2 text-theme-glaucous flex items-center">
                <SearchIcon class="w-4 h-4" />
              </span>
              <input
                type="text"
                placeholder="Filter repositories..."
                aria-label="Filter repositories"
                value={searchQuery()}
                onInput={(e) => setSearchQuery(e.currentTarget.value)}
                class="w-full pl-11 pr-4 py-2.5 bg-theme-card border border-theme-border rounded-full text-theme-primary placeholder-theme-glaucous/60 font-hind text-sm"
              />
            </div>

            <div class="flex gap-2 items-center flex-wrap">
              <button
                type="button"
                onClick={handleSortToggle}
                class="px-4 py-2.5 text-[10px] text-theme-secondary border border-theme-border rounded-full hover:bg-theme-border-sub hover:text-theme-primary transition-colors uppercase tracking-widest font-montserrat font-bold cursor-pointer"
              >
                Sort: {sortOrder()}
              </button>
              <button
                type="button"
                onClick={() => setSortAsc((prev) => !prev)}
                class="px-3.5 py-2.5 text-[10px] text-theme-secondary border border-theme-border rounded-full hover:bg-theme-border-sub hover:text-theme-primary transition-colors uppercase tracking-widest font-montserrat font-bold cursor-pointer"
                aria-label={sortAsc() ? 'Switch to descending order' : 'Switch to ascending order'}
              >
                {sortAsc() ? 'Asc' : 'Desc'}
              </button>
              <button
                type="button"
                onClick={copyActionYaml}
                class="inline-flex items-center gap-1.5 px-4 py-2.5 text-[10px] text-theme-primary border border-theme-border rounded-full hover:border-theme-accent hover:text-theme-accent transition-colors uppercase tracking-widest font-montserrat font-bold cursor-pointer"
              >
                {copiedYaml() ? <CheckIcon /> : <CopyIcon />}
                <span>{copiedYaml() ? 'Copied' : 'Action YAML'}</span>
              </button>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <For
            each={filteredRepos()}
            fallback={
              <div class="col-span-full py-16 text-center border border-dashed border-theme-border rounded-3xl bg-theme-card px-4 flex flex-col items-center gap-4">
                <p class="text-theme-secondary font-molengo text-lg m-0">
                  No matching repositories found
                </p>
                <button
                  type="button"
                  onClick={props.onOpenDemo}
                  class="px-5 py-2.5 rounded-full border border-theme-accent text-theme-accent font-montserrat font-bold text-xs uppercase tracking-wider hover:bg-theme-accent hover:text-[#070A13] transition-colors cursor-pointer"
                >
                  Open Interactive Demo
                </button>
              </div>
            }
          >
            {(repo) => (
              <div class="bg-theme-card border border-theme-border rounded-3xl p-6 flex flex-col justify-between hover:border-theme-accent/80 transition-colors duration-150">
                <div>
                  <div class="flex items-center justify-between mb-3 gap-2">
                    <span class="font-montserrat font-extrabold text-sm tracking-wide truncate text-theme-primary flex-1 min-w-0">
                      {repo.name}
                    </span>

                    <div class="flex items-center gap-1.5 shrink-0">
                      <Show when={repo.contributors_count !== undefined}>
                        <span class="badge badge-secondary">{repo.contributors_count || 0} devs</span>
                      </Show>
                      <span
                        class={`badge ${repo.onboarded ? 'badge-accent' : repo.installed ? 'badge-secondary' : 'border-red-500/30 text-red-400 bg-red-950/20'}`}
                      >
                        {repo.onboarded ? 'connected' : repo.installed ? 'ready' : 'install app'}
                      </span>

                      <Show when={repo.onboarded}>
                        <Menu
                          onAction={(value) => {
                            if (value === 'sync') handleOnboard(repo.full_name)
                            if (value === 'disconnect') handleOffboard(repo.full_name)
                          }}
                        >
                          <MenuTrigger
                            aria-label={`Repository actions for ${repo.name}`}
                            class="p-1.5 rounded-full hover:bg-theme-border-sub text-theme-secondary hover:text-theme-primary transition-colors cursor-pointer flex items-center justify-center"
                          >
                            <DotsIcon class="w-4 h-4" />
                          </MenuTrigger>
                          <MenuContent
                            side="bottom"
                            align="end"
                            sideOffset={6}
                            class="w-44 rounded-2xl bg-theme-card border border-theme-border shadow-2xl py-1.5 text-xs text-theme-primary"
                          >
                            <MenuItem
                              value="sync"
                              class="w-full text-left px-4 py-2 font-montserrat font-bold text-theme-secondary data-highlighted:text-theme-primary data-highlighted:bg-theme-border-sub transition-colors cursor-pointer"
                            >
                              Sync SCORE.md
                            </MenuItem>
                            <MenuSeparator class="my-1 border-t border-theme-border/40" />
                            <MenuItem
                              value="disconnect"
                              class="w-full text-left px-4 py-2 font-montserrat font-bold text-red-400 data-highlighted:text-red-300 data-highlighted:bg-theme-border-sub transition-colors cursor-pointer"
                            >
                              Disconnect Repo
                            </MenuItem>
                          </MenuContent>
                        </Menu>
                      </Show>
                    </div>
                  </div>

                  <p class="text-xs text-theme-secondary font-hind line-clamp-2 min-h-[34px] mb-6 mt-0 leading-relaxed">
                    {repo.description || `${repo.full_name} (${repo.private ? 'Private' : 'Public'})`}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={loadingRepo() !== null}
                  onClick={() =>
                    repo.onboarded
                      ? props.onViewLeaderboard(repo.full_name)
                      : handleOnboard(repo.full_name)
                  }
                  class="w-full py-3 px-4 rounded-full font-montserrat font-bold text-xs tracking-wider uppercase border border-theme-accent text-theme-accent hover:bg-theme-accent hover:text-[#070A13] transition-[background-color,color,transform] duration-150 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                >
                  {loadingRepo() === repo.full_name
                    ? 'Connecting...'
                    : loadingRepo() === `off_${repo.full_name}`
                      ? 'Disconnecting...'
                      : repo.onboarded
                        ? 'View Leaderboard'
                        : repo.installed
                          ? 'Connect Repo'
                          : 'Install GitHub App'}
                </button>
              </div>
            )}
          </For>
        </div>
      </main>
    </div>
  )
}
