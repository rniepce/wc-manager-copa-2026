<script lang="ts">
  import { get } from 'svelte/store';
  import { teamById } from '../lib/teams';
  import { FORMATIONS, FORMATION_NAMES } from '../lib/formations';
  import { autoLineup, benchFor, playerByNo } from '../lib/lineup';
  import { posColor, ovrColor, POS_LABEL } from '../lib/ui';
  import { myTeamId, starters, tactics, gameMode, go } from '../stores';
  import type { FormationName } from '../lib/types';

  $: team = teamById($myTeamId);
  $: form = $tactics.formation;
  $: slots = FORMATIONS[form].slots;
  $: benchNos = team ? benchFor(team, $starters) : [];

  type Sel = { kind: 'slot'; i: number } | { kind: 'bench'; no: number } | null;
  let sel: Sel = null;

  function setFormation(f: FormationName) {
    tactics.update((t) => ({ ...t, formation: f }));
    if (team) starters.set(autoLineup(team, f));
    sel = null;
  }
  function auto() {
    if (team) starters.set(autoLineup(team, get(tactics).formation));
    sel = null;
  }
  function swap(i: number, j: number) {
    const s = [...$starters];
    [s[i], s[j]] = [s[j], s[i]];
    starters.set(s);
  }
  function assign(no: number, i: number) {
    const s = [...$starters];
    s[i] = no;
    starters.set(s);
  }
  function tapSlot(i: number) {
    if (!sel) sel = { kind: 'slot', i };
    else if (sel.kind === 'slot') { if (sel.i !== i) swap(sel.i, i); sel = null; }
    else { assign(sel.no, i); sel = null; }
  }
  function tapBench(no: number) {
    if (sel && sel.kind === 'slot') { assign(no, sel.i); sel = null; }
    else if (sel && sel.kind === 'bench') sel = sel.no === no ? null : { kind: 'bench', no };
    else sel = { kind: 'bench', no };
  }

  // svg helpers
  const SX = (fx: number) => fx;
  const SY = (fy: number) => 6 + (100 - fy) * 1.2;
</script>

<div class="screen">
  <div class="app-bar">
    <button class="back" on:click={() => go($gameMode === 'tournament' ? 'tournament' : 'select')} aria-label="Voltar">‹</button>
    <h2>{team?.flag} {team?.name} — Escalação</h2>
    <button class="back" on:click={() => go('squad')} aria-label="Ver elenco">👤</button>
  </div>

  <div class="scroll">
    <div class="forms">
      {#each FORMATION_NAMES as f}
        <button class="fbtn" class:active={f === form} on:click={() => setFormation(f)}>{f}</button>
      {/each}
    </div>

    <div class="pitch-wrap">
      <svg viewBox="0 0 100 132" class="pitch" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#0f5a3d" /><stop offset="1" stop-color="#0c4a32" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="98" height="130" rx="3" fill="url(#g)" stroke="rgba(255,255,255,.5)" stroke-width="0.6" />
        <line x1="1" y1="66" x2="99" y2="66" stroke="rgba(255,255,255,.4)" stroke-width="0.5" />
        <circle cx="50" cy="66" r="13" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="0.5" />
        <rect x="28" y="1" width="44" height="16" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="0.5" />
        <rect x="28" y="115" width="44" height="16" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="0.5" />

        {#each slots as slot, i}
          {@const p = team ? playerByNo(team, $starters[i]) : undefined}
          <g class="slot" class:sel={sel?.kind === 'slot' && sel.i === i} on:click={() => tapSlot(i)} on:keydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapSlot(i); } }} role="button" tabindex="0" aria-label={p ? `${p.name}, trocar` : 'vazio'}>
            <circle cx={SX(slot.x)} cy={SY(slot.y)} r="6.2" fill={p ? posColor(p.pos) : '#333'}
              stroke={sel?.kind === 'slot' && sel.i === i ? '#fff' : 'rgba(0,0,0,.4)'} stroke-width={sel?.kind === 'slot' && sel.i === i ? 1.2 : 0.6} />
            <text x={SX(slot.x)} y={SY(slot.y) + 0.3} text-anchor="middle" dominant-baseline="middle" font-size="5.4" font-weight="700" fill="#fff">{p?.no ?? ''}</text>
            <text x={SX(slot.x)} y={SY(slot.y) + 11} text-anchor="middle" font-size="4.2" font-weight="600" fill="#eaf5ef" class="pname">{p ? p.name.split(' ').slice(-1)[0] : ''}</text>
          </g>
        {/each}
      </svg>
    </div>

    <p class="hint muted">Toque num jogador do campo e depois num reserva (ou em outro do campo) para trocar.</p>

    <h3 class="bh">Reservas</h3>
    <div class="bench">
      {#each benchNos as no (no)}
        {@const p = team ? playerByNo(team, no) : undefined}
        {#if p}
          <button class="pcard" class:sel={sel?.kind === 'bench' && sel.no === no} on:click={() => tapBench(no)}>
            <span class="pos" style="color:{posColor(p.pos)}">{POS_LABEL[p.pos]}</span>
            <span class="pn">{p.name}</span>
            <span class="ovr" style="background:{ovrColor(p.overall)}">{p.overall}</span>
          </button>
        {/if}
      {/each}
    </div>
  </div>

  <div class="footer-bar">
    <button class="btn-ghost" on:click={auto}>Auto</button>
    <button class="btn-primary" on:click={() => go('tactics')}>Táticas ›</button>
  </div>
</div>

<style>
  .forms { display: flex; gap: 6px; margin-bottom: 12px; flex-wrap: wrap; }
  .fbtn { flex: 1; min-width: 56px; padding: 9px 4px; background: var(--card-2); border: 1px solid var(--line); border-radius: 9px; font-weight: 700; font-size: 13px; }
  .fbtn.active { background: var(--accent); color: #04241a; border-color: var(--accent); }
  .pitch-wrap { background: #0c4a32; border-radius: 14px; padding: 6px; border: 1px solid var(--line); }
  .pitch { width: 100%; display: block; }
  .slot { cursor: pointer; }
  .slot:active { opacity: 0.85; }
  .pname { paint-order: stroke; stroke: rgba(0,0,0,0.5); stroke-width: 0.6; }
  .hint { font-size: 12px; margin: 10px 2px; }
  .bh { font-size: 13px; text-transform: uppercase; letter-spacing: 1px; color: var(--muted); margin: 4px 0 8px; }
  .bench { display: flex; flex-direction: column; gap: 6px; }
  .pcard { display: flex; align-items: center; gap: 10px; background: var(--card); border: 1px solid var(--line); padding: 9px 11px; border-radius: 10px; text-align: left; }
  .pcard.sel { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
  .pcard .pos { font-weight: 800; font-size: 12px; width: 32px; }
  .pcard .pn { flex: 1; font-weight: 600; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .slot.sel circle { filter: drop-shadow(0 0 2px #fff); }
</style>
