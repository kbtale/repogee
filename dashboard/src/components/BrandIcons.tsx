import { createUniqueId } from 'solid-js'

export function ShieldIcon(props: { class?: string }) {
  const gradId = `repogee-shield-${createUniqueId()}`
  return (
    <svg class={props.class || 'w-8 h-8'} viewBox="0 0 512 512" fill="none" aria-hidden="true">
      <defs>
        <radialGradient
          id={gradId}
          cx="0"
          cy="0"
          r="1"
          gradientTransform="matrix(179.4 0 0 179.4 256 256)"
          gradientUnits="userSpaceOnUse"
        >
          <stop stop-color="#FFF9F9" offset=".5469" />
          <stop stop-color="#FFF4F3" offset=".7344" />
          <stop stop-color="#FDE2DF" offset=".875" />
          <stop stop-color="#F9D2CF" offset="1" />
        </radialGradient>
      </defs>
      <path
        d="m446.8 109.3c-0.1067-3.307-2.347-6.08-5.547-7.04-80.75-23.15-137.6-54.4-181.7-79.79-2.347-1.173-4.907-1.173-7.253 0-48.11 28.05-108.8 59.41-181.9 79.89-3.2 0.96-5.333 3.733-5.44 7.04-0.8533 25.07-0.96 57.39-0.5333 86.51 0.8533 67.31 8.747 127.4 48.43 185.7 34.24 49.92 85.97 85.76 140.2 108.1 1.813 1.28 4.8 1.28 6.613 0 56.53-28.48 105.9-62.72 140.4-112.9 38.61-55.57 46.83-121.3 47.36-183.7 0.4267-30.08 0.32-61.44-0.64-83.84z"
        fill="#FE5F55"
      />
      <path
        d="m367.7 134.4c-18.03 0-32.32 14.4-32.32 32.11 0 11.63 5.867 21.76 14.51 27.52 1.173 1.067 1.707 2.453 1.707 3.947-0.96 24.64-28.8 43.31-60.16 48-2.133 0.32-4.16-0.96-5.333-2.56-3.2-4.48-7.36-8.32-11.73-11.2-1.28-0.8533-1.813-2.56-1.813-4.16v-80.21c0-1.707 0.8533-3.2 2.133-4.053 9.067-6.08 14.51-16.21 14.51-27.73 0-18.45-14.93-33.07-33.39-33.07-18.35 0-32.64 14.61-32.64 33.07 0 12.16 5.973 22.29 14.72 28.05 1.28 0.8533 1.92 2.347 1.92 3.84v80c0 1.6-0.5333 3.307-1.92 4.16-4.693 2.987-8.747 6.72-11.95 11.2-1.28 1.6-3.413 2.88-5.44 2.667-33.39-5.76-59.09-25.17-59.63-47.89 0-1.6 0.64-3.093 1.92-4.053 8.533-6.08 14.08-15.79 14.08-27.52 0-18.03-14.4-32.11-32.43-32.11-18.13 0-32.43 14.61-32.43 32.43 0 11.84 6.293 22.08 14.61 27.63 1.28 0.96 2.027 2.453 2.133 4.053 2.56 43.52 41.39 72.32 92.05 80.21 1.813 0.32 3.52 1.387 4.587 2.88 3.307 4.907 7.573 9.067 12.16 12.16 1.387 1.067 2.133 2.667 2.133 4.373v76.37c0 1.707-0.7467 3.413-2.24 4.267-10.24 6.4-16.64 17.07-16.64 29.55 0 19.84 16.64 35.52 35.2 35.52 19.31 0 35.52-15.68 35.52-35.52 0-12.91-7.147-24-16.85-29.76-1.493-0.8533-2.133-2.453-2.133-4.16v-76.16c0-1.707 0.96-3.413 2.24-4.373 4.8-3.307 8.96-7.467 12.16-12.05 1.067-1.6 2.773-2.667 4.587-2.987 52.69-9.28 89.92-38.93 92.16-80.32 0.1067-1.707 0.96-3.307 2.347-4.267 8.64-6.08 14.4-16 14.4-27.84 0.2133-17.71-14.83-32-32.75-32z"
        fill={`url(#${gradId})`}
      />
    </svg>
  )
}

export function GitHubIcon(props: { class?: string }) {
  return (
    <svg class={props.class || 'w-4 h-4'} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8" />
    </svg>
  )
}

export function SunIcon(props: { class?: string }) {
  return (
    <svg class={props.class || 'w-4 h-4'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  )
}

export function MoonIcon(props: { class?: string }) {
  return (
    <svg class={props.class || 'w-4 h-4'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  )
}

export function TrophyIcon(props: { class?: string }) {
  return (
    <svg class={props.class || 'w-5 h-5'} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M2.5.5A.5.5 0 0 1 3 0h10a.5.5 0 0 1 .5.5q0 .807-.034 1.536a3 3 0 1 1-1.133 5.89c-.79 1.865-1.878 2.777-2.833 3.011v2.173l1.425.356c.194.048.377.135.537.255L13.3 15.1a.5.5 0 0 1-.3.9H3a.5.5 0 0 1-.3-.9l1.838-1.379c.16-.12.343-.207.537-.255L6.5 13.11v-2.173c-.955-.234-2.043-1.146-2.833-3.012a3 3 0 1 1-1.132-5.89A33 33 0 0 1 2.5.5m.099 2.54a2 2 0 0 0 .72 3.935c-.333-1.05-.588-2.346-.72-3.935m10.083 3.935a2 2 0 0 0 .72-3.935c-.133 1.59-.388 2.885-.72 3.935" />
    </svg>
  )
}

export function ChartIcon(props: { class?: string }) {
  return (
    <svg class={props.class || 'w-5 h-5'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
      <path d="M18 20V10M12 20V4M6 20v-6" />
    </svg>
  )
}

export function SettingsIcon(props: { class?: string }) {
  return (
    <svg class={props.class || 'w-5 h-5'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}

export function FolderIcon(props: { class?: string }) {
  return (
    <svg class={props.class || 'w-5 h-5'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
    </svg>
  )
}

export function LogoutIcon(props: { class?: string }) {
  return (
    <svg class={props.class || 'w-5 h-5'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
    </svg>
  )
}

export function SearchIcon(props: { class?: string }) {
  return (
    <svg class={props.class || 'w-4 h-4'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  )
}

export function BellIcon(props: { class?: string }) {
  return (
    <svg class={props.class || 'w-4 h-4'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  )
}

export function CopyIcon(props: { class?: string }) {
  return (
    <svg class={props.class || 'w-3.5 h-3.5'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )
}

export function CheckIcon(props: { class?: string }) {
  return (
    <svg class={props.class || 'w-3.5 h-3.5'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}

export function DotsIcon(props: { class?: string }) {
  return (
    <svg class={props.class || 'w-4 h-4'} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M3 9.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3m5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3m5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3" />
    </svg>
  )
}

export function CloseIcon(props: { class?: string }) {
  return (
    <svg class={props.class || 'w-4 h-4'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  )
}
