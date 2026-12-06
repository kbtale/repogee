import { describe, expect, it } from 'vitest'
import type { Contributor } from '../types'
import {
  buildActionWorkflowYaml,
  buildBadgeMarkdown,
  buildCardMarkdown,
  calculateLevel,
  deriveFeats,
  extractScorePathFromConfig,
  formatXPNumber,
  getClassComposition,
  getLevelProgress,
  getRepoGuildStats,
  parseScoreMarkdown,
  rankContributors,
  validateRepoSlug,
} from './rpg'

const FIXTURE_CONTRIBUTORS: Contributor[] = [
  {
    username: 'alice',
    class: 'Systems Engineer',
    subclass: 'Rust Vanguard',
    level: 14,
    xp: 3240,
    last_active: new Date().toISOString(),
  },
  {
    username: 'bob',
    class: 'Frontend Artisan',
    subclass: 'TypeScript Sculptor',
    level: 11,
    xp: 2150,
    last_active: null,
  },
  {
    username: 'carol',
    class: 'DevOps Engineer',
    subclass: 'Docker Commander',
    level: 9,
    xp: 1420,
    last_active: null,
  },
  {
    username: 'dave',
    class: 'Data Alchemist',
    subclass: 'Python Sorcerer',
    level: 7,
    xp: 890,
    last_active: null,
  },
  {
    username: 'erin',
    class: 'Database Administrator',
    subclass: 'SQL Archivist',
    level: 5,
    xp: 480,
    last_active: null,
  },
  {
    username: 'frank',
    class: 'Chronicler',
    subclass: 'Markdown Scribe',
    level: 4,
    xp: 310,
    last_active: null,
  },
]

describe('rpg utilities', () => {
  it('matches Rust leveling formula floor(0.25 * sqrt(xp))', () => {
    expect(calculateLevel(0)).toBe(0)
    expect(calculateLevel(15)).toBe(0)
    expect(calculateLevel(16)).toBe(1)
    expect(calculateLevel(400)).toBe(5)
    expect(calculateLevel(1600)).toBe(10)
  })

  it('computes accurate level progress boundaries', () => {
    const prog = getLevelProgress(400)
    expect(prog.level).toBe(5)
    expect(prog.currentFloor).toBe(400)
    expect(prog.nextThreshold).toBe(576)
    expect(prog.xpNeededForNext).toBe(176)
    expect(prog.percent).toBe(0)

    const mid = getLevelProgress(488)
    expect(mid.percent).toBe(50)
  })

  it('handles zero and positive repository guild stats cleanly', () => {
    const empty = getRepoGuildStats(0)
    expect(empty.level).toBe(0)
    expect(empty.tier).toBe('Sandbox Tier')

    const high = getRepoGuildStats(10000)
    expect(high.level).toBe(20)
    expect(high.tier).toBe('Elite Tier')
  })

  it('classifies all 27 developer classes accurately into composition buckets', () => {
    const comp = getClassComposition(FIXTURE_CONTRIBUTORS)
    expect(comp.total).toBe(6)
    expect(comp.backend).toBe(17)
    expect(comp.frontend).toBe(17)
    expect(comp.devops).toBe(17)
    expect(comp.data).toBe(33)
    expect(comp.other).toBe(17)
  })

  it('validates and normalizes public repository slugs safely', () => {
    expect(validateRepoSlug('kbtale/repogee')).toBe('kbtale/repogee')
    expect(validateRepoSlug('https://github.com/kbtale/repogee.git')).toBe('kbtale/repogee')
    expect(validateRepoSlug('github.com/torvalds/linux')).toBe('torvalds/linux')
    expect(validateRepoSlug('https://www.github.com/torvalds/linux/blob/master/SCORE.md')).toBe(
      'torvalds/linux',
    )
    expect(validateRepoSlug('https://github.com/kbtale/repogee?tab=readme-ov-file#top')).toBe(
      'kbtale/repogee',
    )
    expect(validateRepoSlug('  /kbtale/repogee/  ')).toBe('kbtale/repogee')
    expect(validateRepoSlug('../escape/repo')).toBeNull()
    expect(validateRepoSlug('only-owner')).toBeNull()
    expect(validateRepoSlug('owner/bad repo')).toBeNull()
  })

  it('parses SCORE.md tables including Prettier separators, commas, markdown links, and rank columns', () => {
    const md = `# Repogee Leaderboard

| Rank | Username | Class | Level | XP | Last Active |
| :---: | :--- | :---: | ---: | ---: | :--- |
| 1 | [@torvalds](https://github.com/torvalds) | Systems Engineer: C Vanguard | LVL 12 | 2,304 XP | 2026-06-03T23:53:22Z |
| 2 | **@bob** | Frontend Artisan: TypeScript Sculptor | 5 | 400 | N/A |
`
    const parsed = parseScoreMarkdown(md)
    expect(parsed).toHaveLength(2)
    expect(parsed[0].username).toBe('torvalds')
    expect(parsed[0].class).toBe('Systems Engineer')
    expect(parsed[0].subclass).toBe('C Vanguard')
    expect(parsed[0].level).toBe(12)
    expect(parsed[0].xp).toBe(2304)
    expect(parsed[1].username).toBe('bob')
    expect(parsed[1].last_active).toBeNull()
  })

  it('extracts custom score_path safely from .repogee.yml', () => {
    expect(extractScorePathFromConfig('mode: app\nscore_path: docs/SCORE.md\n')).toBe(
      'docs/SCORE.md',
    )
    expect(extractScorePathFromConfig('score_path: "stats/LEADERBOARD.md"')).toBe(
      'stats/LEADERBOARD.md',
    )
    expect(extractScorePathFromConfig('score_path: ../escape.md')).toBe('SCORE.md')
    expect(extractScorePathFromConfig('mode: app')).toBe('SCORE.md')
  })

  it('builds branch-safe badge, profile card, and multi-branch action workflow snippets', () => {
    const badge = buildBadgeMarkdown('https://repogee.com', 'torvalds/linux', 'torvalds')
    expect(badge).toContain('https://repogee.com/api/badge/torvalds/linux/torvalds')
    expect(badge).toContain('/blob/HEAD/SCORE.md')

    const customBadge = buildBadgeMarkdown(
      'https://repogee.com',
      'torvalds/linux',
      'torvalds',
      'master',
      'docs/SCORE.md',
    )
    expect(customBadge).toContain('/blob/master/docs/SCORE.md')

    const card = buildCardMarkdown('https://repogee.com', 'kbtale/repogee', '@alice')
    expect(card).toContain('https://repogee.com/api/card/kbtale/repogee/alice')
    expect(card).toContain('/blob/HEAD/SCORE.md')

    const yaml = buildActionWorkflowYaml()
    expect(yaml).toContain('actions/checkout@v7')
    expect(yaml).toContain('kbtale/repogee@v1')
    expect(yaml).toContain('branches: [main, master]')
  })

  it('ranks contributors and derives RPG feats cleanly', () => {
    const ranked = rankContributors([FIXTURE_CONTRIBUTORS[2], FIXTURE_CONTRIBUTORS[0]])
    expect(ranked[0].username).toBe('alice')
    const feats = deriveFeats(ranked[0], 0)
    expect(feats.some((f) => f.id === 'guild-leader')).toBe(true)
    expect(formatXPNumber(12500)).toBe('12.5k')
  })
})
