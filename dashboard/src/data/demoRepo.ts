import type { ActivityEvent, Contributor } from '../types'

export const DEMO_REPO_NAME = 'kbtale/repogee'

const now = Date.now()
const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000)

export const DEMO_CONTRIBUTORS: Contributor[] = [
  {
    username: 'kbtale',
    class: 'Systems Engineer',
    subclass: 'Rust Vanguard',
    level: 14,
    xp: 3240,
    last_active: hoursAgo(3).toISOString(),
  },
  {
    username: 'aria-ui',
    class: 'Frontend Artisan',
    subclass: 'TypeScript Sculptor',
    level: 11,
    xp: 2150,
    last_active: hoursAgo(11).toISOString(),
  },
  {
    username: 'ops-mira',
    class: 'DevOps Engineer',
    subclass: 'Docker Commander',
    level: 9,
    xp: 1420,
    last_active: hoursAgo(30).toISOString(),
  },
  {
    username: 'lin-data',
    class: 'Data Alchemist',
    subclass: 'Python Sorcerer',
    level: 7,
    xp: 890,
    last_active: hoursAgo(52).toISOString(),
  },
  {
    username: 'devon-sql',
    class: 'Database Administrator',
    subclass: 'SQL Archivist',
    level: 5,
    xp: 480,
    last_active: hoursAgo(96).toISOString(),
  },
  {
    username: 'sam-docs',
    class: 'Chronicler',
    subclass: 'Markdown Scribe',
    level: 4,
    xp: 310,
    last_active: hoursAgo(18).toISOString(),
  },
]

export const DEMO_EVENTS: ActivityEvent[] = [
  {
    id: 'demo-1',
    title: 'feat: add .repogee.yml weights and streak tier precision',
    contributor: 'kbtale',
    time: '3h ago',
    rawDate: hoursAgo(3),
    type: 'push',
  },
  {
    id: 'demo-2',
    title: 'feat: launch interactive RPG character sheets and live badges',
    contributor: 'aria-ui',
    time: '11h ago',
    rawDate: hoursAgo(11),
    type: 'pr_open',
  },
  {
    id: 'demo-3',
    title: 'docs: add 3-click setup guide for GitHub App and Action modes',
    contributor: 'sam-docs',
    time: '18h ago',
    rawDate: hoursAgo(18),
    type: 'push',
  },
  {
    id: 'demo-4',
    title: 'ci: ship prebuilt Linux release binaries for sub-3s action runs',
    contributor: 'ops-mira',
    time: '1d ago',
    rawDate: hoursAgo(30),
    type: 'review',
  },
  {
    id: 'demo-5',
    title: 'perf: optimize activity cadence aggregation and class mapping',
    contributor: 'lin-data',
    time: '2d ago',
    rawDate: hoursAgo(52),
    type: 'push',
  },
  {
    id: 'demo-6',
    title: 'fix: preserve deterministic class rankings across tie counts',
    contributor: 'devon-sql',
    time: '4d ago',
    rawDate: hoursAgo(96),
    type: 'comment',
  },
]
