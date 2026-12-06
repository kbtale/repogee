import { createSignal, For, Show } from 'solid-js'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/solid/dialog'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/solid/tabs'
import type { Contributor } from '../types'
import {
  buildBadgeMarkdown,
  buildCardMarkdown,
  deriveFeats,
  formatXPNumber,
  getLevelProgress,
  getStreakStatus,
} from '../utils/rpg'
import { CheckIcon, CloseIcon, CopyIcon, GitHubIcon, ShieldIcon } from './BrandIcons'
import { ContributorAvatar } from './ContributorAvatar'
import { LevelBadge } from './LevelBadge'
import { XPProgressBar } from './XPProgressBar'

interface CharacterSheetDialogProps {
  contributor: Contributor | null
  rankIndex: number
  repoFullName: string
  defaultBranch?: string
  scorePath?: string
  apiUrl: string
  onClose: () => void
  onNotify: (message: string) => void
}

export function CharacterSheetDialog(props: CharacterSheetDialogProps) {
  const [copiedKey, setCopiedKey] = createSignal<string | null>(null)
  const [sheetTab, setSheetTab] = createSignal('feats')

  const copySnippet = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      props.onNotify(`${label} copied to clipboard`)
      setTimeout(() => {
        if (copiedKey() === key) setCopiedKey(null)
      }, 2000)
    } catch {
      props.onNotify('Clipboard unavailable in this browser context')
    }
  }

  return (
    <Dialog
      open={props.contributor !== null}
      onOpenChange={(next) => {
        if (!next) props.onClose()
      }}
    >
      <DialogBackdrop />
      <DialogContent class="bg-theme-card border border-theme-border rounded-3xl p-6 sm:p-8 max-w-xl w-[calc(100vw-2rem)] shadow-2xl text-theme-primary">
        <Show when={props.contributor}>
          {(member) => {
            const progress = () => getLevelProgress(member().xp)
            const streak = () => getStreakStatus(member().last_active)
            const feats = () => deriveFeats(member(), props.rankIndex)
            const branch = () => props.defaultBranch || 'HEAD'
            const scorePath = () => props.scorePath || 'SCORE.md'
            const badgeMd = () =>
              buildBadgeMarkdown(props.apiUrl, props.repoFullName, member().username, branch(), scorePath())
            const cardMd = () =>
              buildCardMarkdown(props.apiUrl, props.repoFullName, member().username, branch(), scorePath())

            return (
              <div class="flex flex-col gap-6">
                <div class="flex items-start justify-between gap-4">
                  <div class="flex items-center gap-4 min-w-0">
                    <ContributorAvatar
                      username={member().username}
                      sizeClass="w-14 h-14"
                      class="border-2 border-theme-accent rounded-2xl"
                    />
                    <div class="min-w-0">
                      <div class="flex items-center gap-2 flex-wrap">
                        <DialogTitle class="font-montserrat text-xl font-extrabold text-theme-primary m-0 truncate">
                          @{member().username}
                        </DialogTitle>
                        <span class="font-mono-code text-[10px] font-bold px-2.5 py-0.5 rounded-lg bg-theme-bg border border-theme-border text-theme-secondary">
                          Rank #{props.rankIndex + 1}
                        </span>
                      </div>
                      <DialogDescription class="font-mono-code text-xs text-theme-secondary m-0 mt-1">
                        {member().class}: <span class="text-theme-primary font-semibold">{member().subclass}</span>
                      </DialogDescription>
                    </div>
                  </div>

                  <div class="flex items-center gap-1.5 shrink-0">
                    <a
                      href={`https://github.com/${encodeURIComponent(member().username)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${member().username} on GitHub`}
                      class="p-2 rounded-xl border border-theme-border/60 text-theme-secondary hover:text-theme-primary hover:border-theme-accent transition-colors flex items-center justify-center"
                    >
                      <GitHubIcon class="w-4 h-4" />
                    </a>
                    <DialogClose
                      aria-label="Close character sheet"
                      class="p-2 rounded-xl border border-theme-border/60 text-theme-secondary hover:text-theme-primary hover:bg-theme-border-sub transition-colors shrink-0"
                    >
                      <CloseIcon class="w-4 h-4" />
                    </DialogClose>
                  </div>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-theme-bg border border-theme-borderSub">
                  <LevelBadge level={member().level} xp={member().xp} />
                  <div class="flex items-center gap-2 text-xs font-mono-code">
                    <span
                      class={`w-2 h-2 rounded-full ${streak().active ? 'bg-theme-accent' : 'bg-theme-border'}`}
                    />
                    <span class="font-semibold text-theme-primary">{streak().label}</span>
                    <span class="text-theme-secondary">({streak().multiplier})</span>
                  </div>
                </div>

                <XPProgressBar
                  xp={member().xp}
                  nextLevelXP={progress().nextThreshold}
                  percent={progress().percent}
                  label={`Level ${progress().level} to Level ${progress().level + 1} (${formatXPNumber(progress().xpNeededForNext)} XP needed)`}
                />

                <Tabs
                  value={sheetTab()}
                  onValueChange={(next) => {
                    if (next) setSheetTab(next)
                  }}
                  class="flex flex-col gap-4"
                >
                  <TabsList
                    aria-label="Character sheet sections"
                    class="inline-flex p-1 rounded-xl bg-theme-bg border border-theme-border w-fit"
                  >
                    <TabsTab
                      value="feats"
                      class={`px-4 py-1.5 rounded-lg text-[11px] font-montserrat font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                        sheetTab() === 'feats'
                          ? 'bg-theme-accent text-[var(--theme-accent-ink)]'
                          : 'text-theme-secondary hover:text-theme-primary'
                      }`}
                    >
                      Unlocked Feats
                    </TabsTab>
                    <TabsTab
                      value="embed"
                      class={`px-4 py-1.5 rounded-lg text-[11px] font-montserrat font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                        sheetTab() === 'embed'
                          ? 'bg-theme-accent text-[var(--theme-accent-ink)]'
                          : 'text-theme-secondary hover:text-theme-primary'
                      }`}
                    >
                      Embed Badges
                    </TabsTab>
                  </TabsList>

                  <TabsPanel value="feats">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <For each={feats()}>
                        {(feat) => (
                          <div class="p-3.5 rounded-2xl bg-theme-bg border border-theme-borderSub flex flex-col gap-1">
                            <div class="flex items-center justify-between gap-2">
                              <span class="font-montserrat font-bold text-xs text-theme-primary">
                                {feat.title}
                              </span>
                              <span
                                class={`badge ${feat.tier === 'gold' || feat.tier === 'accent' ? 'badge-accent' : 'badge-secondary'}`}
                              >
                                {feat.tier === 'gold' ? 'Rare' : feat.tier === 'accent' ? 'Active' : 'Class'}
                              </span>
                            </div>
                            <p class="text-xs text-theme-secondary font-hind m-0 leading-snug">
                              {feat.detail}
                            </p>
                          </div>
                        )}
                      </For>
                    </div>
                  </TabsPanel>

                  <TabsPanel value="embed">
                    <div class="flex flex-col gap-4">
                      <div class="p-4 rounded-2xl bg-theme-bg border border-theme-borderSub flex flex-col gap-3">
                        <div class="flex items-center justify-between gap-2 flex-wrap">
                          <span class="font-montserrat font-bold text-xs uppercase tracking-wider text-theme-primary">
                            Compact SVG Badge
                          </span>
                          <button
                            type="button"
                            onClick={() => copySnippet('badge', badgeMd(), 'Badge Markdown')}
                            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-theme-accent text-[var(--theme-accent-ink)] font-montserrat font-bold text-[10px] uppercase tracking-wider hover:bg-theme-primary hover:text-theme-bg transition-colors cursor-pointer"
                          >
                            {copiedKey() === 'badge' ? <CheckIcon /> : <CopyIcon />}
                            <span>{copiedKey() === 'badge' ? 'Copied' : 'Copy Markdown'}</span>
                          </button>
                        </div>

                        <div class="inline-flex items-stretch rounded-lg overflow-hidden border border-theme-border font-mono-code text-[11px] w-fit max-w-full">
                          <span class="px-2.5 py-1.5 bg-[#0E1322] text-[#F7F7FF] font-semibold flex items-center gap-1.5 shrink-0">
                            <ShieldIcon class="w-3.5 h-3.5 shrink-0" />
                            <span>@{member().username}</span>
                          </span>
                          <span class="px-2.5 py-1.5 bg-[#FE5F55] text-[#070A13] font-extrabold shrink-0">
                            LVL {member().level}
                          </span>
                          <span class="px-2.5 py-1.5 bg-[#161F2C] text-[#BDD5EA] truncate">
                            {member().subclass}
                          </span>
                        </div>

                        <pre class="m-0 p-3 rounded-xl bg-[#070A13] border border-[#223045] text-[11px] font-mono-code text-[#E6EEF8] overflow-x-auto select-all">
                          {badgeMd()}
                        </pre>
                      </div>

                      <div class="p-4 rounded-2xl bg-theme-bg border border-theme-borderSub flex flex-col gap-3">
                        <div class="flex items-center justify-between gap-2 flex-wrap">
                          <span class="font-montserrat font-bold text-xs uppercase tracking-wider text-theme-primary">
                            RPG Profile Card SVG
                          </span>
                          <button
                            type="button"
                            onClick={() => copySnippet('card', cardMd(), 'Profile Card Markdown')}
                            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-theme-border text-theme-primary font-montserrat font-bold text-[10px] uppercase tracking-wider hover:border-theme-accent hover:text-theme-accent transition-colors cursor-pointer"
                          >
                            {copiedKey() === 'card' ? <CheckIcon /> : <CopyIcon />}
                            <span>{copiedKey() === 'card' ? 'Copied' : 'Copy Card'}</span>
                          </button>
                        </div>
                        <pre class="m-0 p-3 rounded-xl bg-[#070A13] border border-[#223045] text-[11px] font-mono-code text-[#E6EEF8] overflow-x-auto select-all">
                          {cardMd()}
                        </pre>
                      </div>
                    </div>
                  </TabsPanel>
                </Tabs>
              </div>
            )
          }}
        </Show>
      </DialogContent>
    </Dialog>
  )
}
