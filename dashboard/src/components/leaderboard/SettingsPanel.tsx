import { createSignal } from 'solid-js'
import type { LeaderboardSourceMode } from '../../types'
import { buildActionWorkflowYaml, buildRepogeeConfigYaml } from '../../utils/rpg'
import { CheckIcon, CopyIcon } from '../BrandIcons'

interface SettingsPanelProps {
  mode: LeaderboardSourceMode
  defaultBranch?: string
  scorePath?: string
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
  { label: 'Direct Default-Branch Push', xp: '+10 XP' },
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

  const workflowYaml = () => buildActionWorkflowYaml(props.defaultBranch)
  const configYaml = () => buildRepogeeConfigYaml()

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
        <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-7 flex flex-col gap-5">
          <div>
            <h2 class="font-montserrat text-base font-extrabold tracking-tight mb-1.5 mt-0 text-theme-primary">
              Integration &amp; Storage
            </h2>
            <p class="text-xs text-theme-secondary font-hind m-0">
              Use either the automated GitHub App or the self-hosted GitHub Action (never both at once).
            </p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="p-4 bg-theme-bg border border-theme-borderSub rounded-2xl">
              <span class="font-mono-code text-[10px] text-theme-glaucous uppercase tracking-wider">
                Session Mode
              </span>
              <div class="font-montserrat text-xs font-bold text-theme-primary mt-1">
                {props.mode === 'authenticated'
                  ? 'Connected GitHub App'
                  : 'Public Explorer'}
              </div>
            </div>

            <div class="p-4 bg-theme-bg border border-theme-borderSub rounded-2xl">
              <span class="font-mono-code text-[10px] text-theme-glaucous uppercase tracking-wider">
                Score File
              </span>
              <div class="font-mono-code text-xs font-bold text-theme-accent mt-1 truncate">
                {props.scorePath || 'SCORE.md'}
                {props.defaultBranch ? ` (${props.defaultBranch})` : ''}
              </div>
            </div>
          </div>

          <a
            href="https://github.com/settings/installations"
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-center justify-between p-4 bg-theme-bg border border-theme-borderSub hover:border-theme-accent rounded-2xl transition-colors no-underline text-theme-primary"
          >
            <div>
              <span class="block font-mono-code text-[10px] text-theme-glaucous uppercase tracking-wider">
                GitHub App Settings
              </span>
              <span class="font-montserrat text-xs font-bold mt-1 block">
                Manage Repository Access on GitHub
              </span>
            </div>
            <span class="font-mono-code text-xs font-bold text-theme-accent uppercase">Open</span>
          </a>
        </div>

        <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-7 flex flex-col gap-5">
          <div>
            <h2 class="font-montserrat text-base font-extrabold tracking-tight mb-1.5 mt-0 text-theme-primary">
              XP Rules Reference
            </h2>
            <p class="text-xs text-theme-secondary font-hind m-0">
              Default experience weights (overridable via .repogee.yml in your repository root).
            </p>
          </div>

          <div>
            <h3 class="font-mono-code text-[10px] font-bold text-theme-glaucous uppercase tracking-wider mb-2.5 mt-0">
              Base Actions
            </h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {BASE_ACTIONS.map((item) => (
                <div class="p-2.5 bg-theme-bg border border-theme-borderSub rounded-xl flex justify-between items-center gap-2">
                  <span class="text-xs text-theme-primary font-hind">{item.label}</span>
                  <span class="font-mono-code text-[11px] font-bold text-theme-accent shrink-0">
                    {item.xp}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 class="font-mono-code text-[10px] font-bold text-theme-glaucous uppercase tracking-wider mb-2.5 mt-0">
              Feat Bonuses &amp; Streaks
            </h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SPECIAL_BONUSES.map((item) => (
                <div class="p-2.5 bg-theme-bg border border-theme-borderSub rounded-xl flex justify-between items-center gap-2">
                  <span class="text-xs text-theme-primary font-hind">{item.label}</span>
                  <span class="font-mono-code text-[11px] font-bold text-theme-secondary shrink-0">
                    {item.xp}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div class="flex flex-col gap-6">
        <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-7 flex flex-col gap-4">
          <div class="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 class="font-montserrat text-base font-extrabold tracking-tight m-0 text-theme-primary">
                Self-Hosted GitHub Action
              </h2>
              <p class="text-xs text-theme-secondary font-hind mt-1 mb-0">
                Drop into .github/workflows/repogee.yml if you prefer zero-server tracking.
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText('workflow', workflowYaml(), 'Workflow YAML')}
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-theme-accent text-[var(--theme-accent-ink)] font-montserrat font-bold text-[10px] uppercase tracking-wider hover:bg-theme-primary hover:text-theme-bg transition-colors cursor-pointer"
            >
              {copied() === 'workflow' ? <CheckIcon /> : <CopyIcon />}
              <span>{copied() === 'workflow' ? 'Copied' : 'Copy YAML'}</span>
            </button>
          </div>
          <pre class="m-0 bg-[#070A13] border border-[#223045] p-4 rounded-2xl text-[11px] text-[#E6EEF8] font-mono-code overflow-x-auto leading-relaxed select-all">
            {workflowYaml()}
          </pre>
        </div>

        <div class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-7 flex flex-col gap-4">
          <div class="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 class="font-montserrat text-base font-extrabold tracking-tight m-0 text-theme-primary">
                Optional .repogee.yml
              </h2>
              <p class="text-xs text-theme-secondary font-hind mt-1 mb-0">
                Customize bot exclusions, XP multipliers, score path, and level-up PR comments.
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText('config', configYaml(), '.repogee.yml')}
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-theme-border text-theme-primary font-montserrat font-bold text-[10px] uppercase tracking-wider hover:border-theme-accent hover:text-theme-accent transition-colors cursor-pointer"
            >
              {copied() === 'config' ? <CheckIcon /> : <CopyIcon />}
              <span>{copied() === 'config' ? 'Copied' : 'Copy Config'}</span>
            </button>
          </div>
          <pre class="m-0 bg-[#070A13] border border-[#223045] p-4 rounded-2xl text-[11px] text-[#E6EEF8] font-mono-code overflow-x-auto leading-relaxed select-all">
            {configYaml()}
          </pre>
        </div>
      </div>
    </div>
  )
}
