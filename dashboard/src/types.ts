export interface AuthUser {
  login: string
  avatar_url: string
  name: string | null
}

export interface Repo {
  id: number
  name: string
  full_name: string
  description: string | null
  private: boolean
  onboarded: boolean
  installed: boolean
  contributors_count?: number
}

export interface Contributor {
  username: string
  xp: number
  level: number
  class: string
  subclass: string
  last_active: string | null
}

export interface ActivityEvent {
  id: string
  title: string
  contributor: string
  time: string
  rawDate: Date
  type: 'push' | 'pr_open' | 'review' | 'comment'
}

export type ViewName = 'landing' | 'setup' | 'leaderboard'
export type LeaderboardSourceMode = 'authenticated' | 'public' | 'demo'
export type ThemeMode = 'dark' | 'light'
