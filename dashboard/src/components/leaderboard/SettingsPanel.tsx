import { createSignal } from 'solid-js'
import type { LeaderboardSourceMode } from '../../types'
import { buildActionWorkflowYaml, buildRepogeeConfigYaml } from '../../utils/rpg'
import { CheckIcon, CopyIcon } from '../BrandIcons'

interface SettingsPanelProps {
  mode: LeaderboardSourceMode
  onNotify: (message: string) => void
}

const BASE_ACTIONS = [
  { label: 'Publish Release', xp: '+100 XP' },
  { label: 'Merge Pull Request', xp: '+50 XP' },
  { label: 'Close Issue', xp: '+30 XP' },
  { label: 'Approved PR Review', xp: '+25 XP' },
  { label: 'Wiki Page Update', xp: '+20 XP' },
  { label: 'Answer Discussion', xp: '+20 XP' },
  { label: 'Detailed Issue', xp: '+15 XP' },
  { label: 'Open PR / Issue', xp: '+10 XP' },
  { label: 'Direct Main Push', xp: '+10 XP' },
  { label: 'Inline / Commit Comment', xp: '+5 XP' },
]

const SPECIAL_BONUSES = [
  { label: 'Colossal PR (>500 LOC)', xp: '+40 XP' },
  { label: 'Refactoring Wizard', xp: '+25 XP' },
  { label: 'Heavy Lifter (>150 LOC)', xp: '+20 XP' },
  { label: 'Clean Slate (Net Deletes)', xp: '+20 XP' },
  { label: 'Precision Strike (<=3 LOC)', xp: '+20 XP' },
  { label: 'Epic Issue (>500 chars)', xp: '+20 XP' },
  { label: 'Architect (New Files)', xp: '+15 XP' },
  { label: 'Doc Evangelist', xp: '+15 XP' },
  { label: 'Quick Merger (<2h)', xp: '+15 XP' },
  { label: 'Bug Squasher', xp: '+15 XP' },
  { label: 'Daily Streak (<24h)', xp: '+15% XP' },
  { label: '3-Day Streak (24-72h)', xp: '+10% XP' },
]

export function SettingsPanel(props: SettingsPanelProps) {
  const [copied, setCopied] = createSignal<'workflow' | 'config' | null>(null)

  const copyText = async (key: 'workflow' | 'config', value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(key)
      props.onNotify(`${label} copied to clipboard`)
      setTimeout(() => {
        if (copied() === key) setCopied(null)
      }, 2000)
    } catch {
      props.onNotify('Clipboard unavailable in this browser context')
    }
  }

  return (
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="flex flex-col gap-6">
        <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-8 flex flex-col gap-5">
          <div>
            <h2 class="font-montserrat text-base font-extrabold tracking-widest uppercase mb-1.5 mt-0 text-theme-primary">
              Integration Mode
            </h2>
            <p class="text-xs text-theme-secondary font-hind m-0">
              Use either Hosted GitHub App Webhooks or the zero-server GitHub Action (never both at once).
            </p>
          </div>

          <div class="p-4 bg-theme-bg border border-theme-border/50 rounded-2xl flex items-center justify-between gap-3">
            <div>
              <span class="text-[10px] text-theme-secondary font-molengo uppercase tracking-wider">
                Current Session
              </span>
              <div class="font-montserrat text-xs font-bold text-theme-primary mt-1">
                {props.mode === 'authenticated'
                  ? 'Connected GitHub App Session'
                  : props.mode === 'demo'
                    ? 'Interactive Live Demo'
                    : 'Public Read-Only Explorer'}
              </div>
            </div>
            <span class="badge badge-accent">{props.mode}</span>
          </div>

          <a
            href="https://github.com/settings/installations"
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-center justify-between p-4 bg-theme-bg border border-theme-border/50 hover:border-theme-accent rounded-2xl transition-colors no-underline text-theme-primary"
          >
            <div>
              <span class="block text-[10px] text-theme-secondary font-molengo uppercase tracking-wider">
                GitHub App Settings
              </span>
              <span class="font-montserrat text-xs font-bold mt-1 block">
                Manage Repository Access on GitHub
              </span>
            </div>
            <span class="text-xs font-montserrat font-bold text-theme-accent uppercase">Open</span>
          </a>
        </div>

        <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-8 flex flex-col gap-5">
          <div>
            <h2 class="font-montserrat text-base font-extrabold tracking-widest uppercase mb-1.5 mt-0 text-theme-primary">
              XP Rules Reference
            </h2>
            <p class="text-xs text-theme-secondary font-hind m-0">
              Default experience weights (overridable via .repogee.yml in your repository root).
            </p>
          </div>

          <div>
            <h3 class="text-[10px] font-bold text-theme-secondary uppercase tracking-wider mb-2.5 mt-0">
              Base Actions
            </h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {BASE_ACTIONS.map((item) => (
                <div class="p-2.5 bg-theme-bg border border-theme-border/40 rounded-xl flex justify-between items-center gap-2">
                  <span class="text-xs text-theme-primary font-hind">{item.label}</span>
                  <span class="text-[11px] font-bold text-theme-accent font-montserrat shrink-0">
                    {item.xp}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 class="text-[10px] font-bold text-theme-secondary uppercase tracking-wider mb-2.5 mt-0">
              Feat Bonuses & Streaks
            </h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SPECIAL_BONUSES.map((item) => (
                <div class="p-2.5 bg-theme-bg border border-theme-border/40 rounded-xl flex justify-between items-center gap-2">
                  <span class="text-xs text-theme-primary font-hind">{item.label}</span>
                  <span class="text-[11px] font-bold text-theme-secondary font-montserrat shrink-0">
                    {item.xp}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div class="flex flex-col gap-6">
        <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-8 flex flex-col gap-4">
          <div class="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 class="font-montserrat text-base font-extrabold tracking-widest uppercase m-0 text-theme-primary">
                GitHub Action Mode
              </h2>
              <p class="text-xs text-theme-secondary font-hind mt-1 mb-0">
                Drop into .github/workflows/repogee.yml for zero-server tracking.
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText('workflow', buildActionWorkflowYaml(), 'Workflow YAML')}
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-theme-accent text-[#070A13] font-montserrat font-bold text-[10px] uppercase tracking-wider hover:bg-theme-primary hover:text-theme-bg transition-colors cursor-pointer"
            >
              {copied() === 'workflow' ? <CheckIcon /> : <CopyIcon />}
              <span>{copied() === 'workflow' ? 'Copied' : 'Copy YAML'}</span>
            </button>
          </div>
          <pre class="m-0 bg-theme-bg border border-theme-border/50 p-4 rounded-2xl text-[11px] text-theme-primary font-mono overflow-x-auto leading-relaxed select-all">
            {buildActionWorkflowYaml()}
          </pre>
        </div>

        <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-8 flex flex-col gap-4">
          <div class="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 class="font-montserrat text-base font-extrabold tracking-widest uppercase m-0 text-theme-primary">
                Optional .repogee.yml
              </h2>
              <p class="text-xs text-theme-secondary font-hind mt-1 mb-0">
                Customize bot exclusions, XP multipliers, and level-up PR comments.
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText('config', buildRepogeeConfigYaml(), '.repogee.yml')}
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-theme-border text-theme-primary font-montserrat font-bold text-[10px] uppercase tracking-wider hover:bg-theme-primary hover:text-theme-bg transition-colors cursor-pointer"
            >
              {copied() === 'config' ? <CheckIcon /> : <CopyIcon />}
              <span>{copied() === 'config' ? 'Copied' : 'Copy Config'}</span>
            </button>
          </div>
          <pre class="m-0 bg-theme-bg border border-theme-border/50 p-4 rounded-2xl text-[11px] text-theme-primary font-mono overflow-x-auto leading-relaxed select-all">
            {buildRepogeeConfigYaml()}
          </pre>
        </div>
      </div>
    </div>
  )
}
