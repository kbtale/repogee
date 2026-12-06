import { createMemo, For } from 'solid-js'
import { getClassAccent, getClassArchetype, SPRITE_PIXELS } from '../utils/sprites'

interface ClassSpriteProps {
  className?: string
  size?: number
  framed?: boolean
  animated?: boolean
  class?: string
}

export function ClassSprite(props: ClassSpriteProps) {
  const archetype = createMemo(() => getClassArchetype(props.className))
  const accent = createMemo(() => getClassAccent(props.className))
  const pixels = createMemo(() => SPRITE_PIXELS[archetype()])
  const size = () => props.size ?? 32

  const svg = () => (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 16 16"
      shape-rendering="crispEdges"
      class={props.animated ? 'pixel-sprite-bob block' : 'block'}
      aria-hidden="true"
    >
      <For each={pixels()}>
        {([x, y, w, h, fill]) => <rect x={x} y={y} width={w} height={h} fill={fill} />}
      </For>
    </svg>
  )

  if (!props.framed) {
    return (
      <span class={`inline-flex items-center justify-center shrink-0 ${props.class || ''}`}>
        {svg()}
      </span>
    )
  }

  return (
    <span
      class={`inline-flex items-center justify-center shrink-0 rounded-xl bg-[#0D1117] border ${props.class || ''}`}
      style={{
        'border-color': `${accent()}66`,
        padding: `${Math.max(4, Math.round(size() * 0.16))}px`,
      }}
      title={props.className ? `${props.className} character` : 'Repogee character'}
    >
      {svg()}
    </span>
  )
}
