<script lang="ts">
  import { lastResult, go } from '../stores';
  import type { PlayerMatch } from '../lib/engine/match';

  type Outcome = 'win' | 'draw' | 'loss';
  $: r = $lastResult;
  $: outcome = (
    !r ? 'draw'
      : r.penalties ? (r.penalties.winner === 'home' ? 'win' : 'loss')
      : r.homeGoals > r.awayGoals ? 'win' : r.homeGoals < r.awayGoals ? 'loss' : 'draw'
  ) as Outcome;
  const titles: Record<Outcome, string> = { win: '🏆 Vitória!', draw: '🤝 Empate', loss: '😞 Derrota' };

  $: homeScorers = r ? r.scorers.filter((s) => s.side === 'home') : [];
  $: awayScorers = r ? r.scorers.filter((s) => s.side === 'away') : [];
  $: motm = r ? [...r.players.home, ...r.players.away].sort((a, b) => b.rating - a.rating)[0] : null;
  $: topHome = r ? r.players.home.slice(0, 5) : [];
  $: topAway = r ? r.players.away.slice(0, 5) : [];

  const share = (h: number, a: number) => (h + a === 0 ? 50 : (h / (h + a)) * 100);
  $: rows = r
    ? [
        { label: 'Posse de bola', h: r.poss.home, a: r.poss.away, suf: '%' },
        { label: 'Finalizações', h: r.stats.home.shots, a: r.stats.away.shots, suf: '' },
        { label: 'No alvo', h: r.stats.home.onTarget, a: r.stats.away.onTarget, suf: '' },
        { label: 'Escanteios', h: r.stats.home.corners, a: r.stats.away.corners, suf: '' },
        { label: 'Faltas', h: r.stats.home.fouls, a: r.stats.away.fouls, suf: '' },
      ]
    : [];

  const rColor = (v: number) => (v >= 7.5 ? '#2bd47a' : v >= 6.7 ? '#7ed957' : v >= 5.8 ? '#ffd24a' : '#ff7a7a');
  const line = (p: PlayerMatch) => {
    const bits: string[] = [];
    if (p.goals) bits.push('⚽'.repeat(p.goals));
    if (p.assists) bits.push('🅰️'.repeat(p.assists));
    if (p.red) bits.push('🟥');
    else if (p.yellow) bits.push('🟨');
    return bits.join(' ');
  };
</script>

<div class="screen res">
  <div class="scroll">
    {#if r}
      <div class="title {outcome}">{titles[outcome]}</div>

      <div class="board">
        <div class="side"><div class="flag">{r.homeFlag}</div><div class="nm">{r.homeName}</div></div>
        <div class="sc">{r.homeGoals} <span>×</span> {r.awayGoals}</div>
        <div class="side"><div class="flag">{r.awayFlag}</div><div class="nm">{r.awayName}</div></div>
      </div>

      {#if r.penalties}
        <div class="pens">Pênaltis <b>{r.penalties.home} × {r.penalties.away}</b></div>
      {/if}

      {#if r.scorers.length}
        <div class="scorers">
          <div class="col">
            {#each homeScorers as s}
              <div class="g">⚽ <b>{s.name}</b> {s.minute}'{#if s.assist}<span class="as"> ({s.assist})</span>{/if}</div>
            {/each}
          </div>
          <div class="col right">
            {#each awayScorers as s}
              <div class="g">{s.minute}' <b>{s.name}</b> ⚽{#if s.assist}<span class="as"> ({s.assist})</span>{/if}</div>
            {/each}
          </div>
        </div>
      {/if}

      {#if motm}
        <div class="motm">
          <span class="star">⭐ Craque do jogo</span>
          <span class="mn">{motm.name}</span>
          <span class="rb" style="background:{rColor(motm.rating)}">{motm.rating.toFixed(1)}</span>
        </div>
      {/if}

      <div class="stats">
        {#each rows as s}
          <div class="srow">
            <span class="hv">{s.h}{s.suf}</span>
            <div class="cmp"><span class="ch" style="width:{share(s.h, s.a)}%"></span></div>
            <span class="av">{s.a}{s.suf}</span>
          </div>
          <div class="slbl">{s.label}</div>
        {/each}
      </div>

      <div class="ratings">
        <div class="rcol">
          <div class="rh">{r.homeFlag} {r.homeName}</div>
          {#each topHome as p (p.no)}
            <div class="pl"><span class="pn">{p.name}</span><span class="ex">{line(p)}</span><span class="rb" style="background:{rColor(p.rating)}">{p.rating.toFixed(1)}</span></div>
          {/each}
        </div>
        <div class="rcol">
          <div class="rh">{r.awayFlag} {r.awayName}</div>
          {#each topAway as p (p.no)}
            <div class="pl"><span class="pn">{p.name}</span><span class="ex">{line(p)}</span><span class="rb" style="background:{rColor(p.rating)}">{p.rating.toFixed(1)}</span></div>
          {/each}
        </div>
      </div>
    {/if}

    <div class="actions">
      <button class="btn-primary" on:click={() => go('opponent')}>Jogar de novo</button>
      <button class="btn-ghost wide" on:click={() => go('lineup')}>Ajustar time / táticas</button>
      <button class="btn-ghost wide" on:click={() => go('select')}>Trocar de seleção</button>
    </div>
  </div>
</div>

<style>
  .res .scroll { display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 20px 16px calc(22px + var(--safe-bottom)); }
  .title { font-family: var(--display); font-size: 36px; letter-spacing: 0.5px; text-transform: uppercase; margin-top: 8px; text-shadow: 0 2px 20px currentColor; }
  .title.win { color: var(--accent); }
  .title.loss { color: var(--danger); }
  .title.draw { color: var(--accent-2); }
  .board { display: flex; align-items: center; gap: 16px; background: linear-gradient(180deg, var(--card), var(--bg-2)); border: 1px solid var(--line-2); padding: 18px; border-radius: 18px; width: 100%; max-width: 400px; box-shadow: 0 6px 0 rgba(0,0,0,.25), inset 0 1px 0 rgba(255,255,255,.05); }
  .side { flex: 1; text-align: center; }
  .side .flag { font-size: 40px; filter: drop-shadow(0 2px 4px rgba(0,0,0,.4)); }
  .side .nm { font-weight: 700; font-size: 13px; margin-top: 6px; }
  .sc { font-family: var(--display); font-size: 36px; }
  .sc span { color: var(--muted); font-size: 24px; }
  .pens { font-size: 14px; color: var(--muted); margin-top: -4px; }
  .pens b { color: var(--text); }

  .scorers { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%; max-width: 400px; }
  .col { display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; }
  .col.right { text-align: right; }
  .as { color: var(--muted); font-size: 11px; }

  .motm { display: flex; align-items: center; gap: 10px; width: 100%; max-width: 400px; background: linear-gradient(180deg, rgba(255,210,74,0.14), var(--card-2)); border: 1px solid var(--gold-deep); border-radius: 14px; padding: 12px 14px; box-shadow: 0 0 22px rgba(255,210,74,0.12); }
  .motm .star { font-family: var(--display); font-size: 12px; color: var(--accent-2); letter-spacing: 0.5px; text-transform: uppercase; }
  .motm .mn { flex: 1; font-weight: 800; font-size: 15px; }

  .rb { font-family: var(--display); border-radius: 8px; padding: 3px 7px 2px; font-size: 14px; color: #052017; min-width: 34px; text-align: center; box-shadow: inset 0 1px 0 rgba(255,255,255,.4); }

  .stats { width: 100%; max-width: 400px; background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px 8px; }
  .srow { display: grid; grid-template-columns: 40px 1fr 40px; align-items: center; gap: 10px; }
  .srow .hv { text-align: right; font-weight: 800; font-size: 13px; color: #cfe0ff; }
  .srow .av { font-weight: 800; font-size: 13px; color: #ffd2d2; }
  .cmp { height: 6px; border-radius: 3px; overflow: hidden; background: var(--away); }
  .cmp .ch { display: block; height: 100%; background: var(--home); }
  .slbl { text-align: center; font-size: 10.5px; color: var(--muted); margin: 2px 0 9px; text-transform: uppercase; letter-spacing: 0.4px; }

  .ratings { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%; max-width: 400px; }
  .rcol { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 10px; }
  .rh { font-size: 12px; font-weight: 800; margin-bottom: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pl { display: flex; align-items: center; gap: 6px; margin-bottom: 5px; }
  .pl .pn { flex: 1; font-size: 12px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pl .ex { font-size: 10px; }
  .pl .rb { font-size: 11px; min-width: 30px; padding: 1px 5px; }

  .actions { display: flex; flex-direction: column; gap: 10px; width: 100%; max-width: 400px; margin-top: 6px; }
  .actions .wide, .actions .btn-primary { width: 100%; }
</style>
