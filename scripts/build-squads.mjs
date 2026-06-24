// Pipeline de dados — gera src/lib/data/teams.json a partir do wikitext
// da Wikipédia "2026 FIFA World Cup squads".
//
// Elencos, posições, idades, clubes e técnicos são REAIS (fonte: Wikipédia).
// Os atributos (pace, passe, chute, etc.) são GERADOS proceduralmente de forma
// determinística — atributos estilo FIFA são proprietários e não têm fonte livre.
//
// Uso: node scripts/build-squads.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const SRC = join(ROOT, 'scripts/.cache/squads-2026.wikitext');
const OUT = join(ROOT, 'src/lib/data/teams.json');

// ----------------------------------------------------------------------------
// 1. Metadados das seleções: bandeira (emoji) + código FIFA + leve "prestígio"
//    nacional. O grosso da força do time vem dos clubes do elenco (data-driven);
//    o prestígio é só um ajuste fino para potências históricas.
// ----------------------------------------------------------------------------
const TEAM_META = {
  'Czech Republic':        { code: 'CZE', flag: '🇨🇿', prestige: 0 },
  'Mexico':                { code: 'MEX', flag: '🇲🇽', prestige: 3 },
  'South Africa':          { code: 'RSA', flag: '🇿🇦', prestige: 0 },
  'South Korea':           { code: 'KOR', flag: '🇰🇷', prestige: 3 },
  'Bosnia and Herzegovina':{ code: 'BIH', flag: '🇧🇦', prestige: 0 },
  'Canada':                { code: 'CAN', flag: '🇨🇦', prestige: 1 },
  'Qatar':                 { code: 'QAT', flag: '🇶🇦', prestige: 0 },
  'Switzerland':           { code: 'SUI', flag: '🇨🇭', prestige: 3 },
  'Brazil':                { code: 'BRA', flag: '🇧🇷', prestige: 9 },
  'Haiti':                 { code: 'HAI', flag: '🇭🇹', prestige: -2 },
  'Morocco':               { code: 'MAR', flag: '🇲🇦', prestige: 4 },
  'Scotland':              { code: 'SCO', flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', prestige: 1 },
  'Australia':             { code: 'AUS', flag: '🇦🇺', prestige: 1 },
  'Paraguay':              { code: 'PAR', flag: '🇵🇾', prestige: 1 },
  'Turkey':                { code: 'TUR', flag: '🇹🇷', prestige: 3 },
  'United States':         { code: 'USA', flag: '🇺🇸', prestige: 3 },
  'Curaçao':               { code: 'CUW', flag: '🇨🇼', prestige: -3 },
  'Ecuador':               { code: 'ECU', flag: '🇪🇨', prestige: 2 },
  'Germany':               { code: 'GER', flag: '🇩🇪', prestige: 7 },
  'Ivory Coast':           { code: 'CIV', flag: '🇨🇮', prestige: 2 },
  'Japan':                 { code: 'JPN', flag: '🇯🇵', prestige: 3 },
  'Netherlands':           { code: 'NED', flag: '🇳🇱', prestige: 6 },
  'Sweden':                { code: 'SWE', flag: '🇸🇪', prestige: 1 },
  'Tunisia':               { code: 'TUN', flag: '🇹🇳', prestige: 0 },
  'Belgium':               { code: 'BEL', flag: '🇧🇪', prestige: 6 },
  'Egypt':                 { code: 'EGY', flag: '🇪🇬', prestige: 2 },
  'Iran':                  { code: 'IRN', flag: '🇮🇷', prestige: 1 },
  'New Zealand':           { code: 'NZL', flag: '🇳🇿', prestige: -2 },
  'Cape Verde':            { code: 'CPV', flag: '🇨🇻', prestige: -2 },
  'Saudi Arabia':          { code: 'KSA', flag: '🇸🇦', prestige: 0 },
  'Spain':                 { code: 'ESP', flag: '🇪🇸', prestige: 9 },
  'Uruguay':               { code: 'URU', flag: '🇺🇾', prestige: 5 },
  'France':                { code: 'FRA', flag: '🇫🇷', prestige: 9 },
  'Iraq':                  { code: 'IRQ', flag: '🇮🇶', prestige: -1 },
  'Norway':                { code: 'NOR', flag: '🇳🇴', prestige: 3 },
  'Senegal':               { code: 'SEN', flag: '🇸🇳', prestige: 4 },
  'Algeria':               { code: 'ALG', flag: '🇩🇿', prestige: 2 },
  'Argentina':             { code: 'ARG', flag: '🇦🇷', prestige: 10 },
  'Austria':               { code: 'AUT', flag: '🇦🇹', prestige: 2 },
  'Jordan':                { code: 'JOR', flag: '🇯🇴', prestige: -2 },
  'Colombia':              { code: 'COL', flag: '🇨🇴', prestige: 5 },
  'DR Congo':              { code: 'COD', flag: '🇨🇩', prestige: 0 },
  'Portugal':              { code: 'POR', flag: '🇵🇹', prestige: 8 },
  'Uzbekistan':            { code: 'UZB', flag: '🇺🇿', prestige: -1 },
  'Croatia':               { code: 'CRO', flag: '🇭🇷', prestige: 5 },
  'England':               { code: 'ENG', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', prestige: 8 },
  'Ghana':                 { code: 'GHA', flag: '🇬🇭', prestige: 2 },
  'Panama':                { code: 'PAN', flag: '🇵🇦', prestige: -1 },
};

// ----------------------------------------------------------------------------
// 2. Reputação de clubes (por palavra-chave no nome). Define a força base e
//    diferencia jogadores dentro do mesmo elenco.
// ----------------------------------------------------------------------------
// Nomes das seleções em português (a busca interna continua pelo nome em inglês)
const PT_NAMES = {
  'Czech Republic': 'Tchéquia', 'Mexico': 'México', 'South Africa': 'África do Sul',
  'South Korea': 'Coreia do Sul', 'Bosnia and Herzegovina': 'Bósnia e Herzegovina',
  'Canada': 'Canadá', 'Qatar': 'Catar', 'Switzerland': 'Suíça', 'Brazil': 'Brasil',
  'Haiti': 'Haiti', 'Morocco': 'Marrocos', 'Scotland': 'Escócia', 'Australia': 'Austrália',
  'Paraguay': 'Paraguai', 'Turkey': 'Turquia', 'United States': 'Estados Unidos',
  'Curaçao': 'Curaçao', 'Ecuador': 'Equador', 'Germany': 'Alemanha', 'Ivory Coast': 'Costa do Marfim',
  'Japan': 'Japão', 'Netherlands': 'Países Baixos', 'Sweden': 'Suécia', 'Tunisia': 'Tunísia',
  'Belgium': 'Bélgica', 'Egypt': 'Egito', 'Iran': 'Irã', 'New Zealand': 'Nova Zelândia',
  'Cape Verde': 'Cabo Verde', 'Saudi Arabia': 'Arábia Saudita', 'Spain': 'Espanha',
  'Uruguay': 'Uruguai', 'France': 'França', 'Iraq': 'Iraque', 'Norway': 'Noruega',
  'Senegal': 'Senegal', 'Algeria': 'Argélia', 'Argentina': 'Argentina', 'Austria': 'Áustria',
  'Jordan': 'Jordânia', 'Colombia': 'Colômbia', 'DR Congo': 'RD Congo', 'Portugal': 'Portugal',
  'Uzbekistan': 'Uzbequistão', 'Croatia': 'Croácia', 'England': 'Inglaterra', 'Ghana': 'Gana',
  'Panama': 'Panamá',
};

const CLUB_TIERS = {
  elite: ['real madrid', 'barcelona', 'manchester city', 'bayern', 'paris saint-germain',
    'liverpool', 'arsenal', 'inter milan', 'internazionale', 'manchester united', 'chelsea',
    'atlético madrid', 'atletico madrid', 'juventus', 'napoli', 'ac milan', '|milan',
    'borussia dortmund', 'dortmund', 'bayer leverkusen', 'leverkusen', 'tottenham', 'atalanta',
    'newcastle'],
  strong: ['aston villa', 'west ham', 'brighton', 'brentford', 'crystal palace', 'wolverhampton',
    'everton', 'fulham', 'nottingham forest', 'bournemouth', 'leeds', 'burnley', 'sunderland',
    'villarreal', 'real betis', 'real sociedad', 'athletic', 'sevilla', 'valencia', 'girona',
    'celta', 'osasuna', 'getafe', 'rayo', 'mallorca',
    'roma', 'lazio', 'fiorentina', 'bologna', 'torino', 'udinese', 'genoa', 'como',
    'rb leipzig', 'leipzig', 'eintracht frankfurt', 'frankfurt', 'stuttgart', 'hoffenheim',
    'wolfsburg', 'gladbach', 'mönchengladbach', 'freiburg', 'union berlin', 'werder', 'mainz',
    'monaco', 'marseille', 'lyon', 'lille', 'nice', 'lens', 'rennes', 'strasbourg',
    'benfica', 'porto', 'sporting', 'braga',
    'ajax', 'psv', 'feyenoord', 'alkmaar',
    'celtic', 'rangers', 'galatasaray', 'fenerbah', 'beşiktaş', 'besiktas', 'shakhtar',
    'olympiacos', 'paok', 'salzburg', 'club brugge', 'brugge', 'anderlecht', 'zagreb',
    'crvena zvezda', 'red star', 'al-hilal', 'al hilal', 'al-nassr', 'al nassr', 'al-ittihad',
    'al ittihad', 'al-ahli', 'al ahli'],
  mid: ['flamengo', 'palmeiras', 'são paulo', 'sao paulo', 'corinthians', 'fluminense',
    'botafogo', 'grêmio', 'gremio', 'internacional', 'atlético mineiro', 'atletico mineiro',
    'cruzeiro', 'santos', 'bahia', 'vasco', 'fortaleza',
    'river plate', 'boca juniors', 'racing club', 'independiente', 'estudiantes', 'vélez',
    'velez', 'san lorenzo',
    'guadalajara', 'américa', 'club américa', 'cruz azul', 'tigres', 'monterrey', 'toluca',
    'pumas', 'león', 'santos laguna', 'pachuca',
    'inter miami', 'la galaxy', 'lafc', 'los angeles fc', 'seattle', 'atlanta united',
    'columbus', 'cincinnati', 'st. louis', 'philadelphia union',
    'zenit', 'spartak moscow', 'lokomotiv moscow', 'cska moscow', 'krasnodar', 'dynamo moscow',
    'dynamo kyiv', 'young boys', 'basel', 'servette', 'slavia prague', 'sparta prague',
    'viktoria plzeň', 'plzeň', 'hajduk', 'dinamo zagreb', 'panathinaikos', 'aek athens',
    'trabzonspor', 'al-sadd', 'al sadd', 'al-duhail', 'al-ain', 'al ahly', 'zamalek',
    'kawasaki', 'urawa', 'marinos', 'vissel kobe', 'gamba osaka', 'kashima', 'ulsan',
    'jeonbuk', 'al-shabab', 'persepolis', 'esteghlal'],
};

function clubScore(club) {
  const c = '|' + club.toLowerCase();
  if (CLUB_TIERS.elite.some((k) => c.includes(k))) return 100;
  if (CLUB_TIERS.strong.some((k) => c.includes(k))) return 80;
  if (CLUB_TIERS.mid.some((k) => c.includes(k))) return 60;
  return 42; // regular / liga menor
}
function clubBonus(score) {
  return { 100: 5, 80: 2, 60: -1, 42: -4 }[score] ?? -4;
}

// Força nacional aproximada (estilo ranking FIFA, 0..100) — âncora da força do time.
const FIFA = {
  'Argentina': 96, 'France': 95, 'Spain': 95, 'Brazil': 93, 'England': 92, 'Portugal': 90,
  'Germany': 90, 'Netherlands': 89, 'Belgium': 86, 'Croatia': 84, 'Colombia': 84, 'Morocco': 84,
  'Uruguay': 85, 'Senegal': 82, 'Japan': 82, 'Switzerland': 81, 'Norway': 80, 'Austria': 80,
  'Turkey': 80, 'United States': 78, 'Ecuador': 78, 'Mexico': 77, 'South Korea': 77, 'Iran': 76,
  'Algeria': 76, 'Ivory Coast': 76, 'Egypt': 75, 'Canada': 74, 'Australia': 73, 'Scotland': 73,
  'Czech Republic': 73, 'Sweden': 72, 'Ghana': 72, 'Paraguay': 70, 'DR Congo': 70, 'Tunisia': 69,
  'Saudi Arabia': 67, 'Bosnia and Herzegovina': 67, 'Panama': 64, 'Uzbekistan': 64, 'Iraq': 63,
  'Qatar': 62, 'South Africa': 61, 'Cape Verde': 60, 'Jordan': 60, 'New Zealand': 57, 'Haiti': 55,
  'Curaçao': 53,
};

// Craques conhecidos: bônus ao "centro" do jogador (busca por trecho do nome normalizado).
const STARS = [
  // geracionais
  [['messi', 'mbappe', 'haaland', 'bellingham', 'vinicius', 'lamine yamal'], 7],
  // superestrelas
  [['lautaro', 'julian alvarez', 'rodrygo', 'raphinha', 'pedri', 'phil foden', 'bukayo saka',
    'declan rice', 'bruno fernandes', 'rafael leao', 'nico williams', 'florian wirtz', 'jamal musiala',
    'kvarats', 'osimhen', 'mohamed salah', 'harry kane', 'heung', 'luka modric', 'griezmann',
    'ousmane dembele', 'joshua kimmich', 'frenkie de jong', 'federico valverde', 'achraf hakimi'], 4.5],
  // muito bons
  [['casemiro', 'marquinhos', 'alisson', 'ederson moraes', 'van dijk', 'cody gakpo', 'memphis',
    'thibaut courtois', 'de bruyne', 'martin odegaard', 'gabriel martinelli', 'bruno guimaraes',
    'militao', 'santiago gimenez', 'cristian romero', 'mac allister', 'enzo fernandez', 'jules kounde',
    'upamecano', 'william saliba', 'mike maignan', 'gvardiol', 'szoboszlai', 'theo hernandez',
    'takefusa kubo', 'dusan vlahovic', 'patrik schick', 'cristian eriksen', 'dominik livakovic'], 2.5],
];
function normName(s) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}
function starBoost(name) {
  const n = normName(name);
  let best = 0;
  for (const [keys, boost] of STARS) {
    if (boost > best && keys.some((k) => n.includes(k))) best = boost;
  }
  return best;
}

// ----------------------------------------------------------------------------
// 3. PRNG determinístico (sem Math.random em runtime → reprodutível)
// ----------------------------------------------------------------------------
function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Perfis por posição: delta de cada atributo em relação ao "centro" do jogador.
const PROFILES = {
  GK: { pace: -14, stamina: -8, passing: -10, shooting: -30, dribbling: -22, defending: -18, physical: -6, goalkeeping: 16 },
  DF: { pace: 0,   stamina: 2,  passing: -1, shooting: -10, dribbling: -5,  defending: 9,  physical: 6,  goalkeeping: -42 },
  MF: { pace: 1,   stamina: 6,  passing: 6,  shooting: 0,   dribbling: 3,   defending: 1,  physical: 0,  goalkeeping: -42 },
  FW: { pace: 6,   stamina: -1, passing: -1, shooting: 9,   dribbling: 6,   defending: -9, physical: -1, goalkeeping: -42 },
};
const OVERALL_W = {
  GK: { goalkeeping: 0.68, physical: 0.1, defending: 0.07, passing: 0.1, pace: 0.05 },
  DF: { defending: 0.34, physical: 0.2, pace: 0.15, passing: 0.16, stamina: 0.1, dribbling: 0.05 },
  MF: { passing: 0.26, stamina: 0.18, dribbling: 0.2, defending: 0.14, shooting: 0.12, pace: 0.1 },
  FW: { shooting: 0.3, pace: 0.24, dribbling: 0.24, passing: 0.1, physical: 0.07, stamina: 0.05 },
};
const ATTRS = ['pace', 'stamina', 'passing', 'shooting', 'dribbling', 'defending', 'physical', 'goalkeeping'];

// Perfis de ESTILO por posição (média) — variação por jogador via PRNG próprio.
const STYLE_PROFILES = {
  GK: { workRate: 45, aggression: 42, creativity: 35, directness: 50, discipline: 72, aerial: 58 },
  DF: { workRate: 60, aggression: 70, creativity: 42, directness: 52, discipline: 74, aerial: 72 },
  MF: { workRate: 73, aggression: 58, creativity: 68, directness: 48, discipline: 62, aerial: 46 },
  FW: { workRate: 62, aggression: 54, creativity: 71, directness: 62, discipline: 46, aerial: 56 },
};
const STYLE_KEYS = ['workRate', 'aggression', 'creativity', 'directness', 'discipline', 'aerial'];
function genStyle(player) {
  const rng = mulberry32(hashStr(player.name + '|' + player.pos + '|style'));
  const prof = STYLE_PROFILES[player.pos] || STYLE_PROFILES.MF;
  const s = {};
  for (const k of STYLE_KEYS) s[k] = Math.round(clamp(prof[k] + (rng() - 0.5) * 38, 18, 95));
  return s;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function ageAdjust(age) {
  if (age <= 0) return 0;
  if (age < 24) return -(24 - age) * 0.9;   // jovem, ainda formando
  if (age > 30) return -(age - 30) * 0.8;   // veterano em declínio
  return 0;                                  // pico 24-30
}

function genAttributes(player, teamCenter) {
  const rng = mulberry32(hashStr(player.name + '|' + player.club + '|' + player.pos));
  const cScore = clubScore(player.club);
  const expBonus = Math.min(player.caps, 90) / 90 * 3; // experiência (caps)
  let center = teamCenter + clubBonus(cScore) + ageAdjust(player.age) + expBonus + starBoost(player.name) + (rng() - 0.5) * 8;
  center = clamp(center, 40, 92);
  const prof = PROFILES[player.pos] || PROFILES.MF;
  const a = {};
  for (const k of ATTRS) {
    a[k] = Math.round(clamp(center + prof[k] + (rng() - 0.5) * 6, 24, 97));
  }
  // overall ponderado pela posição
  const w = OVERALL_W[player.pos] || OVERALL_W.MF;
  let ov = 0;
  for (const k in w) ov += a[k] * w[k];
  const overall = Math.round(clamp(ov, 30, 95));
  return { attributes: a, overall };
}

// ----------------------------------------------------------------------------
// 4. Parser do wikitext
// ----------------------------------------------------------------------------
function cleanLink(raw) {
  // "[[Link|Display]]" / "[[Name]]" -> texto exibido; remove refs e templates simples
  let s = raw.trim();
  const m = s.match(/\[\[([^\]]+)\]\]/);
  if (m) {
    const parts = m[1].split('|');
    s = parts[parts.length - 1];
  }
  s = s.replace(/<ref[^>]*>.*?<\/ref>/gs, '').replace(/<ref[^>]*\/>/g, '');
  s = s.replace(/\{\{[^}]*\}\}/g, '').replace(/['"]{2,}/g, '');
  return s.trim();
}

function parsePlayer(line) {
  const get = (re) => { const m = line.match(re); return m ? m[1] : null; };
  const no = parseInt(get(/\|\s*no\s*=\s*(\d+)/) || '0', 10);
  const pos = get(/\|\s*pos\s*=\s*([A-Za-z]{2})/);
  const nameRaw = get(/\|\s*name\s*=\s*(\[\[[^\]]+\]\]|[^|]+)/);
  const clubRaw = get(/\|\s*club\s*=\s*(\[\[[^\]]+\]\]|[^|}]+)/);
  const caps = parseInt(get(/\|\s*caps\s*=\s*(\d+)/) || '0', 10);
  const goals = parseInt(get(/\|\s*goals\s*=\s*(\d+)/) || '0', 10);
  const captain = /other\s*=\s*\[\[Captain/i.test(line) || /\bcaptain\b/i.test(line.match(/other\s*=([^|]*)/)?.[1] || '');
  // idade a partir de {{birth date and age2|2026|6|11|YYYY|M|D}}
  const bd = line.match(/birth date and age2\s*\|\s*(\d+)\|\s*(\d+)\|\s*(\d+)\|\s*(\d+)\|\s*(\d+)\|\s*(\d+)/);
  let age = 0;
  if (bd) {
    const [, ry, rm, rd, by, bm, bdd] = bd.map(Number);
    age = ry - by - (rm < bm || (rm === bm && rd < bdd) ? 1 : 0);
  }
  const name = nameRaw ? cleanLink(nameRaw) : null;
  const club = clubRaw ? cleanLink(clubRaw) : 'Unknown';
  if (!name || !pos) return null;
  return { no, pos: pos.toUpperCase(), name, club, caps, goals, age, captain };
}

function parseCoach(line) {
  // "Coach: {{flagicon|XX}} [[Name]]" ou "Coach: [[Name|Display]]"
  const m = line.match(/Coach:\s*(.*)/);
  if (!m) return null;
  return cleanLink(m[1]) || null;
}

function slugify(name) {
  return name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// ----------------------------------------------------------------------------
// 5. Montagem
// ----------------------------------------------------------------------------
const text = readFileSync(SRC, 'utf8');
const lines = text.split('\n');
const teams = [];
let curGroup = null, cur = null, inStats = false;

for (const line of lines) {
  const gm = line.match(/^==\s*Group\s+([A-L])\s*==/);
  if (gm) { curGroup = gm[1]; inStats = false; continue; }
  if (/^==\s*Statistics\s*==/.test(line)) { inStats = true; continue; }
  if (/^==[^=]/.test(line) && !gm) { inStats = true; continue; } // Notes/References/etc
  const tm = line.match(/^===\s*(.+?)\s*===\s*$/);
  if (tm && !inStats) {
    cur = { name: tm[1].trim(), group: curGroup, coach: null, players: [] };
    teams.push(cur);
    continue;
  }
  if (!cur || inStats) continue;
  if (cur.coach === null && /^Coach:/.test(line)) cur.coach = parseCoach(line);
  if (/nat fs (g )?player/.test(line)) {
    const p = parsePlayer(line);
    if (p) cur.players.push(p);
  }
}

// Mantém só os 48 (sob grupos). Calcula força e atributos.
const final = [];
for (const t of teams) {
  if (!t.group || t.players.length === 0) continue;
  const meta = TEAM_META[t.name] || { code: t.name.slice(0, 3).toUpperCase(), flag: '🏳️', prestige: 0 };
  // força do time = média dos 16 melhores clubScores + prestígio
  const scores = t.players.map((p) => clubScore(p.club)).sort((a, b) => b - a).slice(0, 16);
  const clubAvg = scores.reduce((s, v) => s + v, 0) / scores.length;
  // força = ranking FIFA (âncora) ajustado pela qualidade dos clubes do elenco
  const clubBased = (clubAvg - 42) * 0.85 + 42;
  const fifa = FIFA[t.name] ?? 64;
  const strength = Math.round(clamp(fifa + (clubBased - 70) * 0.35, 40, 95));
  const teamCenter = 0.5 * strength + 31;
  const players = t.players.map((p) => {
    const { attributes, overall } = genAttributes(p, teamCenter);
    return { ...p, attributes, style: genStyle(p), overall };
  });
  // overall do time = média dos 11 melhores
  const top11 = [...players].sort((a, b) => b.overall - a.overall).slice(0, 11);
  const rating = Math.round(top11.reduce((s, p) => s + p.overall, 0) / 11);
  final.push({
    id: slugify(t.name),
    name: PT_NAMES[t.name] || t.name,
    code: meta.code,
    flag: meta.flag,
    group: t.group,
    coach: t.coach || 'Unknown',
    strength,
    rating,
    players,
  });
}

final.sort((a, b) => (a.group < b.group ? -1 : a.group > b.group ? 1 : a.name.localeCompare(b.name)));

const out = {
  source: 'Wikipedia — 2026 FIFA World Cup squads',
  note: 'Nomes/posições/idades/clubes/técnicos são reais. Atributos são gerados proceduralmente (não são ratings oficiais).',
  generatedAt: new Date().toISOString(),
  teamCount: final.length,
  teams: final,
};
writeFileSync(OUT, JSON.stringify(out, null, 1));

// ----------------------------------------------------------------------------
// Resumo
// ----------------------------------------------------------------------------
console.log(`✔ ${final.length} seleções, ${final.reduce((s, t) => s + t.players.length, 0)} jogadores → ${OUT}`);
const byStrength = [...final].sort((a, b) => b.rating - a.rating);
console.log('\nTop 6 (rating):');
for (const t of byStrength.slice(0, 6)) console.log(`  ${t.flag} ${t.name.padEnd(22)} força ${t.strength} rating ${t.rating} — téc: ${t.coach}`);
console.log('Bottom 4 (rating):');
for (const t of byStrength.slice(-4)) console.log(`  ${t.flag} ${t.name.padEnd(22)} força ${t.strength} rating ${t.rating}`);
const missingCoach = final.filter((t) => t.coach === 'Unknown').map((t) => t.name);
if (missingCoach.length) console.log('\n⚠ sem técnico:', missingCoach.join(', '));
const wrongCount = final.filter((t) => t.players.length !== 26);
if (wrongCount.length) console.log('⚠ elenco != 26:', wrongCount.map((t) => `${t.name}(${t.players.length})`).join(', '));
// Amostra: melhor jogador da seleção mais forte
const best = byStrength[0];
const star = [...best.players].sort((a, b) => b.overall - a.overall)[0];
console.log(`\nAmostra — estrela de ${best.name}: ${star.name} (${star.pos}, ${star.age}a, ${star.club}) OVR ${star.overall}`, star.attributes);
