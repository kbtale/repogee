import { createSignal, Match, onSettled, Show, Switch } from 'solid-js'
import {
  createToaster,
  Toast,
  ToastClose,
  ToastRegion,
  ToastTitle,
} from '@ui-sdk/solid/toast'
import type { AuthUser, LeaderboardSourceMode, Repo, ThemeMode, ViewName } from './types'
import { validateRepoSlug } from './utils/rpg'
import { CloseIcon } from './components/BrandIcons'
import { CommandPalette } from './components/CommandPalette'
import { InstallAppDialog } from './components/InstallAppDialog'
import LandingView from './views/LandingView'
import LeaderboardView from './views/LeaderboardView'
import SetupView from './views/SetupView'

export default function App() {
  const [activeView, setActiveView] = createSignal<ViewName>('landing')
  const [loading, setLoading] = createSignal(false)
  const [user, setUser] = createSignal<AuthUser | null>(null)
  const [repos, setRepos] = createSignal<Repo[]>([])
  const [selectedRepo, setSelectedRepo] = createSignal<string | null>(null)
  const [leaderboardMode, setLeaderboardMode] = createSignal<LeaderboardSourceMode>('public')
  const [theme, setTheme] = createSignal<ThemeMode>('dark')
  const [installModalUrl, setInstallModalUrl] = createSignal<string | null>(null)
  const [installModalRepo, setInstallModalRepo] = createSignal<string | null>(null)
  const [appInstallUrl, setAppInstallUrl] = createSignal(
    'https://github.com/apps/repogee/installations/new',
  )
  const [paletteOpen, setPaletteOpen] = createSignal(false)

  const toaster = createToaster()
  const API_URL =
    import.meta.env.VITE_API_URL ||
    (import.meta.env.DEV ? 'http://localhost:8080' : window.location.origin)

  let pendingFocusCleanup: (() => void) | null = null

  const clearFocusListener = () => {
    if (pendingFocusCleanup) {
      pendingFocusCleanup()
      pendingFocusCleanup = null
    }
  }

  const notify = (message: string) => {
    toaster(message)
  }

  const syncUrlRepo = (repoFullName: string | null) => {
    try {
      const url = new URL(window.location.href)
      if (repoFullName) {
        url.searchParams.set('repo', repoFullName)
      } else {
        url.searchParams.delete('repo')
      }
      if (url.toString() !== window.location.href) {
        window.history.pushState({ repo: repoFullName }, '', url.toString())
      }
    } catch {
      return
    }
  }

  const navigateTo = (next: ViewName, repoForUrl?: string | null) => {
    setActiveView(next)
    if (repoForUrl !== undefined) {
      syncUrlRepo(repoForUrl)
    } else if (next !== 'leaderboard') {
      syncUrlRepo(null)
    }
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const applyTheme = (next: ThemeMode) => {
    setTheme(next)
    localStorage.setItem('theme', next)
    if (next === 'light') {
      document.documentElement.classList.add('light')
    } else {
      document.documentElement.classList.remove('light')
    }
  }

  const toggleTheme = () => {
    applyTheme(theme() === 'dark' ? 'light' : 'dark')
  }

  const openPublicRepo = (repoFullName: string) => {
    setSelectedRepo(repoFullName)
    setLeaderboardMode('public')
    navigateTo('leaderboard', repoFullName)
  }

  const openAuthenticatedRepo = (repoFullName: string) => {
    setSelectedRepo(repoFullName)
    setLeaderboardMode('authenticated')
    navigateTo('leaderboard', repoFullName)
  }

  onSettled(() => {
    const savedTheme = localStorage.getItem('theme') === 'light' ? 'light' : 'dark'
    applyTheme(savedTheme)

    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search)
      const slug = validateRepoSlug(params.get('repo') || '')
      if (slug) {
        setSelectedRepo(slug)
        const owned = repos().some((r) => r.full_name.toLowerCase() === slug.toLowerCase() && r.onboarded)
        setLeaderboardMode(owned ? 'authenticated' : 'public')
        setActiveView('leaderboard')
      } else {
        setActiveView(user() ? 'setup' : 'landing')
      }
    }
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen((open) => !open)
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown)
    window.addEventListener('popstate', handlePopState)

    const params = new URLSearchParams(window.location.search)
    const authError = params.get('error')
    const repoParam = params.get('repo')

    if (authError) {
      notify('GitHub sign-in did not complete. Please try again.')
      window.history.replaceState({}, document.title, window.location.pathname)
    }

    if (repoParam) {
      const slug = validateRepoSlug(repoParam)
      if (slug) {
        setSelectedRepo(slug)
        setLeaderboardMode('public')
        setActiveView('leaderboard')
      }
    }

    const hydrateSession = async () => {
      const viewingPublicLink = Boolean(repoParam && validateRepoSlug(repoParam))
      if (!viewingPublicLink) {
        setLoading(true)
      }
      try {
        const userRes = await fetch(`${API_URL}/api/me`, { credentials: 'include' })
        if (!userRes.ok) {
          if (!viewingPublicLink) setActiveView('landing')
          return
        }
        const userData = await userRes.json()
        setUser({
          login: userData.login,
          avatar_url: userData.avatar_url,
          name: userData.name,
        })
        if (typeof userData.app_install_url === 'string' && userData.app_install_url) {
          setAppInstallUrl(userData.app_install_url)
        }

        const reposRes = await fetch(`${API_URL}/api/repos`, { credentials: 'include' })
        if (reposRes.ok) {
          const reposData: Repo[] = await reposRes.json()
          setRepos(reposData)
          if (viewingPublicLink) {
            const target = validateRepoSlug(repoParam || '')
            if (target && reposData.some((r) => r.full_name.toLowerCase() === target.toLowerCase() && r.onboarded)) {
              setLeaderboardMode('authenticated')
            }
          } else {
            const activeOnboarded = reposData.find((r) => r.onboarded)
            if (activeOnboarded) {
              setSelectedRepo(activeOnboarded.full_name)
            }
          }
        }
        if (!viewingPublicLink) {
          setActiveView('setup')
        }
      } catch {
        setUser(null)
        if (!viewingPublicLink) setActiveView('landing')
      } finally {
        setLoading(false)
      }
    }

    hydrateSession()
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown)
      window.removeEventListener('popstate', handlePopState)
      clearFocusListener()
      toaster.dismiss()
    }
  })

  const handleLogin = () => {
    window.location.href = `${API_URL}/login`
  }

  const refreshRepos = async () => {
    try {
      const reposRes = await fetch(`${API_URL}/api/repos`, { credentials: 'include' })
      if (reposRes.ok) {
        setRepos(await reposRes.json())
      }
    } catch {
      return
    }
  }

  const handleOnboard = async (repoFullName: string) => {
    const res = await fetch(`${API_URL}/api/onboard`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repo_full_name: repoFullName }),
    })

    if (res.ok) {
      const wasOnboarded = repos().find((r) => r.full_name === repoFullName)?.onboarded
      setRepos(
        repos().map((r) =>
          r.full_name === repoFullName ? { ...r, onboarded: true, installed: true } : r,
        ),
      )
      setSelectedRepo(repoFullName)
      setLeaderboardMode('authenticated')
      notify(wasOnboarded ? 'SCORE.md synced!' : 'Repository connected!')
      await refreshRepos()
      if (!wasOnboarded) {
        navigateTo('leaderboard', repoFullName)
      }
    } else {
      const errText = await res.text()
      try {
        const errJson = JSON.parse(errText)
        if (errJson.error === 'not_installed') {
          setInstallModalRepo(repoFullName)
          setInstallModalUrl(errJson.install_url || appInstallUrl())
          return
        }
      } catch {
        notify(errText || `Failed to connect repository: ${res.statusText}`)
        return
      }
      notify(errText || `Failed to connect repository: ${res.statusText}`)
    }
  }

  const handleOffboard = async (repoFullName: string) => {
    const res = await fetch(`${API_URL}/api/offboard`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repo_full_name: repoFullName }),
    })

    if (res.ok) {
      notify('Repository disconnected')
      if (selectedRepo() === repoFullName) {
        setSelectedRepo(null)
      }
      setRepos(
        repos().map((r) =>
          r.full_name === repoFullName
            ? { ...r, onboarded: false, contributors_count: undefined }
            : r,
        ),
      )
      await refreshRepos()
    } else {
      const errText = await res.text()
      notify(`Failed to disconnect repository: ${errText || res.statusText}`)
    }
  }

  const handleLogout = async () => {
    clearFocusListener()
    try {
      await fetch(`${API_URL}/api/logout`, {
        method: 'POST',
        credentials: 'include',
      })
    } catch {
      return
    } finally {
      setUser(null)
      setRepos([])
      setSelectedRepo(null)
      navigateTo('landing', null)
    }
  }

  const handleOpenInstallSettings = () => {
    const url = installModalUrl()
    const repoName = installModalRepo()
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
    clearFocusListener()
    if (repoName) {
      const onFocus = () => {
        clearFocusListener()
        setInstallModalUrl(null)
        handleOnboard(repoName)
      }
      const timerId = window.setTimeout(() => {
        window.addEventListener('focus', onFocus)
      }, 800)
      pendingFocusCleanup = () => {
        window.clearTimeout(timerId)
        window.removeEventListener('focus', onFocus)
      }
    }
  }

  const handleRetryInstallConnect = () => {
    const repoName = installModalRepo()
    clearFocusListener()
    setInstallModalUrl(null)
    if (repoName) {
      handleOnboard(repoName)
    }
  }

  const handleManageAppAccess = () => {
    window.open(appInstallUrl(), '_blank', 'noopener,noreferrer')
    clearFocusListener()
    const onFocus = () => {
      clearFocusListener()
      refreshRepos()
    }
    const timerId = window.setTimeout(() => {
      window.addEventListener('focus', onFocus)
    }, 800)
    pendingFocusCleanup = () => {
      window.clearTimeout(timerId)
      window.removeEventListener('focus', onFocus)
    }
  }

  return (
    <>
      <Switch>
        <Match when={loading()}>
          <div class="min-h-screen bg-theme-bg flex flex-col items-center justify-center text-theme-primary font-hind gap-4">
            <div class="w-9 h-9 rounded-full border-2 border-theme-border border-t-theme-accent animate-spin" />
            <p class="text-theme-secondary font-molengo text-base m-0">
              Checking GitHub session...
            </p>
          </div>
        </Match>

        <Match when={!loading()}>
          <div class="view-panel">
            <Switch>
              <Match when={activeView() === 'landing'}>
                <LandingView
                  onLogin={handleLogin}
                  onExploreRepo={openPublicRepo}
                  onNotify={notify}
                  theme={theme()}
                  onToggleTheme={toggleTheme}
                />
              </Match>

              <Match when={activeView() === 'setup'}>
                <Show when={user()}>
                  {(u) => (
                    <SetupView
                      user={u()}
                      repos={repos()}
                      theme={theme()}
                      apiUrl={API_URL}
                      onToggleTheme={toggleTheme}
                      onOpenPalette={() => setPaletteOpen(true)}
                      onManageAppAccess={handleManageAppAccess}
                      onOnboard={(name) => handleOnboard(name)}
                      onOffboard={handleOffboard}
                      onViewLeaderboard={openAuthenticatedRepo}
                      onExploreRepo={openPublicRepo}
                      onRefreshRepos={refreshRepos}
                      onNotify={notify}
                      onLogout={handleLogout}
                    />
                  )}
                </Show>
              </Match>

              <Match when={activeView() === 'leaderboard'}>
                <Show when={selectedRepo()}>
                  {(repo) => (
                    <LeaderboardView
                      user={user()}
                      selectedRepo={repo()}
                      mode={leaderboardMode()}
                      theme={theme()}
                      apiUrl={API_URL}
                      onToggleTheme={toggleTheme}
                      onBack={() => navigateTo(user() ? 'setup' : 'landing', null)}
                      onExploreRepo={openPublicRepo}
                      onOnboardRepo={(name) => handleOnboard(name)}
                      onLogin={handleLogin}
                      onLogout={handleLogout}
                      onNotify={notify}
                    />
                  )}
                </Show>
              </Match>
            </Switch>
          </div>
        </Match>
      </Switch>

      <CommandPalette
        open={paletteOpen()}
        user={user()}
        repos={repos()}
        activeView={activeView()}
        theme={theme()}
        onClose={() => setPaletteOpen(false)}
        onToggleTheme={toggleTheme}
        onExploreRepo={openPublicRepo}
        onOpenRepo={openAuthenticatedRepo}
        onGoToSetup={() => navigateTo('setup', null)}
        onGoToLanding={() => navigateTo('landing', null)}
        onLogin={handleLogin}
        onNotify={notify}
      />

      <InstallAppDialog
        open={installModalUrl() !== null}
        repoName={installModalRepo()}
        installUrl={installModalUrl()}
        onClose={() => {
          clearFocusListener()
          setInstallModalUrl(null)
        }}
        onOpenSettings={handleOpenInstallSettings}
        onRetryConnect={handleRetryInstallConnect}
      />

      <ToastRegion toaster={toaster}>
        {() => (
          <Toast class="bg-theme-card border border-theme-border rounded-2xl px-4 py-3 shadow-2xl flex items-center justify-between gap-3 text-theme-primary">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="w-2 h-2 rounded-full bg-theme-accent shrink-0" />
              <ToastTitle class="font-hind text-xs font-bold text-theme-primary m-0" />
            </div>
            <ToastClose
              aria-label="Dismiss notification"
              class="p-1 rounded-full text-theme-secondary hover:text-theme-primary transition-colors cursor-pointer shrink-0"
            >
              <CloseIcon class="w-3.5 h-3.5" />
            </ToastClose>
          </Toast>
        )}
      </ToastRegion>
    </>
  )
}
