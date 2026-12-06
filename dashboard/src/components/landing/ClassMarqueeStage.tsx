import { createSignal, For } from 'solid-js'
import { ClassSprite } from '../ClassSprite'

interface RpgClassItem {
  className: string
  subclass: string
  ext: string[]
  summary: string
}

const ROW_ONE: RpgClassItem[] = [
  {
    className: 'Systems Engineer',
    subclass: 'Rust Vanguard',
    ext: ['.rs', '.c', '.zig'],
    summary: 'Awarded to contributors shipping native runtimes, CLIs, and zero-overhead systems code.',
  },
  {
    className: 'Frontend Artisan',
    subclass: 'TypeScript Sculptor',
    ext: ['.tsx', '.ts', '.svelte'],
    summary: 'Earned by crafting interactive interfaces, typed components, and responsive web views.',
  },
  {
    className: 'IaC Architect',
    subclass: 'Terraform Terraformer',
    ext: ['.tf', '.hcl', '.nix'],
    summary: 'Assigned when shaping cloud topology, declarative infrastructure, and reproducible environments.',
  },
  {
    className: 'Data Alchemist',
    subclass: 'Python Sorcerer',
    ext: ['.py', '.ipynb', '.jl'],
    summary: 'Unlocked by building data pipelines, analytical notebooks, and machine learning workflows.',
  },
  {
    className: 'DevOps Engineer',
    subclass: 'Docker Commander',
    ext: ['Dockerfile', '.yml', '.sh'],
    summary: 'Earned by hardening container builds, release automation, and deployment pipelines.',
  },
  {
    className: 'Backend Developer',
    subclass: 'Go Architect',
    ext: ['.go', '.ex', '.java'],
    summary: 'Awarded for shipping resilient APIs, distributed workers, and server backends.',
  },
  {
    className: 'Compute Architect',
    subclass: 'CUDA Accelerator',
    ext: ['.cu', '.wgsl', '.cl'],
    summary: 'Unlocked by writing GPU kernels, parallel compute graphs, and high-throughput shaders.',
  },
  {
    className: 'Mobile Developer',
    subclass: 'Swift Operator',
    ext: ['.swift', '.kt', '.dart'],
    summary: 'Earned by delivering native iOS, Android, and cross-platform mobile experiences.',
  },
  {
    className: 'Protocol Arbiter',
    subclass: 'Protobuf Sentinel',
    ext: ['.proto', '.graphql'],
    summary: 'Assigned to engineers defining wire schemas, RPC interfaces, and typed API contracts.',
  },
  {
    className: 'Red Team Operator',
    subclass: 'Security Infiltrator',
    ext: ['.yar', '.nse', '.rego'],
    summary: 'Earned through offensive testing rules, exploit checks, and policy auditing.',
  },
  {
    className: 'Style Sculptor',
    subclass: 'CSS Weaver',
    ext: ['.css', '.scss'],
    summary: 'Unlocked by refining design tokens, layout geometry, and visual craft.',
  },
  {
    className: 'Database Administrator',
    subclass: 'SQL Archivist',
    ext: ['.sql', '.prisma'],
    summary: 'Awarded for crafting relational schemas, migrations, and query performance.',
  },
  {
    className: 'Chronicler',
    subclass: 'Markdown Scribe',
    ext: ['.md', '.mdx', '.rst'],
    summary: 'Earned by maintaining architecture specs, contributor guides, and clear documentation.',
  },
  {
    className: 'QA Engineer',
    subclass: 'Playwright Tester',
    ext: ['.spec.ts', '.test.ts'],
    summary: 'Assigned for defending regressions with automated end-to-end and integration suites.',
  },
]

const ROW_TWO: RpgClassItem[] = [
  {
    className: 'Virtual Architect',
    subclass: 'GLSL Weaver',
    ext: ['.glsl', '.hlsl', '.unity'],
    summary: 'Unlocked by building real-time shaders, rendering passes, and interactive worlds.',
  },
  {
    className: 'FPGA Engineer',
    subclass: 'Verilog Alchemist',
    ext: ['.v', '.sv', '.vhd'],
    summary: 'Earned by synthesizing hardware logic, RTL modules, and silicon testbenches.',
  },
  {
    className: 'Blue Team Operator',
    subclass: 'Defense Specter',
    ext: ['.sentinel', '.rules'],
    summary: 'Assigned for defensive detection engineering, alerting rules, and threat hardening.',
  },
  {
    className: 'Code Sanitarian',
    subclass: 'Biome Purifier',
    ext: ['biome.json', 'ruff.toml'],
    summary: 'Earned by keeping repositories clean with lint rules, formatters, and static analysis.',
  },
  {
    className: 'Declarative Mathematician',
    subclass: 'Haskell Purist',
    ext: ['.hs', '.ml', '.elm'],
    summary: 'Unlocked by writing pure functional code, algebraic types, and formal logic.',
  },
  {
    className: 'Logic Inquisitor',
    subclass: 'Prolog Inquisitor',
    ext: ['.pl', '.dl', '.smt2'],
    summary: 'Awarded for constraint solvers, declarative queries, and formal verification.',
  },
  {
    className: 'Bioinformatician',
    subclass: 'Genomic Sequencer',
    ext: ['.fasta', '.vcf', '.r'],
    summary: 'Earned by advancing computational biology pipelines and genomic tooling.',
  },
  {
    className: 'NoSQL Specialist',
    subclass: 'Document Indexer',
    ext: ['.cql', '.bson', '.cypher'],
    summary: 'Unlocked by modeling document stores, graph indexes, and wide-column schemas.',
  },
  {
    className: 'Codec Keeper',
    subclass: 'Media Keeper',
    ext: ['.av1', '.mkv', '.srt'],
    summary: 'Assigned for video encoding pipelines, container tooling, and streaming codecs.',
  },
  {
    className: '3D Designer',
    subclass: 'Blender Sculptor',
    ext: ['.blend', '.glb', '.obj'],
    summary: 'Earned by authoring 3D meshes, spatial scenes, and interactive geometry assets.',
  },
  {
    className: 'Acoustic Designer',
    subclass: 'DSP Composer',
    ext: ['.dsp', '.sfz', '.midi'],
    summary: 'Unlocked by creating digital signal processors, synthesizers, and audio engines.',
  },
  {
    className: 'PCB Layout Engineer',
    subclass: 'KiCad Circuit Weaver',
    ext: ['.kicad_pcb', '.sch'],
    summary: 'Awarded for schematic capture, trace routing, and open hardware board layouts.',
  },
  {
    className: 'Desktop Configurator',
    subclass: 'Dotfiles Integrator',
    ext: ['.desktop', '.conf'],
    summary: 'Earned by packaging desktop environments, shell tooling, and workstation configs.',
  },
]

const XP_EVENTS = [
  { label: 'Merged pull request', xp: '+50 XP' },
  { label: 'Approved code review', xp: '+25 XP' },
  { label: 'Detailed issue report', xp: '+15 XP' },
  { label: 'Published release', xp: '+100 XP' },
]

const FEAT_BADGES = ['Guild Leader', 'Refactoring Wizard', 'Precision Strike', 'Bug Squasher', 'Clean Slate']

export function ClassMarqueeStage() {
  const [selected, setSelected] = createSignal<RpgClassItem>(ROW_ONE[0])

  const renderChip = (item: RpgClassItem) => {
    const isActive = () => selected().subclass === item.subclass
    return (
      <button
        type="button"
        onClick={() => setSelected(item)}
        class={`mx-2 px-4 py-3 rounded-2xl border transition-[border-color,background-color,transform] duration-150 flex items-center gap-3 shrink-0 cursor-pointer hover:-translate-y-0.5 ${
          isActive()
            ? 'border-theme-accent bg-[var(--theme-accent-soft)]'
            : 'border-theme-border bg-theme-card hover:border-theme-glaucous'
        }`}
      >
        <ClassSprite className={item.className} size={22} framed />
        <span class="font-mono-code text-[11px] font-bold px-2 py-0.5 rounded-md bg-theme-bg text-theme-accent border border-theme-borderSub">
          {item.ext[0]}
        </span>
        <div class="text-left">
          <div class="font-montserrat font-extrabold text-sm text-theme-primary leading-tight">
            {item.subclass}
          </div>
          <div class="font-mono-code text-[10px] text-theme-secondary mt-0.5">
            {item.className}
          </div>
        </div>
      </button>
    )
  }

  return (
    <section id="classes" class="w-full py-20 sm:py-28 border-t border-theme-border/60">
      <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <h2 class="font-montserrat text-4xl sm:text-5xl lg:text-6xl font-extrabold text-theme-primary tracking-tight leading-[1.04] m-0">
          27 classes.
          <span class="text-theme-accent"> Earned by diff.</span>
        </h2>
        <p class="font-molengo text-lg text-theme-secondary m-0 max-w-md">
          Ship Rust, become a Rust Vanguard. Ship Terraform, become a Terraformer. Pick any class below.
        </p>
      </div>

      <div class="marquee-shell flex flex-col gap-3.5 py-2">
        <div class="marquee-track">
          <For each={[...ROW_ONE, ...ROW_ONE]}>{(item) => renderChip(item)}</For>
        </div>
        <div class="marquee-track-reverse">
          <For each={[...ROW_TWO, ...ROW_TWO]}>{(item) => renderChip(item)}</For>
        </div>
      </div>

      <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 mt-10 flex flex-col gap-6">
        <div class="rounded-3xl border border-theme-border bg-theme-card p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div class="flex items-start gap-4 sm:gap-5 min-w-0 max-w-2xl">
            <ClassSprite className={selected().className} size={52} framed animated class="mt-0.5" />
            <div class="flex flex-col gap-2.5 min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-mono-code text-xs font-bold uppercase tracking-wider text-theme-accent">
                  {selected().className}
                </span>
                <For each={selected().ext}>
                  {(ext) => (
                    <span class="font-mono-code text-[11px] px-2 py-0.5 rounded bg-theme-bg border border-theme-border text-theme-secondary">
                      {ext}
                    </span>
                  )}
                </For>
              </div>
              <div class="font-montserrat font-extrabold text-2xl sm:text-3xl text-theme-primary">
                {selected().subclass}
              </div>
              <p class="font-hind text-sm sm:text-base text-theme-secondary m-0 leading-relaxed">
                {selected().summary}
              </p>
            </div>
          </div>

          <div class="flex flex-col sm:flex-row items-start sm:items-center gap-4 shrink-0">
            <div class="inline-flex items-stretch rounded-lg overflow-hidden border border-theme-border font-mono-code text-xs shadow-md max-w-full">
              <span class="px-3 py-2 bg-[#0E1322] text-[#F7F7FF] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0">
                <ClassSprite className={selected().className} size={16} />
                <span>@contributor</span>
              </span>
              <span class="px-3 py-2 bg-[#FE5F55] text-[#070A13] font-extrabold whitespace-nowrap shrink-0">
                LVL 14
              </span>
              <span class="px-3 py-2 bg-[#161F2C] text-[#BDD5EA] whitespace-nowrap truncate">
                {selected().subclass}
              </span>
            </div>

            <a
              href="https://github.com/kbtale/repogee/blob/main/src/engine/classes.rs"
              target="_blank"
              rel="noopener noreferrer"
              class="group inline-flex items-center gap-1.5 font-mono-code text-xs font-bold uppercase tracking-wider text-theme-primary hover:text-theme-accent transition-colors no-underline"
            >
              <span>Source</span>
              <svg
                class="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </a>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div class="rounded-3xl border border-theme-border bg-theme-card p-6 flex flex-col justify-between gap-5">
            <div>
              <h3 class="font-montserrat font-extrabold text-lg text-theme-primary m-0">
                Real work earns XP
              </h3>
              <p class="font-hind text-sm text-theme-secondary mt-1.5 mb-0 leading-relaxed">
                Every merged change, review, issue, and release adds directly to your contributor profile.
              </p>
            </div>
            <div class="divide-y divide-theme-borderSub rounded-2xl border border-theme-borderSub bg-theme-bg px-4 py-1">
              <For each={XP_EVENTS}>
                {(row) => (
                  <div class="flex items-center justify-between py-2.5 text-xs">
                    <span class="font-hind font-medium text-theme-secondary">{row.label}</span>
                    <span class="font-mono-code font-bold text-theme-accent">{row.xp}</span>
                  </div>
                )}
              </For>
            </div>
          </div>

          <div class="rounded-3xl border border-theme-border bg-theme-card p-6 flex flex-col justify-between gap-5">
            <div>
              <h3 class="font-montserrat font-extrabold text-lg text-theme-primary m-0">
                Momentum multipliers
              </h3>
              <p class="font-hind text-sm text-theme-secondary mt-1.5 mb-0 leading-relaxed">
                Consistent shipping compounds your XP without rewarding noisy micro-commits.
              </p>
            </div>
            <div class="flex flex-col gap-3.5">
              <div class="rounded-2xl border border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] p-4 flex items-center justify-between gap-3">
                <div>
                  <div class="font-montserrat font-bold text-sm text-theme-primary">
                    Daily Streak
                  </div>
                  <div class="font-mono-code text-[11px] text-theme-secondary mt-0.5">
                    Active within 24 hours
                  </div>
                </div>
                <span class="font-mono-code text-base font-extrabold text-theme-accent shrink-0">
                  +15%
                </span>
              </div>

              <div class="rounded-2xl border border-theme-borderSub bg-theme-bg p-4 flex items-center justify-between gap-3">
                <div>
                  <div class="font-montserrat font-bold text-sm text-theme-primary">
                    3-Day Momentum
                  </div>
                  <div class="font-mono-code text-[11px] text-theme-secondary mt-0.5">
                    Active within 24 to 72 hours
                  </div>
                </div>
                <span class="font-mono-code text-base font-extrabold text-theme-primary shrink-0">
                  +10%
                </span>
              </div>
            </div>
          </div>

          <div class="rounded-3xl border border-theme-border bg-theme-card p-6 flex flex-col justify-between gap-5">
            <div>
              <h3 class="font-montserrat font-extrabold text-lg text-theme-primary m-0">
                Feats &amp; character sheets
              </h3>
              <p class="font-hind text-sm text-theme-secondary mt-1.5 mb-0 leading-relaxed">
                Click any contributor in the dashboard to inspect earned feats, level progress, and copyable README badges.
              </p>
            </div>
            <div class="flex flex-col gap-4">
              <div class="flex flex-wrap gap-2">
                <For each={FEAT_BADGES}>
                  {(feat) => (
                    <span class="px-3 py-1.5 rounded-xl border border-theme-border bg-theme-bg font-mono-code text-[11px] font-semibold text-theme-primary">
                      {feat}
                    </span>
                  )}
                </For>
              </div>
              <div class="rounded-xl border border-theme-borderSub bg-theme-bg px-3.5 py-2.5 font-mono-code text-[11px] text-theme-secondary">
                Class stability guards keep one-off README edits from wiping your specialty.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
