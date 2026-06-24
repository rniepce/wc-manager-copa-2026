<script lang="ts">
  import { tactics, myTeamId, starters, gameMode, go } from '../stores';
  import { TACTIC_LABELS } from '../lib/engine/tactics';
  import { cohesionReport, cohesionPct } from '../lib/engine/cohesion';
  import { teamById } from '../lib/teams';
  import { playerByNo } from '../lib/lineup';
  import type { Tactics, Player } from '../lib/types';

  $: team = teamById($myTeamId);
  $: xi = team ? ($starters.map((no) => playerByNo(team!, no)).filter(Boolean) as Player[]) : [];
  $: report = xi.length ? cohesionReport(xi, $tactics) : null;
  $: pct = report ? cohesionPct(report.score) : 50;
  const cohColor = (p: number) => (p >= 66 ? '#2bd47a' : p >= 52 ? '#7ed957' : p >= 44 ? '#ffd24a' : '#ff7a7a');

  const opts: { key: keyof Tactics; label: string; hint: string; values: string[] }[] = [
    { key: 'mentality', label: 'Mentalidade', hint: 'Postura geral do time', values: ['defensivo', 'equilibrado', 'ofensivo'] },
    { key: 'lineHeight', label: 'Linha defensiva', hint: 'Alta pressiona mais, mas expõe ao contra-ataque', values: ['recuada', 'media', 'alta'] },
    { key: 'pressing', label: 'Marcação / pressão', hint: 'Alta rouba mais bola, porém cansa', values: ['baixa', 'media', 'alta'] },
    { key: 'passing', label: 'Estilo de passe', hint: 'Curto mantém posse; lançamentos são diretos', values: ['curto', 'misto', 'longo'] },
    { key: 'tempo', label: 'Ritmo', hint: 'Rápido cria mais chances dos dois lados', values: ['lento', 'normal', 'rapido'] },
    { key: 'width', label: 'Largura', hint: 'Aberto explora as pontas', values: ['estreito', 'normal', 'aberto'] },
  ];
  const labels = TACTIC_LABELS as Record<string, Record<string, string>>;

  function set(key: keyof Tactics, value: string) {
    tactics.update((t) => ({ ...t, [key]: value }));
  }
</script>

<div class="screen">
  <div class="app-bar">
    <button class="back" on:click={() => go('lineup')} aria-label="Voltar">‹</button>
    <h2>Táticas</h2>
  </div>

  <div class="scroll">
    <button class="formchip" on:click={() => go('lineup')}>
      Formação <b>{$tactics.formation}</b> · toque para alterar ›
    </button>

    {#if report}
      <div class="coh">
        <div class="coh-h"><span>Entrosamento tático</span><b style="color:{cohColor(pct)}">{pct}%</b></div>
        <div class="coh-bar"><span class="coh-fill" style="width:{pct}%; background:{cohColor(pct)}"></span></div>
        {#if report.dims.length}
          <div class="coh-dims">
            {#each report.dims as d}
              <span class="dim" class:good={d.fit > 0.15} class:bad={d.fit < -0.15}>{d.label}</span>
            {/each}
          </div>
        {/if}
        <div class="coh-hint muted">Combine as táticas ao estilo do elenco para o time render mais que a soma dos jogadores.</div>
      </div>
    {/if}

    {#each opts as o (o.key)}
      <div class="opt">
        <div class="lbl">{o.label}</div>
        <div class="seg">
          {#each o.values as v}
            <button class:active={$tactics[o.key] === v} on:click={() => set(o.key, v)}>{labels[o.key][v]}</button>
          {/each}
        </div>
        <div class="hint muted">{o.hint}</div>
      </div>
    {/each}

    <button class="toggle" class:on={$tactics.counter} on:click={() => tactics.update((t) => ({ ...t, counter: !t.counter }))}>
      <span>
        <b>Contra-ataque</b>
        <span class="muted">Sair rápido ao recuperar a bola</span>
      </span>
      <span class="sw" class:on={$tactics.counter}><span class="knob"></span></span>
    </button>
  </div>

  <div class="footer-bar">
    {#if $gameMode === 'tournament'}
      <button class="btn-primary" on:click={() => go('tournament')}>Confirmar ›</button>
    {:else}
      <button class="btn-primary" on:click={() => go('opponent')}>Escolher adversário ›</button>
    {/if}
  </div>
</div>

<style>
  .formchip { width: 100%; text-align: left; background: var(--card-2); border: 1px solid var(--line); padding: 12px 14px; border-radius: 11px; margin-bottom: 12px; font-size: 14px; }
  .coh { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; margin-bottom: 16px; }
  .coh-h { display: flex; justify-content: space-between; align-items: baseline; font-size: 14px; font-weight: 700; margin-bottom: 8px; }
  .coh-h b { font-size: 18px; }
  .coh-bar { height: 8px; border-radius: 4px; background: rgba(0,0,0,.3); overflow: hidden; }
  .coh-fill { display: block; height: 100%; border-radius: 4px; transition: width .2s, background .2s; }
  .coh-dims { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
  .dim { font-size: 11px; font-weight: 600; padding: 3px 8px; border-radius: 999px; background: var(--card-2); border: 1px solid var(--line); color: var(--muted); }
  .dim.good { color: #04241a; background: var(--accent); border-color: var(--accent); }
  .dim.bad { color: #2a0000; background: var(--danger); border-color: var(--danger); }
  .coh-hint { font-size: 11px; margin-top: 9px; line-height: 1.4; }
  .opt { margin-bottom: 16px; }
  .lbl { font-weight: 700; font-size: 14px; margin-bottom: 7px; }
  .seg { display: flex; gap: 6px; }
  .seg button { flex: 1; padding: 11px 4px; background: var(--card); border: 1px solid var(--line); border-radius: 9px; font-weight: 600; font-size: 13px; }
  .seg button.active { background: var(--accent); color: #04241a; border-color: var(--accent); }
  .hint { font-size: 11px; margin-top: 5px; }
  .toggle { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; background: var(--card); border: 1px solid var(--line); padding: 13px 14px; border-radius: 11px; text-align: left; margin-top: 6px; }
  .toggle span b { display: block; font-size: 14px; }
  .toggle span .muted { font-size: 12px; }
  .sw { width: 46px; height: 27px; border-radius: 999px; background: var(--line); position: relative; flex: none; transition: background .15s; }
  .sw.on { background: var(--accent); }
  .knob { position: absolute; top: 3px; left: 3px; width: 21px; height: 21px; border-radius: 50%; background: #fff; transition: left .15s; }
  .sw.on .knob { left: 22px; }
</style>
