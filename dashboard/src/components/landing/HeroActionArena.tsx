import { createMemo, createSignal, For, onSettled, Show } from 'solid-js'
import { formatXPNumber, getLevelProgress } from '../../utils/rpg'
import { ShieldIcon } from '../BrandIcons'

interface WeaponClass {
  ext: string
  className: string
  subclass: string
  sampleFile: string
}

interface FloatingBurst {
  id: number
  text: string
  levelUp: boolean
}

interface FeedItem {
  id: number
  action: string
  detail: string
  xp: number
}

const WEAPONS: WeaponClass[] = [
  { ext: '.rs', className: 'Systems Engineer', subclass: 'Rust Vanguard', sampleFile: 'src/engine/xp.rs' },
  { ext: '.tsx', className: 'Frontend Artisan', subclass: 'TypeScript Sculptor', sampleFile: 'src/views/Arena.tsx' },
  { ext: '.tf', className: 'IaC Architect', subclass: 'Terraform Terraformer', sampleFile: 'infra/cluster.tf' },
  { ext: '.py', className: 'Data Alchemist', subclass: 'Python Sorcerer', sampleFile: 'models/ranker.py' },
  { ext: 'Docker', className: 'DevOps Engineer', subclass: 'Docker Commander', sampleFile: 'Dockerfile' },
  { ext: '.md', className: 'Chronicler', subclass: 'Markdown Scribe', sampleFile: 'docs/guide.md' },
]

interface HeroActionArenaProps {
  onActionPulse: () => void
}

export function HeroActionArena(props: HeroActionArenaProps) {
  const [xp, setXp] = createSignal(2254)
  const [prevXp, setPrevXp] = createSignal(2196)
  const [weaponIndex, setWeaponIndex] = createSignal(0)
  const [combo, setCombo] = createSignal(1)
  const [levelFlash, setLevelFlash] = createSignal(false)
  const [bursts, setBursts] = createSignal<FloatingBurst[]>([])
  const [userInteracted, setUserInteracted] = createSignal(false)
  const [feed, setFeed] = createSignal<FeedItem[]>([
    { id: 1, action: 'PR #418 merged', detail: 'src/engine/xp.rs', xp: 58 },
    { id: 2, action: 'Review approved', detail: 'PR #415', xp: 29 },
  ])

  let seq = 10

  const weapon = createMemo(() => WEAPONS[weaponIndex()] || WEAPONS[0])
  const progress = createMemo(() => getLevelProgress(xp()))
  const prevProgress = createMemo(() => getLevelProgress(prevXp()))
  const multiplier = createMemo(() => (combo() >= 2 ? 1.15 : 1.1))
  const streakText = createMemo(() => (combo() >= 2 ? '+15% STREAK' : '+10% MOMENTUM'))

  const triggerEvent = (label: string, baseXp: number, isUser: boolean) => {
    if (isUser) setUserInteracted(true)
    const gained = Math.round(baseXp * multiplier())
    const before = xp()
    const beforeLevel = getLevelProgress(before).level
    const after = before + gained
    const afterLevel = getLevelProgress(after).level
    const leveledUp = afterLevel > beforeLevel

    setPrevXp(before)
    setXp(after)
    setCombo((c) => c + 1)
    props.onActionPulse()

    seq += 1
    const burstId = seq
    setBursts((list) => [
      ...list.slice(-3),
      {
        id: burstId,
        text: leveledUp ? `LEVEL ${afterLevel}! +${gained} XP` : `+${gained} XP`,
        levelUp: leveledUp,
      },
    ])

    setFeed((items) => [
      { id: burstId, action: label, detail: weapon().sampleFile, xp: gained },
      ...items.slice(0, 2),
    ])

    if (leveledUp) {
      setLevelFlash(true)
      setTimeout(() => setLevelFlash(false), 780)
    }

    setTimeout(() => {
      setBursts((list) => list.filter((b) => b.id !== burstId))
    }, 920)
  }

  onSettled(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) return

    const timer = window.setInterval(() => {
      if (userInteracted()) return
      const actions: Array<[string, number]> = [
        ['PR merged', 50],
        ['Review approved', 25],
        ['Issue resolved', 15],
      ]
      const pick = actions[seq % actions.length]
      triggerEvent(pick[0], pick[1], false)
    }, 3600)

    return () => window.clearInterval(timer)
  })

  return (
    <div
      class={`relative w-full rounded-3xl border border-theme-border bg-theme-card/95 backdrop-blur-md p-5 sm:p-6 shadow-2xl transition-[border-color,box-shadow] duration-200 ${
        levelFlash() ? 'border-theme-accent level-up-ring' : ''
      }`}
    >
      <div class="pointer-events-none absolute top-4 right-6 z-20 flex flex-col items-end gap-1">
        <For each={bursts()}>
          {(b) => (
            <span
              class={`xp-pop-burst font-mono-code text-xs sm:text-sm font-extrabold px-2.5 py-1 rounded-full ${
                b.levelUp
                  ? 'bg-theme-accent text-[var(--theme-accent-ink)] shadow-lg'
                  : 'bg-[var(--theme-accent-soft)] text-theme-accent border border-[var(--theme-accent-border)]'
              }`}
            >
              {b.text}
            </span>
          )}
        </For>
      </div>

      <div class="flex items-center justify-between gap-3 pb-4 border-b border-theme-border">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-12 h-12 rounded-2xl bg-[var(--theme-accent-soft)] border border-[var(--theme-accent-border)] flex items-center justify-center shrink-0">
            <ShieldIcon class="w-8 h-8" />
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="font-montserrat font-extrabold text-base sm:text-lg text-theme-primary truncate">
                @you
              </span>
              <span class="font-mono-code text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--theme-accent-soft)] text-theme-accent border border-[var(--theme-accent-border)] shrink-0">
                {streakText()}
              </span>
            </div>
            <div class="font-mono-code text-xs text-theme-secondary truncate mt-0.5">
              {weapon().className}: <span class="text-theme-primary font-semibold">{weapon().subclass}</span>
            </div>
          </div>
        </div>

        <div class="text-right shrink-0">
          <div class="font-montserrat font-extrabold text-2xl sm:text-3xl leading-none text-theme-accent">
            LVL {progress().level}
          </div>
          <div class="font-mono-code text-[11px] text-theme-secondary mt-1">
            {formatXPNumber(xp())} XP
          </div>
        </div>
      </div>

      <div class="mt-4 flex flex-col gap-2">
        <div class="h-3 w-full rounded-full bg-theme-bg border border-theme-borderSub overflow-hidden p-0.5">
          <div
            class="h-full rounded-full bg-theme-accent transition-[width] duration-300"
            style={{ width: `${Math.max(4, progress().percent)}%` }}
          />
        </div>
        <div class="flex items-center justify-between font-mono-code text-[11px] text-theme-secondary">
          <span>
            {progress().xpNeededForNext} XP to LVL {progress().level + 1}
          </span>
          <Show when={levelFlash()} fallback={<span>Press an action below</span>}>
            <span class="text-theme-accent font-bold">LEVEL UP!</span>
          </Show>
        </div>
      </div>

      <div class="mt-4 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => triggerEvent('PR merged', 50, true)}
          class="group rounded-xl border border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] hover:bg-theme-accent hover:text-[var(--theme-accent-ink)] px-3 py-3 text-left transition-[background-color,color,transform] duration-150 active:scale-[0.97] cursor-pointer"
        >
          <div class="font-montserrat font-extrabold text-xs uppercase tracking-wider text-theme-primary group-hover:text-[var(--theme-accent-ink)]">
            Merge PR
          </div>
          <div class="font-mono-code text-[11px] font-bold text-theme-accent group-hover:text-[var(--theme-accent-ink)] mt-0.5">
            +{Math.round(50 * multiplier())} XP
          </div>
        </button>

        <button
          type="button"
          onClick={() => triggerEvent('Review approved', 25, true)}
          class="group rounded-xl border border-theme-border bg-theme-bg hover:border-theme-accent px-3 py-3 text-left transition-[border-color,transform] duration-150 active:scale-[0.97] cursor-pointer"
        >
          <div class="font-montserrat font-extrabold text-xs uppercase tracking-wider text-theme-primary">
            Review
          </div>
          <div class="font-mono-code text-[11px] font-bold text-theme-secondary group-hover:text-theme-accent mt-0.5">
            +{Math.round(25 * multiplier())} XP
          </div>
        </button>

        <button
          type="button"
          onClick={() => triggerEvent('Release shipped', 100, true)}
          class="group rounded-xl border border-theme-border bg-theme-bg hover:border-theme-accent px-3 py-3 text-left transition-[border-color,transform] duration-150 active:scale-[0.97] cursor-pointer"
        >
          <div class="font-montserrat font-extrabold text-xs uppercase tracking-wider text-theme-primary">
            Release
          </div>
          <div class="font-mono-code text-[11px] font-bold text-theme-secondary group-hover:text-theme-accent mt-0.5">
            +{Math.round(100 * multiplier())} XP
          </div>
        </button>
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-1.5">
        <For each={WEAPONS}>
          {(item, idx) => {
            const active = () => weaponIndex() === idx()
            return (
              <button
                type="button"
                onClick={() => {
                  setWeaponIndex(idx())
                  setUserInteracted(true)
                  props.onActionPulse()
                }}
                class={`px-2.5 py-1 rounded-lg font-mono-code text-[11px] font-semibold border transition-colors cursor-pointer ${
                  active()
                    ? 'bg-theme-primary text-theme-bg border-theme-primary'
                    : 'bg-theme-bg text-theme-secondary border-theme-border hover:text-theme-primary'
                }`}
              >
                {item.ext}
              </button>
            )
          }}
        </For>
      </div>

      <div class="mt-4 rounded-xl border border-theme-border bg-[#070A13] overflow-hidden font-mono-code text-[11px]">
        <div class="flex items-center justify-between px-3 py-1.5 bg-[#0E1322] border-b border-[#1E2A3B] text-[#8FA8C6]">
          <span>SCORE.md</span>
          <span class="text-[#FE5F55]">{feed()[0]?.action}</span>
        </div>
        <div class="p-3 flex flex-col gap-1 overflow-x-auto">
          <div class="text-[#FE5F55]/75 whitespace-nowrap">
            - | @you | {weapon().subclass} | {prevProgress().level} | {prevXp()} |
          </div>
          <div class="text-[#5FAE7F] font-semibold whitespace-nowrap">
            + | @you | {weapon().subclass} | {progress().level} | {xp()} |
          </div>
        </div>
      </div>

      <div class="mt-3.5 flex items-center justify-between gap-2 flex-wrap">
        <div class="inline-flex items-stretch rounded-md overflow-hidden border border-theme-border font-mono-code text-[10px] max-w-full">
          <span class="px-2 py-1 bg-[#0E1322] text-[#F7F7FF] font-semibold flex items-center gap-1 shrink-0">
            <ShieldIcon class="w-3 h-3 shrink-0" />
            <span>@you</span>
          </span>
          <span class="px-2 py-1 bg-[#FE5F55] text-[#070A13] font-extrabold shrink-0">
            LVL {progress().level}
          </span>
          <span class="px-2 py-1 bg-[#161F2C] text-[#BDD5EA] truncate">
            {weapon().subclass}
          </span>
        </div>
        <span class="font-mono-code text-[10px] text-theme-glaucous">
          README SVG updates live
        </span>
      </div>
    </div>
  )
}
