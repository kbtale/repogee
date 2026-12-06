import { createSignal } from 'solid-js'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/solid/dialog'
import { CheckIcon, CloseIcon, CopyIcon, GitHubIcon } from '../BrandIcons'

interface ScoreSourceDrawerProps {
  open: boolean
  repoFullName: string
  defaultBranch: string
  scorePath: string
  markdown: string
  onClose: () => void
  onNotify: (message: string) => void
}

export function ScoreSourceDrawer(props: ScoreSourceDrawerProps) {
  const [copied, setCopied] = createSignal(false)

  const githubUrl = () => {
    const branch = props.defaultBranch === 'HEAD' ? 'HEAD' : props.defaultBranch
    return `https://github.com/${props.repoFullName}/blob/${encodeURIComponent(branch)}/${props.scorePath}`
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(props.markdown)
      setCopied(true)
      props.onNotify(`${props.scorePath} copied to clipboard`)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      props.onNotify('Could not access clipboard.')
    }
  }

  return (
    <Dialog
      open={props.open}
      onOpenChange={(next) => {
        if (!next) props.onClose()
      }}
    >
      <DialogBackdrop />
      <DialogContent class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-7 max-w-2xl w-[calc(100vw-2rem)] shadow-2xl text-theme-primary flex flex-col gap-5">
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0">
            <span class="font-mono-code text-[10px] font-bold uppercase tracking-widest text-theme-accent">
              Git-Backed Source
            </span>
            <DialogTitle class="font-montserrat text-lg sm:text-xl font-extrabold text-theme-primary tracking-tight mt-1 mb-0 truncate">
              {props.repoFullName}/{props.scorePath}
            </DialogTitle>
            <DialogDescription class="font-hind text-xs text-theme-secondary mt-1 mb-0">
              Every rank, class, and XP total on this page is parsed directly from this Markdown file in Git.
            </DialogDescription>
          </div>

          <DialogClose
            aria-label="Close source viewer"
            class="p-2 rounded-xl border border-theme-border/60 text-theme-secondary hover:text-theme-primary hover:bg-theme-border-sub transition-colors shrink-0 cursor-pointer"
          >
            <CloseIcon class="w-4 h-4" />
          </DialogClose>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2.5">
          <span class="font-mono-code text-[11px] text-theme-glaucous">
            branch: {props.defaultBranch} · {props.markdown.split('\n').length} lines
          </span>

          <div class="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-theme-accent text-[var(--theme-accent-ink)] font-montserrat font-bold text-[10px] uppercase tracking-wider hover:bg-theme-primary hover:text-theme-bg transition-colors cursor-pointer"
            >
              {copied() ? <CheckIcon class="w-3.5 h-3.5" /> : <CopyIcon class="w-3.5 h-3.5" />}
              <span>{copied() ? 'Copied' : 'Copy Markdown'}</span>
            </button>
            <a
              href={githubUrl()}
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-theme-border bg-theme-bg text-theme-primary hover:border-theme-accent hover:text-theme-accent font-montserrat font-bold text-[10px] uppercase tracking-wider transition-colors no-underline"
            >
              <GitHubIcon class="w-3.5 h-3.5" />
              <span>GitHub</span>
            </a>
          </div>
        </div>

        <pre class="m-0 p-4 sm:p-5 rounded-2xl bg-[#070A13] border border-[#223045] text-[#E6EEF8] font-mono-code text-[11px] sm:text-xs leading-relaxed overflow-auto max-h-[420px] select-all">
          <code>{props.markdown}</code>
        </pre>
      </DialogContent>
    </Dialog>
  )
}
