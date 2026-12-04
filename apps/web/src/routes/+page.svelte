<script lang="ts">
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import Bot from '@lucide/svelte/icons/bot';
  import Brain from '@lucide/svelte/icons/brain';
  import CircleCheck from '@lucide/svelte/icons/circle-check';
  import CircleDashed from '@lucide/svelte/icons/circle-dashed';
  import Cpu from '@lucide/svelte/icons/cpu';
  import Database from '@lucide/svelte/icons/database';
  import FolderTree from '@lucide/svelte/icons/folder-tree';
  import Radio from '@lucide/svelte/icons/radio';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import Terminal from '@lucide/svelte/icons/terminal';
  import Workflow from '@lucide/svelte/icons/workflow';
  import type { Component } from 'svelte';

  interface Subsystem {
    readonly name: string;
    readonly module: string;
    readonly state: string;
    readonly summary: string;
    readonly icon: Component;
  }

  interface Metric {
    readonly value: string;
    readonly label: string;
  }

  interface Phase {
    readonly step: number;
    readonly title: string;
    readonly detail: string;
    readonly done: boolean;
  }

  const metrics: readonly Metric[] = [
    { value: '21', label: 'Database tables' },
    { value: '15', label: 'Typed enums' },
    { value: '8', label: 'Bot tools' },
    { value: '1', label: 'Shared computer per workspace' },
  ];

  const subsystems: readonly Subsystem[] = [
    {
      name: 'Control Plane API',
      module: '@grove/api',
      state: 'Scaffolded',
      summary: 'Bun and Hono server with validated environment, CORS, and secure headers.',
      icon: Cpu,
    },
    {
      name: 'Relational and Vector Store',
      module: '@grove/db',
      state: 'Schema ready',
      summary: 'Drizzle on PostgreSQL with pgvector HNSW indexes for hybrid memory search.',
      icon: Database,
    },
    {
      name: 'Agent Runtime',
      module: '@grove/runtime',
      state: 'Interfaces ready',
      summary: 'Sandbox, shell, browser, file, and memory tool contracts for every bot run.',
      icon: Terminal,
    },
    {
      name: 'Realtime Protocol',
      module: '@grove/shared',
      state: 'Typed',
      summary:
        'One event union streams tokens, tool calls, and file diffs over SSE and WebSockets.',
      icon: Radio,
    },
  ];

  const capabilities: readonly { readonly label: string; readonly icon: Component }[] = [
    { label: 'Long-lived bots', icon: Bot },
    { label: 'Shared memory', icon: Brain },
    { label: 'Shared computer', icon: FolderTree },
    { label: 'Routines', icon: Workflow },
  ];

  const phases: readonly Phase[] = [
    {
      step: 1,
      title: 'Architecture and scaffolding',
      detail: 'Monorepo, configuration, and the full database schema.',
      done: true,
    },
    {
      step: 2,
      title: 'Data layer and auth',
      detail: 'Queries, sessions, and workspace multi-tenancy.',
      done: false,
    },
    {
      step: 3,
      title: 'Agent runtime',
      detail: 'Sandbox manager, tool-calling loop, and streaming transcripts.',
      done: false,
    },
    {
      step: 4,
      title: 'Frontend application',
      detail: 'Dashboard, transcript viewer, memory explorer, and file browser.',
      done: false,
    },
    {
      step: 5,
      title: 'Polish and deployment',
      detail: 'Rate limiting, observability, Docker, and hosting guides.',
      done: false,
    },
  ];
</script>

<svelte:head>
  <title>Grove — Multi-Agent Control Plane</title>
  <meta
    name="description"
    content="Self-hosted control plane for long-lived Grok Bots sharing one persistent computer and a hybrid memory substrate."
  />
</svelte:head>

<div class="relative isolate overflow-hidden">
  <div class="grove-aurora" aria-hidden="true"></div>
  <div class="grove-grid" aria-hidden="true"></div>

  <header class="mx-auto flex max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
    <a
      href="/"
      class="flex items-center gap-2.5 rounded-md focus-visible:outline-2"
      aria-label="Grove home"
    >
      <span
        class="bg-primary text-primary-foreground grid h-8 w-8 place-items-center rounded-lg shadow-[0_6px_18px_-6px_rgb(180_83_42/0.9)]"
        aria-hidden="true"
      >
        <Sparkles class="h-4 w-4" />
      </span>
      <span class="text-base font-semibold tracking-tight">Grove</span>
    </a>

    <div
      class="border-border bg-card/70 flex items-center gap-2 rounded-full border py-1.5 pr-3 pl-2.5 backdrop-blur"
      role="status"
    >
      <span class="grove-pulse inline-block h-2 w-2 rounded-full bg-[#5c8d62]" aria-hidden="true"
      ></span>
      <span class="text-muted-foreground font-mono text-xs">Phase 1 complete</span>
    </div>
  </header>

  <main
    id="main-content"
    class="mx-auto flex max-w-5xl flex-col gap-14 px-4 pt-10 pb-20 sm:px-6 sm:pt-16"
  >
    <section class="flex flex-col items-start gap-6" aria-labelledby="hero-heading">
      <p
        class="grove-rise border-primary/40 bg-primary/10 inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[0.7rem] tracking-widest text-[#e0885c] uppercase"
        style="--i: 0"
      >
        <Sparkles class="h-3 w-3" aria-hidden="true" />
        Multi-agent control plane
      </p>

      <h1
        id="hero-heading"
        class="grove-rise max-w-3xl text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl"
        style="--i: 1"
      >
        Bots that remember, <span class="grove-gradient-text">share a computer</span>, and keep
        working.
      </h1>

      <p
        class="grove-rise text-muted-foreground max-w-2xl text-base leading-relaxed text-pretty sm:text-lg"
        style="--i: 2"
      >
        Grove is a self-hosted home for long-lived Grok Bots. They share one persistent Linux
        machine and a hybrid pgvector and Markdown memory, while you watch every token, tool call,
        and file diff as it happens.
      </p>

      <ul class="grove-rise flex flex-wrap gap-2" style="--i: 3" aria-label="Core capabilities">
        {#each capabilities as capability (capability.label)}
          {@const Icon = capability.icon}
          <li
            class="border-border bg-card/60 text-card-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm backdrop-blur"
          >
            <Icon class="h-4 w-4 text-[#e0885c]" aria-hidden="true" />
            {capability.label}
          </li>
        {/each}
      </ul>

      <div class="grove-rise flex flex-wrap items-center gap-3 pt-2" style="--i: 4">
        <a
          href="#subsystems"
          class="group bg-primary text-primary-foreground inline-flex h-11 items-center gap-2 rounded-lg px-5 text-sm font-medium shadow-[0_10px_28px_-10px_rgb(180_83_42/0.95)] transition hover:bg-[#c96237] hover:shadow-[0_14px_34px_-10px_rgb(201_98_55/1)] active:translate-y-px"
        >
          Explore the foundation
          <ArrowRight
            class="h-4 w-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </a>
        <a
          href="#roadmap"
          class="border-border bg-card/60 text-foreground hover:border-primary/60 hover:bg-accent inline-flex h-11 items-center rounded-lg border px-5 text-sm font-medium backdrop-blur transition active:translate-y-px"
        >
          View the roadmap
        </a>
      </div>
    </section>

    <section aria-label="Foundation at a glance">
      <dl
        class="grove-rise border-border bg-card/60 grid grid-cols-2 overflow-hidden rounded-xl border backdrop-blur sm:grid-cols-4"
        style="--i: 5"
      >
        {#each metrics as metric, index (metric.label)}
          <div
            class="flex flex-col gap-1 p-4 sm:p-5 {index % 2 === 1
              ? 'border-border border-l'
              : ''} {index > 1 ? 'border-border border-t sm:border-t-0' : ''} {index > 0
              ? 'sm:border-border sm:border-l'
              : ''}"
          >
            <dt class="text-muted-foreground order-2 text-xs leading-snug">{metric.label}</dt>
            <dd class="text-foreground order-1 text-3xl font-semibold tracking-tight tabular-nums">
              {metric.value}
            </dd>
          </div>
        {/each}
      </dl>
    </section>

    <section
      id="subsystems"
      class="flex scroll-mt-6 flex-col gap-5"
      aria-labelledby="subsystems-heading"
    >
      <div class="flex flex-col gap-1.5">
        <h2 id="subsystems-heading" class="text-2xl font-semibold tracking-tight">
          Four pieces, one platform
        </h2>
        <p class="text-muted-foreground text-sm">
          Each package has a clear boundary, so the runtime, data, and UI evolve independently.
        </p>
      </div>

      <ul class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {#each subsystems as item, index (item.module)}
          {@const Icon = item.icon}
          <li class="grove-rise" style="--i: {index + 6}">
            <article
              class="grove-card border-border bg-card flex h-full flex-col gap-4 rounded-xl border p-5"
            >
              <div class="flex items-start justify-between gap-3">
                <span
                  class="border-primary/30 bg-primary/15 grid h-10 w-10 place-items-center rounded-lg border text-[#e0885c]"
                  aria-hidden="true"
                >
                  <Icon class="h-5 w-5" />
                </span>
                <span
                  class="border-border bg-background/60 text-muted-foreground rounded-full border px-2.5 py-0.5 font-mono text-[0.7rem]"
                >
                  {item.state}
                </span>
              </div>
              <div class="flex flex-col gap-1.5">
                <h3 class="text-card-foreground text-base font-semibold">{item.name}</h3>
                <p class="text-muted-foreground text-sm leading-relaxed">{item.summary}</p>
              </div>
              <p class="mt-auto font-mono text-xs text-[#e0885c]">{item.module}</p>
            </article>
          </li>
        {/each}
      </ul>
    </section>

    <section id="roadmap" class="flex scroll-mt-6 flex-col gap-5" aria-labelledby="roadmap-heading">
      <div class="flex flex-col gap-1.5">
        <h2 id="roadmap-heading" class="text-2xl font-semibold tracking-tight">Build roadmap</h2>
        <p class="text-muted-foreground text-sm">Five phases from schema to deployment.</p>
      </div>

      <ol class="relative flex flex-col gap-3">
        <span
          class="from-primary via-border absolute top-4 bottom-4 left-[1.1rem] w-px bg-gradient-to-b to-transparent"
          aria-hidden="true"
        ></span>
        {#each phases as phase (phase.step)}
          <li class="relative flex gap-4">
            <span
              class="relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full border {phase.done
                ? 'border-primary bg-primary text-primary-foreground shadow-[0_0_0_4px_rgb(180_83_42/0.18)]'
                : 'border-border bg-card text-muted-foreground'}"
            >
              {#if phase.done}
                <CircleCheck class="h-4 w-4" aria-hidden="true" />
                <span class="sr-only">Completed</span>
              {:else}
                <CircleDashed class="h-4 w-4" aria-hidden="true" />
                <span class="sr-only">Upcoming</span>
              {/if}
            </span>
            <div
              class="flex flex-1 flex-col gap-0.5 rounded-lg border px-4 py-3 {phase.done
                ? 'border-primary/40 bg-primary/10'
                : 'border-border bg-card/60'}"
            >
              <h3 class="text-foreground text-sm font-semibold">
                <span class="text-muted-foreground font-mono text-xs">Phase {phase.step}</span>
                <span class="text-border mx-1.5" aria-hidden="true">/</span>
                {phase.title}
              </h3>
              <p class="text-muted-foreground text-sm">{phase.detail}</p>
            </div>
          </li>
        {/each}
      </ol>
    </section>
  </main>

  <footer class="border-border/70 border-t">
    <div
      class="text-muted-foreground mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6"
    >
      <p>Grove runs on your own infrastructure. Your bots, memory, and files stay with you.</p>
      <p class="font-mono">SvelteKit · Hono · Drizzle · pgvector</p>
    </div>
  </footer>
</div>
