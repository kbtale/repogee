import { describe, expect, it } from 'vitest'
import {
  ALL_CLASS_NAMES,
  getClassAccent,
  getClassArchetype,
  getClassSlug,
  SPRITE_PIXELS,
} from './sprites'

describe('pixel-RPG class sprites', () => {
  it('maps every one of the 27 classes to a valid archetype, accent, and pixel list', () => {
    expect(ALL_CLASS_NAMES.length).toBe(27)
    const seenSlugs = new Set<string>()
    for (const cls of ALL_CLASS_NAMES) {
      const archetype = getClassArchetype(cls)
      expect(SPRITE_PIXELS[archetype].length).toBeGreaterThanOrEqual(16)
      expect(getClassAccent(cls)).toMatch(/^#[0-9A-Fa-f]{6}$/)
      const slug = getClassSlug(cls)
      expect(slug.length).toBeGreaterThan(2)
      expect(seenSlugs.has(slug)).toBe(false)
      seenSlugs.add(slug)
    }
  })

  it('falls back cleanly to sentinel for unknown class names', () => {
    expect(getClassArchetype('Unknown Class')).toBe('sentinel')
    expect(getClassArchetype('')).toBe('sentinel')
  })
})
