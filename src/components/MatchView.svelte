<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { get } from 'svelte/store';
  import { teamById } from '../lib/teams';
  import { autoLineup } from '../lib/lineup';
  import { MatchEngine, type MatchStats, type PlayerMatch } from '../lib/engine/match';
  import { defaultOpponentTactics, opponentLineup } from '../lib/engine/ai';
  import { penaltyShootout, type ShootoutResult } from '../lib/engine/penalties';
  import { commentary } from '../lib/engine/commentary';
  import { TACTIC_LABELS } from '../lib/engine/tactics';
  import { cohesionReport, cohesionPct } from '../lib/engine/cohesion';
  import { ovrColor } from '../lib/ui';
  import { haptics } from '../lib/haptics';
  import { reportUserMatch } from '../lib/tournamentFlow';
  import type { Tactics } from '../lib/types';
  import { myTeamId, opponentId, tactics, starters, lastResult, gameMode, tournament, tournamentMatchId, go } from '../stores';
  import type { MatchEvent, Player, Side } from '../lib/types';

  $: isTournament = $gameMode === 'tournament';
  $: koMatch = isTournament && $tournament != null && $tournamentMatchId != null
    && ($tournament.matches.find((m) => m.id === $tournamentMatchId)?.stage ?? 'group') !== 'group';

  const MIN_PER_SEC = 0.6; // 1x: ~150s de partida

  let engine: MatchEngine;
  let home = teamById(get(myTeamId));
  let away = teamById(get(opponentId));

  let raf = 0;
  let last = 0;

  // estado reativo da UI
  let minute = 0;
  let hg = 0, ag = 0;
  let playing = true;
  let speed = 1;
  let feed: MatchEvent[] = [];
  let poss = { home: 50, away: 50 };
  let statsH: MatchStats = { shots: 0, onTarget: 0, corners: 0, fouls: 0 };
  let statsA: MatchStats = { shots: 0, onTarget: 0, corners: 0, fouls: 0 };
  let redH = 0, redA = 0;
  let attk: Side = 'home';
  let ballPct = 50; // 0 = gol do mando (esq), 100 = gol do visitante (dir)
  let subsHome = 0;
  let ended = false;
  let lastLen = 0;
  let pens: ShootoutResult | null = null;
  let goalCel: { side: Side; name: string; flag: string; code: string } | null = null;
  let lastScorers = 0;
  let goalTimer = 0;

  // substituições
  let subOpen = false;
  let subStep: 'out' | 'in' = 'out';
  let outNo = -1;

  // pausa / intervalo / prorrogação / ajustes ao vivo
  let pauseReason: 'half' | 'red' | 'manual' | null = null;
  let htReport = '';
  let htRatings: PlayerMatch[] = [];
  let tacticsModalOpen = false;
  let etPrompt = false;
  let htShown = false;
  let lastRedHome = 0;
  let lt: Tactics = { ...$tactics };
  const ratingColor = (v: number) => (v >= 7.5 ? '#2bd47a' : v >= 6.7 ? '#7ed957' : v >= 5.8 ? '#ffd24a' : '#ff7a7a');
  const energyColor = (e: number) => (e >= 65 ? '#2bd47a' : e >= 45 ? '#ffd24a' : '#ff7a7a');
  const TACT = [
    { key: 'mentality', label: 'Mentalidade', values: ['defensivo', 'equilibrado', 'ofensivo'] },
    { key: 'lineHeight', label: 'Linha', values: ['recuada', 'media', 'alta'] },
    { key: 'pressing', label: 'Pressão', values: ['baixa', 'media', 'alta'] },
    { key: 'passing', label: 'Passe', values: ['curto', 'misto', 'longo'] },
    { key: 'tempo', label: 'Ritmo', values: ['lento', 'normal', 'rapido'] },
    { key: 'width', label: 'Largura', values: ['estreito', 'normal', 'aberto'] },
  ] as const;
  const tlabels = TACTIC_LABELS as Record<string, Record<string, string>>;

  onMount(() => {
    if (!home || !away) { go('select'); return; }
    const saved = get(starters);
    const homeStarters = saved.length === 11 ? [...saved] : autoLineup(home, get(tactics).formation);
    const awayT = defaultOpponentTactics(away);
    engine = new MatchEngine(
      { team: home, starters: homeStarters, tactics: get(tactics) },
      { team: away, starters: opponentLineup(away, awayT), tactics: awayT },
    );
    ballPct = engine.ball.y;
    last = performance.now();
    haptics.whistle();
    raf = requestAnimationFrame(frame);

    if (import.meta.env.DEV) {
      (window as unknown as { __match: unknown }).__match = {
        engine: () => engine,
        step: (d = 5) => { engine.advance(d); ballPct = engine.ball.y; syncUI(); },
        run: () => { let g = 0; while (!engine.finished && g++ < 400) engine.advance(5); syncUI(); },
      };
    }
  });

  onDestroy(() => { cancelAnimationFrame(raf); clearTimeout(goalTimer); });

  function celebrate(side: Side, name: string) {
    const team = side === 'home' ? home : away;
    goalCel = { side, name, flag: team?.flag ?? '', code: team?.code ?? '' };
    haptics.goal();
    clearTimeout(goalTimer);
    goalTimer = window.setTimeout(() => (goalCel = null), 1500);
  }

  function syncUI() {
    minute = Math.floor(engine.minute);
    hg = engine.goals.home; ag = engine.goals.away;
    subsHome = engine.subsUsed.home;
    attk = engine.possession;
    statsH = { ...engine.stats.home };
    statsA = { ...engine.stats.away };
    redH = engine.redCards.home; redA = engine.redCards.away;
    if (engine.events.length !== lastLen) {
      lastLen = engine.events.length;
      feed = engine.events.slice(-10).reverse();
      poss = engine.possessionPct();
    }
    if (engine.scorers.length > lastScorers) {
      const s = engine.scorers[engine.scorers.length - 1];
      lastScorers = engine.scorers.length;
      celebrate(s.side, s.name);
    }
    // intervalo
    if (!htShown && engine.minute >= 45 && !engine.finished) { htShown = true; openPause('half'); }
    // expulsão do nosso time → abre ajustes
    if (engine.redCards.home > lastRedHome) {
      lastRedHome = engine.redCards.home;
      if (!engine.finished && pauseReason == null && !ended) openPause('red');
    }
    // fim de jogo / prorrogação (mata-mata jogável)
    if (engine.finished && !ended && !etPrompt) {
      if (isTournament && koMatch && hg === ag && engine.fullTime < 120 && !pens) { etPrompt = true; playing = false; }
      else { ended = true; playing = false; finishUp(); }
    }
  }

  function frame(ts: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    if (!engine) return;
    if (playing && !engine.finished) engine.advance(dt * MIN_PER_SEC * speed);
    ballPct += (engine.ball.y - ballPct) * Math.min(1, dt * (2.5 + speed));
    syncUI();
  }

  function finishUp() {
    if (!home || !away) return;
    lastResult.set({
      homeName: home.name, awayName: away.name, homeFlag: home.flag, awayFlag: away.flag,
      homeGoals: engine.goals.home, awayGoals: engine.goals.away,
      poss: engine.possessionPct(),
      stats: { home: { ...engine.stats.home }, away: { ...engine.stats.away } },
      redCards: { ...engine.redCards },
      scorers: engine.scorers.slice(),
      players: { home: engine.playersByRating('home'), away: engine.playersByRating('away') },
      penalties: pens ?? undefined,
    });
  }

  function runPens() {
    pens = penaltyShootout(engine.outfield('home'), engine.keeper('home'), engine.outfield('away'), engine.keeper('away'));
    finishUp();
  }

  function cardsFor(side: Side) {
    const ps = Object.values(engine.pstats[side]);
    return { y: ps.reduce((s, p) => s + p.yellow, 0), r: engine.redCards[side] };
  }
  function reportTournament() {
    reportUserMatch({
      userGoals: hg, oppGoals: ag,
      userCards: cardsFor('home'), oppCards: cardsFor('away'),
      pensUser: pens ? pens.home : undefined, pensOpp: pens ? pens.away : undefined,
    });
  }

  // barras comparativas das estatísticas
  const share = (h: number, a: number) => (h + a === 0 ? 50 : (h / (h + a)) * 100);
  $: statRows = [
    { label: 'Posse', h: poss.home, a: poss.away, suf: '%' },
    { label: 'Finalizações', h: statsH.shots, a: statsA.shots, suf: '' },
    { label: 'No alvo', h: statsH.onTarget, a: statsA.onTarget, suf: '' },
    { label: 'Escanteios', h: statsH.corners, a: statsA.corners, suf: '' },
    { label: 'Faltas', h: statsH.fouls, a: statsA.fouls, suf: '' },
  ];

  // ---- pausa / ajustes ----
  function openPause(reason: 'half' | 'red' | 'manual') {
    playing = false;
    pauseReason = reason;
    if (reason === 'half' && engine) {
      const p = engine.possessionPct().home;
      htReport = commentary.assistant(engine.goals.home, engine.goals.away, p, engine.stats.home.shots, engine.stats.away.shots);
      htRatings = engine.ratingsNow('home').filter((r) => r.onPitch).sort((a, b) => b.fatigue - a.fatigue);
    }
  }
  function closePause() { pauseReason = null; tacticsModalOpen = false; subOpen = false; playing = true; }

  // ---- substituições ----
  function openSub() { if (engine.subsUsed.home >= 5) return; subStep = 'out'; outNo = -1; subOpen = true; }
  $: onPitchHome = engine ? engine.onPitch.home.map((o) => o.player) : [];
  function benchHome(): Player[] {
    if (!home) return [];
    const onIds = new Set(engine.onPitch.home.map((o) => o.player.no));
    return home.players.filter((p) => !onIds.has(p.no)).sort((a, b) => b.overall - a.overall);
  }
  function chooseOut(no: number) { outNo = no; subStep = 'in'; }
  function chooseIn(no: number) {
    engine.substitute('home', outNo, no);
    haptics.sub();
    subOpen = false; feed = engine.events.slice(-10).reverse(); subsHome = engine.subsUsed.home;
  }

  // ---- táticas ao vivo ----
  function openTactics() { lt = { ...engine.setup.home.tactics }; tacticsModalOpen = true; }
  function liveTactic(key: keyof Tactics, value: string | boolean) {
    lt = { ...lt, [key]: value };
    engine.setup.home.tactics = lt;
    tactics.update((t) => ({ ...t, [key]: value }));
  }
  $: cohPct = engine ? cohesionPct(cohesionReport(engine.onPitch.home.map((o) => o.player), lt).score) : 50;
  const cohColor = (p: number) => (p >= 66 ? '#2bd47a' : p >= 52 ? '#7ed957' : p >= 44 ? '#ffd24a' : '#ff7a7a');

  // ---- prorrogação jogável ----
  function startET() { etPrompt = false; engine.beginExtraTime(); playing = true; }
</script>

<div class="screen match">
  <div class="score-bar">
    <div class="t home">
      <span class="flag">{home?.flag}</span>
      <span class="tn">{home?.code}{#if redH}<span class="red">🟥{redH > 1 ? redH : ''}</span>{/if}</span>
    </div>
    <div class="score" class:pulse={!!goalCel}>{hg} <span class="x">×</span> {ag}</div>
    <div class="t away">
      <span class="tn">{#if redA}<span class="red">🟥{redA > 1 ? redA : ''}</span>{/if}{away?.code}</span>
      <span class="flag">{away?.flag}</span>
    </div>
    <div class="clock">{minute}'</div>
  </div>

  <!-- barra de território: onde está o jogo / quem ataca -->
  <div class="fieldbar">
    <div class="endcap home" class:has={attk === 'home'}>
      <span class="ef">{home?.flag}</span><span>{home?.code}</span>
    </div>
    <div class="track">
      <div class="fill" style="width:{ballPct}%"></div>
      <div class="halfline"></div>
      <div class="marker" class:home={attk === 'home'} class:away={attk === 'away'} style="left:{ballPct}%">⚽</div>
    </div>
    <div class="endcap away" class:has={attk === 'away'}>
      <span class="ef">{away?.flag}</span><span>{away?.code}</span>
    </div>
  </div>
  <div class="atk">{attk === 'home' ? home?.name : away?.name} com a bola</div>

  <!-- estatísticas ao vivo -->
  <div class="stats">
    {#each statRows as s}
      <div class="srow">
        <span class="hv">{s.h}{s.suf}</span>
        <div class="cmp"><span class="ch" style="width:{share(s.h, s.a)}%"></span></div>
        <span class="av">{s.a}{s.suf}</span>
      </div>
      <div class="slbl">{s.label}</div>
    {/each}
  </div>

  <!-- narração -->
  <div class="feed">
    {#each feed as e (e.minute + e.text)}
      <div class="ev" class:goal={e.type === 'goal'}>
        <span class="m">{e.minute}'</span><span class="tx">{e.text}</span>
      </div>
    {/each}
  </div>

  <div class="controls">
    <button class="ctl" on:click={() => { playing = !playing; haptics.tap(); }} disabled={ended}>{playing ? '⏸' : '▶'}</button>
    <div class="speeds">
      {#each [1, 2, 4] as s}
        <button class:active={speed === s} on:click={() => (speed = s)}>{s}×</button>
      {/each}
    </div>
    <button class="ctl sub" on:click={() => openPause('manual')} disabled={ended}>🔁 {subsHome}/5</button>
  </div>
</div>

{#if subOpen}
  <div class="sheet-bg high" on:click={() => (subOpen = false)} role="presentation">
    <div class="sheet" on:click|stopPropagation on:keydown|stopPropagation={() => {}} role="dialog" aria-modal="true" tabindex="-1" aria-label="Substituição">
      <div class="sheet-h">{subStep === 'out' ? 'Quem sai?' : 'Quem entra?'}</div>
      <div class="sheet-list">
        {#if subStep === 'out'}
          {#each onPitchHome as p (p.no)}
            <button class="pcard" on:click={() => chooseOut(p.no)}>
              <span class="num">{p.no}</span><span class="pn">{p.name}</span><span class="pp">{p.pos}</span>
            </button>
          {/each}
        {:else}
          {#each benchHome() as p (p.no)}
            <button class="pcard" on:click={() => chooseIn(p.no)}>
              <span class="num">{p.no}</span><span class="pn">{p.name}</span><span class="pp">{p.pos}</span>
            </button>
          {/each}
        {/if}
      </div>
      <button class="btn-ghost wide" on:click={() => (subOpen = false)}>Voltar</button>
    </div>
  </div>
{/if}

{#if tacticsModalOpen}
  <div class="sheet-bg high" on:click={() => (tacticsModalOpen = false)} role="presentation">
    <div class="sheet" on:click|stopPropagation on:keydown|stopPropagation={() => {}} role="dialog" aria-modal="true" tabindex="-1" aria-label="Táticas ao vivo">
      <div class="sheet-h">Táticas ao vivo</div>
      <div class="coh"><span>Entrosamento</span><b style="color:{cohColor(cohPct)}">{cohPct}%</b></div>
      <div class="coh-bar"><span style="width:{cohPct}%; background:{cohColor(cohPct)}"></span></div>
      <div class="tac-list">
        {#each TACT as o (o.key)}
          <div class="tac-row">
            <div class="tl">{o.label}</div>
            <div class="tseg">
              {#each o.values as v}
                <button class:on={lt[o.key] === v} on:click={() => liveTactic(o.key, v)}>{tlabels[o.key][v]}</button>
              {/each}
            </div>
          </div>
        {/each}
        <button class="tac-toggle" class:on={lt.counter} on:click={() => liveTactic('counter', !lt.counter)}>Contra-ataque · {lt.counter ? 'LIGADO' : 'desligado'}</button>
      </div>
      <button class="btn-primary wide" on:click={() => (tacticsModalOpen = false)}>Aplicar ›</button>
    </div>
  </div>
{/if}

{#if pauseReason}
  <div class="pmenu-bg" role="presentation">
    <div class="pmenu" role="dialog" aria-modal="true" tabindex="-1">
      {#if pauseReason === 'half'}
        <div class="pm-h">⏸ Intervalo · {hg} × {ag}</div>
        <div class="pm-report"><span class="who">🧑‍🏫 Auxiliar:</span> {htReport}</div>
        <div class="pm-rtitle"><span>Jogador</span><span>Condição · Nota</span></div>
        <div class="pm-ratings">
          {#each htRatings as r (r.no)}
            <div class="pr">
              <span class="prn">{r.name}</span>
              <span class="prfat" title="Condição física"><span class="ff" style="width:{Math.round((1 - r.fatigue) * 100)}%; background:{energyColor((1 - r.fatigue) * 100)}"></span></span>
              <span class="prb" style="background:{ratingColor(r.rating)}">{r.rating.toFixed(1)}</span>
            </div>
          {/each}
        </div>
      {:else if pauseReason === 'red'}
        <div class="pm-h red">🟥 Expulsão!</div>
        <div class="pm-sub">Você ficou com um a menos — reorganize a equipe.</div>
      {:else}
        <div class="pm-h">⏸ Ajustes</div>
        <div class="pm-sub">Faça substituições ou mude as táticas.</div>
      {/if}
      <div class="pm-actions">
        <button class="pm-b" on:click={openSub} disabled={subsHome >= 5}>🔁 Substituir · {subsHome}/5</button>
        <button class="pm-b" on:click={openTactics}>♟️ Mudar táticas</button>
        <button class="btn-primary" on:click={closePause}>{pauseReason === 'half' ? 'Iniciar 2º tempo ›' : 'Continuar ›'}</button>
      </div>
    </div>
  </div>
{/if}

{#if etPrompt}
  <div class="end">
    <div class="end-card">
      <div class="end-t">Empate em 90'</div>
      <div class="end-score">{home?.flag} {hg} × {ag} {away?.flag}</div>
      <div class="pens-win">Vai para a prorrogação!</div>
      <div class="end-actions"><button class="btn-primary" on:click={startET}>▶ Iniciar prorrogação</button></div>
    </div>
  </div>
{/if}

{#if goalCel}
  <div class="goal-cel" class:home={goalCel.side === 'home'} class:away={goalCel.side === 'away'}>
    <div class="burst"></div>
    <div class="gc-inner">
      <div class="gol">Goool!</div>
      <div class="gc-name">{goalCel.flag} {goalCel.name}</div>
    </div>
  </div>
{/if}

{#if ended}
  <div class="end">
    <div class="end-card">
      <div class="end-t">Fim de jogo</div>
      <div class="end-score">{home?.flag} {hg} × {ag} {away?.flag}</div>
      {#if pens}
        <div class="pens-line">Pênaltis: {home?.code} <b>{pens.home}</b> × <b>{pens.away}</b> {away?.code}</div>
        <div class="pens-win">{pens.winner === 'home' ? home?.name : away?.name} venceu nas penalidades!</div>
      {/if}
      <div class="end-actions">
        {#if hg === ag && !pens && (isTournament ? koMatch : true)}
          <button class="btn-ghost wide" on:click={runPens}>⚽ Disputar pênaltis</button>
        {/if}
        {#if !(isTournament && koMatch && hg === ag && !pens)}
          {#if isTournament}
            <button class="btn-primary" on:click={reportTournament}>Continuar ›</button>
          {:else}
            <button class="btn-primary" on:click={() => go('result')}>Ver resultado ›</button>
          {/if}
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .match { padding-top: var(--safe-top); }
  .score-bar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 8px; padding: 22px 14px 8px; position: relative; }
  .t { display: flex; align-items: center; gap: 7px; }
  .t.home { justify-content: flex-end; }
  .t .flag { font-size: 24px; }
  .t .tn { font-family: var(--display); font-size: 18px; letter-spacing: 0.5px; }
  .score { font-family: var(--display); font-size: 38px; letter-spacing: 1px; line-height: 1; text-shadow: 0 2px 18px rgba(43, 237, 125, 0.28); }
  .score .x { color: var(--muted); font-size: 26px; }
  .clock { position: absolute; top: 4px; left: 50%; transform: translateX(-50%); font-size: 12px; color: var(--accent-2); font-weight: 800; letter-spacing: 0.5px; background: var(--card-2); border: 1px solid var(--line); padding: 2px 10px; border-radius: 999px; }

  .fieldbar { display: flex; align-items: center; gap: 10px; padding: 8px 14px 4px; }
  .endcap { display: flex; flex-direction: column; align-items: center; width: 40px; font-size: 11px; font-weight: 800; opacity: 0.45; transition: opacity 0.2s; }
  .endcap .ef { font-size: 22px; }
  .endcap.has { opacity: 1; }
  .track { position: relative; flex: 1; height: 28px; border-radius: 14px; overflow: hidden; background: linear-gradient(180deg, #ff6470, var(--away)); box-shadow: inset 0 2px 7px rgba(0,0,0,.45), inset 0 0 0 1px rgba(0,0,0,.3); }
  .track .fill { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(180deg, #5b96ff, var(--home)); box-shadow: 2px 0 10px rgba(0,0,0,.25); }
  .track .halfline { position: absolute; left: 50%; top: 0; bottom: 0; width: 2px; background: rgba(255,255,255,.4); transform: translateX(-50%); }
  .marker { position: absolute; top: 50%; transform: translate(-50%, -50%); font-size: 19px; filter: drop-shadow(0 0 5px #fff); }
  .marker.home { text-shadow: 0 0 8px var(--home); }
  .marker.away { text-shadow: 0 0 8px var(--away); }
  .atk { text-align: center; font-size: 12px; font-weight: 700; color: var(--muted); margin: 2px 0 6px; }

  .stats { padding: 4px 18px 6px; }
  .srow { display: grid; grid-template-columns: 36px 1fr 36px; align-items: center; gap: 9px; }
  .srow .hv { text-align: right; font-weight: 800; font-size: 13px; color: #cfe0ff; }
  .srow .av { font-weight: 800; font-size: 13px; color: #ffd2d2; }
  .cmp { height: 6px; border-radius: 3px; overflow: hidden; background: var(--away); }
  .cmp .ch { display: block; height: 100%; background: var(--home); }
  .slbl { text-align: center; font-size: 10.5px; color: var(--muted); margin: 1px 0 7px; text-transform: uppercase; letter-spacing: 0.4px; }

  .feed { flex: 1; min-height: 60px; overflow-y: auto; padding: 6px 14px; display: flex; flex-direction: column; gap: 4px; }
  .ev { display: flex; gap: 8px; font-size: 12.5px; line-height: 1.3; }
  .ev .m { color: var(--accent-2); font-weight: 700; width: 26px; flex: none; }
  .ev.goal { font-weight: 700; color: #fff; }

  .controls { display: flex; align-items: center; gap: 10px; padding: 11px 14px calc(13px + var(--safe-bottom)); border-top: 1px solid var(--line); background: linear-gradient(180deg, rgba(10,37,25,.5), var(--bg-2)); }
  .ctl { width: 54px; height: 48px; font-size: 18px; background: linear-gradient(180deg, #16402f, #0e2c20); border: 1px solid var(--line-2); border-radius: 13px; box-shadow: 0 3px 0 #08231a; }
  .ctl:active { transform: translateY(3px); box-shadow: 0 1px 0 #08231a; }
  .ctl.sub { width: auto; padding: 0 14px; font-family: var(--display); font-size: 15px; letter-spacing: 0.5px; }
  .speeds { flex: 1; display: flex; gap: 6px; justify-content: center; }
  .speeds button { width: 50px; height: 48px; background: linear-gradient(180deg, #143829, #0e2c20); border: 1px solid var(--line); border-radius: 12px; font-family: var(--display); font-size: 16px; box-shadow: 0 3px 0 #08231a; }
  .speeds button:active { transform: translateY(3px); box-shadow: 0 1px 0 #08231a; }
  .speeds button.active { background: linear-gradient(180deg, var(--accent), var(--accent-deep)); color: #04241a; border-color: var(--accent); box-shadow: 0 3px 0 #0a6e38, 0 0 14px rgba(43,237,125,.35); }

  .sheet-bg { position: fixed; inset: 0; background: rgba(0,0,0,.5); display: flex; align-items: flex-end; z-index: 50; }
  .sheet { width: 100%; max-width: 540px; margin: 0 auto; background: var(--bg-2); border-radius: 18px 18px 0 0; padding: 16px 14px calc(16px + var(--safe-bottom)); border-top: 1px solid var(--line); }
  .sheet-h { font-weight: 800; font-size: 16px; margin-bottom: 12px; text-align: center; }
  .sheet-list { max-height: 46vh; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px; }
  .pcard { display: flex; align-items: center; gap: 11px; background: var(--card); border: 1px solid var(--line); padding: 11px 12px; border-radius: 10px; text-align: left; }
  .pcard .num { width: 24px; text-align: center; font-weight: 800; color: var(--muted); }
  .pcard .pn { flex: 1; font-weight: 600; }
  .pcard .pp { font-size: 12px; color: var(--muted); font-weight: 700; }
  .wide { width: 100%; }

  .end { position: fixed; inset: 0; background: rgba(3,16,12,.7); display: grid; place-items: center; z-index: 60; padding: 20px; }
  .end-card { background: linear-gradient(180deg, var(--card), var(--bg-2)); border: 1px solid var(--line-2); border-radius: 20px; padding: 26px 22px; text-align: center; width: 100%; max-width: 360px; box-shadow: 0 0 40px rgba(43,237,125,.2), inset 0 1px 0 rgba(255,255,255,.06); animation: popIn 0.4s cubic-bezier(0.2,0.9,0.25,1) both; }
  .end-t { font-family: var(--display); font-size: 15px; color: var(--accent-2); text-transform: uppercase; letter-spacing: 2px; }
  .end-score { font-family: var(--display); font-size: 42px; margin: 8px 0 8px; }
  .pens-line { font-size: 16px; font-weight: 700; margin-top: 6px; }
  .pens-win { font-size: 13px; color: var(--accent); font-weight: 700; margin: 4px 0 6px; }
  .end-actions { display: flex; flex-direction: column; gap: 10px; margin-top: 16px; }
  .end-actions .wide { width: 100%; }
  .red { font-size: 11px; margin: 0 3px; }

  .score.pulse { animation: scorePulse 0.6s ease; }
  @keyframes scorePulse { 0%, 100% { transform: scale(1); } 35% { transform: scale(1.28); color: var(--accent); } }

  .goal-cel { position: fixed; inset: 0; z-index: 90; display: grid; place-items: center; pointer-events: none; }
  .goal-cel .burst {
    position: absolute; width: 380px; height: 380px; border-radius: 50%;
    background: radial-gradient(circle, var(--home) 0%, transparent 60%);
    opacity: 0.45; animation: burst 1.5s ease-out forwards;
  }
  .goal-cel.away .burst { background: radial-gradient(circle, var(--away) 0%, transparent 60%); }
  .gc-inner { position: relative; text-align: center; animation: gcIn 0.5s cubic-bezier(0.2, 1.4, 0.4, 1) both; }
  .gol {
    font-family: var(--display); font-size: 72px; line-height: 0.9; text-transform: uppercase; letter-spacing: 1px;
    color: #fff; text-shadow: 0 0 30px var(--home), 0 4px 8px rgba(0, 0, 0, 0.6);
  }
  .goal-cel.away .gol { text-shadow: 0 0 30px var(--away), 0 4px 8px rgba(0, 0, 0, 0.6); }
  .gc-name { margin-top: 6px; font-weight: 800; font-size: 18px; color: var(--text); text-shadow: 0 2px 6px rgba(0, 0, 0, 0.7); }

  @keyframes gcIn { 0% { transform: scale(0.3) rotate(-6deg); opacity: 0; } 60% { transform: scale(1.12) rotate(2deg); } 100% { transform: scale(1) rotate(0); opacity: 1; } }
  @keyframes burst { 0% { transform: scale(0.2); opacity: 0.6; } 100% { transform: scale(1.6); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .goal-cel .burst, .score.pulse { animation: none; } }

  /* sub/táticas sheets acima do menu de pausa */
  .sheet-bg.high { z-index: 60; }

  /* menu de pausa / intervalo / expulsão */
  .pmenu-bg { position: fixed; inset: 0; z-index: 50; background: rgba(2,12,8,.72); backdrop-filter: blur(4px); display: flex; align-items: flex-end; }
  .pmenu { width: 100%; max-width: 540px; margin: 0 auto; background: linear-gradient(180deg, var(--card), var(--bg-2)); border-top: 1px solid var(--line-2); border-radius: 20px 20px 0 0; padding: 18px 16px calc(18px + var(--safe-bottom)); box-shadow: 0 -10px 40px rgba(0,0,0,.5); animation: popIn .3s cubic-bezier(.2,.9,.25,1) both; }
  .pm-h { font-family: var(--display); font-size: 22px; text-transform: uppercase; letter-spacing: .5px; text-align: center; }
  .pm-h.red { color: var(--danger); text-shadow: 0 0 18px rgba(255,77,94,.4); }
  .pm-sub { text-align: center; color: var(--muted); font-size: 13px; margin-top: 6px; }
  .pm-report { background: rgba(43,237,125,.06); border: 1px solid var(--line); border-radius: 12px; padding: 11px 13px; font-size: 13px; line-height: 1.45; margin: 12px 0; }
  .pm-report .who { color: var(--accent); font-weight: 800; }
  .pm-rtitle { display: flex; justify-content: space-between; font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: var(--muted); margin: 4px 2px 6px; }
  .pm-ratings { display: flex; flex-direction: column; gap: 5px; max-height: 32vh; overflow-y: auto; margin-bottom: 12px; }
  .pr { display: flex; align-items: center; gap: 9px; background: var(--card-2); border: 1px solid var(--line); border-radius: 9px; padding: 7px 10px; }
  .prn { flex: 1; min-width: 0; font-size: 12.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .prfat { width: 58px; height: 6px; border-radius: 3px; background: rgba(0,0,0,.4); overflow: hidden; flex: none; }
  .prfat .ff { display: block; height: 100%; border-radius: 3px; transition: width .3s; }
  .prb { font-family: var(--display); font-size: 13px; color: #052017; border-radius: 7px; padding: 1px 6px; min-width: 30px; text-align: center; }
  .pm-actions { display: flex; flex-direction: column; gap: 9px; margin-top: 6px; }
  .pm-b { padding: 13px; background: var(--card-2); border: 1px solid var(--line-2); border-radius: 12px; font-weight: 700; font-size: 14px; box-shadow: 0 3px 0 #08231a; }
  .pm-b:active { transform: translateY(3px); box-shadow: 0 1px 0 #08231a; }
  .pm-actions .btn-primary { width: 100%; margin-top: 2px; }

  /* táticas ao vivo */
  .coh { display: flex; justify-content: space-between; align-items: baseline; font-weight: 700; font-size: 14px; margin: 4px 0 6px; }
  .coh b { font-family: var(--display); font-size: 18px; }
  .coh-bar { height: 7px; border-radius: 4px; background: rgba(0,0,0,.3); overflow: hidden; margin-bottom: 12px; }
  .coh-bar span { display: block; height: 100%; border-radius: 4px; transition: width .2s, background .2s; }
  .tac-list { display: flex; flex-direction: column; gap: 9px; max-height: 46vh; overflow-y: auto; margin-bottom: 12px; }
  .tac-row .tl { font-size: 12px; font-weight: 700; margin-bottom: 5px; color: var(--muted); }
  .tseg { display: flex; gap: 5px; }
  .tseg button { flex: 1; padding: 9px 3px; background: var(--card); border: 1px solid var(--line); border-radius: 9px; font-weight: 600; font-size: 12px; }
  .tseg button.on { background: var(--accent); color: #04241a; border-color: var(--accent); }
  .tac-toggle { width: 100%; padding: 11px; background: var(--card); border: 1px solid var(--line); border-radius: 10px; font-weight: 700; font-size: 13px; }
  .tac-toggle.on { background: linear-gradient(180deg, var(--accent), var(--accent-deep)); color: #04241a; border-color: var(--accent); }
  .wide { width: 100%; }
</style>
