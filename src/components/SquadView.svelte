<script lang="ts">
  import { teamById } from '../lib/teams';
  import { posColor, ovrColor, POS_LABEL } from '../lib/ui';
  import { haptics } from '../lib/haptics';
  import { myTeamId, go } from '../stores';
  import PlayerCard from './PlayerCard.svelte';
  import type { Pos, Player } from '../lib/types';

  $: team = teamById($myTeamId);
  const order: Pos[] = ['GK', 'DF', 'MF', 'FW'];
  $: grouped = team
    ? order.map((pos) => ({
        pos,
        players: team!.players.filter((p) => p.pos === pos).sort((a, b) => b.overall - a.overall),
      }))
    : [];

  let selected: Player | null = null;
  function open(p: Player) { selected = p; haptics.tap(); }
</script>

<div class="screen">
  <div class="app-bar">
    <button class="back" on:click={() => go('lineup')} aria-label="Voltar">‹</button>
    <h2>{team?.flag} {team?.name} — Elenco</h2>
  </div>

  <div class="scroll">
    {#if team}
      <div class="coach chip">🧑‍🏫 Técnico: <b>{team.coach}</b></div>
      {#each grouped as g (g.pos)}
        <h3 class="ph" style="color:{posColor(g.pos)}">{POS_LABEL[g.pos]} · {g.players.length}</h3>
        {#each g.players as p (p.no)}
          <button class="head" on:click={() => open(p)}>
            <span class="num">{p.no}</span>
            <span class="info">
              <span class="nm">{p.name}{#if p.captain}<span class="cap"> Ⓒ</span>{/if}</span>
              <span class="sub muted">{p.age} anos · {p.club}</span>
            </span>
            <span class="ovr" style="background:{ovrColor(p.overall)}">{p.overall}</span>
            <span class="chev">›</span>
          </button>
        {/each}
      {/each}
    {/if}
  </div>

  <div class="footer-bar">
    <button class="btn-primary" on:click={() => go('lineup')}>Voltar à escalação</button>
  </div>
</div>

{#if selected && team}
  <PlayerCard player={selected} flag={team.flag} code={team.code} onClose={() => (selected = null)} />
{/if}

<style>
  .coach { margin-bottom: 14px; }
  .ph { font-size: 13px; text-transform: uppercase; letter-spacing: 1px; margin: 16px 0 8px; }
  .head { width: 100%; display: flex; align-items: center; gap: 11px; background: var(--card); border: 1px solid var(--line); padding: 10px 12px; border-radius: 11px; text-align: left; margin-bottom: 6px; }
  .head:active { transform: scale(0.99); border-color: var(--line-2); }
  .num { font-family: var(--display); width: 26px; text-align: center; font-size: 16px; color: var(--muted); }
  .info { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  .nm { font-weight: 700; font-size: 14px; }
  .cap { color: var(--accent-2); font-size: 12px; }
  .sub { font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .chev { color: var(--muted); font-size: 20px; margin-left: 2px; }
</style>
