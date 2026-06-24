<script lang="ts">
  import { TEAMS, teamById, teamsByRating } from '../lib/teams';
  import { ovrColor } from '../lib/ui';
  import { haptics } from '../lib/haptics';
  import { myTeamId, opponentId, go } from '../stores';
  import type { Team } from '../lib/types';

  $: me = teamById($myTeamId);
  $: list = teamsByRating().filter((t) => t.id !== $myTeamId);

  function pick(t: Team) {
    haptics.select();
    opponentId.set(t.id);
    go('match');
  }
  function random() {
    const pool = TEAMS.filter((t) => t.id !== $myTeamId);
    pick(pool[Math.floor(Math.random() * pool.length)]);
  }
</script>

<div class="screen">
  <div class="app-bar">
    <button class="back" on:click={() => go('tactics')} aria-label="Voltar">‹</button>
    <h2>Adversário</h2>
  </div>

  <div class="scroll">
    <div class="me">
      <span class="flag">{me?.flag}</span>
      <div><b>{me?.name}</b><div class="muted">o seu time</div></div>
      <span class="ovr" style="background:{ovrColor(me?.rating ?? 60)}">{me?.rating}</span>
    </div>

    <button class="rnd" on:click={random}>🎲 Sortear adversário</button>

    <h3 class="grp">Escolher</h3>
    <div class="grid">
      {#each list as t (t.id)}
        <button class="team" on:click={() => pick(t)}>
          <span class="flag">{t.flag}</span>
          <span class="name">{t.name}</span>
          <span class="ovr" style="background:{ovrColor(t.rating)}">{t.rating}</span>
        </button>
      {/each}
    </div>
  </div>
</div>

<style>
  .me { display: flex; align-items: center; gap: 12px; background: var(--card); border: 1px solid var(--line); padding: 13px 14px; border-radius: 12px; }
  .me .flag { font-size: 28px; }
  .me > div { flex: 1; }
  .me .muted { font-size: 12px; }
  .rnd { width: 100%; margin: 12px 0; padding: 14px; background: linear-gradient(180deg, var(--accent-2), #e6b62e); color: #2a2000; font-weight: 800; border-radius: 12px; font-size: 15px; }
  .grp { font-size: 13px; text-transform: uppercase; letter-spacing: 1px; color: var(--muted); margin: 6px 0 8px; }
  .grid { display: grid; grid-template-columns: 1fr; gap: 7px; }
  .team { display: flex; align-items: center; gap: 10px; background: var(--card); border: 1px solid var(--line); padding: 11px 12px; border-radius: 11px; text-align: left; }
  .team .name { flex: 1; font-weight: 600; font-size: 14px; }
</style>
