import type { JSX } from '@solidjs/web'
import { MoonIcon, ShieldIcon, SunIcon } from './BrandIcons'
import type { ThemeMode } from '../types'

interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'outline'
  href?: string
  target?: string
  rel?: string
  type?: 'button' | 'submit' | 'reset'
  disabled?: boolean
  class?: string
  onClick?: (event: MouseEvent) => void
  'aria-label'?: string
  children: JSX.Element
}

export function Button(props: ButtonProps) {
  const base =
    'py-3 px-6 rounded-full font-montserrat font-bold text-xs tracking-widest uppercase transition-[background-color,color,border-color,transform] duration-150 cursor-pointer active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2.5 no-underline'

  const styles = {
    primary: 'bg-theme-accent text-[#070A13] hover:bg-theme-primary hover:text-theme-bg',
    secondary: 'bg-theme-primary text-theme-bg hover:bg-theme-accent hover:text-[#070A13]',
    outline:
      'bg-transparent border border-theme-border text-theme-primary hover:bg-theme-primary hover:text-theme-bg',
  }

  const combinedClass = () => `${base} ${styles[props.variant || 'primary']} ${props.class || ''}`

  return (
    <span class="contents">
      {props.href ? (
        <a
          href={props.href}
          target={props.target}
          rel={props.rel || (props.target === '_blank' ? 'noopener noreferrer' : undefined)}
          class={combinedClass()}
          aria-label={props['aria-label']}
        >
          {props.children}
        </a>
      ) : (
        <button
          type={props.type || 'button'}
          disabled={props.disabled}
          onClick={props.onClick}
          aria-label={props['aria-label']}
          class={combinedClass()}
        >
          {props.children}
        </button>
      )}
    </span>
  )
}

interface CardProps {
  children: JSX.Element
  class?: string
}

export function Card(props: CardProps) {
  return (
    <div
      class={`bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-8 transition-[border-color,background-color] duration-150 ${props.class || ''}`}
    >
      {props.children}
    </div>
  )
}

interface PillHeaderProps {
  children: JSX.Element
  class?: string
}

export function PillHeader(props: PillHeaderProps) {
  return (
    <header
      class={`max-w-6xl w-full mx-auto px-4 sm:px-6 py-4 mt-2 sm:mt-4 sticky top-0 z-50 ${props.class || ''}`}
    >
      <div class="border border-theme-border rounded-full py-2.5 px-4 sm:px-8 flex justify-between items-center bg-theme-card/92 backdrop-blur-md transition-colors duration-150 shadow-sm">
        {props.children}
      </div>
    </header>
  )
}

export function BrandMark(props: { onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      class="flex items-center gap-2.5 rounded-full pr-2 text-left"
      aria-label="Repogee Home"
    >
      <div class="w-8 h-8 rounded-full bg-theme-accent flex items-center justify-center shrink-0">
        <ShieldIcon class="w-4 h-4 text-[#070A13]" />
      </div>
      <span class="font-montserrat font-extrabold text-sm sm:text-base tracking-widest uppercase text-theme-primary">
        repogee
      </span>
    </button>
  )
}

export function ThemeToggle(props: { theme: ThemeMode; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onToggle}
      class="p-2 rounded-full border border-theme-border text-theme-primary bg-theme-bg hover:bg-theme-primary hover:text-theme-bg transition-[background-color,color,transform] duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
      aria-label={props.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      title={props.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
    >
      {props.theme === 'dark' ? <SunIcon class="w-4 h-4" /> : <MoonIcon class="w-4 h-4" />}
    </button>
  )
}
