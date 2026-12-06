import { createSignal, Show } from 'solid-js'

interface ContributorAvatarProps {
  username: string
  sizeClass?: string
  class?: string
}

export function ContributorAvatar(props: ContributorAvatarProps) {
  const [failed, setFailed] = createSignal(false)
  const cleanName = () => props.username.replace(/^@/, '').trim()
  const isValidHandle = () => /^[A-Za-z0-9-]+$/.test(cleanName())
  const size = () => props.sizeClass || 'w-9 h-9'

  return (
    <div
      class={`${size()} rounded-xl overflow-hidden border border-theme-border bg-[var(--theme-elevated)] flex items-center justify-center shrink-0 ${props.class || ''}`}
    >
      <Show
        when={!failed() && isValidHandle()}
        fallback={
          <span class="font-montserrat font-extrabold text-xs uppercase text-theme-primary select-none">
            {cleanName().slice(0, 2) || '??'}
          </span>
        }
      >
        <img
          src={`https://github.com/${encodeURIComponent(cleanName())}.png?size=96`}
          alt={cleanName()}
          loading="lazy"
          onError={() => setFailed(true)}
          class="w-full h-full object-cover"
        />
      </Show>
    </div>
  )
}
