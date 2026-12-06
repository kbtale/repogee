import { createSignal, Show } from 'solid-js'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/solid/dialog'
import { CloseIcon } from './BrandIcons'

interface InstallAppDialogProps {
  open: boolean
  repoName: string | null
  installUrl: string | null
  onClose: () => void
  onOpenSettings: () => void
  onRetryConnect: () => void
}

export function InstallAppDialog(props: InstallAppDialogProps) {
  const [openedSettings, setOpenedSettings] = createSignal(false)

  const handleOpen = () => {
    setOpenedSettings(true)
    props.onOpenSettings()
  }

  const handleClose = () => {
    setOpenedSettings(false)
    props.onClose()
  }

  return (
    <Dialog
      open={props.open}
      onOpenChange={(next) => {
        if (!next) handleClose()
      }}
    >
      <DialogBackdrop />
      <DialogContent class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-7 max-w-md w-[calc(100vw-2rem)] shadow-2xl flex flex-col gap-6 text-theme-primary">
        <div class="flex items-start justify-between gap-4">
          <div>
            <span class="font-mono-code text-[10px] font-bold uppercase tracking-widest text-theme-accent">
              One-Time GitHub Access
            </span>
            <DialogTitle class="font-montserrat text-lg font-extrabold text-theme-primary tracking-tight mt-1 mb-0">
              Install Repogee on this repo
            </DialogTitle>
            <DialogDescription class="text-xs text-theme-secondary font-hind leading-relaxed mt-2 mb-0">
              Grant the Repogee GitHub App access to{' '}
              <strong class="font-mono-code text-theme-primary">{props.repoName}</strong>, then
              return to this tab. We seed SCORE.md automatically.
            </DialogDescription>
          </div>
          <DialogClose
            aria-label="Close dialog"
            class="p-1.5 rounded-xl text-theme-secondary hover:text-theme-primary hover:bg-theme-border-sub transition-colors"
          >
            <CloseIcon class="w-4 h-4" />
          </DialogClose>
        </div>

        <ol class="m-0 pl-0 list-none flex flex-col gap-2.5 text-xs font-hind text-theme-secondary">
          <li class="flex items-center gap-3 p-3 rounded-xl bg-theme-bg border border-theme-borderSub">
            <span class="font-mono-code font-bold text-theme-accent">01</span>
            <span>Open GitHub App installation settings below.</span>
          </li>
          <li class="flex items-center gap-3 p-3 rounded-xl bg-theme-bg border border-theme-borderSub">
            <span class="font-mono-code font-bold text-theme-accent">02</span>
            <span>
              Select{' '}
              <strong class="font-mono-code text-theme-primary">
                {props.repoName?.split('/')[1] || 'your repository'}
              </strong>{' '}
              under Repository access and click Save.
            </span>
          </li>
          <li class="flex items-center gap-3 p-3 rounded-xl bg-theme-bg border border-theme-borderSub">
            <span class="font-mono-code font-bold text-theme-accent">03</span>
            <span>Switch back to this tab to finish connecting automatically.</span>
          </li>
        </ol>

        <div class="flex flex-col sm:flex-row gap-2.5 justify-end items-stretch sm:items-center">
          <DialogClose class="px-4 py-2.5 border border-theme-border rounded-xl font-montserrat font-bold text-[11px] tracking-wider uppercase text-theme-secondary hover:bg-theme-border-sub hover:text-theme-primary transition-colors cursor-pointer">
            Cancel
          </DialogClose>
          <Show
            when={openedSettings()}
            fallback={
              <button
                type="button"
                onClick={handleOpen}
                class="px-5 py-2.5 bg-theme-accent hover:bg-theme-primary hover:text-theme-bg text-[var(--theme-accent-ink)] rounded-xl font-montserrat font-bold text-[11px] tracking-wider uppercase transition-colors cursor-pointer active:scale-[0.98]"
              >
                Open GitHub Settings
              </button>
            }
          >
            <button
              type="button"
              onClick={() => {
                setOpenedSettings(false)
                props.onRetryConnect()
              }}
              class="px-5 py-2.5 bg-theme-accent hover:bg-theme-primary hover:text-theme-bg text-[var(--theme-accent-ink)] rounded-xl font-montserrat font-bold text-[11px] tracking-wider uppercase transition-colors cursor-pointer active:scale-[0.98]"
            >
              Finish &amp; Connect Now
            </button>
          </Show>
        </div>
      </DialogContent>
    </Dialog>
  )
}
