import { createEffect, createMemo, createSignal, For, Show } from 'solid-js'
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/solid/dialog'
import type { AuthUser, Repo, ThemeMode, ViewName } from '../types'
import {
  buildActionWorkflowYaml,
  buildRepogeeConfigYaml,
  validateRepoSlug,
} from '../utils/rpg'
import {
  CopyIcon,
  FolderIcon,
  GitHubIcon,
  MoonIcon,
  SearchIcon,
  SunIcon,
  TrophyIcon,
} from './BrandIcons'

interface PaletteItem {
  id: string
  group: 'Inspect' | 'Repositories' | 'Actions'
  title: string
  subtitle: string
  badge?: string
  accent?: boolean
  icon: 'search' | 'repo' | 'trophy' | 'theme' | 'copy' | 'github'
  run: () => void
}

interface CommandPaletteProps {
  open: boolean
  user: AuthUser | null
  repos: Repo[]
  activeView: ViewName
  theme: ThemeMode
  onClose: () => void
  onToggleTheme: () => void
  onExploreRepo: (repoFullName: string) => void
  onOpenRepo: (repoFullName: string) => void
  onGoToSetup: () => void
  onGoToLanding: () => void
  onLogin: () => void
  onNotify: (message: string) => void
}

export function CommandPalette(props: CommandPaletteProps) {
  const [query, setQuery] = createSignal('')
  const [activeIndex, setActiveIndex] = createSignal(0)
  let inputRef: HTMLInputElement | undefined

  createEffect(
    () => props.open,
    (isOpen) => {
      if (isOpen) {
        setQuery('')
        setActiveIndex(0)
        window.setTimeout(() => inputRef?.focus(), 20)
      }
    },
  )

  const copySnippet = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text)
      props.onNotify(message)
    } catch {
      props.onNotify('Could not access clipboard.')
    }
  }

  const items = createMemo<PaletteItem[]>(() => {
    const raw = query().trim()
    const q = raw.toLowerCase()
    const list: PaletteItem[] = []

    const directSlug = validateRepoSlug(raw)
    if (directSlug) {
      list.push({
        id: `inspect:${directSlug}`,
        group: 'Inspect',
        title: `Inspect ${directSlug}`,
        subtitle: `Open live SCORE.md leaderboard for github.com/${directSlug}`,
        badge: 'Public',
        accent: true,
        icon: 'search',
        run: () => props.onExploreRepo(directSlug),
      })
    }

    const sortedRepos = [...props.repos].sort((a, b) => {
      const aLive = a.onboarded && a.installed
      const bLive = b.onboarded && b.installed
      if (aLive !== bLive) return aLive ? -1 : 1
      if (a.onboarded !== b.onboarded) return a.onboarded ? -1 : 1
      return a.full_name.localeCompare(b.full_name)
    })

    for (const repo of sortedRepos) {
      if (
        q &&
        !repo.full_name.toLowerCase().includes(q) &&
        !(repo.description && repo.description.toLowerCase().includes(q))
      ) {
        continue
      }
      if (list.length >= 10) break
      const isLive = repo.onboarded && repo.installed
      const isPaused = repo.onboarded && !repo.installed
      list.push({
        id: `repo:${repo.full_name}`,
        group: 'Repositories',
        title: repo.full_name,
        subtitle: isLive
          ? `${repo.contributors_count || 0} ranked contributors`
          : isPaused
            ? 'App uninstalled · View saved SCORE.md'
            : repo.description || 'Open repository leaderboard',
        badge: isLive ? 'Live' : isPaused ? 'Paused' : repo.installed ? 'Ready' : undefined,
        accent: isLive,
        icon: isLive ? 'trophy' : 'repo',
        run: () =>
          isLive ? props.onOpenRepo(repo.full_name) : props.onExploreRepo(repo.full_name),
      })
    }

    const actions: PaletteItem[] = [
      {
        id: 'action:theme',
        group: 'Actions',
        title: props.theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme',
        subtitle: 'Toggle editorial high-contrast light and dark surfaces',
        icon: 'theme',
        run: () => props.onToggleTheme(),
      },
      {
        id: 'action:copy-action',
        group: 'Actions',
        title: 'Copy GitHub Action workflow',
        subtitle: 'Copy .github/workflows/repogee.yml to clipboard',
        icon: 'copy',
        run: () => copySnippet(buildActionWorkflowYaml(), 'GitHub Action workflow copied!'),
      },
      {
        id: 'action:copy-config',
        group: 'Actions',
        title: 'Copy .repogee.yml config',
        subtitle: 'Copy XP rules, score path, and bot ignore template',
        icon: 'copy',
        run: () => copySnippet(buildRepogeeConfigYaml(), '.repogee.yml copied!'),
      },
    ]

    if (props.user && props.activeView !== 'setup') {
      actions.unshift({
        id: 'action:setup',
        group: 'Actions',
        title: 'Go to Your Repositories',
        subtitle: `Manage connected repos for @${props.user.login}`,
        icon: 'repo',
        run: () => props.onGoToSetup(),
      })
    }

    if (!props.user) {
      actions.unshift({
        id: 'action:login',
        group: 'Actions',
        title: 'Connect with GitHub',
        subtitle: 'Sign in with GitHub OAuth to connect repositories',
        accent: true,
        icon: 'github',
        run: () => props.onLogin(),
      })
    }

    if (props.activeView !== 'landing') {
      actions.push({
        id: 'action:landing',
        group: 'Actions',
        title: 'Back to Landing',
        subtitle: 'Return to the Repogee overview page',
        icon: 'search',
        run: () => props.onGoToLanding(),
      })
    }

    for (const action of actions) {
      if (
        !q ||
        action.title.toLowerCase().includes(q) ||
        action.subtitle.toLowerCase().includes(q)
      ) {
        list.push(action)
      }
    }

    return list
  })

  createEffect(
    () => items().length,
    (len) => {
      if (activeIndex() >= len) {
        setActiveIndex(0)
      }
    },
  )

  const executeItem = (item: PaletteItem) => {
    props.onClose()
    item.run()
  }

  const handleKeyDown = (event: KeyboardEvent) => {
    const list = items()
    if (!list.length) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((idx) => (idx + 1) % list.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((idx) => (idx - 1 + list.length) % list.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const selected = list[activeIndex()]
      if (selected) executeItem(selected)
    }
  }

  const renderIcon = (icon: PaletteItem['icon']) => {
    if (icon === 'trophy') return <TrophyIcon class="w-4 h-4 shrink-0" />
    if (icon === 'repo') return <FolderIcon class="w-4 h-4 shrink-0" />
    if (icon === 'copy') return <CopyIcon class="w-4 h-4 shrink-0" />
    if (icon === 'github') return <GitHubIcon class="w-4 h-4 shrink-0" />
    if (icon === 'theme') {
      return props.theme === 'dark' ? (
        <SunIcon class="w-4 h-4 shrink-0" />
      ) : (
        <MoonIcon class="w-4 h-4 shrink-0" />
      )
    }
    return <SearchIcon class="w-4 h-4 shrink-0" />
  }

  return (
    <Dialog
      open={props.open}
      onOpenChange={(next) => {
        if (!next) props.onClose()
      }}
    >
      <DialogBackdrop />
      <DialogContent class="bg-theme-card border border-theme-border rounded-3xl max-w-xl w-[calc(100vw-2rem)] shadow-2xl overflow-hidden text-theme-primary flex flex-col">
        <DialogTitle class="sr-only">Repogee command palette</DialogTitle>
        <DialogDescription class="sr-only">
          Jump to any connected repository, inspect any public owner/repo, or run quick actions.
        </DialogDescription>

        <div class="flex items-center gap-3 px-4 py-3.5 border-b border-theme-border bg-theme-bg/70">
          <SearchIcon class="w-4 h-4 text-theme-accent shrink-0" />
          <input
            ref={inputRef}
            id="command-palette-input"
            type="text"
            value={query()}
            onInput={(e) => {
              setQuery(e.currentTarget.value)
              setActiveIndex(0)
            }}
            onKeyDown={handleKeyDown}
            placeholder="Jump to a repo, type owner/repo, or run a command..."
            aria-label="Search repositories and commands"
            autocomplete="off"
            spellcheck={false}
            class="flex-1 bg-transparent border-none font-mono-code text-xs sm:text-sm text-theme-primary placeholder:text-theme-glaucous/70 focus:outline-none min-w-0"
          />
          <kbd class="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-theme-card border border-theme-border font-mono-code text-[10px] text-theme-secondary">
            ESC
          </kbd>
        </div>

        <div
          class="max-h-[380px] overflow-y-auto p-2 flex flex-col gap-1"
          role="listbox"
          aria-label="Command palette results"
        >
          <For
            each={items()}
            fallback={
              <div class="py-10 px-4 text-center flex flex-col items-center gap-2">
                <p class="font-montserrat font-bold text-sm text-theme-primary m-0">
                  No matching commands
                </p>
                <p class="font-mono-code text-xs text-theme-secondary m-0">
                  Type any public repository as owner/repo to inspect its SCORE.md
                </p>
              </div>
            }
          >
            {(item, index) => {
              const isSelected = () => activeIndex() === index()
              return (
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected() ? 'true' : 'false'}
                  onMouseEnter={() => setActiveIndex(index())}
                  onClick={() => executeItem(item)}
                  class={`w-full px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    isSelected()
                      ? 'bg-[var(--theme-accent-soft)] border border-[var(--theme-accent-border)] text-theme-primary'
                      : 'border border-transparent hover:bg-theme-bg/70 text-theme-secondary'
                  }`}
                >
                  <div class="flex items-center gap-3 min-w-0">
                    <span
                      class={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                        item.accent || isSelected()
                          ? 'bg-[var(--theme-accent-soft)] border-[var(--theme-accent-border)] text-theme-accent'
                          : 'bg-theme-bg border-theme-borderSub text-theme-glaucous'
                      }`}
                    >
                      {renderIcon(item.icon)}
                    </span>
                    <div class="min-w-0">
                      <div class="font-montserrat font-bold text-xs sm:text-sm text-theme-primary truncate">
                        {item.title}
                      </div>
                      <div class="font-hind text-[11px] text-theme-secondary truncate mt-0.5">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>

                  <Show when={item.badge}>
                    {(badge) => (
                      <span
                        class={`px-2 py-0.5 rounded-md font-mono-code text-[10px] font-bold uppercase tracking-wider shrink-0 border ${
                          item.accent
                            ? 'bg-[var(--theme-accent-soft)] border-[var(--theme-accent-border)] text-theme-accent'
                            : 'bg-theme-bg border-theme-border text-theme-secondary'
                        }`}
                      >
                        {badge()}
                      </span>
                    )}
                  </Show>
                </button>
              )
            }}
          </For>
        </div>

        <div class="px-4 py-2.5 border-t border-theme-border bg-theme-bg/60 flex items-center justify-between gap-3 font-mono-code text-[10px] text-theme-glaucous">
          <div class="flex items-center gap-3">
            <span class="inline-flex items-center gap-1">
              <kbd class="px-1.5 py-0.5 rounded bg-theme-card border border-theme-border text-theme-secondary">
                ↑↓
              </kbd>
              navigate
            </span>
            <span class="inline-flex items-center gap-1">
              <kbd class="px-1.5 py-0.5 rounded bg-theme-card border border-theme-border text-theme-secondary">
                ↵
              </kbd>
              open
            </span>
          </div>
          <span>Ctrl+K anywhere</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
