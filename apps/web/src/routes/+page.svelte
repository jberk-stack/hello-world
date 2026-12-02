<script lang="ts">
  import { GROVE_COLORS } from '@grove/shared';

  interface SubsystemStatus {
    readonly name: string;
    readonly module: string;
    readonly state: string;
  }

  const subsystems: readonly SubsystemStatus[] = [
    { name: 'Control Plane API', module: '@grove/api', state: 'Scaffolded' },
    { name: 'Relational + pgvector Store', module: '@grove/db', state: 'Schema Ready' },
    { name: 'Agent Runtime Contracts', module: '@grove/runtime', state: 'Interfaces Ready' },
    { name: 'Realtime Event Protocol', module: '@grove/shared', state: 'Typed' },
  ];
</script>

<main id="main-content" class="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-10 sm:px-6">
  <header class="flex flex-col gap-3 border-b border-border pb-6">
    <div class="flex items-center gap-2.5">
      <span
        class="inline-block h-3 w-3 rounded-full"
        style:background-color={GROVE_COLORS.terracotta}
        aria-hidden="true"
      ></span>
      <span class="font-mono text-xs tracking-widest text-muted-foreground uppercase">
        Grove Control Plane
      </span>
    </div>
    <h1 class="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
      Multi-Agent Orchestration Workspace
    </h1>
    <p class="max-w-2xl text-sm leading-relaxed text-muted-foreground">
      Self-hosted control plane for long-lived Grok Bots operating over one shared persistent Linux
      computer and a hybrid pgvector + Markdown memory substrate.
    </p>
  </header>

  <section aria-labelledby="subsystems-heading" class="grid grid-cols-1 gap-3 sm:grid-cols-2">
    <h2 id="subsystems-heading" class="sr-only">Workspace Subsystems</h2>
    {#each subsystems as item (item.module)}
      <article class="flex flex-col gap-1.5 rounded-lg border border-border bg-card p-4">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-sm font-medium text-card-foreground">{item.name}</h3>
          <span
            class="rounded-full border border-primary/40 bg-primary/15 px-2.5 py-0.5 font-mono text-xs text-foreground"
          >
            {item.state}
          </span>
        </div>
        <p class="font-mono text-xs text-muted-foreground">{item.module}</p>
      </article>
    {/each}
  </section>
</main>
