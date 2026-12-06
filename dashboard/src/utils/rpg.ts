import type { Contributor } from '../types'

export interface LevelProgress {
  level: number
  currentFloor: number
  nextThreshold: number
  xpIntoLevel: number
  xpNeededForNext: number
  percent: number
}

export interface RpgFeat {
  id: string
  title: string
  detail: string
  tier: 'gold' | 'accent' | 'neutral'
}

export interface ClassComposition {
  backend: number
  frontend: number
  devops: number
  data: number
  other: number
  total: number
}

export function calculateLevel(xp: number): number {
  if (xp <= 0) return 0
  return Math.floor(Math.sqrt(xp) * 0.25)
}

export function xpForLevel(level: number): number {
  if (level <= 0) return 0
  return Math.ceil((level / 0.25) ** 2)
}

export function getLevelProgress(xp: number): LevelProgress {
  const safeXp = Math.max(0, Math.floor(xp))
  const level = calculateLevel(safeXp)
  const currentFloor = xpForLevel(level)
  const nextThreshold = xpForLevel(level + 1)
  const span = Math.max(1, nextThreshold - currentFloor)
  const xpIntoLevel = Math.max(0, safeXp - currentFloor)
  const percent = Math.min(100, Math.max(0, Math.round((xpIntoLevel / span) * 100)))
  return {
    level,
    currentFloor,
    nextThreshold,
    xpIntoLevel,
    xpNeededForNext: Math.max(0, nextThreshold - safeXp),
    percent,
  }
}

export function getRepoGuildStats(totalXp: number) {
  const safeXp = Math.max(0, Math.floor(totalXp))
  const level = Math.floor(Math.sqrt(safeXp) * 0.2)
  const currentFloor = Math.ceil((level / 0.2) ** 2)
  const nextThreshold = Math.ceil(((level + 1) / 0.2) ** 2)
  const span = Math.max(1, nextThreshold - currentFloor)
  const percent = Math.min(100, Math.max(0, Math.round(((safeXp - currentFloor) / span) * 100)))

  let tier = 'Sandbox Tier'
  if (level >= 20) tier = 'Elite Tier'
  else if (level >= 15) tier = 'Enterprise Tier'
  else if (level >= 10) tier = 'Production Tier'
  else if (level >= 5) tier = 'Beta Tier'

  return { level, tier, currentFloor, nextThreshold, percent }
}

export function rankContributors(contributors: Contributor[]): Contributor[] {
  return [...contributors].sort((a, b) => {
    if (b.xp !== a.xp) return b.xp - a.xp
    return a.username.localeCompare(b.username)
  })
}

export function formatXPNumber(xp: number): string {
  if (xp >= 1_000_000) return `${(xp / 1_000_000).toFixed(1)}M`
  if (xp >= 10_000) return `${(xp / 1_000).toFixed(1)}k`
  return xp.toLocaleString()
}

export function validateRepoSlug(input: string): string | null {
  const raw = input.trim()
  if (!raw) return null
  const isGitHubUrl = /^(?:https?:\/\/)?(?:www\.)?github\.com\//i.test(raw)
  const cleaned = raw
    .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, '')
    .split(/[?#]/)[0]
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '')
  const parts = cleaned.split('/')
  if (!isGitHubUrl && parts.length !== 2) return null
  if (parts.length < 2) return null
  const [owner, repo] = parts
  const valid = /^[A-Za-z0-9._-]+$/
  if (!owner || !repo || owner === '.' || owner === '..' || repo === '.' || repo === '..') {
    return null
  }
  if (!valid.test(owner) || !valid.test(repo)) return null
  return `${owner}/${repo}`
}

export function extractScorePathFromConfig(yamlContent: string): string {
  for (const rawLine of yamlContent.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const match = line.match(/^score_path\s*:\s*(.+)$/)
    if (!match) continue
    let value = match[1].trim()
    const hashIdx = value.indexOf(' #')
    if (hashIdx !== -1) value = value.slice(0, hashIdx).trim()
    value = value.replace(/^['"]|['"]$/g, '').trim()
    if (!value || value.startsWith('/') || value.includes('\\')) return 'SCORE.md'
    const segments = value.split('/')
    if (segments.some((seg) => !seg || seg === '.' || seg === '..')) return 'SCORE.md'
    return value
  }
  return 'SCORE.md'
}

export function getClassComposition(contributors: Contributor[]): ClassComposition {
  if (contributors.length === 0) {
    return { backend: 0, frontend: 0, devops: 0, data: 0, other: 0, total: 0 }
  }

  let backend = 0
  let frontend = 0
  let devops = 0
  let data = 0
  let other = 0

  for (const c of contributors) {
    const label = `${c.class || ''} ${c.subclass || ''}`.toLowerCase()
    if (
      label.includes('frontend') ||
      label.includes('style sculptor') ||
      label.includes('mobile') ||
      label.includes('3d designer') ||
      label.includes('virtual architect')
    ) {
      frontend += 1
    } else if (
      label.includes('systems') ||
      label.includes('backend') ||
      label.includes('compute') ||
      label.includes('declarative') ||
      label.includes('logic') ||
      label.includes('protocol') ||
      label.includes('fpga')
    ) {
      backend += 1
    } else if (
      label.includes('devops') ||
      label.includes('iac') ||
      label.includes('desktop') ||
      label.includes('red team') ||
      label.includes('blue team') ||
      label.includes('sanitarian')
    ) {
      devops += 1
    } else if (
      label.includes('data') ||
      label.includes('database') ||
      label.includes('nosql') ||
      label.includes('bioinformatician')
    ) {
      data += 1
    } else {
      other += 1
    }
  }

  const total = contributors.length
  return {
    backend: Math.round((backend / total) * 100),
    frontend: Math.round((frontend / total) * 100),
    devops: Math.round((devops / total) * 100),
    data: Math.round((data / total) * 100),
    other: Math.round((other / total) * 100),
    total,
  }
}

export function getStreakStatus(lastActive: string | null): {
  label: string
  multiplier: string
  active: boolean
} {
  if (!lastActive) {
    return { label: 'No recent streak', multiplier: '+0%', active: false }
  }
  const timestamp = Date.parse(lastActive)
  if (Number.isNaN(timestamp)) {
    return { label: 'No recent streak', multiplier: '+0%', active: false }
  }
  const hours = (Date.now() - timestamp) / (1000 * 60 * 60)
  if (hours >= 0 && hours < 24) {
    return { label: 'Daily Streak Active', multiplier: '+15% XP', active: true }
  }
  if (hours >= 24 && hours < 72) {
    return { label: '3-Day Momentum', multiplier: '+10% XP', active: true }
  }
  return { label: 'Streak Cooldown', multiplier: '+0%', active: false }
}

export function deriveFeats(contributor: Contributor, rankIndex: number): RpgFeat[] {
  const feats: RpgFeat[] = []
  if (rankIndex === 0) {
    feats.push({
      id: 'guild-leader',
      title: 'Guild Leader',
      detail: 'Ranked #1 on this repository leaderboard',
      tier: 'gold',
    })
  } else if (rankIndex < 3) {
    feats.push({
      id: 'podium',
      title: 'Top Vanguard',
      detail: 'Placed inside the top 3 repository contributors',
      tier: 'accent',
    })
  }

  if (contributor.level >= 15) {
    feats.push({
      id: 'legend',
      title: 'Seasoned Veteran',
      detail: 'Reached Level 15+ through sustained contributions',
      tier: 'gold',
    })
  } else if (contributor.level >= 5) {
    feats.push({
      id: 'proven',
      title: 'Core Contributor',
      detail: 'Surpassed Level 5 milestone threshold',
      tier: 'accent',
    })
  }

  const streak = getStreakStatus(contributor.last_active)
  if (streak.active) {
    feats.push({
      id: 'streak',
      title: streak.label,
      detail: `Earning ${streak.multiplier} bonus on contributions`,
      tier: 'accent',
    })
  }

  if (contributor.subclass && contributor.subclass !== 'General Developer') {
    feats.push({
      id: 'specialist',
      title: contributor.subclass,
      detail: `Specialized within ${contributor.class}`,
      tier: 'neutral',
    })
  }

  if (feats.length === 0) {
    feats.push({
      id: 'initiate',
      title: 'Guild Initiate',
      detail: 'Started earning XP on this repository',
      tier: 'neutral',
    })
  }

  return feats
}

export function buildBadgeUrl(apiUrl: string, repoFullName: string, username: string): string {
  const base = apiUrl.replace(/\/+$/, '')
  const cleanUser = encodeURIComponent(username.replace(/^@/, ''))
  const [owner, repo] = repoFullName.split('/')
  if (owner && repo) {
    return `${base}/api/badge/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${cleanUser}`
  }
  return `${base}/api/badge/${cleanUser}`
}

export function buildCardUrl(apiUrl: string, repoFullName: string, username: string): string {
  const base = apiUrl.replace(/\/+$/, '')
  const cleanUser = encodeURIComponent(username.replace(/^@/, ''))
  const [owner, repo] = repoFullName.split('/')
  if (owner && repo) {
    return `${base}/api/card/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${cleanUser}`
  }
  return `${base}/api/badge/${cleanUser}`
}

export function buildBadgeMarkdown(
  apiUrl: string,
  repoFullName: string,
  username: string,
  defaultBranch = 'HEAD',
  scorePath = 'SCORE.md',
): string {
  const cleanUser = username.replace(/^@/, '')
  const url = buildBadgeUrl(apiUrl, repoFullName, cleanUser)
  return `[![Repogee ${cleanUser}](${url})](https://github.com/${repoFullName}/blob/${encodeURIComponent(defaultBranch)}/${scorePath})`
}

export function buildCardMarkdown(
  apiUrl: string,
  repoFullName: string,
  username: string,
  defaultBranch = 'HEAD',
  scorePath = 'SCORE.md',
): string {
  const cleanUser = username.replace(/^@/, '')
  const url = buildCardUrl(apiUrl, repoFullName, cleanUser)
  return `[![Repogee Profile Card](${url})](https://github.com/${repoFullName}/blob/${encodeURIComponent(defaultBranch)}/${scorePath})`
}

function cleanMarkdownCell(raw: string): string {
  const linked = raw.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  return linked.replace(/[*_`~]/g, '').trim()
}

function parseNumericCell(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, '')
  return digits ? Number.parseInt(digits, 10) : 0
}

export function parseScoreMarkdown(content: string): Contributor[] {
  const contributors: Contributor[] = []
  let userIdx = 0
  let classIdx = 1
  let levelIdx = 2
  let xpIdx = 3
  let activeIdx = 4

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) continue
    const cells = trimmed
      .slice(1, -1)
      .split('|')
      .map((cell) => cell.trim())
    if (cells.length < 4) continue

    if (cells.every((cell) => /^[-:\s]+$/.test(cell))) {
      continue
    }

    const lowerCells = cells.map((cell) => cleanMarkdownCell(cell).toLowerCase())
    const detectedUser = lowerCells.findIndex(
      (c) => c === 'username' || c === 'user' || c === 'contributor' || c === 'developer',
    )
    if (detectedUser !== -1) {
      userIdx = detectedUser
      const detectedClass = lowerCells.findIndex((c) => c.includes('class') || c.includes('role'))
      const detectedLevel = lowerCells.findIndex((c) => c.includes('level') || c === 'lvl')
      const detectedXp = lowerCells.findIndex((c) => c === 'xp' || c.includes('experience'))
      const detectedActive = lowerCells.findIndex((c) => c.includes('active') || c.includes('date'))
      if (detectedClass !== -1) classIdx = detectedClass
      if (detectedLevel !== -1) levelIdx = detectedLevel
      if (detectedXp !== -1) xpIdx = detectedXp
      if (detectedActive !== -1) activeIdx = detectedActive
      continue
    }

    const rawUser = cleanMarkdownCell(cells[userIdx] || '')
    const rawClass = cleanMarkdownCell(cells[classIdx] || '')
    const rawLevel = cleanMarkdownCell(cells[levelIdx] || '')
    const rawXp = cleanMarkdownCell(cells[xpIdx] || '')
    const rawActive = cleanMarkdownCell(cells[activeIdx] || 'N/A')

    if (!rawUser || /^[-:]+$/.test(rawUser)) {
      continue
    }

    const username = rawUser.replace(/^@/, '').trim()
    if (!username) continue

    let className = 'Backend Developer'
    let subclass = 'General Developer'

    if (rawClass.includes(':')) {
      const [cls, sub] = rawClass.split(':').map((s) => s.trim())
      if (cls) className = cls
      if (sub) subclass = sub
    } else if (rawClass) {
      className = rawClass
      subclass = rawClass
    }

    const xp = parseNumericCell(rawXp)
    const parsedLevel = parseNumericCell(rawLevel)
    const level = parsedLevel > 0 ? parsedLevel : calculateLevel(xp)
    const last_active = rawActive === 'N/A' || !rawActive ? null : rawActive

    contributors.push({
      username,
      class: className,
      subclass,
      level,
      xp,
      last_active,
    })
  }
  return rankContributors(contributors)
}

export function buildActionWorkflowYaml(defaultBranch?: string): string {
  const branchesLine = defaultBranch ? `[${defaultBranch}]` : '[main, master]'
  return `name: Repogee Leaderboard

on:
  pull_request:
    types: [opened, closed]
  issues:
    types: [opened, closed]
  issue_comment:
    types: [created]
  pull_request_review:
    types: [submitted]
  push:
    branches: ${branchesLine}

permissions:
  contents: write

jobs:
  gamify:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout Code
        uses: actions/checkout@v7
        with:
          fetch-depth: 0

      - name: Run Repogee Leaderboard
        uses: kbtale/repogee@v1`
}

export function buildRepogeeConfigYaml(): string {
  return `mode: app
score_path: SCORE.md
ignore_bots: true
ignore_users:
  - release-bot
level_up_comments: true
xp_multiplier: 1.0
xp:
  merge_pr: 50
  approved_review: 25`
}
