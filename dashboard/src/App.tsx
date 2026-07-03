import { createSignal, onMount, Switch, Match, Show } from 'solid-js'
import LandingView from './views/LandingView'
import SetupView from './views/SetupView'
import LeaderboardView from './views/LeaderboardView'

interface Repo {
  id: number
  name: string
  full_name: string
  description: string | null
  private: boolean
  onboarded: boolean
  installed: boolean
}

type ViewName = 'landing' | 'setup' | 'leaderboard'
const VIEW_ORDER: ViewName[] = ['landing', 'setup', 'leaderboard']

export default function App() {
  const [activeView, setActiveView] = createSignal<ViewName>('landing')
  const [exitingView, setExitingView] = createSignal<ViewName | null>(null)
  const [transitionDir, setTransitionDir] = createSignal<'forward' | 'backward'>('forward')
  const [isTransitioning, setIsTransitioning] = createSignal(false)

  const navigateTo = (next: ViewName) => {
    const current = activeView()
    if (current === next || isTransitioning()) return
    const dir = VIEW_ORDER.indexOf(next) > VIEW_ORDER.indexOf(current) ? 'forward' : 'backward'
    setTransitionDir(dir)
    setExitingView(current)
    setActiveView(next)
    setIsTransitioning(true)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const onTransitionEnd = () => {
    setExitingView(null)
    setIsTransitioning(false)
  }

  const [showUserSettings, setShowUserSettings] = createSignal(false)
  const [preferredClass, setPreferredClass] = createSignal(localStorage.getItem('repogee_preferred_class') || 'auto')
  const [titlePrefix, setTitlePrefix] = createSignal(localStorage.getItem('repogee_title_prefix') || 'level-based')
  const [notifyLevelUp, setNotifyLevelUp] = createSignal(localStorage.getItem('repogee_notify_level') !== 'false')
  const [notifyStreak, setNotifyStreak] = createSignal(localStorage.getItem('repogee_notify_streak') !== 'false')
  const [notifyCommits, setNotifyCommits] = createSignal(localStorage.getItem('repogee_notify_commits') !== 'false')

  const [tempClass, setTempClass] = createSignal('')
  const [tempPrefix, setTempPrefix] = createSignal('')
  const [tempLvlUp, setTempLvlUp] = createSignal(true)
  const [tempStreak, setTempStreak] = createSignal(true)
  const [tempCommits, setTempCommits] = createSignal(true)

  const openUserSettings = () => {
    setTempClass(preferredClass())
    setTempPrefix(titlePrefix())
    setTempLvlUp(notifyLevelUp())
    setTempStreak(notifyStreak())
    setTempCommits(notifyCommits())
    setShowUserSettings(true)
  }

  const saveUserSettings = (preferredCls: string, prefPrefix: string, lvlUp: boolean, strk: boolean, cmts: boolean) => {
    setPreferredClass(preferredCls)
    setTitlePrefix(prefPrefix)
    setNotifyLevelUp(lvlUp)
    setNotifyStreak(strk)
    setNotifyCommits(cmts)
    localStorage.setItem('repogee_preferred_class', preferredCls)
    localStorage.setItem('repogee_title_prefix', prefPrefix)
    localStorage.setItem('repogee_notify_level', String(lvlUp))
    localStorage.setItem('repogee_notify_streak', String(strk))
    localStorage.setItem('repogee_notify_commits', String(cmts))
    showToast('User settings saved successfully!')
    setShowUserSettings(false)
  }

  const [loading, setLoading] = createSignal(false)
  const [user, setUser] = createSignal<{ login: string; avatar_url: string; name: string | null } | null>(null)
  const [repos, setRepos] = createSignal<Repo[]>([])
  const [selectedRepo, setSelectedRepo] = createSignal<string | null>(null)
  const [theme, setTheme] = createSignal<'dark' | 'light'>('dark')
  const [installModalUrl, setInstallModalUrl] = createSignal<string | null>(null)
  const [installModalRepo, setInstallModalRepo] = createSignal<string | null>(null)
  const [toastMessage, setToastMessage] = createSignal<string | null>(null)

  const showToast = (message: string) => {
    setToastMessage(message)
    setTimeout(() => {
      if (toastMessage() === message) {
        setToastMessage(null)
      }
    }, 4000)
  }

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080'

  onMount(async () => {
    const savedTheme = localStorage.getItem('theme') || 'dark'
    setTheme(savedTheme as 'dark' | 'light')
    if (savedTheme === 'light') {
      document.documentElement.classList.add('light')
    } else {
      document.documentElement.classList.remove('light')
    }

    const params = new URLSearchParams(window.location.search)
    const tokenParam = params.get('token')

    if (tokenParam) {
      localStorage.setItem('token', tokenParam)
      window.history.replaceState({}, document.title, window.location.pathname)
    }

    const token = localStorage.getItem('token')
    if (token) {
      setLoading(true)
      try {
        const userRes = await fetch('https://api.github.com/user', {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!userRes.ok) throw new Error()
        const userData = await userRes.json()
        setUser({
          login: userData.login,
          avatar_url: userData.avatar_url,
          name: userData.name,
        })

        const reposRes = await fetch(`${API_URL}/api/repos`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!reposRes.ok) throw new Error()
        const reposData = await reposRes.json()
        setRepos(reposData)
        
        const activeOnboarded = reposData.find((r: Repo) => r.onboarded)
        if (activeOnboarded) {
          setSelectedRepo(activeOnboarded.full_name)
        }

        setActiveView('setup')
      } catch (err) {
        localStorage.removeItem('token')
        setActiveView('landing')
      } finally {
        setLoading(false)
      }
    }
  })

  const toggleTheme = () => {
    const next = theme() === 'dark' ? 'light' : 'dark'
    setTheme(next)
    localStorage.setItem('theme', next)
    if (next === 'light') {
      document.documentElement.classList.add('light')
    } else {
      document.documentElement.classList.remove('light')
    }
  }

  const handleLogin = () => {
    window.location.href = `${API_URL}/login`
  }

  const handleOnboard = async (repoFullName: string) => {
    const token = localStorage.getItem('token')
    if (!token) return

    const repoInfo = repos().find((r) => r.full_name === repoFullName)
    if (repoInfo && !repoInfo.installed) {
      setInstallModalRepo(repoFullName)
      setInstallModalUrl("https://github.com/apps/repogee/installations/new")
      return
    }

    const res = await fetch(`${API_URL}/api/onboard`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ repo_full_name: repoFullName }),
    })

    if (res.ok) {
      const wasOnboarded = repos().find((r) => r.full_name === repoFullName)?.onboarded
      setRepos(
        repos().map((r) =>
          r.full_name === repoFullName ? { ...r, onboarded: true } : r
        )
      )
      setSelectedRepo(repoFullName)
      if (wasOnboarded) {
        showToast('Workflow updated!')
      }

      try {
        const reposRes = await fetch(`${API_URL}/api/repos`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (reposRes.ok) {
          const reposData = await reposRes.json()
          setRepos(reposData)
        }
      } catch (e) {
        console.error("Failed to refresh repositories list:", e)
      }
    } else {
      const errText = await res.text();
      console.error("Onboarding failed:", res.status, errText);
      try {
        const errJson = JSON.parse(errText);
        if (errJson.error === 'not_installed' && errJson.install_url) {
          setInstallModalRepo(repoFullName)
          setInstallModalUrl(errJson.install_url)
          return
        }
      } catch (_) {}
      showToast(`Failed to connect repository: ${errText || res.statusText}`);
    }
  }

  const handleOffboard = async (repoFullName: string) => {
    const token = localStorage.getItem('token')
    if (!token) return

    const res = await fetch(`${API_URL}/api/offboard`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ repo_full_name: repoFullName }),
    })

    if (res.ok) {
      showToast('Repository disconnected!')
      if (selectedRepo() === repoFullName) {
        setSelectedRepo(null)
      }
      setRepos(
        repos().map((r) =>
          r.full_name === repoFullName ? { ...r, onboarded: false, contributors_count: undefined } : r
        )
      )

      try {
        const reposRes = await fetch(`${API_URL}/api/repos`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (reposRes.ok) {
          const reposData = await reposRes.json()
          setRepos(reposData)
        }
      } catch (e) {
        console.error("Failed to refresh repositories list:", e)
      }
    } else {
      const errText = await res.text()
      showToast(`Failed to disconnect repository: ${errText || res.statusText}`)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    setUser(null)
    setRepos([])
    setSelectedRepo(null)
    navigateTo('landing')
  }

  const renderView = (name: ViewName, animClass: string) => {
    return (
      <div class={`view-panel ${animClass}`} onAnimationEnd={animClass.includes('exit') ? onTransitionEnd : undefined}>
        <Switch>
          <Match when={name === 'landing'}>
            <LandingView onLogin={handleLogin} theme={theme()} onToggleTheme={toggleTheme} />
          </Match>
          <Match when={name === 'setup'}>
            <Show when={user()}>
              <SetupView
                user={user()!}
                repos={repos()}
                theme={theme()}
                onToggleTheme={toggleTheme}
                onOnboard={handleOnboard}
                onOffboard={handleOffboard}
                onViewLeaderboard={(repoFullName) => {
                  setSelectedRepo(repoFullName)
                  navigateTo('leaderboard')
                }}
                onLogout={handleLogout}
                onOpenUserSettings={openUserSettings}
              />
            </Show>
          </Match>
          <Match when={name === 'leaderboard'}>
            <Show when={selectedRepo()}>
              <LeaderboardView
                user={user()!}
                selectedRepo={selectedRepo()!}
                theme={theme()}
                onToggleTheme={toggleTheme}
                onBack={() => navigateTo('setup')}
                onLogout={handleLogout}
                onOpenUserSettings={openUserSettings}
              />
            </Show>
          </Match>
        </Switch>
      </div>
    )
  }

  return (
    <>
      <Switch>
        <Match when={loading()}>
          <div class="min-h-screen bg-theme-bg flex flex-col items-center justify-center text-theme-primary font-hind">
            <span class="animate-spin i-ph-circle-notch-bold text-4xl text-theme-accent mb-4"></span>
            <p class="text-theme-secondary font-molengo text-lg">Authenticating with GitHub...</p>
          </div>
        </Match>
        <Match when={!loading()}>
          <div class="view-container">
            {/* Exiting view (old) — mounted only during transition */}
            <Show when={exitingView()}>
              {(exiting) => renderView(
                exiting(),
                transitionDir() === 'forward' ? 'view-exit-left' : 'view-exit-right'
              )}
            </Show>
            {/* active view */}
            {renderView(
              activeView(),
              isTransitioning()
                ? (transitionDir() === 'forward' ? 'view-enter-from-right' : 'view-enter-from-left')
                : 'view-idle'
            )}
          </div>
        </Match>
      </Switch>

      <Show when={installModalUrl()}>
        {(url) => (
          <div class="fixed inset-0 z-[100] flex items-center justify-center bg-black/60">
            <div class="bg-theme-card border border-theme-border rounded-3xl p-8 max-w-md w-full mx-4 shadow-2xl flex flex-col gap-6">
              <div>
                <h3 class="font-montserrat text-xl font-extrabold text-theme-primary mb-2 uppercase tracking-wide">
                  GitHub App Access Required
                </h3>
                <p class="text-xs text-theme-secondary font-hind leading-relaxed">
                  To connect <strong class="text-theme-primary">{installModalRepo()}</strong>, please click <strong class="text-theme-primary">Open Settings</strong>. On GitHub, select your account or organization. Under <strong class="text-theme-primary">Repository access</strong>, choose <strong class="text-theme-primary">All repositories</strong> or add <strong class="text-theme-primary">{installModalRepo()?.split('/')[1]}</strong> to the list of selected repositories. You can add multiple repositories at the same time.
                </p>
              </div>
              <div class="flex gap-3 justify-end items-center" style="gap: 0.75rem;">
                <button
                  onClick={() => setInstallModalUrl(null)}
                  class="px-5 py-3 border border-theme-border rounded-full font-montserrat font-bold text-[10px] tracking-widest uppercase text-theme-secondary hover:bg-theme-border-sub hover:text-theme-primary transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    window.open(url(), '_blank');
                    const repoName = installModalRepo();
                    setInstallModalUrl(null);
                    if (repoName) {
                      const onFocus = () => {
                        window.removeEventListener('focus', onFocus);
                        handleOnboard(repoName);
                      };
                      setTimeout(() => {
                        window.addEventListener('focus', onFocus);
                      }, 1000);
                    }
                  }}
                  class="px-5 py-3 bg-theme-accent hover:bg-theme-primary hover:text-theme-bg text-[#070A13] rounded-full font-montserrat font-bold text-[10px] tracking-widest uppercase transition-all cursor-pointer"
                >
                  Open Settings
                </button>
              </div>
            </div>
          </div>
        )}
      </Show>

      <Show when={showUserSettings()}>
        <div class="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm">
          <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-8 max-w-md w-full mx-4 shadow-2xl flex flex-col gap-6 text-left">
            <div>
              <h3 class="font-montserrat text-lg font-extrabold text-theme-primary mb-1 uppercase tracking-wider">
                User Profile Settings
              </h3>
              <p class="text-[10px] text-theme-secondary font-molengo uppercase tracking-wider mb-2">
                Configure RPG options & credentials
              </p>
            </div>
            
            <div class="flex flex-col gap-4">
              <div class="flex flex-col gap-1.5">
                <label class="text-[10px] font-bold text-theme-secondary uppercase tracking-wider">Preferred Class / Focus</label>
                <select
                  value={tempClass()}
                  onChange={(e) => setTempClass(e.currentTarget.value)}
                  class="bg-theme-bg border border-theme-border rounded-2xl px-4 py-2.5 text-xs text-theme-primary focus:outline-none focus:border-theme-accent transition-colors duration-150 cursor-pointer"
                >
                  <option value="auto">Auto-detect from activity</option>
                  <option value="backend">Backend Developer</option>
                  <option value="frontend">Frontend Developer</option>
                  <option value="devops">DevOps Engineer</option>
                  <option value="data">Data Scientist</option>
                </select>
              </div>

              <div class="flex flex-col gap-1.5">
                <label class="text-[10px] font-bold text-theme-secondary uppercase tracking-wider">Leaderboard Title Prefix</label>
                <select
                  value={tempPrefix()}
                  onChange={(e) => setTempPrefix(e.currentTarget.value)}
                  class="bg-theme-bg border border-theme-border rounded-2xl px-4 py-2.5 text-xs text-theme-primary focus:outline-none focus:border-theme-accent transition-colors duration-150 cursor-pointer"
                >
                  <option value="level-based">Level-based prefix (e.g. Pro, Junior)</option>
                  <option value="none">No title prefix (username only)</option>
                  <option value="junior">Junior</option>
                  <option value="pro">Pro</option>
                  <option value="elite">Elite</option>
                  <option value="grandmaster">Grandmaster</option>
                </select>
              </div>

              <div class="flex flex-col gap-1.5">
                <label class="text-[10px] font-bold text-theme-secondary uppercase tracking-wider">Dashboard Integration Token</label>
                <div class="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={localStorage.getItem('token') || ''}
                    class="flex-1 bg-theme-bg border border-theme-border rounded-2xl px-4 py-2.5 text-[10px] text-theme-primary font-mono select-all focus:outline-none"
                  />
                  <button
                    onClick={() => {
                      const tok = localStorage.getItem('token')
                      if (tok) {
                        navigator.clipboard.writeText(tok)
                        showToast('API token copied to clipboard!')
                      }
                    }}
                    class="px-4 py-2.5 border border-theme-border rounded-2xl text-[10px] font-montserrat font-bold text-theme-secondary hover:bg-theme-border-sub hover:text-theme-primary transition-colors cursor-pointer shrink-0"
                  >
                    Copy
                  </button>
                </div>
              </div>

              <div class="flex flex-col gap-2">
                <label class="text-[10px] font-bold text-theme-secondary uppercase tracking-wider">Notification Preferences</label>
                <div class="flex flex-col gap-2">
                  <label class="flex items-center gap-2.5 text-xs text-theme-primary cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={tempLvlUp()}
                      onChange={(e) => setTempLvlUp(e.currentTarget.checked)}
                      class="accent-theme-accent"
                    />
                    <span>Enable Level Up alerts</span>
                  </label>
                  <label class="flex items-center gap-2.5 text-xs text-theme-primary cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={tempStreak()}
                      onChange={(e) => setTempStreak(e.currentTarget.checked)}
                      class="accent-theme-accent"
                    />
                    <span>Enable streak multiplier alerts</span>
                  </label>
                  <label class="flex items-center gap-2.5 text-xs text-theme-primary cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={tempCommits()}
                      onChange={(e) => setTempCommits(e.currentTarget.checked)}
                      class="accent-theme-accent"
                    />
                    <span>Enable activity commit alerts</span>
                  </label>
                </div>
              </div>
            </div>

            <div class="flex gap-3 justify-end items-center mt-2" style="gap: 0.75rem;">
              <button
                onClick={() => setShowUserSettings(false)}
                class="px-5 py-3 border border-theme-border rounded-full font-montserrat font-bold text-[10px] tracking-widest uppercase text-theme-secondary hover:bg-theme-border-sub hover:text-theme-primary transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => saveUserSettings(tempClass(), tempPrefix(), tempLvlUp(), tempStreak(), tempCommits())}
                class="px-5 py-3 bg-theme-accent hover:bg-theme-primary hover:text-theme-bg text-[#070A13] rounded-full font-montserrat font-bold text-[10px] tracking-widest uppercase transition-all cursor-pointer"
              >
                Save Settings
              </button>
            </div>
          </div>
        </div>
      </Show>

      <Show when={toastMessage()}>
        {(msg) => (
          <div class="fixed bottom-6 right-6 z-[110]">
            <div class="bg-theme-card border border-theme-border/60 rounded-2xl px-5 py-3.5 shadow-2xl flex items-center gap-3 backdrop-blur-md">
              <span class="w-2 h-2 rounded-full bg-theme-accent shrink-0 animate-ping"></span>
              <p class="font-hind text-xs font-bold text-theme-primary">{msg()}</p>
              <button
                onClick={() => setToastMessage(null)}
                class="ml-2 text-theme-secondary hover:text-theme-primary transition-colors text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        )}
      </Show>
    </>
  )
}
