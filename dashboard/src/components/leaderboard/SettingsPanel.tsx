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
  const [templateTab, setTemplateTab] = createSignal<'config' | 'workflow'>('config')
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
    <div class="max-w-4xl mx-auto flex flex-col gap-6">
      <section class="bg-theme-card border border-theme-border rounded-3xl overflow-hidden">
        <div class="px-6 py-5 border-b border-theme-borderSub">
          <h2 class="font-montserrat text-base font-extrabold tracking-tight m-0 text-theme-primary">
            Repository Integration
          </h2>
          <p class="text-xs text-theme-secondary font-hind mt-1 mb-0">
            Use either the automated GitHub App or the self-hosted GitHub Action (never both on the same repo).
          </p>
        </div>

        <div class="flex flex-col">
          <div class="px-6 py-4 border-b border-theme-borderSub flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span class="font-mono-code text-xs text-theme-glaucous uppercase tracking-wider">
              Connection Mode
            </span>
            <span class="font-montserrat text-xs font-bold text-theme-primary">
              {props.mode === 'authenticated' ? 'Connected GitHub App' : 'Public Explorer'}
            </span>
          </div>

          <div class="px-6 py-4 border-b border-theme-borderSub flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span class="font-mono-code text-xs text-theme-glaucous uppercase tracking-wider">
              Score File Path
            </span>
            <span class="font-mono-code text-xs font-bold text-theme-accent">
              {props.scorePath || 'SCORE.md'}
              {props.defaultBranch ? ` (${props.defaultBranch})` : ''}
            </span>
          </div>

          <div class="px-6 py-4 border-b border-theme-borderSub flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span class="font-mono-code text-xs text-theme-glaucous uppercase tracking-wider">
              Bot Protection
            </span>
            <span class="font-mono-code text-xs font-semibold text-theme-secondary">
              Dependabot, Renovate, and *[bot] commits excluded automatically
            </span>
          </div>

          <div class="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div class="font-montserrat text-xs font-bold text-theme-primary">
                GitHub App Repository Access
              </div>
              <div class="font-hind text-xs text-theme-secondary mt-0.5">
                Add or revoke repository permissions directly inside GitHub settings.
              </div>
            </div>
            <a
              href="https://github.com/settings/installations"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center justify-center px-4 py-2 rounded-xl border border-theme-border bg-theme-bg hover:border-theme-accent hover:text-theme-accent font-montserrat text-[11px] font-bold uppercase tracking-wider text-theme-primary transition-colors no-underline shrink-0"
            >
              Manage on GitHub
            </a>
          </div>
        </div>
      </section>

      <section class="bg-theme-card border border-theme-border rounded-3xl overflow-hidden">
        <div class="px-6 py-5 border-b border-theme-borderSub flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 class="font-montserrat text-base font-extrabold tracking-tight m-0 text-theme-primary">
              Configuration &amp; Self-Hosted Action
            </h2>
            <p class="text-xs text-theme-secondary font-hind mt-1 mb-0">
              Override XP rules and bot exclusions with .repogee.yml, or run fully inside GitHub Actions.
            </p>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <div class="inline-flex p-1 rounded-xl bg-theme-bg border border-theme-border">
              <button
                type="button"
                onClick={() => setTemplateTab('config')}
                class={`px-3 py-1.5 rounded-lg font-mono-code text-[11px] font-bold transition-colors cursor-pointer ${
                  templateTab() === 'config'
                    ? 'bg-theme-accent text-[var(--theme-accent-ink)]'
                    : 'text-theme-secondary hover:text-theme-primary'
                }`}
              >
                .repogee.yml
              </button>
              <button
                type="button"
                onClick={() => setTemplateTab('workflow')}
                class={`px-3 py-1.5 rounded-lg font-mono-code text-[11px] font-bold transition-colors cursor-pointer ${
                  templateTab() === 'workflow'
                    ? 'bg-theme-accent text-[var(--theme-accent-ink)]'
                    : 'text-theme-secondary hover:text-theme-primary'
                }`}
              >
                repogee.yml Action
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                templateTab() === 'config'
                  ? copyText('config', configYaml(), '.repogee.yml')
                  : copyText('workflow', workflowYaml(), 'Workflow YAML')
              }
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-theme-accent text-[var(--theme-accent-ink)] font-montserrat font-bold text-[10px] uppercase tracking-wider hover:bg-theme-primary hover:text-theme-bg transition-colors cursor-pointer"
            >
              {copied() === templateTab() ? <CheckIcon /> : <CopyIcon />}
              <span>{copied() === templateTab() ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        <div class="p-6">
          <pre class="m-0 bg-[#070A13] border border-[#223045] p-4 sm:p-5 rounded-2xl text-xs text-[#E6EEF8] font-mono-code overflow-x-auto leading-relaxed select-all">
            {templateTab() === 'config' ? configYaml() : workflowYaml()}
          </pre>
        </div>
      </section>

      <section class="bg-theme-card border border-theme-border rounded-3xl overflow-hidden">
        <div class="px-6 py-5 border-b border-theme-borderSub">
          <h2 class="font-montserrat text-base font-extrabold tracking-tight m-0 text-theme-primary">
            XP Scoring Reference
          </h2>
          <p class="text-xs text-theme-secondary font-hind mt-1 mb-0">
            Default experience weights applied by the Rust scoring engine.
          </p>
        </div>

        <div class="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div class="flex flex-col gap-2.5">
            <h3 class="font-mono-code text-[10px] font-bold text-theme-glaucous uppercase tracking-wider m-0">
              Base Actions
            </h3>
            <div class="flex flex-col rounded-2xl border border-theme-borderSub bg-theme-bg overflow-hidden">
              {BASE_ACTIONS.map((item) => (
                <div class="px-3.5 py-2.5 border-b border-theme-borderSub last:border-b-0 flex justify-between items-center gap-2">
                  <span class="text-xs text-theme-primary font-hind">{item.label}</span>
                  <span class="font-mono-code text-[11px] font-bold text-theme-accent shrink-0">
                    {item.xp}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div class="flex flex-col gap-2.5">
            <h3 class="font-mono-code text-[10px] font-bold text-theme-glaucous uppercase tracking-wider m-0">
              Feat Bonuses &amp; Streaks
            </h3>
            <div class="flex flex-col rounded-2xl border border-theme-borderSub bg-theme-bg overflow-hidden">
              {SPECIAL_BONUSES.map((item) => (
                <div class="px-3.5 py-2.5 border-b border-theme-borderSub last:border-b-0 flex justify-between items-center gap-2">
                  <span class="text-xs text-theme-primary font-hind">{item.label}</span>
                  <span class="font-mono-code text-[11px] font-bold text-theme-secondary shrink-0">
                    {item.xp}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
