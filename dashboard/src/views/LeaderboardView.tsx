import { createSignal, onMount, onCleanup, For, Show, Switch, Match } from 'solid-js'

interface Contributor {
  username: string
  xp: number
  level: number
  class: string
  subclass: string
  last_active: string | null
}

interface ActivityEvent {
  id: string
  title: string
  contributor: string
  time: string
  rawDate: Date
  type: 'push' | 'pr_open' | 'review' | 'comment'
}

interface LeaderboardViewProps {
  user: {
    login: string
    avatar_url: string
    name: string | null
  }
  selectedRepo: string
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  onBack: () => void
  onLogout: () => void
  onOpenUserSettings: () => void
}

export default function LeaderboardView(props: LeaderboardViewProps) {
  const [activeTab, setActiveTab] = createSignal<'leaderboard' | 'analytics' | 'settings'>('leaderboard')
  const [contributors, setContributors] = createSignal<Contributor[]>([])
  const [events, setEvents] = createSignal<ActivityEvent[]>([])
  const [loading, setLoading] = createSignal(true)
  const [showNotifications, setShowNotifications] = createSignal(false)
  const [showProfileMenu, setShowProfileMenu] = createSignal(false)
  const [sortOrder, setSortOrder] = createSignal<'asc' | 'desc'>('desc')
  const [currentPage, setCurrentPage] = createSignal(1)
  const itemsPerPage = 5
  const [searchQuery, setSearchQuery] = createSignal('')

  const getDisplaySubclass = () => {
    const override = localStorage.getItem('repogee_preferred_class')
    if (override && override !== 'auto') {
      return override.charAt(0).toUpperCase() + override.slice(1) + " Developer"
    }
    return getActiveUser().subclass
  }

  const getDisplayTitle = () => {
    const override = localStorage.getItem('repogee_title_prefix')
    const username = props.user.name || props.user.login
    if (override && override !== 'none') {
      if (override === 'level-based') {
        const lvl = getActiveUser().level
        let prefix = "Novice"
        if (lvl >= 20) prefix = "Grandmaster"
        else if (lvl >= 15) prefix = "Elite"
        else if (lvl >= 10) prefix = "Pro"
        else if (lvl >= 5) prefix = "Junior"
        return `${prefix} ${username}`
      }
      return `${override.charAt(0).toUpperCase() + override.slice(1)} ${username}`
    }
    return username
  }

  const getNotifications = () => {
    const list: { id: string; title: string; description: string; type: 'milestone' | 'activity' | 'streak' }[] = []
    
    const rLvl = repoLevel()
    list.push({
      id: 'repo-level',
      title: `${getRepoRank(rLvl)} Reached`,
      description: `The repository is currently Level ${rLvl} with ${totalRepoXp()} XP!`,
      type: 'milestone'
    })

    const pace = getWeeklyPace()
    if (pace !== 'Inactive') {
      list.push({
        id: 'repo-pace',
        title: `${pace} Alert`,
        description: `Activity cadence is ${pace.toLowerCase()} based on recent commits.`,
        type: 'streak'
      })
    }

    const usr = getActiveUser()
    if (usr.level > 1) {
      list.push({
        id: 'user-level',
        title: `Developer Level ${usr.level}`,
        description: `You are a Level ${usr.level} ${getDisplaySubclass()}!`,
        type: 'milestone'
      })
    }

    const recentEvents = events().slice(0, 2)
    recentEvents.forEach((ev, index) => {
      list.push({
        id: `commit-${ev.id || index}`,
        title: `Push from @${ev.contributor}`,
        description: ev.title,
        type: 'activity'
      })
    })

    return list
  }

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080'

  onMount(async () => {
    const handleDocumentClick = () => {
      setShowNotifications(false)
      setShowProfileMenu(false)
    }
    window.addEventListener('click', handleDocumentClick)
    onCleanup(() => {
      window.removeEventListener('click', handleDocumentClick)
    })

    const token = localStorage.getItem('token')
    
    try {
      const res = await fetch(`${API_URL}/api/leaderboard?repo=${props.selectedRepo}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error()
      const data = await res.json()
      if (Array.isArray(data) && data.length > 0) {
        setContributors(data)
      } else {
        setContributors([])
      }
    } catch (err) {
      setContributors([])
    }

    try {
      const commitsRes = await fetch(`https://api.github.com/repos/${props.selectedRepo}/commits?per_page=30`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (commitsRes.ok) {
        const commits = await commitsRes.json()
        const mappedEvents: ActivityEvent[] = commits.map((c: any, index: number) => {
          const commitTime = new Date(c.commit.author.date)
          const today = new Date()
          const isToday = commitTime.getDate() === today.getDate() &&
            commitTime.getMonth() === today.getMonth() &&
            commitTime.getFullYear() === today.getFullYear()

          const timeStr = isToday
            ? commitTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : `${commitTime.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${commitTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`

          return {
            id: c.sha || String(index),
            title: c.commit.message.split('\n')[0],
            contributor: c.author?.login || c.commit.author.name || 'anonymous',
            time: timeStr,
            rawDate: commitTime,
            type: 'push' as const,
          }
        })
        setEvents(mappedEvents)
      }
    } catch (err) {
      setEvents([])
    } finally {
      setLoading(false)
    }
  })

  const totalRepoXp = () => contributors().reduce((sum, c) => sum + c.xp, 0)
  const repoLevel = () => Math.floor(Math.sqrt(totalRepoXp()) * 0.2) || 1
  const getRepoRank = (lvl: number) => {
    if (lvl >= 20) return 'Elite Tier'
    if (lvl >= 15) return 'Enterprise Tier'
    if (lvl >= 10) return 'Production Tier'
    if (lvl >= 5) return 'Beta Tier'
    return 'Sandbox Tier'
  }
  const getNextLevelXp = (lvl: number) => Math.round(Math.pow((lvl + 1) / 0.2, 2))
  const getCurrentLevelXp = (lvl: number) => Math.round(Math.pow(lvl / 0.2, 2))
  const getLevelProgressPercent = () => {
    const lvl = repoLevel()
    const currentMin = getCurrentLevelXp(lvl)
    const nextMax = getNextLevelXp(lvl)
    const currentXp = totalRepoXp()
    const range = nextMax - currentMin
    if (range <= 0) return 0
    return Math.max(0, Math.min(100, ((currentXp - currentMin) / range) * 100))
  }

  const getXpDistribution = () => {
    const list = contributors()
    const total = totalRepoXp()
    if (total === 0) return []
    return list.map(c => ({
      username: c.username,
      percent: Math.round((c.xp / total) * 100),
      xp: c.xp
    })).sort((a, b) => b.xp - a.xp)
  }

  const getCommitDaysDistribution = () => {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    const counts = [0, 0, 0, 0, 0, 0, 0]
    events().forEach(e => {
      if (e.rawDate) {
        const dayIdx = new Date(e.rawDate).getDay()
        counts[dayIdx] += 1
      }
    })
    const max = Math.max(...counts) || 1
    return days.map((day, idx) => ({
      day,
      count: counts[idx],
      percent: Math.round((counts[idx] / max) * 100)
    }))
  }

  const getRankColor = (index: number) => {
    if (index === 0) return 'text-[#070A13] border-theme-accent bg-theme-accent'
    if (index === 1) return 'text-[#070A13] border-theme-secondary bg-theme-secondary'
    if (index === 2) return 'text-theme-primary border-theme-border bg-theme-glaucous'
    return 'text-theme-secondary border-theme-border/60 bg-theme-card'
  }

  const getActiveUser = () => {
    const list = contributors()
    const active = list.find(c => c.username.toLowerCase() === props.user.login.toLowerCase())
    return active || (list.length > 0 ? list[0] : { username: props.user.login, xp: 0, level: 1, class: 'Novice', subclass: 'Unranked', last_active: null })
  }

  const getWeeklyPace = () => {
    const today = new Date()
    const sevenDaysAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000)
    const recentCommits = events().filter(e => e.rawDate && e.rawDate >= sevenDaysAgo)
    const count = recentCommits.length
    if (count === 0) return 'Inactive'
    if (count < 3) return 'Low Activity'
    if (count < 10) return 'Moderate Activity'
    return 'High Activity'
  }

  const getSubclassComposition = () => {
    const list = contributors()
    let frontend = 0
    let backend = 0
    let devops = 0
    let other = 0

    if (list.length === 0) {
      return { frontend: 0, backend: 0, devops: 0, other: 0, total: 0 }
    }

    for (const c of list) {
      const cls = (c.subclass || '').toLowerCase()
      if (cls.includes('frontend') || cls.includes('artisan') || cls.includes('sculptor') || cls.includes('designer')) {
        frontend += 1
      } else if (cls.includes('backend') || cls.includes('systems') || cls.includes('architect') || cls.includes('database') || cls.includes('nosql')) {
        backend += 1
      } else if (cls.includes('devops') || cls.includes('iac') || cls.includes('configurator') || cls.includes('protocol')) {
        devops += 1
      } else {
        other += 1
      }
    }

    const total = list.length
    return {
      frontend: Math.round((frontend / total) * 100),
      backend: Math.round((backend / total) * 100),
      devops: Math.round((devops / total) * 100),
      other: Math.round((other / total) * 100),
      total,
    }
  }

  const filteredContributors = () => {
    const query = searchQuery().toLowerCase().trim()
    if (!query) return contributors()
    return contributors().filter(c => c.username.toLowerCase().includes(query))
  }

  const handleSort = () => {
    setSortOrder(sortOrder() === 'desc' ? 'asc' : 'desc')
    setCurrentPage(1)
  }

  const sortedEvents = () => {
    const list = [...events()]
    return list.sort((a, b) => {
      const timeA = a.rawDate ? a.rawDate.getTime() : 0
      const timeB = b.rawDate ? b.rawDate.getTime() : 0
      return sortOrder() === 'desc' ? timeB - timeA : timeA - timeB
    })
  }

  const paginatedEvents = () => {
    const list = sortedEvents()
    const startIndex = (currentPage() - 1) * itemsPerPage
    return list.slice(startIndex, startIndex + itemsPerPage)
  }

  return (
    <div class="min-h-screen bg-theme-bg text-theme-primary font-hind flex flex-col lg:flex-row transition-colors duration-200 pb-24 lg:pb-0 overflow-x-hidden">
      <aside class="py-6 pl-6 sticky top-0 h-screen hidden lg:flex flex-col z-50">
        <div class="w-20 md:w-24 border border-theme-border rounded-full flex flex-col justify-between items-center py-8 bg-theme-card h-[calc(100vh-3rem)] transition-colors duration-200">
          <div class="flex flex-col items-center gap-12">
            <div class="w-10 h-10 rounded-full bg-theme-accent flex items-center justify-center shrink-0">
              <svg class="w-5 h-5 text-[#070A13]" viewBox="0 0 16 16" fill="currentColor">
                <path d="M5.338 1.59a61 61 0 0 0-2.837.856.48.48 0 0 0-.328.39c-.554 4.157.726 7.19 2.253 9.188a10.7 10.7 0 0 0 2.287 2.233c.346.244.652.42.893.533q.18.085.293.118a1 1 0 0 0 .101.025 1 1 0 0 0 .1-.025q.114-.034.294-.118c.24-.113.547-.29.893-.533a10.7 10.7 0 0 0 2.287-2.233c1.527-1.997 2.807-5.031 2.253-9.188a.48.48 0 0 0-.328-.39c-.651-.213-1.75-.56-2.837-.855C9.552 1.29 8.531 1.067 8 1.067c-.53 0-1.552.223-2.662.524zM5.072.56C6.157.265 7.31 0 8 0s1.843.265 2.928.56c1.11.3 2.229.655 2.887.87a1.54 1.54 0 0 1 1.044 1.262c.596 4.477-.787 7.795-2.465 9.99a11.8 11.8 0 0 1-2.517 2.453 7 7 0 0 1-1.048.625c-.28.132-.581.24-.829.24s-.548-.108-.829-.24a7 7 0 0 1-1.048-.625 11.8 11.8 0 0 1-2.517-2.453C1.928 10.487.545 7.169 1.141 2.692A1.54 1.54 0 0 1 2.185 1.43 63 63 0 0 1 5.072.56"/>
                <path d="M10.854 5.146a.5.5 0 0 1 0 .708l-3 3a.5.5 0 0 1-.708 0l-1.5-1.5a.5.5 0 1 1 .708-.708L7.5 7.793l2.646-2.647a.5.5 0 0 1 .708 0"/>
              </svg>
            </div>

            <nav class="flex flex-col gap-6">
              <button
                onClick={() => setActiveTab('leaderboard')}
                class={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer ${activeTab() === 'leaderboard' ? 'bg-theme-accent text-[#070A13] border border-theme-accent shadow-sm' : 'text-theme-glaucous hover:text-theme-secondary hover:bg-theme-border-sub'}`}
              >
                <svg class="w-5 h-5" viewBox="0 0 16 16" fill="currentColor">
                  <path d="M2.5.5A.5.5 0 0 1 3 0h10a.5.5 0 0 1 .5.5q0 .807-.034 1.536a3 3 0 1 1-1.133 5.89c-.79 1.865-1.878 2.777-2.833 3.011v2.173l1.425.356c.194.048.377.135.537.255L13.3 15.1a.5.5 0 0 1-.3.9H3a.5.5 0 0 1-.3-.9l1.838-1.379c.16-.12.343-.207.537-.255L6.5 13.11v-2.173c-.955-.234-2.043-1.146-2.833-3.012a3 3 0 1 1-1.132-5.89A33 33 0 0 1 2.5.5m.099 2.54a2 2 0 0 0 .72 3.935c-.333-1.05-.588-2.346-.72-3.935m10.083 3.935a2 2 0 0 0 .72-3.935c-.133 1.59-.388 2.885-.72 3.935"/>
                </svg>
              </button>
              <button
                onClick={() => setActiveTab('analytics')}
                class={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer ${activeTab() === 'analytics' ? 'bg-theme-accent text-[#070A13] border border-theme-accent shadow-sm' : 'text-theme-glaucous hover:text-theme-secondary hover:bg-theme-border-sub'}`}
              >
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>
              </button>
              <button
                onClick={() => setActiveTab('settings')}
                class={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer ${activeTab() === 'settings' ? 'bg-theme-accent text-[#070A13] border border-theme-accent shadow-sm' : 'text-theme-glaucous hover:text-theme-secondary hover:bg-theme-border-sub'}`}
                title="Settings"
              >
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
              </button>
              <button
                onClick={props.onBack}
                class="w-12 h-12 rounded-full flex items-center justify-center text-theme-glaucous hover:text-theme-secondary hover:bg-theme-border-sub transition-all duration-200 cursor-pointer"
                title="Repositories"
              >
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
              </button>
            </nav>
          </div>

          <button
            onClick={props.onLogout}
            class="w-12 h-12 rounded-full flex items-center justify-center text-theme-glaucous hover:text-theme-accent hover:bg-theme-border-sub transition-all duration-200 cursor-pointer"
            title="Sign Out"
          >
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>
          </button>
        </div>
      </aside>

      <div class="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 lg:hidden w-[90%] max-w-sm">
        <div class="border border-theme-border rounded-full py-2.5 px-6 flex justify-around items-center bg-theme-card/95 backdrop-blur shadow-xl transition-colors duration-200">
          <button
            onClick={() => setActiveTab('leaderboard')}
            class={`p-3 rounded-full transition-all duration-200 cursor-pointer ${activeTab() === 'leaderboard' ? 'bg-theme-accent text-[#070A13]' : 'text-theme-glaucous'}`}
          >
            <svg class="w-5 h-5" viewBox="0 0 16 16" fill="currentColor">
              <path d="M2.5.5A.5.5 0 0 1 3 0h10a.5.5 0 0 1 .5.5q0 .807-.034 1.536a3 3 0 1 1-1.133 5.89c-.79 1.865-1.878 2.777-2.833 3.011v2.173l1.425.356c.194.048.377.135.537.255L13.3 15.1a.5.5 0 0 1-.3.9H3a.5.5 0 0 1-.3-.9l1.838-1.379c.16-.12.343-.207.537-.255L6.5 13.11v-2.173c-.955-.234-2.043-1.146-2.833-3.012a3 3 0 1 1-1.132-5.89A33 33 0 0 1 2.5.5m.099 2.54a2 2 0 0 0 .72 3.935c-.333-1.05-.588-2.346-.72-3.935m10.083 3.935a2 2 0 0 0 .72-3.935c-.133 1.59-.388 2.885-.72 3.935"/>
            </svg>
          </button>
          <button
            onClick={() => setActiveTab('analytics')}
            class={`p-3 rounded-full transition-all duration-200 cursor-pointer ${activeTab() === 'analytics' ? 'bg-theme-accent text-[#070A13]' : 'text-theme-glaucous'}`}
          >
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            class={`p-3 rounded-full transition-all duration-200 cursor-pointer ${activeTab() === 'settings' ? 'bg-theme-accent text-[#070A13]' : 'text-theme-glaucous'}`}
          >
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          </button>
          <button
            onClick={props.onBack}
            class="p-3 rounded-full text-theme-glaucous hover:text-theme-secondary transition-all cursor-pointer"
          >
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
          </button>
          <button
            onClick={props.onLogout}
            class="p-3 rounded-full text-theme-glaucous hover:text-theme-accent transition-all cursor-pointer"
          >
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>
          </button>
        </div>
      </div>

      <div class="flex-1 flex flex-col min-w-0">
        <header class="px-4 sm:px-6 pt-4 sm:pt-6 sticky top-0 z-40">
          <div class="border border-theme-border rounded-full h-16 px-4 sm:px-8 flex justify-between items-center bg-theme-card transition-colors duration-200">
            <div class="min-w-0 pr-2">
              <h1 class="font-montserrat text-xs sm:text-base font-extrabold tracking-widest uppercase truncate text-theme-primary">
                {props.selectedRepo}
              </h1>
              <p class="text-[8px] sm:text-[9px] text-theme-secondary font-molengo uppercase tracking-wider mt-0.5 leading-none">Contributor <span class="italic font-bold">RPG</span> Progression</p>
            </div>

            <div class="flex items-center gap-2 sm:gap-4 shrink-0">
              <div class="relative hidden lg:block w-48">
                <span class="absolute left-4 top-1/2 -translate-y-1/2 text-theme-glaucous flex items-center justify-center">
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                </span>
                <input
                  type="text"
                  placeholder="Search..."
                  value={searchQuery()}
                  onInput={(e) => setSearchQuery(e.currentTarget.value)}
                  class="w-full pl-9 pr-4 py-1.5 bg-theme-bg border border-theme-border rounded-full text-xs text-theme-primary placeholder-theme-glaucous/50 focus:outline-none focus:ring-0 focus:shadow-none focus:border-theme-accent transition-[border-color] duration-150"
                />
              </div>
              
              <button
                onClick={props.onToggleTheme}
                class="p-2 text-theme-glaucous hover:text-theme-accent transition-colors duration-150 rounded-full hover:bg-theme-border-sub flex items-center justify-center cursor-pointer"
                title="Toggle Theme"
              >
                {props.theme === 'dark' ? (
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
                ) : (
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
                )}
              </button>

              <div class="relative">
                <button
                  onClick={() => setShowNotifications(!showNotifications())}
                  class="relative p-2 text-theme-glaucous hover:text-theme-accent transition-colors rounded-full hover:bg-theme-border-sub cursor-pointer"
                >
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                  <span class="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-theme-accent"></span>
                </button>
                <Show when={showNotifications()}>
                  <div class="absolute right-0 mt-2 w-72 bg-theme-card border border-theme-border rounded-2xl p-4 shadow-xl z-50 text-xs">
                    <div class="font-montserrat font-bold uppercase tracking-wider mb-3 text-theme-primary">Notifications</div>
                    <div class="flex flex-col gap-2 max-h-64 overflow-y-auto pr-1">
                      <For
                        each={getNotifications()}
                        fallback={
                          <p class="text-theme-secondary text-[10px] italic py-2 text-center">No new notifications</p>
                        }
                      >
                        {(notif) => (
                          <div class="p-2.5 bg-theme-bg rounded-lg border border-theme-border/30 flex flex-col gap-0.5 text-left">
                            <div class="flex justify-between items-center">
                              <p class="text-theme-primary font-bold text-[11px] truncate flex-1 pr-1">{notif.title}</p>
                              <span class={`text-[8px] font-bold uppercase px-1.5 py-0.5 rounded-full shrink-0 ${
                                notif.type === 'milestone'
                                  ? 'bg-[#00ffcc]/10 text-[#00ffcc] border border-[#00ffcc]/20'
                                  : notif.type === 'streak'
                                  ? 'bg-theme-accent/10 text-theme-accent border border-theme-accent/20'
                                  : 'bg-theme-secondary/10 text-theme-secondary border border-theme-secondary/20'
                              }`}>
                                {notif.type}
                              </span>
                            </div>
                            <p class="text-theme-secondary text-[10px] leading-relaxed mt-0.5 break-words">{notif.description}</p>
                          </div>
                        )}
                      </For>
                    </div>
                  </div>
                </Show>
              </div>

              <div class="relative flex items-center pl-2 border-l border-theme-border/20">
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowProfileMenu(!showProfileMenu())
                  }}
                  class="flex items-center gap-2 sm:gap-3 text-left hover:bg-theme-border-sub/60 py-1.5 px-3 rounded-full border border-transparent hover:border-theme-border/40 transition-all cursor-pointer"
                >
                  <div class="hidden sm:block">
                    <div class="font-montserrat text-xs font-bold text-theme-primary leading-none">{getDisplayTitle()}</div>
                    <div class="text-[8px] text-theme-secondary font-molengo uppercase tracking-widest mt-1">Level {getActiveUser().level} {getDisplaySubclass()}</div>
                  </div>
                  <img
                    src={props.user.avatar_url}
                    alt={props.user.login}
                    class="w-8 h-8 rounded-full border border-theme-border/40 shrink-0"
                  />
                </button>

                <Show when={showProfileMenu()}>
                  <div class="absolute right-0 top-full mt-2.5 w-44 rounded-2xl bg-theme-card border border-theme-border shadow-2xl z-50 py-1.5 overflow-hidden">
                    <div class="px-4 py-2 border-b border-theme-border/20 text-left">
                      <p class="font-montserrat text-xs font-bold text-theme-primary truncate">@{props.user.login}</p>
                      <p class="text-[9px] text-theme-secondary font-molengo uppercase tracking-wider mt-0.5">{getDisplaySubclass()}</p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setShowProfileMenu(false)
                        props.onOpenUserSettings()
                      }}
                      class="w-full text-left px-4 py-2.5 text-xs font-montserrat font-bold text-theme-secondary hover:text-theme-primary hover:bg-theme-border-sub transition-colors cursor-pointer flex items-center gap-2"
                    >
                      <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                      Settings
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setShowProfileMenu(false)
                        props.onLogout()
                      }}
                      class="w-full text-left px-4 py-2.5 text-xs font-montserrat font-bold text-red-400 hover:text-red-500 hover:bg-theme-border-sub transition-colors cursor-pointer border-t border-theme-border/20 flex items-center gap-2"
                    >
                      <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>
                      Sign Out
                    </button>
                  </div>
                </Show>
              </div>
            </div>
          </div>
        </header>

        <Show
          when={!loading()}
          fallback={
            <div class="flex-1 flex flex-col items-center justify-center py-24">
<svg class="animate-spin w-8 h-8 text-theme-accent mb-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><circle cx="12" cy="12" r="10" stroke-opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" stroke-linecap="round"/></svg>
              <p class="text-theme-secondary font-molengo italic">Parsing active analytics...</p>
            </div>
          }
        >
          <Switch>
            <Match when={activeTab() === 'leaderboard'}>
              <div class="flex-1 overflow-y-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div class="lg:col-span-2 flex flex-col gap-6">
                  <div class="bg-theme-card border border-theme-border rounded-3xl p-5 sm:p-8 transition-colors duration-200">
                    <h2 class="font-montserrat text-base sm:text-lg font-extrabold tracking-widest uppercase mb-6 text-theme-primary">RPG Rankings</h2>
                    
                    <div class="flex flex-col gap-3">
                      <For
                        each={filteredContributors()}
                        fallback={
                          <div class="py-8 text-center border border-dashed border-theme-border rounded-3xl bg-theme-bg">
                            <svg class="w-8 h-8 text-theme-glaucous mb-2 mx-auto" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                            <p class="text-theme-secondary font-molengo text-xs italic">No contributors yet - onboard a repository to start tracking</p>
                          </div>
                        }
                      >
                        {(contributor, index) => (
                          <div class="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-theme-bg border border-theme-border/40 rounded-3xl sm:rounded-full hover:border-theme-accent transition-all duration-200 gap-3">
                            <div class="flex items-center gap-3 min-w-0">
                              <div class={`w-7 h-7 rounded-full border flex items-center justify-center font-montserrat font-bold text-xs shrink-0 ${getRankColor(index())}`}>
                                {index() + 1}
                              </div>
                              
                              <div class="w-8 h-8 rounded-full bg-theme-border-sub border border-theme-border/30 flex items-center justify-center text-theme-secondary text-xs uppercase font-bold shrink-0">
                                {contributor.username.substring(0, 2)}
                              </div>

                              <div class="min-w-0">
                                <p class="font-montserrat font-bold text-xs text-theme-primary truncate">@{contributor.username}</p>
                                <p class="text-[9px] text-theme-secondary font-molengo uppercase tracking-wider mt-0.5">{contributor.subclass}</p>
                              </div>
                            </div>

                            <div class="flex items-center justify-between sm:justify-end gap-6 shrink-0 border-t sm:border-t-0 border-theme-border/10 pt-2 sm:pt-0">
                              <div class="text-left sm:text-right">
                                <span class="text-[8px] text-theme-secondary font-molengo uppercase tracking-wider">Level</span>
                                <div class="font-montserrat font-bold text-theme-secondary text-xs sm:text-sm">{contributor.level}</div>
                              </div>

                              <div class="text-left sm:text-right min-w-[70px]">
                                <span class="text-[8px] text-theme-secondary font-molengo uppercase tracking-wider">Experience</span>
                                <div class="font-montserrat font-bold text-theme-accent text-xs sm:text-sm">{contributor.xp} XP</div>
                              </div>
                            </div>
                          </div>
                        )}
                      </For>
                    </div>
                  </div>

                  <div class="bg-theme-card border border-theme-border rounded-3xl p-5 sm:p-8 transition-colors duration-200">
                    <div class="flex justify-between items-center mb-6">
                      <h2 class="font-montserrat text-base sm:text-lg font-extrabold tracking-widest uppercase text-theme-primary">Recent Feeds</h2>
                      <button
                        onClick={handleSort}
                        class="flex items-center gap-1.5 text-[9px] text-theme-secondary border border-theme-border/60 px-3 py-1.5 rounded-full hover:bg-theme-border-sub transition-all uppercase tracking-widest font-bold cursor-pointer"
                      >
                        <span>Sort ({sortOrder()})</span>
                        <svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m6 9 6 6 6-6"/></svg>
                      </button>
                    </div>

                    <div class="flex flex-col gap-3">
                      <For
                        each={paginatedEvents()}
                        fallback={
                          <div class="py-8 text-center border border-dashed border-theme-border rounded-3xl bg-theme-bg">
                            <svg class="w-8 h-8 text-theme-glaucous mb-2 mx-auto" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                            <p class="text-theme-secondary font-molengo text-xs italic">No activity feeds detected</p>
                          </div>
                        }
                      >
                        {(event) => (
                          <div class="flex items-center justify-between p-4 bg-theme-bg border border-theme-border/40 rounded-3xl sm:rounded-full hover:border-theme-accent transition-all duration-200">
                            <div class="flex items-center gap-3 min-w-0">
                              <div class="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-theme-border-sub text-theme-glaucous">
                                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/><path d="M12 8v10"/></svg>
                              </div>
                              <div class="min-w-0">
                                <p class="font-hind text-xs font-semibold text-theme-primary truncate">{event.title}</p>
                                <p class="text-[9px] text-theme-secondary font-molengo uppercase tracking-wider mt-0.5">@{event.contributor}</p>
                              </div>
                            </div>

                            <div class="flex items-center gap-3 shrink-0">
                              <span class="text-[10px] text-theme-secondary font-hind hidden sm:inline">{event.time}</span>
                            </div>
                          </div>
                        )}
                      </For>
                    </div>

                    <Show when={events().length > itemsPerPage}>
                      <div class="flex justify-between items-center mt-6 pt-4 border-t border-theme-border/20">
                        <button
                          disabled={currentPage() === 1}
                          onClick={() => setCurrentPage(currentPage() - 1)}
                          class="px-4 py-2 bg-theme-bg border border-theme-border rounded-full text-[10px] font-bold tracking-wider uppercase text-theme-primary disabled:opacity-50 disabled:cursor-not-allowed hover:bg-theme-border-sub transition cursor-pointer"
                        >
                          Prev
                        </button>
                        <span class="text-[10px] text-theme-secondary font-montserrat uppercase tracking-wider">
                          Page {currentPage()} of {Math.ceil(events().length / itemsPerPage)}
                        </span>
                        <button
                          disabled={currentPage() >= Math.ceil(events().length / itemsPerPage)}
                          onClick={() => setCurrentPage(currentPage() + 1)}
                          class="px-4 py-2 bg-theme-bg border border-theme-border rounded-full text-[10px] font-bold tracking-wider uppercase text-theme-primary disabled:opacity-50 disabled:cursor-not-allowed hover:bg-theme-border-sub transition cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    </Show>
                  </div>
                </div>

                <div class="flex flex-col gap-6">
                  <div class="bg-theme-card border border-theme-border rounded-3xl p-6 transition-colors duration-200">
                    <h2 class="font-montserrat text-sm font-extrabold tracking-widest uppercase mb-4 text-theme-primary">Repository Activity</h2>
                    
                    <div class="flex flex-col gap-3">
                      <div class="bg-theme-bg border border-theme-border/40 rounded-3xl p-4 flex flex-col justify-between">
                        <span class="text-[9px] text-theme-secondary font-molengo uppercase tracking-wider">Cumulative Experience</span>
                        <div class="font-montserrat text-2xl font-extrabold text-theme-primary mt-2">
                          {totalRepoXp()}
                        </div>
                      </div>

                      <div class="bg-theme-bg border border-theme-border/40 rounded-3xl p-4 flex flex-col justify-between">
                        <span class="text-[9px] text-theme-secondary font-molengo uppercase tracking-wider">Active Developers</span>
                        <div class="font-montserrat text-2xl font-extrabold text-theme-secondary mt-2">
                          {contributors().length}
                        </div>
                      </div>

                      <div class="bg-theme-bg border border-theme-border/40 rounded-3xl p-4 flex flex-col justify-between">
                        <span class="text-[9px] text-theme-secondary font-molengo uppercase tracking-wider">Weekly Pace</span>
                        <div class="font-montserrat text-2xl font-extrabold text-theme-accent mt-2 uppercase tracking-wide">
                          {getWeeklyPace()}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="bg-theme-card border border-theme-border rounded-3xl p-6 flex-1 transition-colors duration-200 flex flex-col justify-between">
                    <div>
                      <h2 class="font-montserrat text-sm font-extrabold tracking-widest uppercase mb-1 text-theme-primary">Repository Level</h2>
                      <p class="text-[9px] text-theme-secondary font-molengo uppercase tracking-widest mb-6">Guild Rank & Milestones</p>

                      <div class="flex items-center gap-4 mb-6">
                        <div class="w-16 h-16 rounded-full border-2 border-theme-accent flex flex-col items-center justify-center bg-theme-bg shrink-0">
                          <span class="text-[8px] font-molengo uppercase tracking-widest text-theme-secondary leading-none">Level</span>
                          <span class="font-montserrat text-xl font-extrabold text-theme-primary mt-1">{repoLevel()}</span>
                        </div>
                        <div>
                          <div class="font-montserrat font-bold text-sm text-theme-primary">{getRepoRank(repoLevel())}</div>
                          <div class="text-[10px] text-theme-secondary mt-1 font-hind">
                            {totalRepoXp()} / {getNextLevelXp(repoLevel())} total XP
                          </div>
                        </div>
                      </div>

                      <div class="w-full bg-theme-bg/60 border border-theme-border/30 rounded-full h-2 overflow-hidden mb-6">
                        <div
                          class="bg-theme-accent h-full transition-all duration-500 rounded-full"
                          style={{ width: `${getLevelProgressPercent()}%` }}
                        ></div>
                      </div>

                      <div class="flex flex-col gap-4">
                        <div class={`flex items-center gap-3 text-xs ${repoLevel() >= 5 ? 'text-theme-primary' : 'text-theme-secondary/60'}`}>
                          <span class={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 text-[10px] ${repoLevel() >= 5 ? 'border-theme-accent bg-theme-accent text-[#070A13]' : 'border-theme-border/50'}`}>
                            {repoLevel() >= 5 ? '✓' : '5'}
                          </span>
                          <span>Beta Tier: Advanced analytics unlocked</span>
                        </div>
                        <div class={`flex items-center gap-3 text-xs ${repoLevel() >= 10 ? 'text-theme-primary' : 'text-theme-secondary/60'}`}>
                          <span class={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 text-[10px] ${repoLevel() >= 10 ? 'border-theme-accent bg-theme-accent text-[#070A13]' : 'border-theme-border/50'}`}>
                            {repoLevel() >= 10 ? '✓' : '10'}
                          </span>
                          <span>Production Tier: Custom contributor badges</span>
                        </div>
                        <div class={`flex items-center gap-3 text-xs ${repoLevel() >= 15 ? 'text-theme-primary' : 'text-theme-secondary/60'}`}>
                          <span class={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 text-[10px] ${repoLevel() >= 15 ? 'border-theme-accent bg-theme-accent text-[#070A13]' : 'border-theme-border/50'}`}>
                            {repoLevel() >= 15 ? '✓' : '15'}
                          </span>
                          <span>Enterprise Tier: Custom team titles</span>
                        </div>
                        <div class={`flex items-center gap-3 text-xs ${repoLevel() >= 20 ? 'text-theme-primary' : 'text-theme-secondary/60'}`}>
                          <span class={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 text-[10px] ${repoLevel() >= 20 ? 'border-theme-accent bg-theme-accent text-[#070A13]' : 'border-theme-border/50'}`}>
                            {repoLevel() >= 20 ? '✓' : '20'}
                          </span>
                          <span>Elite Tier: Hall of Fame status</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Match>
            <Match when={activeTab() === 'analytics'}>
              <div class="flex-1 overflow-y-auto px-4 sm:px-6 py-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div class="flex flex-col gap-6">
                  <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-8 transition-colors duration-200">
                    <h2 class="font-montserrat text-sm font-extrabold tracking-widest uppercase mb-1 text-theme-primary">Team XP Balance</h2>
                    <p class="text-[9px] text-theme-secondary font-molengo uppercase tracking-widest mb-6">Experience Point Distribution</p>
                    <div class="flex flex-col gap-4">
                      <For
                        each={getXpDistribution()}
                        fallback={
                          <div class="py-6 text-center border border-dashed border-theme-border rounded-2xl bg-theme-bg">
                            <p class="text-theme-secondary font-molengo text-xs italic">No XP distributed yet</p>
                          </div>
                        }
                      >
                        {(dist) => (
                          <div class="flex flex-col">
                            <div class="flex justify-between items-center text-xs font-semibold">
                              <span class="text-theme-primary">@{dist.username}</span>
                              <span class="text-theme-accent">{dist.xp} XP ({dist.percent}%)</span>
                            </div>
                            <div class="w-full bg-theme-bg/60 border border-theme-border/30 rounded-full h-1.5 overflow-hidden mt-1.5">
                              <div
                                class="bg-theme-accent h-full rounded-full transition-all duration-300"
                                style={{ width: `${dist.percent}%` }}
                              ></div>
                            </div>
                          </div>
                        )}
                      </For>
                    </div>
                  </div>

                  <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-8 transition-colors duration-200">
                    <h2 class="font-montserrat text-sm font-extrabold tracking-widest uppercase mb-1 text-theme-primary">Activity Cadence</h2>
                    <p class="text-[9px] text-theme-secondary font-molengo uppercase tracking-widest mb-6">Commit Distribution by Day</p>
                    <div class="flex flex-col gap-3.5">
                      <For each={getCommitDaysDistribution()}>
                        {(item) => (
                          <div class="flex items-center gap-3">
                            <span class="text-[10px] font-bold text-theme-secondary w-16 uppercase tracking-wider shrink-0">{item.day.substring(0, 3)}</span>
                            <div class="flex-1 bg-theme-bg/60 border border-theme-border/30 rounded-full h-2 overflow-hidden">
                              <div
                                class="bg-theme-secondary h-full rounded-full transition-all duration-300"
                                style={{ width: `${item.percent}%` }}
                              ></div>
                            </div>
                            <span class="text-[10px] font-bold text-theme-primary w-6 text-right shrink-0">{item.count}</span>
                          </div>
                        )}
                      </For>
                    </div>
                  </div>
                </div>

                <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-8 transition-colors duration-200 flex flex-col justify-between">
                  <div>
                    <h2 class="font-montserrat text-base sm:text-lg font-extrabold tracking-widest uppercase mb-6 text-theme-primary">Subclass Composition</h2>
                    
                    <Show
                      when={getSubclassComposition().total > 0}
                      fallback={
                        <div class="py-12 text-center border border-dashed border-theme-border rounded-2xl bg-theme-bg">
                          <p class="text-theme-secondary font-molengo text-xs italic">No contributors tracked yet.</p>
                        </div>
                      }
                    >
                      <div class="h-4 w-full bg-theme-bg/60 border border-theme-border/30 rounded-full overflow-hidden flex mb-6">
                        <Show when={getSubclassComposition().backend > 0}>
                          <div
                            class="h-full bg-[#00ffcc] transition-all duration-300 hover:opacity-80 cursor-help"
                            style={{ width: `${getSubclassComposition().backend}%` }}
                            title={`Backend/Systems: ${getSubclassComposition().backend}%`}
                          ></div>
                        </Show>
                        <Show when={getSubclassComposition().frontend > 0}>
                          <div
                            class="h-full bg-[#ff007f] transition-all duration-300 hover:opacity-80 cursor-help"
                            style={{ width: `${getSubclassComposition().frontend}%` }}
                            title={`Frontend/Artisan: ${getSubclassComposition().frontend}%`}
                          ></div>
                        </Show>
                        <Show when={getSubclassComposition().devops > 0}>
                          <div
                            class="h-full bg-[#9b59b6] transition-all duration-300 hover:opacity-80 cursor-help"
                            style={{ width: `${getSubclassComposition().devops}%` }}
                            title={`DevOps/Infra: ${getSubclassComposition().devops}%`}
                          ></div>
                        </Show>
                        <Show when={getSubclassComposition().other > 0}>
                          <div
                            class="h-full bg-[#007ec6] transition-all duration-300 hover:opacity-80 cursor-help"
                            style={{ width: `${getSubclassComposition().other}%` }}
                            title={`Other: ${getSubclassComposition().other}%`}
                          ></div>
                        </Show>
                      </div>

                      <div class="flex flex-col gap-3.5">
                        <div class="flex items-center justify-between">
                          <div class="flex items-center gap-2">
                            <span class="w-2.5 h-2.5 rounded-full bg-[#00ffcc] shrink-0"></span>
                            <span class="text-xs font-semibold text-theme-primary">Backend / Systems</span>
                          </div>
                          <span class="text-xs font-bold text-theme-secondary">{getSubclassComposition().backend}%</span>
                        </div>
                        <div class="flex items-center justify-between">
                          <div class="flex items-center gap-2">
                            <span class="w-2.5 h-2.5 rounded-full bg-[#ff007f] shrink-0"></span>
                            <span class="text-xs font-semibold text-theme-primary">Frontend / Artisan</span>
                          </div>
                          <span class="text-xs font-bold text-theme-secondary">{getSubclassComposition().frontend}%</span>
                        </div>
                        <div class="flex items-center justify-between">
                          <div class="flex items-center gap-2">
                            <span class="w-2.5 h-2.5 rounded-full bg-[#9b59b6] shrink-0"></span>
                            <span class="text-xs font-semibold text-theme-primary">DevOps / Infra</span>
                          </div>
                          <span class="text-xs font-bold text-theme-secondary">{getSubclassComposition().devops}%</span>
                        </div>
                        <div class="flex items-center justify-between">
                          <div class="flex items-center gap-2">
                            <span class="w-2.5 h-2.5 rounded-full bg-[#007ec6] shrink-0"></span>
                            <span class="text-xs font-semibold text-theme-primary">Others</span>
                          </div>
                          <span class="text-xs font-bold text-theme-secondary">{getSubclassComposition().other}%</span>
                        </div>
                      </div>
                    </Show>
                  </div>
                </div>

                <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-8 transition-colors duration-200">
                  <h2 class="font-montserrat text-base sm:text-lg font-extrabold tracking-widest uppercase mb-6 text-theme-primary">Your Status</h2>
                  <div class="flex flex-col gap-4">
                    <div class="p-4 bg-theme-bg border border-theme-border/40 rounded-2xl">
                      <span class="text-[9px] text-theme-secondary font-molengo uppercase tracking-wider">Active Role</span>
                      <div class="font-montserrat text-lg font-bold text-theme-primary mt-1">
                        {getActiveUser().subclass}
                      </div>
                    </div>
                    <div class="p-4 bg-theme-bg border border-theme-border/40 rounded-2xl">
                      <span class="text-[9px] text-theme-secondary font-molengo uppercase tracking-wider">Level Progression</span>
                      <div class="font-montserrat text-lg font-bold text-theme-accent mt-1">
                        Level {getActiveUser().level} ({getActiveUser().xp} XP total)
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Match>
            <Match when={activeTab() === 'settings'}>
              <div class="flex-1 overflow-y-auto px-4 sm:px-6 py-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div class="flex flex-col gap-6">
                  <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-8 transition-colors duration-200 flex flex-col gap-6">
                    <div>
                      <h2 class="font-montserrat text-base sm:text-lg font-extrabold tracking-widest uppercase mb-2 text-theme-primary">Repository Integration</h2>
                      <p class="text-xs text-theme-secondary font-hind">Configure app integrations and view repository access settings.</p>
                    </div>
                    
                    <div class="flex flex-col gap-4">
                      <div class="p-4 bg-theme-bg border border-theme-border/40 rounded-2xl">
                        <span class="text-[9px] text-theme-secondary font-molengo uppercase tracking-wider">GitHub App Mode</span>
                        <div class="flex items-center gap-2 mt-1.5">
                          <span class="w-2.5 h-2.5 rounded-full bg-theme-accent"></span>
                          <span class="font-montserrat text-xs font-bold text-theme-primary">Active Hook Integration</span>
                        </div>
                      </div>

                      <a
                        href="https://github.com/settings/installations"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="flex items-center justify-between p-4 bg-theme-bg border border-theme-border/40 hover:border-theme-accent/60 rounded-2xl group transition-all duration-200"
                      >
                        <div class="flex flex-col">
                          <span class="text-[9px] text-theme-secondary font-molengo uppercase tracking-wider">GitHub Settings</span>
                          <span class="font-montserrat text-xs font-bold text-theme-primary mt-1">Configure App Access</span>
                        </div>
                        <svg class="w-4 h-4 text-theme-secondary group-hover:text-theme-accent transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/></svg>
                      </a>
                    </div>
                  </div>

                  <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-8 transition-colors duration-200 flex flex-col gap-6">
                    <div>
                      <h2 class="font-montserrat text-base sm:text-lg font-extrabold tracking-widest uppercase mb-2 text-theme-primary">XP Cheat Sheet</h2>
                      <p class="text-xs text-theme-secondary font-hind">Awarded experience points across active repository contributions.</p>
                    </div>
                    
                    <div class="flex flex-col gap-4">
                      <div>
                        <h3 class="text-[10px] font-bold text-theme-secondary uppercase tracking-wider mb-2.5">Base Actions</h3>
                        <div class="grid grid-cols-2 gap-2.5">
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">PR Merge</span>
                            <span class="text-[11px] font-bold text-theme-accent font-montserrat">+50 XP</span>
                          </div>
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">Publish Release</span>
                            <span class="text-[11px] font-bold text-theme-accent font-montserrat">+100 XP</span>
                          </div>
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">Close Issue</span>
                            <span class="text-[11px] font-bold text-theme-accent font-montserrat">+30 XP</span>
                          </div>
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">Approved Review</span>
                            <span class="text-[11px] font-bold text-theme-accent font-montserrat">+25 XP</span>
                          </div>
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">Wiki Update</span>
                            <span class="text-[11px] font-bold text-theme-accent font-montserrat">+20 XP</span>
                          </div>
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">Direct Commit</span>
                            <span class="text-[11px] font-bold text-theme-accent font-montserrat">+10 XP</span>
                          </div>
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">Open PR / Issue</span>
                            <span class="text-[11px] font-bold text-theme-accent font-montserrat">+10 XP</span>
                          </div>
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">Review / Comment</span>
                            <span class="text-[11px] font-bold text-theme-accent font-montserrat">+5 XP</span>
                          </div>
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">Resolve Conflict</span>
                            <span class="text-[11px] font-bold text-theme-accent font-montserrat">+15 XP</span>
                          </div>
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">Issue Comment</span>
                            <span class="text-[11px] font-bold text-theme-accent font-montserrat">+2 XP</span>
                          </div>
                        </div>
                      </div>

                      <div class="mt-2">
                        <h3 class="text-[10px] font-bold text-theme-secondary uppercase tracking-wider mb-2.5">Special Bonuses</h3>
                        <div class="grid grid-cols-2 gap-2.5">
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">Colossal Contribution</span>
                            <span class="text-[11px] font-bold text-theme-secondary font-montserrat">+40 XP</span>
                          </div>
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">Refactoring Wizard</span>
                            <span class="text-[11px] font-bold text-theme-secondary font-montserrat">+25 XP</span>
                          </div>
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">Heavy Lifter</span>
                            <span class="text-[11px] font-bold text-theme-secondary font-montserrat">+20 XP</span>
                          </div>
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">Clean Slate</span>
                            <span class="text-[11px] font-bold text-theme-secondary font-montserrat">+20 XP</span>
                          </div>
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">Architect</span>
                            <span class="text-[11px] font-bold text-theme-secondary font-montserrat">+15 XP</span>
                          </div>
                          <div class="p-2.5 bg-theme-bg border border-theme-border/30 rounded-xl flex justify-between items-center">
                            <span class="text-[11px] text-theme-primary font-hind">Doc Evangelist</span>
                            <span class="text-[11px] font-bold text-theme-secondary font-montserrat">+15 XP</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-8 transition-colors duration-200 flex flex-col justify-between">
                  <div>
                    <h2 class="font-montserrat text-base sm:text-lg font-extrabold tracking-widest uppercase mb-4 text-theme-primary">Workflow Configuration</h2>
                    <p class="text-xs text-theme-secondary font-hind mb-4">You can copy the `.github/workflows/repogee.yml` reference workflow below.</p>
                    <pre class="bg-theme-bg border border-theme-border/40 p-4 rounded-2xl text-[10px] text-theme-primary font-mono overflow-x-auto leading-relaxed select-all">
{`name: Repogee Leaderboard

on:
  pull_request:
    types: [opened, closed]
  issues:
    types: [opened, closed]
  issue_comment:
    types: [created]
  push:
    branches: [main]

permissions:
  contents: write

jobs:
  gamify:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout Code
        uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - name: Run Repogee Leaderboard
        uses: kbtale/repogee@main`}
                    </pre>
                  </div>
                </div>
              </div>
            </Match>
          </Switch>
        </Show>
      </div>
    </div>
  )
}
