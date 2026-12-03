import { describe, expect, it } from 'vitest'
import { DEMO_CONTRIBUTORS } from '../data/demoRepo'
import {
  buildActionWorkflowYaml,
  buildBadgeMarkdown,
  buildCardMarkdown,
  calculateLevel,
  deriveFeats,
  formatXPNumber,
  getClassComposition,
  getLevelProgress,
  getRepoGuildStats,
  parseScoreMarkdown,
  rankContributors,
  validateRepoSlug,
} from './rpg'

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
    const comp = getClassComposition(DEMO_CONTRIBUTORS)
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
    expect(validateRepoSlug('  /kbtale/repogee/  ')).toBe('kbtale/repogee')
    expect(validateRepoSlug('../escape/repo')).toBeNull()
    expect(validateRepoSlug('only-owner')).toBeNull()
    expect(validateRepoSlug('owner/bad repo')).toBeNull()
  })

  it('parses SCORE.md tables including Prettier alignment separator rows', () => {
    const md = `# Repogee Leaderboard

| Username | Class | Level | XP | Last Active |
| :--- | :---: | ---: | ---: | :--- |
| @alice | Systems Engineer: Rust Vanguard | 6 | 600 | 2026-06-03T23:53:22Z |
| @bob | Frontend Artisan: TypeScript Sculptor | 5 | 400 | N/A |
`
    const parsed = parseScoreMarkdown(md)
    expect(parsed).toHaveLength(2)
    expect(parsed[0].username).toBe('alice')
    expect(parsed[0].class).toBe('Systems Engineer')
    expect(parsed[0].subclass).toBe('Rust Vanguard')
    expect(parsed[1].username).toBe('bob')
    expect(parsed[1].last_active).toBeNull()
  })

  it('builds copyable badge, profile card, and pinned action workflow snippets', () => {
    const badge = buildBadgeMarkdown('https://repogee.com', 'kbtale/repogee', 'alice')
    expect(badge).toContain('https://repogee.com/api/badge/kbtale/repogee/alice')

    const card = buildCardMarkdown('https://repogee.com', 'kbtale/repogee', '@alice')
    expect(card).toContain('https://repogee.com/api/card/kbtale/repogee/alice')

    const yaml = buildActionWorkflowYaml()
    expect(yaml).toContain('actions/checkout@v7')
    expect(yaml).toContain('kbtale/repogee@v1')
  })

  it('ranks contributors and derives RPG feats cleanly', () => {
    const ranked = rankContributors([DEMO_CONTRIBUTORS[2], DEMO_CONTRIBUTORS[0]])
    expect(ranked[0].username).toBe('kbtale')
    const feats = deriveFeats(ranked[0], 0)
    expect(feats.some((f) => f.id === 'guild-leader')).toBe(true)
    expect(formatXPNumber(12500)).toBe('12.5k')
  })
})
