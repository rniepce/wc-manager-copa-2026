<script lang="ts">
  import { ovrColor, posColor, POS_LABEL, ATTR_LABELS, STYLE_LABELS } from '../lib/ui';
  import type { Player, Style } from '../lib/types';

  export let player: Player;
  export let flag = '';
  export let code = '';
  export let onClose: () => void = () => {};

  $: p = player;
  $: tier = p.overall >= 85 ? 'icon' : p.overall >= 78 ? 'craque' : p.overall >= 70 ? 'ouro' : p.overall >= 62 ? 'bronze' : 'base';
  $: goldTier = tier === 'icon' || tier === 'craque';

  $: nameParts = p.name.trim().split(/\s+/);
  $: lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1] : nameParts[0];
  $: firstName = nameParts.length > 1 ? nameParts.slice(0, -1).join(' ') : '';

  // habilidades: GK mostra goleiro primeiro
  $: skills = p.pos === 'GK'
    ? [...ATTR_LABELS].sort((a, b) => (a.key === 'goalkeeping' ? -1 : b.key === 'goalkeeping' ? 1 : 0))
    : ATTR_LABELS;

  // radar hexagonal dos 6 estilos (horário a partir do topo)
  const RADAR: (keyof Style)[] = ['workRate', 'aggression', 'directness', 'aerial', 'discipline', 'creativity'];
  const C = 48, R = 40;
  const ang = (i: number) => ((-90 + i * 60) * Math.PI) / 180;
  $: vertPts = RADAR.map((k, i) => {
    const r = (R * Math.max(10, p.style[k])) / 97;
    return [C + r * Math.cos(ang(i)), C + r * Math.sin(ang(i))];
  });
  $: areaPts = vertPts.map((pt) => pt.map((n) => n.toFixed(1)).join(',')).join(' ');
  const guide = (f: number) => RADAR.map((_, i) => `${(C + R * f * Math.cos(ang(i))).toFixed(1)},${(C + R * f * Math.sin(ang(i))).toFixed(1)}`).join(' ');

  // chips de estilo
  const SHORT: Record<string, string> = { workRate: 'INTENS', aggression: 'AGRES', creativity: 'CRIA', directness: 'OBJET', discipline: 'DISC', aerial: 'AÉREO' };
  $: hot = new Set([...STYLE_LABELS].sort((a, b) => p.style[b.key] - p.style[a.key]).slice(0, 2).map((s) => s.key));
  const lvl = (v: number) => Math.max(0, Math.min(1, (v - 18) / 77));

  // tags semânticas
  $: tags = (() => {
    const s = p.style, t: string[] = [];
    if (s.creativity >= 80) t.push('Maestro'); else if (s.creativity >= 72) t.push('Criativo');
    if (s.aggression >= 78 && s.discipline >= 72) t.push('Muralha');
    if (s.aerial >= 78) t.push('Aéreo');
    if (s.directness >= 80) t.push('Objetivo');
    if (s.workRate >= 82) t.push('Motor');
    return t.slice(0, 3);
  })();
</script>

<div class="pc-back" on:click={onClose} role="presentation">
  <div class="pc-sheet" on:click|stopPropagation on:keydown|stopPropagation={() => {}} role="dialog" aria-modal="true" tabindex="-1" aria-label="Ficha do jogador">
    <div class="pc-grab"><span></span><button class="pc-x" on:click={onClose} aria-label="Fechar">✕</button></div>

    <article class="pc {tier}" style="--pos:{posColor(p.pos)}; --ovrc:{ovrColor(p.overall)}">
      <div class="pc-no">{p.no}</div>

      <div class="pc-head">
        <div class="pc-ovr">
          <b>{p.overall}</b><small>OVR</small>
          <span class="pc-pos">{POS_LABEL[p.pos]}</span>
          {#if p.captain}<span class="pc-cap">C</span>{/if}
        </div>
        <div class="pc-id">
          {#if firstName}<span class="first">{firstName}</span>{/if}
          <span class="last">{lastName}</span>
          <div class="pc-meta"><span class="code">{code}</span><span class="club">{p.club}</span></div>
        </div>
        <div class="pc-seal">{flag}</div>
      </div>
      <div class="pc-rule"></div>

      <div class="pc-style">
        <h4>Perfil de jogo</h4>
        <div class="row">
          <svg class="pc-radar" viewBox="0 0 96 96" aria-hidden="true">
            <polygon class="grid" points={guide(0.66)} />
            <polygon class="grid" points={guide(1)} />
            <polygon class="area" points={areaPts} />
            {#each vertPts as pt}<circle class="pt" cx={pt[0]} cy={pt[1]} r="1.6" />{/each}
          </svg>
          <div class="pc-chips">
            {#each STYLE_LABELS as s (s.key)}
              <div class="pc-chip" class:hot={hot.has(s.key)} style="--lvl:{lvl(p.style[s.key])}">
                <span class="l">{SHORT[s.key]}</span><span class="v">{p.style[s.key]}</span>
              </div>
            {/each}
          </div>
        </div>
        {#if tags.length}
          <div class="pc-tags">
            {#each tags as t, i}<span class="pc-tag" class:gold={i === 0 && goldTier}>{t}</span>{/each}
          </div>
        {/if}
      </div>

      <div class="pc-skills">
        <h4>Habilidades</h4>
        <div class="grid">
          {#each skills as a (a.key)}
            <div class="attr">
              <span class="al">{a.label}</span>
              <span class="bar"><span class="fill" style="width:{p.attributes[a.key]}%; background:{a.key === 'goalkeeping' && p.pos === 'GK' ? posColor('GK') : ovrColor(p.attributes[a.key])}"></span></span>
              <span class="av">{p.attributes[a.key]}</span>
            </div>
          {/each}
        </div>
      </div>

      <div class="pc-foot">
        <div><b>{p.age}</b><small>Anos</small></div>
        <div><b>{p.caps}</b><small>Jogos</small></div>
        <div><b>{p.goals}</b><small>Gols</small></div>
      </div>
      <div class="pc-serial">Nº {p.no} · WC26</div>
    </article>
  </div>
</div>

<style>
  .pc-back { position: fixed; inset: 0; z-index: 100; background: rgba(2, 12, 8, 0.72); backdrop-filter: blur(3px); display: flex; align-items: flex-end; animation: pcFade 0.22s ease both; }
  .pc-sheet { width: 100%; max-width: 540px; margin: 0 auto; max-height: 94vh; overflow-y: auto; padding: 0 12px calc(16px + var(--safe-bottom)); position: relative; }
  .pc-grab { display: flex; align-items: center; justify-content: center; position: sticky; top: 0; height: 30px; }
  .pc-grab span { width: 42px; height: 5px; border-radius: 3px; background: var(--line-2); }
  .pc-x { position: absolute; right: 0; top: 0; width: 36px; height: 36px; border-radius: 50%; background: var(--card-2); border: 1px solid var(--line); font-size: 15px; color: var(--muted); }

  .pc {
    position: relative; width: 318px; max-width: 100%; margin: 0 auto;
    border-radius: 20px; overflow: hidden; padding: 16px 16px 14px;
    font-family: var(--body); color: var(--text); isolation: isolate;
    background: radial-gradient(120% 80% at 50% -8%, rgba(43, 237, 125, 0.1), transparent 58%), linear-gradient(168deg, var(--card-2), var(--card) 60%, #06190f);
    border: 1px solid var(--line-2);
    box-shadow: 0 18px 42px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.06);
    animation: popIn 0.34s cubic-bezier(0.2, 0.9, 0.25, 1) both;
  }
  .pc::after { content: ''; position: absolute; inset: 0; z-index: 0; pointer-events: none; opacity: 0.5; background: repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.016) 0 1px, transparent 1px 42px); }

  .pc.ouro { box-shadow: 0 16px 36px rgba(0, 0, 0, 0.5), 0 0 20px rgba(126, 217, 87, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.06); }
  .pc.bronze { border-color: var(--line); }
  .pc.base { border-color: var(--line); }
  .pc.craque, .pc.icon {
    border-color: var(--accent-2);
    background: radial-gradient(120% 80% at 50% -6%, rgba(255, 210, 74, 0.2), transparent 58%), linear-gradient(168deg, #1b2410, #0d1c10 60%, #06190f);
    box-shadow: 0 18px 46px rgba(0, 0, 0, 0.58), 0 0 0 1px rgba(255, 210, 74, 0.18), 0 0 30px rgba(255, 210, 74, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.1);
  }
  .pc.icon { box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6), 0 0 0 1px var(--gold-deep), 0 0 36px rgba(255, 210, 74, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.12); }
  .pc.craque::before, .pc.icon::before {
    content: ''; position: absolute; inset: 0; z-index: 4; pointer-events: none; mix-blend-mode: screen;
    background: linear-gradient(115deg, transparent 38%, rgba(255, 255, 255, 0.16) 50%, rgba(255, 210, 74, 0.1) 54%, transparent 64%);
    transform: translateX(-130%); animation: sheen 5s ease-in-out infinite;
  }

  .pc-head { position: relative; z-index: 5; display: grid; grid-template-columns: auto 1fr auto; gap: 10px; align-items: start; }
  .pc-ovr { display: flex; flex-direction: column; align-items: flex-start; line-height: 0.82; }
  .pc-ovr b { font-family: var(--display); font-size: 54px; color: var(--ovrc); text-shadow: 0 2px 0 rgba(0, 0, 0, 0.4), 0 0 16px color-mix(in srgb, var(--ovrc) 40%, transparent); }
  .pc-ovr small { font-size: 9px; letter-spacing: 2px; color: var(--muted); margin-top: 1px; }
  .pc-pos { margin-top: 6px; font-family: var(--display); font-size: 13px; letter-spacing: 1px; padding: 2px 9px; border-radius: 7px; color: #04140f; background: var(--pos); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45); }
  .pc-cap { margin-top: 6px; display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; font-family: var(--display); font-size: 12px; color: #2a1c00; background: linear-gradient(135deg, var(--accent-2), var(--gold-deep)); box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.5); }
  .pc-id { min-width: 0; padding-top: 2px; }
  .pc-id .first { display: block; font-size: 11px; letter-spacing: 1.5px; color: var(--muted); text-transform: uppercase; }
  .pc-id .last { display: block; font-family: var(--display); font-size: clamp(20px, 7vw, 26px); line-height: 1; text-transform: uppercase; text-shadow: 0 1px 0 rgba(0, 0, 0, 0.4); }
  .pc-meta { margin-top: 5px; font-size: 11px; color: var(--muted); display: flex; align-items: center; gap: 6px; overflow: hidden; white-space: nowrap; }
  .pc-meta .code { font-family: var(--display); letter-spacing: 1.5px; color: var(--accent); }
  .pc-meta .club { overflow: hidden; text-overflow: ellipsis; }
  .pc-seal { font-size: 28px; filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.5)); }
  .pc-no { position: absolute; z-index: 0; top: -14px; right: -2px; font-family: var(--display); font-size: 120px; line-height: 1; color: var(--pos); opacity: 0.06; pointer-events: none; }
  .pc-rule { position: relative; z-index: 5; height: 1px; margin: 12px 0 11px; background: linear-gradient(90deg, transparent, var(--ovrc), transparent); opacity: 0.6; }

  .pc-style { position: relative; z-index: 5; background: linear-gradient(180deg, rgba(43, 237, 125, 0.07), rgba(0, 0, 0, 0.22)); border: 1px solid var(--line); border-radius: 13px; padding: 10px 11px 11px; }
  .pc-style h4 { display: flex; align-items: center; gap: 6px; font-family: var(--display); font-size: 12px; letter-spacing: 1.5px; color: var(--accent); text-transform: uppercase; margin: 0 0 8px; }
  .pc-style h4::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 8px var(--accent); }
  .pc-style .row { display: flex; align-items: center; gap: 11px; }
  .pc-radar { flex: none; width: 96px; height: 96px; overflow: visible; }
  .pc-radar .grid { fill: none; stroke: var(--line); stroke-width: 1; }
  .pc-radar .area { fill: rgba(43, 237, 125, 0.2); stroke: var(--accent); stroke-width: 1.5; filter: drop-shadow(0 0 5px var(--glow)); }
  .pc-radar .pt { fill: var(--accent); }
  .icon .pc-radar .area, .craque .pc-radar .area { fill: rgba(255, 210, 74, 0.2); stroke: var(--accent-2); filter: drop-shadow(0 0 5px rgba(255, 210, 74, 0.5)); }
  .icon .pc-radar .pt, .craque .pc-radar .pt { fill: var(--accent-2); }
  .pc-chips { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 5px 7px; }
  .pc-chip { display: flex; justify-content: space-between; align-items: center; gap: 5px; padding: 4px 8px; border-radius: 9px; background: color-mix(in srgb, var(--accent) calc(var(--lvl) * 20%), var(--card-2)); border: 1px solid color-mix(in srgb, var(--accent) calc(var(--lvl) * 60%), var(--line)); }
  .pc-chip .l { font-size: 9.5px; letter-spacing: 0.4px; text-transform: uppercase; color: color-mix(in srgb, var(--text) calc(35% + var(--lvl) * 55%), var(--muted)); }
  .pc-chip .v { font-family: var(--display); font-size: 14px; }
  .pc-chip.hot { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent), 0 3px 12px rgba(43, 237, 125, 0.2); transform: translateY(-1px); }
  .pc-tags { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 9px; }
  .pc-tag { font-size: 9.5px; letter-spacing: 0.5px; text-transform: uppercase; color: var(--accent); border: 1px solid var(--line-2); background: rgba(43, 237, 125, 0.08); padding: 3px 8px; border-radius: 999px; }
  .pc-tag.gold { color: var(--accent-2); border-color: var(--gold-deep); background: rgba(255, 210, 74, 0.08); }

  .pc-skills { position: relative; z-index: 5; margin-top: 11px; }
  .pc-skills h4 { font-family: var(--display); font-size: 11px; letter-spacing: 1.5px; color: var(--muted); text-transform: uppercase; margin: 0 0 7px; }
  .pc-skills .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; }
  .attr { display: flex; align-items: center; gap: 6px; font-size: 11px; }
  .attr .al { flex: 1; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .attr .bar { width: 46px; height: 5px; background: rgba(0, 0, 0, 0.35); border-radius: 3px; overflow: hidden; }
  .attr .fill { display: block; height: 100%; border-radius: 3px; }
  .attr .av { width: 20px; text-align: right; font-family: var(--display); font-size: 12px; }

  .pc-foot { position: relative; z-index: 5; display: grid; grid-template-columns: repeat(3, 1fr); margin-top: 12px; border: 1px solid var(--line); border-radius: 11px; overflow: hidden; background: rgba(0, 0, 0, 0.22); }
  .pc-foot div { padding: 8px 4px; text-align: center; border-left: 1px solid var(--line); }
  .pc-foot div:first-child { border-left: none; }
  .pc-foot b { display: block; font-family: var(--display); font-size: 20px; color: var(--text); }
  .pc-foot small { font-size: 9px; letter-spacing: 1px; color: var(--muted); text-transform: uppercase; }
  .pc-serial { position: relative; z-index: 5; text-align: center; margin-top: 8px; font-family: var(--display); font-size: 10px; letter-spacing: 1.5px; color: var(--accent-2); opacity: 0.8; }

  @keyframes pcFade { from { opacity: 0; } to { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) {
    .pc, .pc-back { animation: none; }
    .pc.craque::before, .pc.icon::before { animation: none; }
  }
</style>
