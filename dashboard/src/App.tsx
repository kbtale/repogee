import { createSignal, Match, onSettled, Show, Switch } from 'solid-js'
import {
  createToaster,
  Toast,
  ToastClose,
  ToastRegion,
  ToastTitle,
} from '@ui-sdk/solid/toast'
import { DEMO_REPO_NAME } from './data/demoRepo'
import type { AuthUser, LeaderboardSourceMode, Repo, ThemeMode, ViewName } from './types'
import { validateRepoSlug } from './utils/rpg'
import { CloseIcon } from './components/BrandIcons'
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
  const [leaderboardMode, setLeaderboardMode] = createSignal<LeaderboardSourceMode>('demo')
  const [theme, setTheme] = createSignal<ThemeMode>('dark')
  const [installModalUrl, setInstallModalUrl] = createSignal<string | null>(null)
  const [installModalRepo, setInstallModalRepo] = createSignal<string | null>(null)

  const toaster = createToaster()
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080'

  const notify = (message: string) => {
    toaster(message)
  }

  const navigateTo = (next: ViewName) => {
    setActiveView(next)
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

  const openDemo = () => {
    setSelectedRepo(DEMO_REPO_NAME)
    setLeaderboardMode('demo')
    navigateTo('leaderboard')
  }

  const openPublicRepo = (repoFullName: string) => {
    setSelectedRepo(repoFullName)
    setLeaderboardMode('public')
    navigateTo('leaderboard')
  }

  onSettled(() => {
    const savedTheme = localStorage.getItem('theme') === 'light' ? 'light' : 'dark'
    applyTheme(savedTheme)

    const params = new URLSearchParams(window.location.search)
    const authError = params.get('error')
    const demoParam = params.get('demo')
    const repoParam = params.get('repo')

    if (authError) {
      notify('GitHub sign-in did not complete. Please try again.')
      window.history.replaceState({}, document.title, window.location.pathname)
    }

    if (demoParam === '1') {
      openDemo()
      return () => toaster.dismiss()
    }

    if (repoParam) {
      const slug = validateRepoSlug(repoParam)
      if (slug) {
        openPublicRepo(slug)
        return () => toaster.dismiss()
      }
    }

    const hydrateSession = async () => {
      setLoading(true)
      try {
        const userRes = await fetch(`${API_URL}/api/me`, { credentials: 'include' })
        if (!userRes.ok) {
          setActiveView('landing')
          return
        }
        const userData = await userRes.json()
        setUser({
          login: userData.login,
          avatar_url: userData.avatar_url,
          name: userData.name,
        })

        const reposRes = await fetch(`${API_URL}/api/repos`, { credentials: 'include' })
        if (reposRes.ok) {
          const reposData = await reposRes.json()
          setRepos(reposData)
          const activeOnboarded = reposData.find((r: Repo) => r.onboarded)
          if (activeOnboarded) {
            setSelectedRepo(activeOnboarded.full_name)
          }
        }
        setActiveView('setup')
      } catch {
        setUser(null)
        setActiveView('landing')
      } finally {
        setLoading(false)
      }
    }

    hydrateSession()
    return () => toaster.dismiss()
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

  const handleOnboard = async (repoFullName: string, skipInstalledCheck = false) => {
    const repoInfo = repos().find((r) => r.full_name === repoFullName)
    if (!skipInstalledCheck && repoInfo && !repoInfo.installed) {
      setInstallModalRepo(repoFullName)
      setInstallModalUrl('https://github.com/apps/repogee/installations/new')
      return
    }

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
        navigateTo('leaderboard')
      }
    } else {
      const errText = await res.text()
      try {
        const errJson = JSON.parse(errText)
        if (errJson.error === 'not_installed' && errJson.install_url) {
          setInstallModalRepo(repoFullName)
          setInstallModalUrl(errJson.install_url)
          return
        }
      } catch {
        notify(`Failed to connect repository: ${errText || res.statusText}`)
        return
      }
      notify(`Failed to connect repository: ${errText || res.statusText}`)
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
      navigateTo('landing')
    }
  }

  const handleOpenInstallSettings = () => {
    const url = installModalUrl()
    const repoName = installModalRepo()
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
    setInstallModalUrl(null)
    if (repoName) {
      const onFocus = () => {
        window.removeEventListener('focus', onFocus)
        handleOnboard(repoName, true)
      }
      setTimeout(() => {
        window.addEventListener('focus', onFocus)
      }, 800)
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
                  onOpenDemo={openDemo}
                  onExploreRepo={openPublicRepo}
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
                      onToggleTheme={toggleTheme}
                      onOnboard={(name) => handleOnboard(name)}
                      onOffboard={handleOffboard}
                      onViewLeaderboard={(repoFullName) => {
                        setSelectedRepo(repoFullName)
                        setLeaderboardMode('authenticated')
                        navigateTo('leaderboard')
                      }}
                      onOpenDemo={openDemo}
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
                      onBack={() => navigateTo(user() ? 'setup' : 'landing')}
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

      <InstallAppDialog
        open={installModalUrl() !== null}
        repoName={installModalRepo()}
        installUrl={installModalUrl()}
        onClose={() => setInstallModalUrl(null)}
        onOpenSettings={handleOpenInstallSettings}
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
