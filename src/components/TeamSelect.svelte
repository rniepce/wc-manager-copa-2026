<script lang="ts">
  import { get } from 'svelte/store';
  import { teamsByGroup, teamsByRating, DATA_NOTE } from '../lib/teams';
  import { autoLineup } from '../lib/lineup';
  import { ovrColor } from '../lib/ui';
  import { haptics } from '../lib/haptics';
  import { myTeamId, starters, tactics, go } from '../stores';
  import type { Team } from '../lib/types';

  let mode: 'group' | 'rating' = 'group';
  $: groups = teamsByGroup();
  $: ranked = teamsByRating();

  function choose(team: Team) {
    haptics.select();
    myTeamId.set(team.id);
    starters.set(autoLineup(team, get(tactics).formation));
    go('lineup');
  }
</script>

<div class="screen">
  <header class="hero">
    <div class="hero-row">
      <span class="ball">⚽</span>
      <div class="wm">
        <div class="wm-1">Copa Manager</div>
        <div class="wm-2">World Cup <span class="yr">26</span></div>
      </div>
    </div>
    <p class="intro">Escolha sua seleção entre as <b>48</b>. Monte o time, defina as táticas e jogue.</p>
  </header>

  <div class="scroll">
    <div class="seg">
      <button class:active={mode === 'group'} on:click={() => (mode = 'group')}>Grupos</button>
      <button class:active={mode === 'rating'} on:click={() => (mode = 'rating')}>Ranking</button>
    </div>

    {#if mode === 'group'}
      {#each groups as g (g.group)}
        <h3 class="grp"><span class="gg">{g.group}</span> Grupo {g.group}</h3>
        <div class="grid">
          {#each g.teams as t, i (t.id)}
            <button class="team" style="animation-delay:{i * 0.03}s" on:click={() => choose(t)}>
              <span class="fbadge">{t.flag}</span>
              <span class="name">{t.name}</span>
              <span class="ovr" style="background:{ovrColor(t.rating)}">{t.rating}</span>
            </button>
          {/each}
        </div>
      {/each}
    {:else}
      <div class="grid one">
        {#each ranked as t, i (t.id)}
          <button class="team rank" style="animation-delay:{Math.min(i, 12) * 0.025}s" on:click={() => choose(t)}>
            <span class="pos" class:podium={i < 3}>{i + 1}</span>
            <span class="fbadge">{t.flag}</span>
            <span class="name">{t.name}</span>
            <span class="ovr" style="background:{ovrColor(t.rating)}">{t.rating}</span>
          </button>
        {/each}
      </div>
    {/if}

    <p class="note muted">{DATA_NOTE}</p>
  </div>
</div>

<style>
  .hero {
    padding: calc(18px + var(--safe-top)) 16px 14px;
    background:
      radial-gradient(120% 90% at 80% -20%, rgba(255, 210, 74, 0.16), transparent 55%),
      linear-gradient(180deg, rgba(13, 46, 31, 0.9), rgba(6, 24, 16, 0.2));
    border-bottom: 1px solid transparent;
    border-image: linear-gradient(90deg, transparent, var(--accent), var(--accent-2), transparent) 1;
  }
  .hero-row { display: flex; align-items: center; gap: 12px; }
  .ball { font-size: 34px; filter: drop-shadow(0 0 10px var(--glow)); animation: spin 14s linear infinite; }
  .wm-1 { font-family: var(--display); font-size: 30px; line-height: 0.92; letter-spacing: 0.5px; text-transform: uppercase; color: var(--text); text-shadow: 0 2px 14px rgba(43, 237, 125, 0.25); }
  .wm-2 { font-family: var(--display); font-size: 14px; letter-spacing: 3px; text-transform: uppercase; color: var(--muted); margin-top: 2px; }
  .wm-2 .yr { color: var(--accent-2); }
  .intro { margin: 12px 2px 0; font-size: 13.5px; line-height: 1.45; color: var(--muted); }
  .intro b { color: var(--accent); }

  .seg {
    display: flex; gap: 4px; margin-bottom: 16px; padding: 4px;
    background: var(--bg-2); border: 1px solid var(--line); border-radius: 14px;
  }
  .seg button {
    flex: 1; padding: 11px; background: transparent; border-radius: 10px;
    font-family: var(--display); font-weight: 400; text-transform: uppercase; letter-spacing: 1px; font-size: 14px; color: var(--muted);
  }
  .seg button.active { background: linear-gradient(180deg, var(--accent), var(--accent-deep)); color: #04241a; box-shadow: 0 2px 10px rgba(43, 237, 125, 0.3); }

  .grp { display: flex; align-items: center; gap: 9px; font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; color: var(--muted); margin: 20px 0 9px; font-weight: 800; }
  .gg { font-family: var(--display); font-size: 15px; color: #04241a; background: var(--accent); width: 24px; height: 24px; display: grid; place-items: center; border-radius: 7px; letter-spacing: 0; }

  .grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 9px; }
  .grid.one { grid-template-columns: minmax(0, 1fr); }
  .team {
    display: flex; align-items: center; gap: 10px; min-width: 0;
    background: linear-gradient(160deg, #143b2b, #0c2a1f);
    border: 1px solid var(--line);
    padding: 9px 11px; border-radius: 14px; text-align: left;
    box-shadow: 0 4px 0 rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.05);
    animation: popIn 0.42s cubic-bezier(0.2, 0.9, 0.25, 1) both;
  }
  .team:active { transform: translateY(3px); box-shadow: 0 1px 0 rgba(0, 0, 0, 0.28); }
  .fbadge { width: 36px; height: 36px; flex: none; display: grid; place-items: center; font-size: 22px; background: rgba(0, 0, 0, 0.28); border-radius: 10px; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.05); }
  .team .name { flex: 1; min-width: 0; font-weight: 700; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .team .pos { font-family: var(--display); width: 24px; text-align: center; font-size: 16px; color: var(--muted); flex: none; }
  .team .pos.podium { color: var(--accent-2); }
  .note { font-size: 11px; margin: 22px 0 8px; line-height: 1.4; }

  @keyframes spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .ball { animation: none; } .team { animation: none; } }
</style>
