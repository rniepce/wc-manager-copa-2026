<script lang="ts">
  import { tournament, go } from '../stores';
  import { teamById } from '../lib/teams';
  import { STAGE_LABEL, groupStandings, userNextMatch, winnerOf, eliminated, type TMatch } from '../lib/tournament';
  import { playUserMatch, simUserMatch, simRestOfTournament, exitTournament, newTournament } from '../lib/tournamentFlow';
  import { haptics } from '../lib/haptics';

  $: t = $tournament;
  $: me = t ? teamById(t.userTeamId) : null;
  $: next = t ? userNextMatch(t) : null;
  $: elim = t ? eliminated(t) : false;
  $: myGroup = me?.group ?? 'A';
  $: standings = t ? groupStandings(t, myGroup) : [];
  $: oppOf = next && t ? teamById(next.homeId === t.userTeamId ? next.awayId : next.homeId) : null;

  let showAll = false;
  const KO = [
    { key: 'r32', label: 'Oitavas (32-avos)' },
    { key: 'r16', label: 'Oitavas de final' },
    { key: 'qf', label: 'Quartas' },
    { key: 'sf', label: 'Semifinais' },
  ] as const;
  $: koReached = t && t.stage !== 'group';
  const matchesOf = (key: string) => (t ? t.matches.filter((m) => m.stage === key) : []);
  $: finalM = t ? t.matches.find((m) => m.id === 'final-0') : null;
  $: thirdM = t ? t.matches.find((m) => m.id === 'third-0') : null;
  $: runnerUp = finalM && finalM.played ? (winnerOf(finalM) === finalM.homeId ? finalM.awayId : finalM.homeId) : null;

  function play() { if (next) { haptics.select(); playUserMatch(next); } }
  function sim() { if (next && t) { haptics.tap(); simUserMatch(next); } }
  function simAll() { haptics.tap(); simRestOfTournament(); }

  const cc = (id: string | null) => (id ? teamById(id)?.code ?? '—' : '—');
  const cf = (id: string | null) => (id ? teamById(id)?.flag ?? '' : '');
  const isUser = (m: TMatch) => t != null && (m.homeId === t.userTeamId || m.awayId === t.userTeamId);
</script>

<div class="screen">
  <div class="app-bar">
    <button class="back" on:click={exitTournament} aria-label="Sair">‹</button>
    <h2>🏆 Copa do Mundo 2026</h2>
  </div>

  {#if t}
    <div class="scroll">
      <div class="stagebar">
        <span class="chip">{STAGE_LABEL[t.stage]}</span>
        {#if me}<span class="chip me">{me.flag} {me.name}</span>{/if}
      </div>

      {#if t.stage === 'done'}
        <!-- CAMPEÃO -->
        <div class="champ">
          <div class="trophy">🏆</div>
          <div class="ctitle">Campeão do Mundo</div>
          <div class="cname">{cf(t.champion)} {teamById(t.champion!)?.name}</div>
          <div class="podium">
            <div class="pod silver"><span>🥈</span>{cf(runnerUp)} {teamById(runnerUp ?? '')?.code}</div>
            <div class="pod bronze"><span>🥉</span>{cf(t.third)} {teamById(t.third ?? '')?.code}</div>
          </div>
          {#if t.champion === t.userTeamId}<div class="youwin">Você é o CAMPEÃO! 🎉</div>{/if}
        </div>
        <div class="actions">
          <button class="btn-primary" on:click={newTournament}>Nova Copa</button>
          <button class="btn-ghost wide" on:click={exitTournament}>Menu</button>
        </div>
      {:else}
        <!-- PRÓXIMO JOGO -->
        {#if next && oppOf}
          <div class="nextcard" class:ko={next.stage !== 'group'}>
            <div class="nl">Seu próximo jogo · {next.stage === 'group' ? `Rodada ${next.round}` : STAGE_LABEL[next.stage]}</div>
            <div class="nrow">
              <div class="ns"><span class="nf">{me?.flag}</span><span class="nc">{me?.code}</span></div>
              <span class="nvs">VS</span>
              <div class="ns"><span class="nf">{oppOf.flag}</span><span class="nc">{oppOf.code}</span></div>
            </div>
            <div class="nbtns">
              <button class="btn-primary" on:click={play}>⚽ Jogar</button>
              <button class="btn-ghost" on:click={sim}>Simular</button>
            </div>
          </div>
        {:else if elim}
          <div class="nextcard out">
            <div class="nl">Fim de linha</div>
            <div class="elim">Sua seleção foi eliminada. 😞</div>
            <button class="btn-primary" on:click={simAll}>Simular até o campeão ›</button>
          </div>
        {/if}

        <div class="links">
          <button class="lk" on:click={() => go('lineup')}>👥 Escalação</button>
          <button class="lk" on:click={() => go('tactics')}>♟️ Táticas</button>
        </div>

        {#if t.stage === 'group'}
          <!-- CLASSIFICAÇÃO -->
          <h3 class="sec">Grupo {myGroup}</h3>
          <div class="tbl">
            <div class="th"><span class="c-pos">#</span><span class="c-team">Seleção</span><span>J</span><span>SG</span><span>Pts</span></div>
            {#each standings as r, i (r.teamId)}
              <div class="tr" class:user={r.teamId === t.userTeamId} class:q1={i < 2} class:q3={i === 2}>
                <span class="c-pos">{i + 1}</span>
                <span class="c-team"><span class="flag">{cf(r.teamId)}</span> {teamById(r.teamId)?.code}</span>
                <span>{r.p}</span><span>{r.gd >= 0 ? '+' : ''}{r.gd}</span><span class="pts">{r.pts}</span>
              </div>
            {/each}
          </div>
          <p class="leg muted">Classificam os 2 primeiros de cada grupo + os 8 melhores 3º colocados.</p>

          <button class="seeall" on:click={() => (showAll = !showAll)}>{showAll ? 'Ocultar' : 'Ver todos os grupos'} ›</button>
          {#if showAll}
            <div class="grid-all">
              {#each Object.keys(t.groups).sort() as g (g)}
                <div class="mini">
                  <div class="mh">Grupo {g}</div>
                  {#each groupStandings(t, g) as r, i (r.teamId)}
                    <div class="mr" class:user={r.teamId === t.userTeamId} class:q1={i < 2} class:q3={i === 2}>
                      <span>{cf(r.teamId)} {teamById(r.teamId)?.code}</span><b>{r.pts}</b>
                    </div>
                  {/each}
                </div>
              {/each}
            </div>
          {/if}
        {/if}

        {#if koReached}
          <!-- CHAVEAMENTO -->
          <h3 class="sec">Mata-mata</h3>
          {#each KO as r (r.key)}
            <div class="kround">
              <div class="kh">{r.label}</div>
              {#each matchesOf(r.key) as m (m.id)}
                <div class="km" class:user={isUser(m)} class:done={m.played}>
                  <span class="kt" class:win={m.played && winnerOf(m) === m.homeId}>{cf(m.homeId)} {cc(m.homeId)}</span>
                  <span class="ks">{m.played ? `${m.homeGoals}-${m.awayGoals}` : 'x'}{m.pensHome != null ? ` (${m.pensHome}-${m.pensAway})` : ''}</span>
                  <span class="kt r" class:win={m.played && winnerOf(m) === m.awayId}>{cc(m.awayId)} {cf(m.awayId)}</span>
                </div>
              {/each}
            </div>
          {/each}
          {#if finalM}
            <div class="kround">
              <div class="kh gold">Final</div>
              <div class="km big" class:user={isUser(finalM)} class:done={finalM.played}>
                <span class="kt" class:win={finalM.played && winnerOf(finalM) === finalM.homeId}>{cf(finalM.homeId)} {cc(finalM.homeId)}</span>
                <span class="ks">{finalM.played ? `${finalM.homeGoals}-${finalM.awayGoals}` : 'x'}{finalM.pensHome != null ? ` (${finalM.pensHome}-${finalM.pensAway})` : ''}</span>
                <span class="kt r" class:win={finalM.played && winnerOf(finalM) === finalM.awayId}>{cc(finalM.awayId)} {cf(finalM.awayId)}</span>
              </div>
              {#if thirdM}
                <div class="kh">Disputa de 3º</div>
                <div class="km" class:user={isUser(thirdM)} class:done={thirdM.played}>
                  <span class="kt" class:win={thirdM.played && winnerOf(thirdM) === thirdM.homeId}>{cf(thirdM.homeId)} {cc(thirdM.homeId)}</span>
                  <span class="ks">{thirdM.played ? `${thirdM.homeGoals}-${thirdM.awayGoals}` : 'x'}</span>
                  <span class="kt r" class:win={thirdM.played && winnerOf(thirdM) === thirdM.awayId}>{cc(thirdM.awayId)} {cf(thirdM.awayId)}</span>
                </div>
              {/if}
            </div>
          {/if}
        {/if}
      {/if}
    </div>
  {:else}
    <div class="scroll"><p class="muted">Nenhuma Copa em andamento.</p><button class="btn-primary" on:click={() => go('select')}>Escolher seleção</button></div>
  {/if}
</div>

<style>
  .stagebar { display: flex; gap: 8px; margin-bottom: 14px; flex-wrap: wrap; }
  .chip.me { background: var(--accent); color: #04241a; border-color: var(--accent); }

  .nextcard { background: linear-gradient(160deg, #14402d, #0c2a1f); border: 1px solid var(--line-2); border-radius: 16px; padding: 14px; margin-bottom: 12px; box-shadow: 0 6px 0 rgba(0,0,0,.25); }
  .nextcard.ko { border-color: var(--accent-2); box-shadow: 0 0 24px rgba(255,210,74,.12), 0 6px 0 rgba(0,0,0,.25); }
  .nextcard.out { text-align: center; }
  .nl { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: var(--muted); margin-bottom: 10px; }
  .nrow { display: flex; align-items: center; justify-content: center; gap: 16px; margin-bottom: 14px; }
  .ns { display: flex; flex-direction: column; align-items: center; gap: 2px; }
  .nf { font-size: 34px; }
  .nc { font-family: var(--display); font-size: 16px; }
  .nvs { font-family: var(--display); color: var(--muted); font-size: 18px; }
  .nbtns { display: flex; gap: 10px; }
  .nbtns .btn-primary { flex: 2; }
  .nbtns .btn-ghost { flex: 1; }
  .elim { font-size: 15px; margin: 6px 0 14px; font-weight: 700; }

  .links { display: flex; gap: 10px; margin-bottom: 16px; }
  .lk { flex: 1; padding: 12px; background: var(--card-2); border: 1px solid var(--line); border-radius: 11px; font-weight: 700; font-size: 13px; }

  .sec { font-family: var(--display); font-size: 16px; text-transform: uppercase; letter-spacing: 1px; margin: 6px 0 10px; }
  .tbl { background: var(--card); border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
  .th, .tr { display: grid; grid-template-columns: 28px 1fr 28px 38px 36px; align-items: center; gap: 4px; padding: 9px 11px; font-size: 13px; }
  .th { color: var(--muted); font-size: 10px; text-transform: uppercase; letter-spacing: 1px; border-bottom: 1px solid var(--line); }
  .th span:not(.c-pos):not(.c-team), .tr span:not(.c-pos):not(.c-team) { text-align: center; }
  .tr { border-bottom: 1px solid rgba(255,255,255,.04); }
  .tr.q1 { border-left: 3px solid var(--accent); }
  .tr.q3 { border-left: 3px solid var(--accent-2); }
  .tr.user { background: rgba(43,237,125,.08); font-weight: 700; }
  .c-team { display: flex; align-items: center; gap: 7px; overflow: hidden; }
  .c-team .flag { font-size: 17px; }
  .pts { font-family: var(--display); font-size: 16px; }
  .leg { font-size: 11px; margin: 8px 2px 12px; }
  .seeall { width: 100%; padding: 11px; background: var(--card-2); border: 1px solid var(--line); border-radius: 11px; font-weight: 700; margin-bottom: 14px; }
  .grid-all { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px; }
  .mini { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 8px; }
  .mh { font-size: 11px; font-weight: 800; color: var(--muted); margin-bottom: 5px; }
  .mr { display: flex; justify-content: space-between; font-size: 12px; padding: 2px 4px; border-radius: 4px; }
  .mr b { font-family: var(--display); }
  .mr.q1 { color: var(--accent); }
  .mr.q3 { color: var(--accent-2); }
  .mr.user { background: rgba(43,237,125,.1); }

  .kround { margin-bottom: 14px; }
  .kh { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: var(--muted); margin: 10px 0 6px; font-weight: 800; }
  .kh.gold { color: var(--accent-2); }
  .km { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 8px; background: var(--card); border: 1px solid var(--line); border-radius: 9px; padding: 8px 11px; margin-bottom: 5px; font-size: 13px; }
  .km.user { border-color: var(--accent); background: rgba(43,237,125,.06); }
  .km.big { padding: 12px; font-size: 15px; border-color: var(--accent-2); }
  .kt { display: flex; align-items: center; gap: 6px; color: var(--muted); }
  .kt.r { justify-content: flex-end; }
  .kt.win { color: var(--text); font-weight: 800; }
  .ks { font-family: var(--display); font-size: 15px; min-width: 52px; text-align: center; }

  .champ { text-align: center; padding: 10px 0 18px; }
  .trophy { font-size: 72px; filter: drop-shadow(0 0 20px rgba(255,210,74,.5)); animation: popIn .5s both; }
  .ctitle { font-size: 12px; text-transform: uppercase; letter-spacing: 2px; color: var(--accent-2); margin-top: 4px; }
  .cname { font-family: var(--display); font-size: 32px; margin-top: 4px; }
  .podium { display: flex; justify-content: center; gap: 12px; margin-top: 16px; }
  .pod { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 8px 14px; font-weight: 700; font-size: 13px; display: flex; align-items: center; gap: 6px; }
  .pod span { font-size: 18px; }
  .youwin { margin-top: 16px; font-family: var(--display); font-size: 20px; color: var(--accent); text-shadow: 0 0 18px var(--glow); }
  .actions { display: flex; flex-direction: column; gap: 10px; }
  .actions .wide, .actions .btn-primary { width: 100%; }
</style>
