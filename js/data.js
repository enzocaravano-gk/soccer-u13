// Dati di gioco: abilità, ruoli, formazioni a 9, generazione squadre, salvataggi

const STATS = [
  { k: 'vel', name: 'Velocità' },
  { k: 'tir', name: 'Tiro' },
  { k: 'pas', name: 'Passaggio' },
  { k: 'dri', name: 'Dribbling' },
  { k: 'dif', name: 'Difesa' },
  { k: 'por', name: 'Parata' },
];
const STAT_BASE = 40;        // valore di partenza di ogni abilità
const CREATION_POINTS = 60;  // punti da distribuire per ogni giocatore alla creazione
const STAT_MAX_CREATION = 90;
const STAT_MAX = 99;
const ROSTER_SIZE = 13;      // 9 titolari + 4 in panchina

const ROLES = ['POR', 'DIF', 'CEN', 'ATT'];
const ROLE_NAMES = { POR: 'Portiere', DIF: 'Difensore', CEN: 'Centrocampista', ATT: 'Attaccante' };

// pesi usati per la distribuzione automatica dei punti e per il "valore" (OVR)
const ROLE_WEIGHTS = {
  POR: { vel: 0.08, tir: 0.02, pas: 0.12, dri: 0.03, dif: 0.1, por: 0.65 },
  DIF: { vel: 0.22, tir: 0.06, pas: 0.2, dri: 0.07, dif: 0.45, por: 0 },
  CEN: { vel: 0.2, tir: 0.15, pas: 0.35, dri: 0.2, dif: 0.1, por: 0 },
  ATT: { vel: 0.27, tir: 0.4, pas: 0.1, dri: 0.23, dif: 0, por: 0 },
};

// Formazioni per il calcio a 9 (portiere + 8). Coordinate normalizzate: x 0=propria porta, 1=porta avversaria
const FORMATIONS = {
  '3-3-2': [
    { r: 'POR', x: 0.03, y: 0.5 },
    { r: 'DIF', x: 0.19, y: 0.2 }, { r: 'DIF', x: 0.16, y: 0.5 }, { r: 'DIF', x: 0.19, y: 0.8 },
    { r: 'CEN', x: 0.4, y: 0.17 }, { r: 'CEN', x: 0.37, y: 0.5 }, { r: 'CEN', x: 0.4, y: 0.83 },
    { r: 'ATT', x: 0.6, y: 0.36 }, { r: 'ATT', x: 0.6, y: 0.64 },
  ],
  '3-2-3': [
    { r: 'POR', x: 0.03, y: 0.5 },
    { r: 'DIF', x: 0.19, y: 0.22 }, { r: 'DIF', x: 0.16, y: 0.5 }, { r: 'DIF', x: 0.19, y: 0.78 },
    { r: 'CEN', x: 0.38, y: 0.36 }, { r: 'CEN', x: 0.38, y: 0.64 },
    { r: 'ATT', x: 0.6, y: 0.17 }, { r: 'ATT', x: 0.63, y: 0.5 }, { r: 'ATT', x: 0.6, y: 0.83 },
  ],
  '2-4-2': [
    { r: 'POR', x: 0.03, y: 0.5 },
    { r: 'DIF', x: 0.18, y: 0.33 }, { r: 'DIF', x: 0.18, y: 0.67 },
    { r: 'CEN', x: 0.4, y: 0.12 }, { r: 'CEN', x: 0.35, y: 0.38 }, { r: 'CEN', x: 0.35, y: 0.62 }, { r: 'CEN', x: 0.4, y: 0.88 },
    { r: 'ATT', x: 0.6, y: 0.36 }, { r: 'ATT', x: 0.6, y: 0.64 },
  ],
  '4-3-1': [
    { r: 'POR', x: 0.03, y: 0.5 },
    { r: 'DIF', x: 0.2, y: 0.13 }, { r: 'DIF', x: 0.16, y: 0.38 }, { r: 'DIF', x: 0.16, y: 0.62 }, { r: 'DIF', x: 0.2, y: 0.87 },
    { r: 'CEN', x: 0.4, y: 0.25 }, { r: 'CEN', x: 0.37, y: 0.5 }, { r: 'CEN', x: 0.4, y: 0.75 },
    { r: 'ATT', x: 0.62, y: 0.5 },
  ],
};
const FORMATION_KEYS = Object.keys(FORMATIONS);

const FIRST_NAMES = [
  'Luca', 'Marco', 'Matteo', 'Andrea', 'Davide', 'Simone', 'Lorenzo', 'Tommaso', 'Gabriele', 'Riccardo',
  'Leonardo', 'Alessandro', 'Federico', 'Edoardo', 'Filippo', 'Pietro', 'Giacomo', 'Samuele', 'Nicolò', 'Mattia',
  'Diego', 'Elia', 'Christian', 'Daniele', 'Emanuele', 'Giulio', 'Jacopo', 'Michele', 'Stefano', 'Alessio',
  'Kevin', 'Omar', 'Youssef', 'Ivan', 'Bruno', 'Enea', 'Achille', 'Noah', 'Thomas', 'Francesco',
  'Giorgio', 'Vittorio', 'Cristian', 'Sofian', 'Manuel', 'Nicola', 'Paolo', 'Rayan', 'Adam', 'Dario',
];
const LAST_NAMES = [
  'Rossi', 'Bianchi', 'Ferrari', 'Russo', 'Romano', 'Gallo', 'Costa', 'Fontana', 'Conti', 'Esposito',
  'Ricci', 'Bruno', 'Moretti', 'Marino', 'Greco', 'Barbieri', 'Lombardi', 'Giordano', 'Rinaldi', 'Colombo',
  'Mancini', 'Longo', 'Leone', 'Martinelli', 'Serra', 'Vitale', 'Santoro', 'Mariani', 'Ferri', 'Fabbri',
  'Caruso', 'Gatti', 'Pellegrini', 'Palumbo', 'Sanna', 'Farina', 'Monti', 'Cattaneo', 'Morelli', 'Amato',
  'Silvestri', 'Grassi', 'Testa', 'Valentini', 'Benedetti', 'Riva', 'Parisi', 'De Luca', 'Orlando', 'Bassi',
];

const CPU_TEAMS = [
  { name: 'Aurora Pineta', abbr: 'AUR' },
  { name: 'Virtus Castello', abbr: 'VIR' },
  { name: 'Atletico Borgo', abbr: 'ATB' },
  { name: 'Sporting Lago', abbr: 'SPL' },
  { name: 'Dinamo Collina', abbr: 'DIN' },
  { name: 'Real Fontana', abbr: 'RFO' },
  { name: 'Olimpia Mare', abbr: 'OLM' },
  { name: 'Stella Valle', abbr: 'STV' },
  { name: 'Union Ponte', abbr: 'UNP' },
  { name: 'Folgore Riva', abbr: 'FOL' },
];

// ---------- utilità ----------
const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
let _uid = Date.now() % 100000;
const uid = (p = 'id') => `${p}${(_uid++).toString(36)}`;

function randomName(used) {
  for (let i = 0; i < 50; i++) {
    const n = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    if (!used || !used.has(n)) { used && used.add(n); return n; }
  }
  return `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
}

function shortName(full) {
  const parts = full.trim().split(/\s+/);
  if (parts.length < 2) return full;
  return `${parts[0][0]}. ${parts.slice(1).join(' ')}`;
}

function baseStats() {
  const s = {};
  for (const st of STATS) s[st.k] = STAT_BASE;
  return s;
}

// distribuisce "points" punti in base ai pesi del ruolo, con un po' di casualità
function distributePoints(stats, role, points, cap = STAT_MAX_CREATION) {
  const w = ROLE_WEIGHTS[role];
  let left = Math.round(points);
  let guard = 0;
  while (left > 0 && guard++ < 5000) {
    let r = Math.random() * 1.15, chosen = null;
    for (const st of STATS) {
      const wt = w[st.k] + 0.03; // piccola probabilità anche per le abilità secondarie
      if (r < wt) { chosen = st.k; break; }
      r -= wt;
    }
    if (!chosen) chosen = pick(STATS).k;
    if (stats[chosen] < cap) { stats[chosen]++; left--; }
  }
  return stats;
}

function overall(p) {
  const w = ROLE_WEIGHTS[p.role];
  let s = 0;
  for (const st of STATS) s += p.stats[st.k] * w[st.k];
  return Math.round(s);
}

function spentPoints(p) {
  let s = 0;
  for (const st of STATS) s += p.stats[st.k] - STAT_BASE;
  return s;
}

function makePlayer(role, number, used, points = CREATION_POINTS, cap = STAT_MAX_CREATION) {
  const p = {
    id: uid('p'),
    name: randomName(used),
    number,
    role,
    look: pick(LOOKS),
    stats: baseStats(),
  };
  distributePoints(p.stats, role, points, cap);
  return p;
}

const DEFAULT_ROLES = ['POR', 'POR', 'DIF', 'DIF', 'DIF', 'DIF', 'CEN', 'CEN', 'CEN', 'CEN', 'ATT', 'ATT', 'ATT'];

function makeRoster(points = CREATION_POINTS, cap = STAT_MAX_CREATION) {
  const used = new Set();
  const nums = shuffle([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 23]).slice(0, 11).sort((a, b) => a - b);
  let ni = 0;
  return DEFAULT_ROLES.map((r, i) => makePlayer(r, r === 'POR' ? (i === 0 ? 1 : 12) : nums[ni++], used, points, cap));
}

// sceglie automaticamente i 9 titolari migliori per gli slot della formazione
function autoLineup(team) {
  const slots = FORMATIONS[team.formation];
  const avail = [...team.roster];
  const lineup = [];
  for (const sl of slots) {
    let best = null, bestScore = -1;
    for (const p of avail) {
      const fake = { role: sl.r, stats: p.stats };
      let sc = overall(fake) + (p.role === sl.r ? 6 : 0);
      if (sl.r === 'POR' && p.role !== 'POR') sc -= 30;
      if (sl.r !== 'POR' && p.role === 'POR') sc -= 30;
      if (sc > bestScore) { bestScore = sc; best = p; }
    }
    lineup.push(best.id);
    avail.splice(avail.indexOf(best), 1);
  }
  team.lineup = lineup;
  return team;
}

function teamStrength(team) {
  const slots = FORMATIONS[team.formation];
  let s = 0;
  team.lineup.forEach((id, i) => {
    const p = team.roster.find((x) => x.id === id);
    if (p) s += overall({ role: slots[i].r, stats: p.stats });
  });
  return s / slots.length;
}

function makeUserTeam() {
  const t = {
    id: 'user',
    isUser: true,
    name: 'U13',
    abbr: 'U13',
    kit: 'blue',
    formation: '3-2-3',
    roster: makeRoster(),
    lineup: [],
    trainingPoints: 0,
  };
  autoLineup(t);
  return t;
}

const DIFFICULTY = {
  facile: { name: 'Facile', pts: 0.7, react: 0.42, cpuSpeed: 0.95 },
  normale: { name: 'Normale', pts: 1.0, react: 0.28, cpuSpeed: 1.0 },
  difficile: { name: 'Difficile', pts: 1.3, react: 0.18, cpuSpeed: 1.04 },
};

function makeCpuTeam(def, level, difficulty, avoidKit) {
  const d = DIFFICULTY[difficulty] || DIFFICULTY.normale;
  const pts = CREATION_POINTS * level * d.pts;
  const kits = KIT_KEYS.filter((k) => k !== avoidKit);
  const t = {
    id: uid('t'),
    isUser: false,
    name: def.name,
    abbr: def.abbr,
    kit: pick(kits),
    formation: pick(FORMATION_KEYS),
    roster: makeRoster(pts, 95),
    lineup: [],
    level,
  };
  autoLineup(t);
  return t;
}

// ---------- salvataggio ----------
const SAVE_KEY = 'soccerU13_save_v1';
const Save = {
  data: null,
  load() {
    try { this.data = JSON.parse(localStorage.getItem(SAVE_KEY)) || null; } catch (e) { this.data = null; }
    if (!this.data) this.data = { team: null, tournament: null, settings: { quarterMin: 2, difficulty: 'normale', muted: false } };
    if (!this.data.settings) this.data.settings = { quarterMin: 2, difficulty: 'normale', muted: false };
    return this.data;
  },
  write() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { console.warn('Salvataggio non riuscito', e); }
  },
};
