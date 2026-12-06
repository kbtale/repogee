import { createEffect, createSignal, For, Show } from 'solid-js'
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
  buildBadgeUrl,
  buildCardMarkdown,
  buildCardUrl,
  deriveFeats,
  formatXPNumber,
  getLevelProgress,
  getStreakStatus,
} from '../utils/rpg'
import { CheckIcon, CloseIcon, CopyIcon, GitHubIcon, ShieldIcon } from './BrandIcons'
import { ClassSprite } from './ClassSprite'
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
  const [badgeImgFailed, setBadgeImgFailed] = createSignal(false)
  const [cardImgFailed, setCardImgFailed] = createSignal(false)

  createEffect(
    () => props.contributor?.username,
    () => {
      setBadgeImgFailed(false)
      setCardImgFailed(false)
    },
  )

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
            const badgeUrl = () => buildBadgeUrl(props.apiUrl, props.repoFullName, member().username)
            const cardUrl = () => buildCardUrl(props.apiUrl, props.repoFullName, member().username)
            const repoScoreHref = () =>
              `https://github.com/${props.repoFullName}/blob/${encodeURIComponent(branch())}/${scorePath()}`
            const badgeMd = () =>
              buildBadgeMarkdown(props.apiUrl, props.repoFullName, member().username, branch(), scorePath())
            const cardMd = () =>
              buildCardMarkdown(props.apiUrl, props.repoFullName, member().username, branch(), scorePath())
            const badgeHtml = () =>
              `<a href="${repoScoreHref()}"><img src="${badgeUrl()}" alt="Repogee ${member().username}" /></a>`
            const cardHtml = () =>
              `<a href="${repoScoreHref()}"><img src="${cardUrl()}" alt="Repogee Profile Card for ${member().username}" /></a>`

            const ringRadius = 31
            const ringCircumference = 2 * Math.PI * ringRadius
            const ringDashOffset = () =>
              ringCircumference * (1 - Math.max(0.04, progress().percent / 100))

            return (
              <div class="flex flex-col gap-6">
                <div class="flex items-start justify-between gap-4">
                  <div class="flex items-center gap-4 min-w-0">
                    <div class="relative w-[70px] h-[70px] flex items-center justify-center shrink-0">
                      <svg
                        class="absolute inset-0 w-full h-full -rotate-90"
                        viewBox="0 0 70 70"
                        aria-hidden="true"
                      >
                        <circle
                          cx="35"
                          cy="35"
                          r={ringRadius}
                          fill="none"
                          stroke="var(--theme-border)"
                          stroke-width="3"
                        />
                        <circle
                          cx="35"
                          cy="35"
                          r={ringRadius}
                          fill="none"
                          stroke="var(--theme-accent)"
                          stroke-width="3"
                          stroke-linecap="round"
                          stroke-dasharray={String(ringCircumference)}
                          stroke-dashoffset={String(ringDashOffset())}
                        />
                      </svg>
                      <ContributorAvatar
                        username={member().username}
                        sizeClass="w-13 h-13"
                        class="rounded-full border border-theme-border"
                      />
                      <span class="absolute -bottom-1 px-1.5 py-0.5 rounded-full bg-theme-accent text-[var(--theme-accent-ink)] font-mono-code text-[9px] font-extrabold leading-none shadow">
                        L{member().level}
                      </span>
                    </div>

                    <div class="min-w-0">
                      <div class="flex items-center gap-2 flex-wrap">
                        <DialogTitle class="font-montserrat text-xl font-extrabold text-theme-primary m-0 truncate">
                          @{member().username}
                        </DialogTitle>
                        <span class="font-mono-code text-[10px] font-bold px-2.5 py-0.5 rounded-lg bg-theme-bg border border-theme-border text-theme-secondary">
                          Rank #{props.rankIndex + 1}
                        </span>
                      </div>
                      <div class="flex items-center gap-2 mt-1.5">
                        <ClassSprite className={member().class} size={22} framed animated />
                        <DialogDescription class="font-mono-code text-xs text-theme-secondary m-0 truncate">
                          {member().class}:{' '}
                          <span class="text-theme-primary font-semibold">{member().subclass}</span>
                        </DialogDescription>
                      </div>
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
                      class="p-2 rounded-xl border border-theme-border/60 text-theme-secondary hover:text-theme-primary hover:bg-theme-border-sub transition-colors shrink-0 cursor-pointer"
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
                      Embed Studio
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
                          <div class="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => copySnippet('badge-md', badgeMd(), 'Badge Markdown')}
                              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-theme-accent text-[var(--theme-accent-ink)] font-montserrat font-bold text-[10px] uppercase tracking-wider hover:bg-theme-primary hover:text-theme-bg transition-colors cursor-pointer"
                            >
                              {copiedKey() === 'badge-md' ? <CheckIcon /> : <CopyIcon />}
                              <span>{copiedKey() === 'badge-md' ? 'Copied' : 'Markdown'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => copySnippet('badge-html', badgeHtml(), 'Badge HTML')}
                              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-theme-border text-theme-secondary hover:border-theme-accent hover:text-theme-accent font-montserrat font-bold text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                            >
                              {copiedKey() === 'badge-html' ? <CheckIcon /> : <CopyIcon />}
                              <span>{copiedKey() === 'badge-html' ? 'Copied' : 'HTML'}</span>
                            </button>
                          </div>
                        </div>

                        <Show
                          when={!badgeImgFailed()}
                          fallback={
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
                          }
                        >
                          <img
                            src={badgeUrl()}
                            alt={`Live Repogee badge for ${member().username}`}
                            onError={() => setBadgeImgFailed(true)}
                            class="h-7 w-auto self-start rounded-md"
                          />
                        </Show>

                        <pre class="m-0 p-3 rounded-xl bg-[#070A13] border border-[#223045] text-[11px] font-mono-code text-[#E6EEF8] overflow-x-auto select-all">
                          {badgeMd()}
                        </pre>
                      </div>

                      <div class="p-4 rounded-2xl bg-theme-bg border border-theme-borderSub flex flex-col gap-3">
                        <div class="flex items-center justify-between gap-2 flex-wrap">
                          <span class="font-montserrat font-bold text-xs uppercase tracking-wider text-theme-primary">
                            RPG Profile Card SVG
                          </span>
                          <div class="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => copySnippet('card-md', cardMd(), 'Profile Card Markdown')}
                              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-theme-accent text-[var(--theme-accent-ink)] font-montserrat font-bold text-[10px] uppercase tracking-wider hover:bg-theme-primary hover:text-theme-bg transition-colors cursor-pointer"
                            >
                              {copiedKey() === 'card-md' ? <CheckIcon /> : <CopyIcon />}
                              <span>{copiedKey() === 'card-md' ? 'Copied' : 'Markdown'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => copySnippet('card-html', cardHtml(), 'Profile Card HTML')}
                              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-theme-border text-theme-secondary hover:border-theme-accent hover:text-theme-accent font-montserrat font-bold text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                            >
                              {copiedKey() === 'card-html' ? <CheckIcon /> : <CopyIcon />}
                              <span>{copiedKey() === 'card-html' ? 'Copied' : 'HTML'}</span>
                            </button>
                          </div>
                        </div>

                        <Show
                          when={!cardImgFailed()}
                          fallback={
                            <div class="rounded-2xl border border-[#2A3644] bg-[#0B101D] p-4 text-[#F7F7FF] flex flex-col gap-3 max-w-[440px]">
                              <div class="flex items-center justify-between gap-3">
                                <div class="flex items-center gap-2.5 min-w-0">
                                  <ShieldIcon class="w-6 h-6 shrink-0" />
                                  <div class="min-w-0">
                                    <div class="font-montserrat font-extrabold text-sm truncate">
                                      @{member().username}
                                    </div>
                                    <div class="font-mono-code text-[11px] text-[#BDD5EA] truncate">
                                      {member().class}: {member().subclass}
                                    </div>
                                  </div>
                                </div>
                                <span class="px-2.5 py-1 rounded-lg bg-[#FE5F55] text-[#070A13] font-mono-code text-xs font-extrabold shrink-0">
                                  LVL {member().level}
                                </span>
                              </div>
                              <div class="h-2 rounded-full bg-[#161F2C] overflow-hidden">
                                <div
                                  class="h-full rounded-full bg-[#FE5F55]"
                                  style={{ width: `${Math.max(4, progress().percent)}%` }}
                                />
                              </div>
                              <div class="flex items-center justify-between font-mono-code text-[10px] text-[#9BB4D0]">
                                <span>{formatXPNumber(member().xp)} XP</span>
                                <span>{props.repoFullName}</span>
                              </div>
                            </div>
                          }
                        >
                          <img
                            src={cardUrl()}
                            alt={`Live Repogee profile card for ${member().username}`}
                            onError={() => setCardImgFailed(true)}
                            class="w-full max-w-[440px] h-auto rounded-xl border border-theme-border"
                          />
                        </Show>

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
