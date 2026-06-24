<script lang="ts">
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import { screen } from './stores';
  import TeamSelect from './components/TeamSelect.svelte';
  import SquadView from './components/SquadView.svelte';
  import LineupEditor from './components/LineupEditor.svelte';
  import TacticsPanel from './components/TacticsPanel.svelte';
  import OpponentSelect from './components/OpponentSelect.svelte';
  import MatchView from './components/MatchView.svelte';
  import ResultView from './components/ResultView.svelte';
  import TournamentHub from './components/TournamentHub.svelte';

  let splash = true;
  onMount(() => {
    const t = setTimeout(() => (splash = false), 2000);
    return () => clearTimeout(t);
  });
</script>

{#if $screen === 'select'}
  <TeamSelect />
{:else if $screen === 'squad'}
  <SquadView />
{:else if $screen === 'lineup'}
  <LineupEditor />
{:else if $screen === 'tactics'}
  <TacticsPanel />
{:else if $screen === 'opponent'}
  <OpponentSelect />
{:else if $screen === 'match'}
  <MatchView />
{:else if $screen === 'result'}
  <ResultView />
{:else if $screen === 'tournament'}
  <TournamentHub />
{/if}

{#if splash}
  <div class="splash" on:click={() => (splash = false)} role="presentation" transition:fade={{ duration: 450 }}>
    <div class="halo"></div>
    <div class="inner">
      <div class="ball">⚽</div>
      <div class="wm">Copa Manager</div>
      <div class="yr">World Cup <span>2026</span></div>
      <div class="bar"><span></span></div>
      <div class="tap">toque para entrar</div>
    </div>
  </div>
{/if}

<style>
  .splash {
    position: fixed; inset: 0; z-index: 200;
    display: grid; place-items: center;
    background:
      radial-gradient(80% 50% at 50% 32%, rgba(43, 237, 125, 0.18), transparent 60%),
      linear-gradient(180deg, #082a1d, #030d09);
    overflow: hidden;
  }
  .halo {
    position: absolute; top: 26%; left: 50%; transform: translate(-50%, -50%);
    width: 320px; height: 320px; border-radius: 50%;
    background: radial-gradient(circle, rgba(43, 237, 125, 0.35), transparent 65%);
    filter: blur(10px);
    animation: pulse 2.4s ease-in-out infinite;
  }
  .inner { position: relative; text-align: center; animation: rise 0.7s cubic-bezier(0.2, 0.9, 0.25, 1) both; }
  .ball { font-size: 76px; filter: drop-shadow(0 0 22px var(--glow)); animation: kick 1s ease-out both, spin 8s linear 1s infinite; }
  .wm { font-family: var(--display); font-size: 46px; line-height: 0.9; text-transform: uppercase; letter-spacing: 1px; margin-top: 10px; text-shadow: 0 3px 24px rgba(43, 237, 125, 0.4); }
  .yr { font-family: var(--display); font-size: 16px; letter-spacing: 5px; text-transform: uppercase; color: var(--muted); margin-top: 6px; }
  .yr span { color: var(--accent-2); }
  .bar { width: 150px; height: 4px; border-radius: 3px; background: rgba(255, 255, 255, 0.1); margin: 26px auto 0; overflow: hidden; }
  .bar span { display: block; height: 100%; width: 40%; border-radius: 3px; background: linear-gradient(90deg, transparent, var(--accent), transparent); animation: load 1.3s ease-in-out infinite; }
  .tap { margin-top: 22px; font-size: 12px; letter-spacing: 2px; text-transform: uppercase; color: var(--muted); opacity: 0; animation: fadeIn 0.6s ease 1.1s forwards; }

  @keyframes kick { 0% { transform: translateY(60px) scale(0.4); opacity: 0; } 60% { transform: translateY(-8px) scale(1.1); opacity: 1; } 100% { transform: translateY(0) scale(1); } }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes rise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes pulse { 0%, 100% { opacity: 0.6; transform: translate(-50%, -50%) scale(0.92); } 50% { opacity: 1; transform: translate(-50%, -50%) scale(1.08); } }
  @keyframes load { 0% { transform: translateX(-160%); } 100% { transform: translateX(420%); } }
  @keyframes fadeIn { to { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .ball, .halo, .bar span { animation: none; } }
</style>
