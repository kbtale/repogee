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
}

export function InstallAppDialog(props: InstallAppDialogProps) {
  return (
    <Dialog
      open={props.open}
      onOpenChange={(next) => {
        if (!next) props.onClose()
      }}
    >
      <DialogBackdrop />
      <DialogContent class="bg-theme-card border border-theme-border rounded-3xl p-7 max-w-md w-[calc(100vw-2rem)] shadow-2xl flex flex-col gap-6 text-theme-primary">
        <div class="flex items-start justify-between gap-4">
          <div>
            <DialogTitle class="font-montserrat text-lg font-extrabold text-theme-primary uppercase tracking-wide m-0">
              GitHub App Access Required
            </DialogTitle>
            <DialogDescription class="text-xs text-theme-secondary font-hind leading-relaxed mt-2 mb-0">
              Grant Repogee access to <strong class="text-theme-primary">{props.repoName}</strong> on
              GitHub, then switch back to this tab. We will connect it automatically.
            </DialogDescription>
          </div>
          <DialogClose
            aria-label="Close dialog"
            class="p-1.5 rounded-full text-theme-secondary hover:text-theme-primary hover:bg-theme-border-sub transition-colors"
          >
            <CloseIcon class="w-4 h-4" />
          </DialogClose>
        </div>

        <ol class="m-0 pl-4 text-xs text-theme-secondary font-hind flex flex-col gap-1.5">
          <li>Click Open GitHub Settings below.</li>
          <li>Select {props.repoName?.split('/')[1] || 'your repository'} under Repository access.</li>
          <li>Click Save and return here to finish automatically.</li>
        </ol>

        <div class="flex gap-3 justify-end items-center">
          <DialogClose class="px-5 py-2.5 border border-theme-border rounded-full font-montserrat font-bold text-[10px] tracking-widest uppercase text-theme-secondary hover:bg-theme-border-sub hover:text-theme-primary transition-colors cursor-pointer">
            Cancel
          </DialogClose>
          <button
            type="button"
            onClick={props.onOpenSettings}
            class="px-5 py-2.5 bg-theme-accent hover:bg-theme-primary hover:text-theme-bg text-[#070A13] rounded-full font-montserrat font-bold text-[10px] tracking-widest uppercase transition-colors cursor-pointer active:scale-[0.98]"
          >
            Open GitHub Settings
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
