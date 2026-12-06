import { GitHubIcon } from '../BrandIcons'

interface GitHubConnectButtonProps {
  onClick: () => void
  label?: string
  inverted?: boolean
  class?: string
}

function GitMergeGlyph(props: { active?: boolean }) {
  return (
    <svg
      class="w-5 h-5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.1"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <circle cx="6" cy="6" r="2.2" />
      <circle cx="6" cy="18" r="2.2" />
      <path d="M6 8.5v7" />
      {props.active ? (
        <>
          <path
            class="gh-ignite-merge-branch"
            d="M18 6c0 4.5-3.2 6.8-9.5 7.4"
          />
          <circle
            class="gh-ignite-merge-node"
            cx="18"
            cy="6"
            r="2.2"
            fill="currentColor"
          />
        </>
      ) : (
        <>
          <path d="M18 8.5v4.5" opacity="0.55" />
          <circle cx="18" cy="6" r="2.2" opacity="0.7" />
        </>
      )}
    </svg>
  )
}

export function GitHubConnectButton(props: GitHubConnectButtonProps) {
  let buttonRef: HTMLButtonElement | undefined
  let glintRef: HTMLSpanElement | undefined
  let ringRef: HTMLSpanElement | undefined

  const canHoverFine = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const handlePointerMove = (event: PointerEvent) => {
    if (!buttonRef || !canHoverFine()) return
    const rect = buttonRef.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    const offsetX = ((x / rect.width) - 0.5) * 5
    const offsetY = ((y / rect.height) - 0.5) * 4

    buttonRef.style.transform = `translate3d(${offsetX.toFixed(2)}px, ${offsetY.toFixed(2)}px, 0)`
    if (glintRef) {
      glintRef.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
    }
  }

  const handlePointerLeave = () => {
    if (!buttonRef) return
    buttonRef.style.transform = 'translate3d(0, 0, 0)'
  }

  const handleClick = () => {
    if (
      ringRef &&
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      ringRef.animate(
        [
          { opacity: 0.85, transform: 'scale(0.98)' },
          { opacity: 0, transform: 'scale(1.09, 1.32)' },
        ],
        {
          duration: 340,
          easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
        },
      )
    }
    props.onClick()
  }

  const label = () => props.label || 'Connect with GitHub'

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={handleClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      class={`gh-ignite cursor-pointer ${props.inverted ? 'gh-ignite-inverted' : ''} ${props.class || ''}`}
    >
      <span class="gh-ignite-beam" aria-hidden="true" />
      <span ref={ringRef} class="gh-ignite-ring" aria-hidden="true" />

      <span class="gh-ignite-chassis">
        <span ref={glintRef} class="gh-ignite-glint" aria-hidden="true" />

        <span class="gh-ignite-layer gh-ignite-base">
          <span class="flex items-center gap-3 min-w-0">
            <span class="gh-ignite-socket">
              <GitHubIcon class="w-4 h-4" />
            </span>
            <span class="font-montserrat font-extrabold text-xs sm:text-[13px] tracking-[0.11em] uppercase truncate">
              {label()}
            </span>
          </span>
          <span class="opacity-65 flex items-center pl-1" aria-hidden="true">
            <GitMergeGlyph />
          </span>
        </span>

        <span class="gh-ignite-layer gh-ignite-overlay" aria-hidden="true">
          <span class="flex items-center gap-3 min-w-0">
            <span class="gh-ignite-socket">
              <GitHubIcon class="w-4 h-4" />
            </span>
            <span class="font-montserrat font-extrabold text-xs sm:text-[13px] tracking-[0.11em] uppercase truncate">
              {label()}
            </span>
          </span>
          <span class="flex items-center pl-1">
            <GitMergeGlyph active />
          </span>
        </span>
      </span>
    </button>
  )
}
