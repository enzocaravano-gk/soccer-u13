// Motore partita: calcio a 9, vista dall'alto, sprite Kenney
// Mondo in pixel "logici"; il canvas è 1280x720 e la telecamera segue il pallone.

// dimensioni della vista (cambiano con lo schermo: vedi App.fit)
let VIEW_W = 1280, VIEW_H = 720, RENDER_SCALE = 1;
let HUD_L = 0, HUD_R = 0; // margini per notch / bordi curvi (unità della vista)
function setViewSize(w, h, scale, safeL = 0, safeR = 0) { VIEW_W = w; VIEW_H = h; RENDER_SCALE = scale; HUD_L = safeL; HUD_R = safeR; }
const isTouchUI = () => typeof Touch !== 'undefined' && Touch.enabled;
const WORLD_W = 1600, WORLD_H = 1040;
const PX0 = 80, PY0 = 70, PX1 = 1520, PY1 = 970;
const PW = PX1 - PX0, PH = PY1 - PY0, MX = (PX0 + PX1) / 2, MY = (PY0 + PY1) / 2;
const GOAL_W = 150, GY0 = MY - GOAL_W / 2, GY1 = MY + GOAL_W / 2, GOAL_DEPTH = 38, CROSSBAR = 34;
const BOX_D = 220, BOX_W = 470, SMALL_D = 78, SMALL_W = 250, SPOT_D = 165, CIRCLE_R = 105;
const SCALE = 1.5;
const GRAV = 650;
const FOOT = 15;
const GROUND_K = 1.25;

const STRIPE_A = '#31d978', STRIPE_B = '#2ecc71';

// ---------- input ----------
const Keys = { down: {}, pressed: {}, released: {} };
const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyX', 'KeyC', 'KeyJ', 'KeyK', 'KeyL', 'ShiftLeft', 'ShiftRight']);
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
  if (!Keys.down[e.code]) Keys.pressed[e.code] = true;
  Keys.down[e.code] = true;
  if (GAME_KEYS.has(e.code) && window.__matchActive) e.preventDefault();
});
window.addEventListener('keyup', (e) => {
  Keys.down[e.code] = false;
  Keys.released[e.code] = true;
});
window.addEventListener('blur', () => { Keys.down = {}; });
const kd = (...c) => c.some((k) => Keys.down[k]);
const kp = (...c) => c.some((k) => Keys.pressed[k]);
const kr = (...c) => c.some((k) => Keys.released[k]);
function clearEdges() { Keys.pressed = {}; Keys.released = {}; }

const K_UP = ['ArrowUp', 'KeyW'], K_DOWN = ['ArrowDown', 'KeyS'], K_LEFT = ['ArrowLeft', 'KeyA'], K_RIGHT = ['ArrowRight', 'KeyD'];
const K_PASS = ['KeyX', 'KeyJ'], K_SHOOT = ['Space', 'KeyK'], K_LOB = ['KeyC', 'KeyL'], K_SPRINT = ['ShiftLeft', 'ShiftRight'];

// ---------- geometria ----------
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angNorm = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const angDiff = (a, b) => Math.abs(angNorm(a - b));
function distSeg(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy || 1;
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1);
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

// ---------- campo pre-renderizzato ----------
let FIELD_CANVAS = null;
function buildField() {
  const c = document.createElement('canvas');
  c.width = WORLD_W; c.height = WORLD_H;
  const g = c.getContext('2d');
  // strisce dell'erba tagliata (come nel tilesheet groundGrass_mown)
  const sw = PW / 18;
  for (let i = -3; i < 26; i++) {
    g.fillStyle = i % 2 === 0 ? STRIPE_A : STRIPE_B;
    g.fillRect(PX0 + i * sw, 0, sw + 1, WORLD_H);
  }
  // fuori dal campo leggermente più scuro
  g.fillStyle = 'rgba(0,60,30,0.07)';
  g.fillRect(0, 0, WORLD_W, PY0); g.fillRect(0, PY1, WORLD_W, WORLD_H - PY1);
  g.fillRect(0, PY0, PX0, PH); g.fillRect(PX1, PY0, WORLD_W - PX1, PH);

  g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeRect(PX0, PY0, PW, PH);
  g.beginPath(); g.moveTo(MX, PY0); g.lineTo(MX, PY1); g.stroke();
  g.beginPath(); g.arc(MX, MY, CIRCLE_R, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#fff';
  g.beginPath(); g.arc(MX, MY, 4.5, 0, Math.PI * 2); g.fill();
  for (const side of [0, 1]) {
    const gx = side === 0 ? PX0 : PX1, s = side === 0 ? 1 : -1;
    const bx = side === 0 ? PX0 : PX1 - BOX_D;
    g.strokeRect(bx, MY - BOX_W / 2, BOX_D, BOX_W);
    const sx = side === 0 ? PX0 : PX1 - SMALL_D;
    g.strokeRect(sx, MY - SMALL_W / 2, SMALL_D, SMALL_W);
    const spx = gx + s * SPOT_D;
    g.beginPath(); g.arc(spx, MY, 4, 0, Math.PI * 2); g.fill();
    const R = 78, a = Math.acos((BOX_D - SPOT_D) / R);
    g.beginPath();
    if (side === 0) g.arc(spx, MY, R, -a, a); else g.arc(spx, MY, R, Math.PI - a, Math.PI + a);
    g.stroke();
  }
  const cr = 16;
  g.beginPath(); g.arc(PX0, PY0, cr, 0, Math.PI / 2); g.stroke();
  g.beginPath(); g.arc(PX1, PY0, cr, Math.PI / 2, Math.PI); g.stroke();
  g.beginPath(); g.arc(PX0, PY1, cr, -Math.PI / 2, 0); g.stroke();
  g.beginPath(); g.arc(PX1, PY1, cr, Math.PI, Math.PI * 1.5); g.stroke();
  FIELD_CANVAS = c;
}

// ---------- utilità di disegno ----------
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}
const FONT = '"Arial Rounded MT Bold", "Nunito", "Trebuchet MS", Arial, sans-serif';
function outlinedText(g, text, x, y, size, fill = '#fff', stroke = '#2b3a55', lw = 6, align = 'center') {
  g.font = `${size}px ${FONT}`;
  g.textAlign = align; g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = lw; g.strokeStyle = stroke; g.strokeText(text, x, y);
  g.fillStyle = fill; g.fillText(text, x, y);
}

// =====================================================================
class Match {
  constructor(canvas, opts) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.opts = opts;
    this.diff = DIFFICULTY[opts.difficulty] || DIFFICULTY.normale;
    this.quarterSec = opts.quarterSec;
    this.knockout = !!opts.knockout;
    if (!FIELD_CANVAS) buildField();

    const home = opts.home, away = opts.away;
    let awayKit = away.kit;
    if (awayKit === home.kit) awayKit = ['white', 'red', 'blue', 'green'].find((k) => k !== home.kit);
    this.sides = [
      this.makeSide(0, home, home.kit, 'gk_yellow'),
      this.makeSide(1, away, awayKit, 'gk_lime'),
    ];
    this.userSide = this.sides.find((s) => s.team.isUser) || null;
    this.stam = {};
    for (const s of this.sides) for (const p of s.team.roster) this.stam[p.id] = 100;

    this.ball = { x: MX, y: MY, z: 0, vx: 0, vy: 0, vz: 0, owner: null, ownT: 0, lastTouch: null, lastKicker: null, kind: 'loose', receiver: null, gkTried: [false, false], spin: 0, kickT: 0 };
    this.ref = { x: MX - 60, y: MY - 160, face: 0 };
    this.cam = { x: MX, y: MY };
    this.quarter = 1;
    this.time = this.quarterSec;
    this.events = [];
    this.banner = null;
    this.setpiece = null;
    this.paused = false;
    this.ended = false;
    this.ctrl = null;
    this.switchT = 0;
    this.possT = [0, 0];
    this.t = 0;

    this.sides[0].dir = 1; this.sides[1].dir = -1;
    for (const s of this.sides) this.buildPlayers(s);
    this.setupKickoff(0, '1° TEMPO');
  }

  makeSide(idx, team, kit, gkImg) {
    return { idx, team, kit, gkImg, dir: 1, players: [], score: 0, isUser: !!team.isUser, chaser: null, cover: null, stats: { shots: 0, onTarget: 0, passes: 0 } };
  }

  other(s) { return this.sides[1 - s.idx]; }
  get all() { return this._all || (this._all = [...this.sides[0].players, ...this.sides[1].players]); }

  buildPlayers(side) {
    const slots = FORMATIONS[side.team.formation];
    side.players = side.team.lineup.map((id, i) => {
      const d = side.team.roster.find((p) => p.id === id);
      return {
        d, side, slotIdx: i, slot: slots[i], role: slots[i].r, isGK: i === 0,
        x: MX, y: MY, vx: 0, vy: 0, dx: 0, dy: 0, face: 0, sprint: false,
        kickCd: 0, stun: 0, slide: 0, slideDir: 0, slideSpeed: 0, slideHit: false, tackleCd: 0,
        anim: Math.random() * 10, dive: 0, diveDir: 0, holdT: 0, decideT: Math.random() * 0.3, charge: 0, charging: false, kickAnim: 0,
      };
    });
    side.gk = side.players[0];
    this._all = null;
  }

  st(p, k) { return p.d.stats[k]; }
  stamina(p) { return this.stam[p.d.id]; }

  maxSpeed(p) {
    const base = 112 + this.st(p, 'vel') * 1.35;
    const fat = 0.72 + 0.28 * this.stamina(p) / 100;
    const cpu = p.side.isUser ? 1 : this.diff.cpuSpeed;
    return base * fat * cpu;
  }

  // posizione mondo da coordinate normalizzate (frame della squadra)
  toWorld(side, nx, ny) {
    return { x: side.dir > 0 ? PX0 + nx * PW : PX1 - nx * PW, y: PY0 + ny * PH };
  }
  ownGoalX(side) { return side.dir > 0 ? PX0 : PX1; }
  oppGoalX(side) { return side.dir > 0 ? PX1 : PX0; }
  inOwnBox(side, pt) {
    const gx = this.ownGoalX(side);
    const inX = side.dir > 0 ? pt.x <= PX0 + BOX_D : pt.x >= PX1 - BOX_D;
    return inX && Math.abs(pt.y - MY) <= BOX_W / 2 && Math.abs(pt.x - gx) < BOX_D + 30;
  }

  showBanner(text, dur = 1.6, color = '#ffffff', stroke = '#2b3a55') { this.banner = { text, t: dur, max: dur, color, stroke }; }

  // ---------------- calcio d'inizio ----------------
  setupKickoff(sideIdx, label) {
    const ball = this.ball;
    Object.assign(ball, { x: MX, y: MY, z: 0, vx: 0, vy: 0, vz: 0, owner: null, receiver: null, kind: 'loose' });
    for (const s of this.sides) {
      for (const p of s.players) {
        let nx = p.isGK ? p.slot.x : Math.min(p.slot.x * 0.85, 0.44);
        const w = this.toWorld(s, nx, p.slot.y);
        p.x = w.x; p.y = w.y; p.vx = p.vy = 0; p.dx = p.dy = 0;
        p.face = s.dir > 0 ? 0 : Math.PI; p.slide = 0; p.stun = 0; p.dive = 0; p.charge = 0; p.charging = false;
        // fuori dal cerchio di centrocampo
        const dc = Math.hypot(p.x - MX, p.y - MY);
        if (dc < CIRCLE_R + 14) {
          const a = Math.atan2(p.y - MY, p.x - MX);
          p.x = MX + Math.cos(a) * (CIRCLE_R + 14); p.y = MY + Math.sin(a) * (CIRCLE_R + 14);
          if ((p.x - MX) * s.dir > 0) p.x = MX - s.dir * 20;
        }
      }
    }
    const ks = this.sides[sideIdx];
    const fwd = ks.players.filter((p) => !p.isGK).sort((a, b) => b.slot.x - a.slot.x || Math.abs(a.slot.y - 0.5) - Math.abs(b.slot.y - 0.5));
    const taker = fwd[0], mate = fwd[1];
    taker.x = MX - ks.dir * FOOT; taker.y = MY; taker.face = ks.dir > 0 ? 0 : Math.PI;
    if (mate) { mate.x = MX - ks.dir * 30; mate.y = MY + 70; }
    this.gain(taker, true);
    this.setpiece = { type: 'kickoff', side: ks, taker, t: 0 };
    this.state = 'ready';
    this.stateT = label ? 1.6 : 1.0;
    if (label) this.showBanner(label, 1.5);
    if (this.userSide) this.ctrl = ks === this.userSide ? taker : this.nearestTo(this.userSide, ball, true);
  }

  nearestTo(side, pt, noGK = true) {
    let best = null, bd = 1e9;
    for (const p of side.players) {
      if (noGK && p.isGK) continue;
      const d = dist(p, pt);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  // ---------------- palla ----------------
  gain(p, silent) {
    const b = this.ball;
    b.owner = p; b.ownT = 0; b.receiver = null; b.lastTouch = p.side; b.kind = 'own';
    b.vz = 0; b.z = 0;
    p.charge = 0; p.charging = false; p.holdT = 0;
    if (p.isGK && this.inOwnBox(p.side, p)) p.face = p.side.dir > 0 ? 0 : Math.PI;
  }

  kick(p, vx, vy, vz, kind) {
    const b = this.ball;
    b.owner = null; b.vx = vx; b.vy = vy; b.vz = vz; b.z = Math.max(b.z, vz > 0 ? 1 : 0);
    b.lastTouch = p.side; b.lastKicker = p; b.kind = kind; b.gkTried = [false, false]; b.kickT = 0; b.receiver = null;
    b.x = p.x + Math.cos(p.face) * FOOT; b.y = p.y + Math.sin(p.face) * FOOT;
    p.kickCd = 0.32; p.kickAnim = 0.18; p.charge = 0; p.charging = false;
    if (this.setpiece) this.setpiece = null;
    SFX.kick(clamp(Math.hypot(vx, vy) / 900, 0.1, 1));
  }

  passTo(p, target, lob, point) {
    const tgt = point || { x: target.x + target.vx * 0.35, y: target.y + target.vy * 0.35 };
    const d = Math.max(30, dist(p, tgt));
    const pas = this.st(p, 'pas');
    const err = rnd(-1, 1) * (100 - pas) / 100 * 0.2 * (lob ? 1.3 : 1);
    const ang = Math.atan2(tgt.y - p.y, tgt.x - p.x) + err;
    p.face = ang;
    let v, vz = 0;
    if (!lob) {
      v = clamp(d * GROUND_K + 110, 220, 760) * (1 + (100 - pas) / 100 * rnd(-0.15, 0.15));
    } else {
      vz = clamp(170 + d * 0.22, 200, 340);
      const T = 2 * vz / GRAV;
      v = d * 0.9 / T;
    }
    this.kick(p, Math.cos(ang) * v, Math.sin(ang) * v, vz, 'pass');
    if (target && !point) this.ball.receiver = target;
    p.side.stats.passes++;
  }

  shoot(p, power, aim) {
    const s = p.side;
    const gx = this.oppGoalX(s);
    const toGoal = Math.atan2(MY - p.y, gx - p.x);
    const tir = this.st(p, 'tir');
    if (angDiff(p.face, toGoal) > 1.9) {
      // spazzata nella direzione in cui guarda
      const v = 520 + power * 300;
      this.kick(p, Math.cos(p.face) * v, Math.sin(p.face) * v, 140 + power * 100, 'clear');
      return;
    }
    const ty = MY + aim * (GOAL_W / 2 - 12);
    const err = rnd(-1, 1) * ((100 - tir) / 100 * 0.13 + Math.max(0, power - 0.85) * 0.25);
    const ang = Math.atan2(ty - p.y, gx - p.x) + err;
    p.face = ang;
    const spd = 380 + power * 420 + tir * 1.8;
    const vz = 25 + power * 140 + rnd(0, Math.max(5, 70 - tir * 0.5));
    this.kick(p, Math.cos(ang) * spd, Math.sin(ang) * spd, vz, 'shot');
    s.stats.shots++;
    const t = (gx - p.x) / (Math.cos(ang) * spd);
    const yAt = p.y + Math.sin(ang) * spd * t;
    if (t > 0 && yAt > GY0 && yAt < GY1) s.stats.onTarget++;
  }

  bestPass(p, allowLob = true) {
    const s = p.side, opp = this.other(s);
    let best = null;
    for (const t of s.players) {
      if (t === p || t.isGK) continue;
      const d = dist(p, t);
      if (d < 80 || d > 650) continue;
      const progress = (t.x - p.x) * s.dir;
      let space = 1e9, lane = 1e9;
      for (const o of opp.players) {
        space = Math.min(space, dist(o, t));
        lane = Math.min(lane, distSeg(o, p, t));
      }
      const lob = lane < 28 || d > 430;
      if (lob && !allowLob) continue;
      let score = progress * 0.55 + Math.min(space, 160) * 1.1 - d * 0.08 - (lob ? 60 : 0);
      if (space < 35) score -= 120;
      if (!best || score > best.score) best = { t, score, lob };
    }
    return best && best.score > -40 ? best : null;
  }

  // ---------------- ciclo ----------------
  update(dt) {
    if (this.paused || this.ended) return;
    this.t += dt;
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }

    if (this.state === 'ready') {
      this.stateT -= dt;
      this.updateCamera(dt);
      this.updateRef(dt);
      if (this.stateT <= 0) { this.state = 'play'; SFX.whistle(); }
      return;
    }
    if (this.state === 'pens') { this.updatePens(dt); this.updateCamera(dt); return; }
    if (this.state === 'qend') {
      this.stateT -= dt;
      this.simulate(dt, true);
      if (this.stateT <= 0) this.endQuarter();
      return;
    }
    if (this.state === 'goal' || this.state === 'dead') {
      this.stateT -= dt;
      this.simulate(dt, true);
      if (this.stateT <= 0) { const fn = this.pending; this.pending = null; fn && fn(); }
      return;
    }
    // play
    this.time -= dt;
    if (this.time <= 0) {
      this.time = 0;
      this.state = 'qend'; this.stateT = 1.8;
      SFX.whistle(true);
      if (this.quarter < 4) this.showBanner(`FINE ${this.quarter}° TEMPO`, 1.8);
      else this.showBanner('FINE PARTITA', 1.8);
      return;
    }
    this.simulate(dt, false);
  }

  simulate(dt, dead) {
    const ball = this.ball;
    for (const p of this.all) {
      p.kickCd -= dt; p.stun -= dt; p.tackleCd -= dt; p.dive -= dt; p.kickAnim -= dt;
    }
    if (!dead) {
      if (this.setpiece) this.setpiece.t += dt;
      for (const s of this.sides) this.assignRoles(s);
      if (this.userSide) this.updateUser(dt);
      for (const p of this.all) if (p !== this.ctrl) this.ai(p, dt);
    } else {
      // gioco fermo: i giocatori rallentano e tornano verso le posizioni
      for (const p of this.all) {
        const t = p.isGK ? this.toWorld(p.side, 0.04, 0.5) : this.formationTarget(p);
        this.moveTo(p, t.x, t.y, 0.45);
      }
    }
    for (const p of this.all) this.movePlayer(p, dt);
    this.separate();
    this.updateBall(dt, dead);
    if (!dead) {
      this.checkSteals(dt);
      this.checkOut();
      if (ball.owner) this.possT[ball.owner.side.idx] += dt;
    }
    this.updateRef(dt);
    this.updateCamera(dt);
  }

  updateCamera(dt) {
    const b = this.ball;
    let tx = b.x + b.vx * 0.25, ty = b.y + b.vy * 0.2;
    if (this.state === 'pens') { tx = PX1 - 260; ty = MY; }
    tx = clamp(tx, VIEW_W / 2, WORLD_W - VIEW_W / 2);
    ty = clamp(ty, VIEW_H / 2, WORLD_H - VIEW_H / 2);
    const k = Math.min(1, dt * 4);
    this.cam.x += (tx - this.cam.x) * k;
    this.cam.y += (ty - this.cam.y) * k;
  }

  updateRef(dt) {
    const r = this.ref, b = this.ball;
    const tx = clamp(b.x - 70, PX0 + 40, PX1 - 40), ty = clamp(b.y + (b.y < MY ? 150 : -150), PY0 + 30, PY1 - 30);
    const d = Math.hypot(tx - r.x, ty - r.y);
    if (d > 8) {
      const sp = Math.min(d * 2, 190) * dt;
      r.x += (tx - r.x) / d * sp; r.y += (ty - r.y) / d * sp;
    }
    r.face = Math.atan2(b.y - r.y, b.x - r.x);
  }

  assignRoles(side) {
    const b = this.ball;
    side.chaser = null; side.cover = null;
    if (b.owner && (b.owner.side === side || b.owner.isGK)) return;
    if (this.setpiece) return;
    const px = b.x + b.vx * 0.3, py = b.y + b.vy * 0.3;
    const list = side.players.filter((p) => !p.isGK && p.stun <= 0).map((p) => ({ p, d: Math.hypot(p.x - px, p.y - py) / (this.maxSpeed(p) / 200) }));
    list.sort((a, c) => a.d - c.d);
    side.chaser = list[0] ? list[0].p : null;
    side.cover = list[1] ? list[1].p : null;
  }

  // ---------------- giocatore controllato ----------------
  updateUser(dt) {
    const side = this.userSide, b = this.ball;
    let c = this.ctrl;
    if (!c || c.side !== side || c.isGK) c = this.ctrl = this.nearestTo(side, b);

    // cambio automatico del giocatore
    this.switchT -= dt;
    if (b.owner && b.owner.side === side && !b.owner.isGK) c = this.ctrl = b.owner;
    else if (b.receiver && b.receiver.side === side && !b.receiver.isGK) c = this.ctrl = b.receiver;
    else if ((!b.owner || b.owner.side !== side) && this.switchT <= 0 && c.slide <= 0 && !this.setpiece) {
      this.switchT = 0.2;
      const pt = { x: b.x + b.vx * 0.25, y: b.y + b.vy * 0.25 };
      const n = this.nearestTo(side, pt);
      if (n && n !== c && dist(n, pt) + 40 < dist(c, pt)) c = this.ctrl = n;
    }

    let ix = (kd(...K_RIGHT) ? 1 : 0) - (kd(...K_LEFT) ? 1 : 0);
    let iy = (kd(...K_DOWN) ? 1 : 0) - (kd(...K_UP) ? 1 : 0);
    let il = Math.hypot(ix, iy);
    if (il > 0) { ix /= il; iy /= il; }
    // joystick virtuale: direzione analogica e velocità proporzionale
    let speedK = 1;
    if (isTouchUI() && Touch.mag > 0.15) {
      ix = Touch.vec.x / Touch.mag; iy = Touch.vec.y / Touch.mag; il = 1;
      speedK = clamp(Touch.mag / 0.8, 0.35, 1);
    }

    const sp = this.setpiece;
    if (sp && sp.side === side && sp.taker !== c && b.owner && b.owner.side === side) {
      // calcio piazzato della nostra squadra: controlla chi batte
      if (!sp.taker.isGK) c = this.ctrl = sp.taker;
    }
    // al calcio d'inizio basta muoversi per far partire il gioco
    if (sp && sp.type === 'kickoff' && sp.taker === c && il > 0) { this.setpiece = null; }
    const lockedTaker = this.setpiece && this.setpiece.taker === c;

    if (lockedTaker) {
      c.dx = c.dy = 0;
      if (il > 0) c.face = Math.atan2(iy, ix);
      if (sp.t > 8) { const bp = this.bestPass(c); if (bp) this.passTo(c, bp.t, bp.lob); }
    } else {
      const ms = this.maxSpeed(c);
      c.dx = ix * ms * speedK; c.dy = iy * ms * speedK;
      c.sprint = kd(...K_SPRINT) && this.stamina(c) > 4 && il > 0;
      if (il === 0 && b.receiver === c && !b.owner) {
        const t = { x: b.x + b.vx * 0.2, y: b.y + b.vy * 0.2 };
        this.moveTo(c, t.x, t.y, 1);
      }
      if (this.setpiece && this.setpiece.side !== side) this.keepAway(c);
    }

    if (b.owner === c) {
      if (kp(...K_PASS)) { this.userPass(c, ix, iy, il > 0, false); return; }
      if (kp(...K_LOB)) { this.userPass(c, ix, iy, il > 0, true); return; }
      if (!(sp && sp.type === 'throw')) {
        if (kp(...K_SHOOT)) c.charging = true;
        if (c.charging && kd(...K_SHOOT)) c.charge = Math.min(1, c.charge + dt / 0.65);
        if (c.charging && (kr(...K_SHOOT) || !kd(...K_SHOOT))) {
          const p = Math.max(0.25, c.charge);
          if (sp && sp.type === 'corner') {
            // dal corner il tiro diventa un cross in area
            const target = { x: this.oppGoalX(side) - side.dir * (SPOT_D - 20), y: MY + rnd(-60, 60) };
            this.passTo(c, null, true, target);
          } else this.shoot(c, p, iy);
        }
      }
    } else {
      c.charge = 0; c.charging = false;
      if (kp(...K_PASS) && !lockedTaker) {
        // cambia giocatore: il compagno più vicino al pallone (escluso quello attuale)
        let best = null, bd = 1e9;
        for (const p of side.players) {
          if (p === c || p.isGK) continue;
          const d = dist(p, b);
          if (d < bd) { bd = d; best = p; }
        }
        if (best) { this.ctrl = best; this.switchT = 0.8; }
      }
      if (kp(...K_SHOOT) && c.slide <= 0 && c.stun <= 0 && c.tackleCd <= 0 && !this.setpiece) this.startSlide(c, il > 0 ? Math.atan2(iy, ix) : c.face);
    }
  }

  userPass(c, ix, iy, hasInput, lob) {
    const dir = hasInput ? Math.atan2(iy, ix) : c.face;
    let best = null, bs = 1e9;
    for (const cone of [1.0, 1.7]) {
      for (const t of c.side.players) {
        if (t === c) continue;
        const a = Math.atan2(t.y - c.y, t.x - c.x);
        const ad = angDiff(a, dir);
        if (ad > cone) continue;
        const d = dist(c, t);
        if (d < 40) continue;
        let sc = ad * 260 + d * (lob ? 0.1 : 0.35);
        if (t.isGK) sc += 260;
        if (sc < bs) { bs = sc; best = t; }
      }
      if (best) break;
    }
    if (best) this.passTo(c, best, lob);
    else this.passTo(c, null, lob, { x: c.x + Math.cos(dir) * (lob ? 320 : 200), y: c.y + Math.sin(dir) * (lob ? 320 : 200) });
  }

  startSlide(p, ang) {
    p.slide = 0.38; p.slideDir = ang; p.face = ang;
    p.slideSpeed = this.maxSpeed(p) * 1.75; p.tackleCd = 1.0; p.slideHit = false;
  }

  // ---------------- IA ----------------
  moveTo(p, tx, ty, urg = 1) {
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    if (d < 6) { p.dx = p.dy = 0; p.sprint = false; return d; }
    const ms = this.maxSpeed(p);
    const sp = ms * Math.min(1, urg) * (d > 110 ? 0.96 : clamp(d / 110, 0.25, 0.96));
    p.dx = dx / d * sp; p.dy = dy / d * sp;
    p.sprint = urg > 1 && d > 120 && this.stamina(p) > 35 && !p.side.isUser;
    return d;
  }

  keepAway(p) {
    const b = this.ball, sp = this.setpiece;
    if (!sp) return;
    const min = sp.type === 'kickoff' ? CIRCLE_R + 10 : 85;
    const nx = p.x + p.dx * 0.1, ny = p.y + p.dy * 0.1;
    const d = Math.hypot(nx - b.x, ny - b.y);
    if (d < min) {
      const a = Math.atan2(p.y - b.y, p.x - b.x);
      p.dx = Math.cos(a) * 120; p.dy = Math.sin(a) * 120;
    }
    if (sp.type === 'kickoff' && (p.x - MX) * p.side.dir > -8) p.dx = -p.side.dir * 120;
  }

  formationTarget(p) {
    const s = p.side, b = this.ball;
    let bx = (b.x - PX0) / PW; if (s.dir < 0) bx = 1 - bx;
    const by = (b.y - PY0) / PH;
    const poss = b.owner ? (b.owner.side === s ? 1 : -1) : 0;
    let tx = p.slot.x + (bx - 0.45) * 0.55 + poss * 0.07;
    if (poss > 0 && p.role === 'ATT') tx += 0.06;
    const lim = { DIF: [0.07, 0.62], CEN: [0.14, 0.8], ATT: [0.24, 0.9], POR: [0, 0.1] }[p.role];
    tx = clamp(tx, lim[0], lim[1]);
    const ty = clamp(p.slot.y + (by - p.slot.y) * 0.28, 0.05, 0.95);
    return this.toWorld(s, tx, ty);
  }

  ai(p, dt) {
    const b = this.ball, s = p.side;
    p.sprint = false;
    if (p.isGK) return this.aiGK(p, dt);
    const sp = this.setpiece;
    if (sp) {
      if (sp.taker === p) return this.aiSetpiece(p, dt);
      const t = this.formationTarget(p);
      if (sp.type === 'kickoff') { p.dx = p.dy = 0; p.face = Math.atan2(b.y - p.y, b.x - p.x); return; }
      this.moveTo(p, t.x, t.y, 0.8);
      if (sp.side !== s) this.keepAway(p);
      return;
    }
    if (b.owner === p) return this.aiCarrier(p, dt);
    if (b.receiver === p && !b.owner) {
      const t = { x: b.x + b.vx * 0.3, y: b.y + b.vy * 0.3 };
      this.moveTo(p, t.x, t.y, 1.2);
      return;
    }
    if (s.chaser === p) {
      if (b.owner && b.owner.side !== s) {
        const o = b.owner;
        const tx = o.x + o.vx * 0.2 + Math.cos(o.face) * 8, ty = o.y + o.vy * 0.2 + Math.sin(o.face) * 8;
        const d = this.moveTo(p, tx, ty, 1.3);
        // scivolata del computer
        if (!s.isUser && d < 46 && p.tackleCd <= 0 && p.slide <= 0 && Math.random() < dt * 1.6 * (this.st(p, 'dif') / 70)) {
          this.startSlide(p, Math.atan2(b.y - p.y, b.x - p.x));
        }
      } else {
        const t = { x: b.x + b.vx * 0.3, y: b.y + b.vy * 0.3 };
        this.moveTo(p, t.x, t.y, 1.3);
      }
      return;
    }
    if (s.cover === p && b.owner && b.owner.side !== s) {
      const gx = this.ownGoalX(s);
      const a = Math.atan2(MY - b.y, gx - b.x);
      this.moveTo(p, b.x + Math.cos(a) * 90, b.y + Math.sin(a) * 90, 1);
      return;
    }
    const t = this.formationTarget(p);
    this.moveTo(p, t.x, t.y, 0.85);
    if (Math.hypot(p.dx, p.dy) < 5) p.face = Math.atan2(b.y - p.y, b.x - p.x);
  }

  aiSetpiece(p, dt) {
    const sp = this.setpiece;
    p.dx = p.dy = 0;
    const wait = sp.type === 'kickoff' ? 0.6 : 1.1;
    if (sp.t < wait * (0.8 + this.diff.react)) {
      const t = this.bestPass(p) || null;
      if (t) p.face = Math.atan2(t.t.y - p.y, t.t.x - p.x);
      return;
    }
    const s = p.side;
    if (sp.type === 'kickoff') {
      const mates = s.players.filter((m) => m !== p && !m.isGK).sort((a, c) => dist(a, p) - dist(c, p));
      this.passTo(p, mates[0], false);
    } else if (sp.type === 'corner') {
      const gx = this.oppGoalX(s);
      const spot = { x: gx - s.dir * SPOT_D, y: MY };
      const mates = s.players.filter((m) => m !== p && !m.isGK).sort((a, c) => dist(a, spot) - dist(c, spot));
      if (Math.random() < 0.75) this.passTo(p, null, true, { x: spot.x + rnd(-30, 50) * s.dir, y: MY + rnd(-70, 70) });
      else this.passTo(p, mates[0], false);
    } else {
      const bp = this.bestPass(p);
      if (bp) this.passTo(p, bp.t, bp.lob);
      else this.passTo(p, null, true, { x: p.x + s.dir * 260, y: clamp(p.y, PY0 + 80, PY1 - 80) });
    }
  }

  aiCarrier(p, dt) {
    const s = p.side, opp = this.other(s), b = this.ball;
    const gx = this.oppGoalX(s);
    p.decideT -= dt;
    if (p.decideT <= 0 && b.ownT > 0.15) {
      p.decideT = this.diff.react * rnd(0.7, 1.3);
      const gd = Math.hypot(gx - p.x, MY - p.y);
      const shootRange = 190 + this.st(p, 'tir') * 1.7;
      if (!s.isUser && gd < shootRange && Math.abs(p.y - MY) < gd * 0.75) {
        const prob = gd < 170 ? 0.8 : 0.12 + (shootRange - gd) / shootRange * 0.45;
        if (Math.random() < prob) {
          p.face = Math.atan2(MY - p.y, gx - p.x);
          this.shoot(p, rnd(0.55, 0.95), (Math.random() < 0.5 ? -1 : 1) * rnd(0.35, 0.95));
          return;
        }
      }
      let pressure = 1e9;
      for (const o of opp.players) pressure = Math.min(pressure, dist(o, p));
      const bp = this.bestPass(p);
      if (bp) {
        if ((pressure < 62 && Math.random() < 0.75) || (bp.score > 150 && Math.random() < 0.25) || (b.ownT > 3 && Math.random() < 0.5)) {
          this.passTo(p, bp.t, bp.lob);
          return;
        }
      }
    }
    // conduzione palla verso la porta evitando gli avversari
    let tx = gx - p.x, ty = (MY + (p.y - MY) * 0.3) - p.y;
    let l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    for (const o of opp.players) {
      const d = dist(o, p);
      if (d < 110 && d > 0.1) {
        const w = (110 - d) / 110 * 1.4;
        const ahead = ((o.x - p.x) * tx + (o.y - p.y) * ty) > -10;
        if (ahead) { tx += (p.x - o.x) / d * w; ty += (p.y - o.y) / d * w; }
      }
    }
    if (p.y < PY0 + 60) ty += 0.8;
    if (p.y > PY1 - 60) ty -= 0.8;
    l = Math.hypot(tx, ty) || 1;
    const ms = this.maxSpeed(p);
    p.dx = tx / l * ms; p.dy = ty / l * ms;
    p.sprint = this.stamina(p) > 40 && Math.random() < 0.6;
  }

  aiGK(p, dt) {
    const s = p.side, b = this.ball, d = s.dir;
    const gx = this.ownGoalX(s);
    if (b.owner === p) {
      p.dx = p.dy = 0;
      p.face = d > 0 ? 0 : Math.PI;
      p.holdT += dt;
      if (p.holdT > 1.1 + this.diff.react) {
        const bp = this.bestPass(p, true);
        if (bp) { this.passTo(p, bp.t, bp.lob || dist(p, bp.t) > 300); }
        else this.passTo(p, null, true, { x: p.x + d * 420, y: clamp(p.y + rnd(-200, 200), PY0 + 80, PY1 - 80) });
      }
      return;
    }
    let tx, ty, urg = 0.9, fast = false;
    const react = 0.06 + (100 - this.st(p, 'por')) / 500;
    const incoming = !b.owner && b.vx * d < -120 && b.kickT > react;
    if (incoming) {
      const t = (gx + d * 10 - b.x) / b.vx;
      if (t > 0 && t < 1.6) {
        ty = clamp(b.y + b.vy * t, GY0 - 14, GY1 + 14); tx = gx + d * 14; fast = true;
      }
    }
    if (tx === undefined) {
      const bd = Math.hypot(b.x - gx, b.y - MY);
      const adv = clamp((520 - bd) / 520, 0, 1) * 50 + 14;
      const a = Math.atan2(b.y - MY, b.x - gx);
      tx = gx + Math.cos(a) * adv; ty = clamp(MY + Math.sin(a) * adv, GY0 - 12, GY1 + 12);
    }
    // uscita sul pallone vagante in area o sull'attaccante lanciato
    if (!b.owner && this.inOwnBox(s, b) && b.z < 20 && Math.hypot(b.vx, b.vy) < 380) {
      let closest = true;
      for (const o of this.other(s).players) if (dist(o, b) < dist(p, b) * 0.9) closest = false;
      if (closest) { tx = b.x; ty = b.y; urg = 1.3; }
    }
    if (b.owner && b.owner.side !== s && this.inOwnBox(s, b.owner) && dist(b.owner, p) < 130) { tx = b.x; ty = b.y; urg = 1.3; }
    const ms = (150 + this.st(p, 'por') * 1.3) * (fast ? 1.5 : 1);
    const dx = tx - p.x, dy = ty - p.y, dd = Math.hypot(dx, dy);
    if (dd < 4) { p.dx = p.dy = 0; }
    else { const sp = ms * Math.min(1, urg) * clamp(dd / 60, 0.2, 1); p.dx = dx / dd * sp; p.dy = dy / dd * sp; }
    p.gkFast = fast;
    p.face = Math.atan2(b.y - p.y, b.x - p.x);
  }

  // ---------------- movimento ----------------
  movePlayer(p, dt) {
    const sp = this.setpiece;
    if (sp && sp.taker === p) { p.vx = p.vy = 0; this.clampPlayer(p); this.updateStamina(p, dt, 0); return; }
    if (p.slide > 0) {
      p.slide -= dt;
      const v = p.slideSpeed * (0.4 + p.slide / 0.38 * 0.6);
      p.vx = Math.cos(p.slideDir) * v; p.vy = Math.sin(p.slideDir) * v;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.slide <= 0) { p.stun = 0.3; }
      this.clampPlayer(p);
      return;
    }
    let dx = p.dx, dy = p.dy;
    if (p.stun > 0) { dx = 0; dy = 0; }
    let ms = p.isGK ? (150 + this.st(p, 'por') * 1.3) * (p.gkFast ? 1.5 : 1.3) : this.maxSpeed(p);
    if (p.sprint && this.stamina(p) > 3) ms *= 1.28;
    if (this.ball.owner === p) ms *= 0.86 + this.st(p, 'dri') * 0.0012;
    const l = Math.hypot(dx, dy);
    const want = p.sprint ? Math.max(l, l > 0 ? ms : 0) : l;
    if (l > 0.01) { dx = dx / l * Math.min(want, ms); dy = dy / l * Math.min(want, ms); }
    const acc = Math.min(1, (p.isGK ? 10 : 8.5) * dt);
    p.vx += (dx - p.vx) * acc; p.vy += (dy - p.vy) * acc;
    p.x += p.vx * dt; p.y += p.vy * dt;
    const spd = Math.hypot(p.vx, p.vy);
    if (spd > 12 && !(p.isGK && this.ball.owner !== p)) {
      const target = Math.atan2(p.vy, p.vx);
      const rate = (this.ball.owner === p ? 6 + this.st(p, 'dri') * 0.07 : 11) * dt;
      const da = angNorm(target - p.face);
      p.face = angNorm(p.face + clamp(da, -rate, rate));
    }
    p.anim += dt * spd * 0.06;
    this.updateStamina(p, dt, spd / ms);
    this.clampPlayer(p);
  }

  updateStamina(p, dt, ratio) {
    const id = p.d.id;
    let s = this.stam[id];
    if (p.sprint && ratio > 0.3) s -= 13 * dt;
    else if (ratio > 0.7) s -= 0.9 * dt;
    else s += 3.5 * dt;
    this.stam[id] = clamp(s, 0, 100);
  }

  clampPlayer(p) {
    p.x = clamp(p.x, PX0 - 34, PX1 + 34);
    p.y = clamp(p.y, PY0 - 34, PY1 + 34);
    if (p.isGK) {
      const gx = this.ownGoalX(p.side), d = p.side.dir;
      if (d > 0) p.x = clamp(p.x, PX0 + 6, PX0 + BOX_D); else p.x = clamp(p.x, PX1 - BOX_D, PX1 - 6);
      p.y = clamp(p.y, MY - BOX_W / 2, MY + BOX_W / 2);
    }
  }

  separate() {
    const ps = this.all;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], c = ps[j];
        const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
        const min = 21;
        if (d < min && d > 0.01) {
          const push = (min - d) / 2;
          const ax = dx / d * push, ay = dy / d * push;
          const sp = this.setpiece;
          const aLock = sp && sp.taker === a, cLock = sp && sp.taker === c;
          if (!aLock) { a.x -= ax; a.y -= ay; }
          if (!cLock) { c.x += ax; c.y += ay; }
        }
      }
    }
  }

  updateBall(dt, dead) {
    const b = this.ball;
    b.kickT += dt;
    if (b.owner) {
      const o = b.owner;
      b.ownT += dt;
      if (o.isGK && this.inOwnBox(o.side, o)) {
        b.x = o.x + Math.cos(o.face) * 9; b.y = o.y + Math.sin(o.face) * 9; b.z = 6;
      } else {
        b.x = o.x + Math.cos(o.face) * FOOT; b.y = o.y + Math.sin(o.face) * FOOT; b.z = 0;
      }
      b.vx = o.vx; b.vy = o.vy; b.vz = 0;
      b.spin += Math.hypot(o.vx, o.vy) * dt * 0.08;
      return;
    }
    // fisica
    if (b.z > 0 || b.vz > 0) {
      b.vz -= GRAV * dt; b.z += b.vz * dt;
      if (b.z <= 0) {
        b.z = 0;
        if (b.vz < -90) { b.vz = -b.vz * 0.45; SFX.kick(0.05); } else b.vz = 0;
      }
    }
    const k = b.z > 2 ? 0.12 : GROUND_K;
    const f = Math.exp(-k * dt);
    b.vx *= f; b.vy *= f;
    const prevX = b.x;
    b.x += b.vx * dt; b.y += b.vy * dt;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp < 5 && b.z === 0) { b.vx = b.vy = 0; }
    b.spin += sp * dt * 0.08;
    if (b.receiver && (b.kickT > 3 || sp < 20)) b.receiver = null;

    // dentro la rete dopo un gol
    if (this.state === 'goal') {
      if (b.x < PX0 - GOAL_DEPTH + 6) { b.x = PX0 - GOAL_DEPTH + 6; b.vx = -b.vx * 0.2; }
      if (b.x > PX1 + GOAL_DEPTH - 6) { b.x = PX1 + GOAL_DEPTH - 6; b.vx = -b.vx * 0.2; }
      if (b.x < PX0 || b.x > PX1) b.y = clamp(b.y, GY0 + 5, GY1 - 5);
      return;
    }
    if (dead) return;

    // pali
    for (const gx of [PX0, PX1]) {
      if ((prevX - gx) * (b.x - gx) <= 0 && b.z < CROSSBAR) {
        for (const py of [GY0, GY1]) {
          if (Math.abs(b.y - py) < 7) {
            b.x = prevX; b.vx = -b.vx * 0.55; b.vy += (b.y < py ? -1 : 1) * 60;
            SFX.kick(0.4); this.showBanner('PALO!', 1.0, '#ffcc00');
          }
        }
      }
    }

    // parate dei portieri
    for (const s of this.sides) {
      const gk = s.gk;
      if (!gk || b.gkTried[s.idx] || gk.stun > 0) continue;
      if (b.vx * s.dir > -60) continue;
      if (!this.inOwnBox(s, b)) continue;
      const reach = 28 + this.st(gk, 'por') * 0.34;
      const d = dist(gk, b);
      if (d < reach && b.z < CROSSBAR + 10) {
        // distanza minima tra la traiettoria del pallone e il portiere
        const sp = Math.hypot(b.vx, b.vy) || 1;
        const perp = Math.abs((b.vx * (gk.y - b.y) - b.vy * (gk.x - b.x)) / sp);
        if (this.gkSave(gk, Math.min(d, perp), reach)) return;
      }
    }

    // controllo del pallone libero
    let best = null, bd = 1e9;
    for (const p of this.all) {
      if (p.kickCd > 0 || p.stun > 0) continue;
      const gkHands = p.isGK && this.inOwnBox(p.side, p);
      if (b.z > (gkHands ? 40 : 15)) continue;
      const d = dist(p, b);
      const r = p.slide > 0 ? 22 : (gkHands ? 20 : 17);
      if (d < r && d < bd) { bd = d; best = p; }
    }
    if (best) {
      const p = best, spd = Math.hypot(b.vx, b.vy);
      if (p.slide > 0) {
        // tocco in scivolata: allontana il pallone
        const v = 300;
        b.vx = Math.cos(p.slideDir) * v + rnd(-40, 40); b.vy = Math.sin(p.slideDir) * v + rnd(-40, 40);
        b.lastTouch = p.side; b.kind = 'loose'; b.receiver = null; p.kickCd = 0.3; p.slideHit = true;
        SFX.kick(0.3);
      } else if (p.isGK && this.inOwnBox(p.side, p)) {
        if (spd < 340 || b.gkTried[p.side.idx]) { if (spd < 340) this.gain(p); }
        else this.gkSave(p, bd, 20);
      } else if (spd > 560 && b.kind === 'shot') {
        if (Math.random() < 0.1 + this.st(p, 'dri') / 400) this.gain(p);
        else {
          const a = Math.atan2(b.vy, b.vx) + Math.PI + rnd(-0.9, 0.9);
          const v = spd * 0.35;
          b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.vz = rnd(40, 120);
          b.lastTouch = p.side; b.kind = 'loose'; p.kickCd = 0.25;
          SFX.kick(0.3);
        }
      } else if (spd > 430 && Math.random() > 0.55 + this.st(p, 'dri') / 220) {
        b.vx *= 0.5; b.vy *= 0.5; b.vx += rnd(-60, 60); b.vy += rnd(-60, 60);
        b.lastTouch = p.side; b.kind = 'loose'; p.kickCd = 0.2;
      } else {
        this.gain(p);
      }
    }
  }

  // tentativo di parata: true se il portiere tocca il pallone
  gkSave(gk, d, reach) {
    const b = this.ball, s = gk.side;
    b.gkTried[s.idx] = true;
    const por = this.st(gk, 'por');
    const spd = Math.hypot(b.vx, b.vy);
    if (spd < 300 && d < 22) { this.gain(gk); return true; }
    const off = clamp(d / reach, 0, 1);
    const chance = clamp(0.9 + (por - 55) * 0.01 - Math.max(0, spd - 450) / 1700 - Math.pow(off, 1.6) * 0.5 + (s.isUser ? 0 : (this.diff.pts - 1) * 0.12), 0.05, 0.94);
    const side = Math.sign((b.y - gk.y) * Math.cos(gk.face) - (b.x - gk.x) * Math.sin(gk.face)) || 1;
    gk.dive = 0.5; gk.diveDir = side;
    if (Math.random() < chance) {
      if (Math.random() < 0.3 + por / 250 - Math.max(0, spd - 500) / 1400) { this.gain(gk); this.showBanner('PARATA!', 1.0, '#ffffff'); return true; }
      // respinta
      b.vx = -b.vx * 0.4 + s.dir * 120; b.vy = (Math.random() < 0.5 ? -1 : 1) * rnd(180, 340) + b.vy * 0.2; b.vz = 140; b.z = Math.max(b.z, 2);
      b.lastTouch = s; b.kind = 'loose'; gk.kickCd = 0.45;
      SFX.kick(0.3); this.showBanner('RESPINTA!', 1.0, '#ffffff');
      return true;
    }
    gk.stun = 0.45; // tuffo a vuoto: resta a terra un attimo
    return false;
  }

  checkSteals(dt) {
    const b = this.ball, o = b.owner;
    // scivolate contro il portatore
    for (const p of this.all) {
      if (p.slide <= 0 || p.slideHit) continue;
      if (!o || o.side === p.side) continue;
      if (dist(p, b) < 24 && !(o.isGK && this.inOwnBox(o.side, o))) {
        p.slideHit = true;
        const ch = clamp(0.55 + (this.st(p, 'dif') - this.st(o, 'dri')) / 150, 0.25, 0.9);
        if (Math.random() < ch) {
          o.stun = 0.55;
          b.owner = null;
          const v = 240;
          b.vx = Math.cos(p.slideDir) * v + rnd(-50, 50); b.vy = Math.sin(p.slideDir) * v + rnd(-50, 50);
          b.lastTouch = p.side; b.kind = 'loose'; b.receiver = null; p.kickCd = 0.25;
          SFX.kick(0.35);
          return;
        }
      }
    }
    if (!o || b.ownT < 0.35) return;
    if (o.isGK && this.inOwnBox(o.side, o)) return;
    if (this.setpiece) return;
    for (const p of this.other(o.side).players) {
      if (p.tackleCd > 0 || p.stun > 0 || p.slide > 0) continue;
      if (dist(p, b) > 17) continue;
      p.tackleCd = p === this.ctrl ? 0.45 : 0.55;
      const ch = clamp(0.2 + (this.st(p, 'dif') - this.st(o, 'dri')) / 170 + (p.side.isUser ? 0 : (this.diff.pts - 1) * 0.1), 0.05, 0.5);
      if (Math.random() < ch) {
        o.stun = 0.3;
        if (Math.random() < 0.55) this.gain(p);
        else {
          b.owner = null;
          const a = Math.atan2(b.y - o.y, b.x - o.x) + rnd(-1, 1);
          b.vx = Math.cos(a) * 160; b.vy = Math.sin(a) * 160; b.lastTouch = p.side; b.kind = 'loose';
          p.kickCd = 0.15;
        }
        return;
      }
    }
  }

  // ---------------- uscite dal campo e gol ----------------
  checkOut() {
    const b = this.ball;
    if (this.setpiece) return;
    if (b.x < PX0 - 2 || b.x > PX1 + 2) {
      const left = b.x < PX0;
      const inPosts = b.y > GY0 && b.y < GY1;
      if (inPosts && b.z < CROSSBAR) {
        const scorer = this.sides.find((s) => (left ? s.dir < 0 : s.dir > 0));
        return this.goal(scorer);
      }
      const defending = this.sides.find((s) => (left ? s.dir > 0 : s.dir < 0));
      const attacking = this.other(defending);
      b.owner = null;
      if (b.lastTouch === defending) return this.deadBall(() => this.setupCorner(attacking, left, b.y < MY), 'CALCIO D\'ANGOLO');
      return this.deadBall(() => this.setupGoalKick(defending), 'RINVIO DAL FONDO');
    }
    if (b.y < PY0 - 2 || b.y > PY1 + 2) {
      const lt = b.lastTouch || this.sides[0];
      const side = this.other(lt);
      const x = clamp(b.x, PX0 + 20, PX1 - 20), top = b.y < PY0;
      b.owner = null;
      return this.deadBall(() => this.setupThrow(side, x, top), 'RIMESSA LATERALE');
    }
  }

  deadBall(fn, label) {
    this.state = 'dead'; this.stateT = 0.9; this.pending = fn;
    this.ball.receiver = null;
    SFX.whistle();
    if (label) this.showBanner(label, 1.4);
  }

  goal(side) {
    const b = this.ball;
    side.score++;
    const k = b.lastKicker;
    const own = !k || k.side !== side;
    this.events.push({ q: this.quarter, t: Math.round(this.quarterSec - this.time), side: side.idx, name: k ? shortName(k.d.name) : '?', own });
    if (k && !own && k.side.isUser) k.d.goals = (k.d.goals || 0) + 1;
    b.owner = null; b.receiver = null;
    this.state = 'goal'; this.stateT = 2.8;
    const isUser = side.isUser;
    this.showBanner(own ? 'AUTOGOL!' : 'GOOOL!', 2.6, isUser || !this.userSide ? '#ffcc00' : '#ffffff', '#a64c12');
    SFX.whistle(); SFX.cheer(isUser ? 2.8 : 1.4);
    this.pending = () => this.setupKickoff(this.other(side).idx, null);
  }

  placeTaker(p, x, y, face) {
    p.x = x; p.y = y; p.vx = p.vy = 0; p.face = face; p.slide = 0; p.stun = 0;
  }

  setupThrow(side, x, top) {
    const pt = { x, y: top ? PY0 : PY1 };
    const taker = this.nearestTo(side, pt);
    this.placeTaker(taker, x, top ? PY0 - 12 : PY1 + 12, top ? Math.PI / 2 : -Math.PI / 2);
    this.gain(taker, true);
    this.ball.x = taker.x + Math.cos(taker.face) * FOOT; this.ball.y = taker.y + Math.sin(taker.face) * FOOT;
    this.setpiece = { type: 'throw', side, taker, t: 0 };
    this.state = 'play';
    if (side.isUser) this.ctrl = taker;
  }

  setupCorner(side, left, top) {
    const cx = left ? PX0 : PX1, cy = top ? PY0 : PY1;
    const taker = this.nearestTo(side, { x: cx, y: cy });
    const face = Math.atan2(MY - cy, MX - cx);
    this.placeTaker(taker, cx - Math.cos(face) * 8, cy - Math.sin(face) * 8, face);
    this.gain(taker, true);
    this.setpiece = { type: 'corner', side, taker, t: 0 };
    this.state = 'play';
    if (side.isUser) this.ctrl = taker;
  }

  setupGoalKick(side) {
    const gk = side.gk;
    const x = this.ownGoalX(side) + side.dir * (SMALL_D - 18);
    this.placeTaker(gk, x, MY, side.dir > 0 ? 0 : Math.PI);
    this.gain(gk, true);
    gk.holdT = 0;
    this.setpiece = null; // il portiere rinvia da solo dopo un attimo
    this.state = 'play';
    // tutti gli avversari fuori dall'area
    for (const p of this.other(side).players) {
      if (this.inOwnBox(side, p)) p.x = this.ownGoalX(side) + side.dir * (BOX_D + 20);
    }
  }

  // ---------------- tempi ----------------
  endQuarter() {
    if (this.quarter < 4) {
      this.state = 'interval';
      this.paused = true;
      window.__matchActive = false;
      this.opts.onQuarterEnd && this.opts.onQuarterEnd(this);
      return;
    }
    const [h, a] = [this.sides[0].score, this.sides[1].score];
    if (this.knockout && h === a) {
      this.state = 'interval';
      this.paused = true;
      window.__matchActive = false;
      this.opts.onPenaltiesStart && this.opts.onPenaltiesStart(this);
      return;
    }
    this.finish(null);
  }

  nextQuarter() {
    this.quarter++;
    // recupero energie nella pausa
    for (const id in this.stam) this.stam[id] = Math.min(100, this.stam[id] + 25);
    if (this.quarter === 3) { this.sides[0].dir = -1; this.sides[1].dir = 1; }
    for (const s of this.sides) {
      if (!s.isUser) this.cpuSubs(s);
      this.buildPlayers(s);
    }
    this.time = this.quarterSec;
    this.paused = false;
    window.__matchActive = true;
    const kickSide = this.quarter % 2 === 1 ? 0 : 1;
    this.setupKickoff(kickSide, `${this.quarter}° TEMPO`);
  }

  // il computer fa cambi in base alla stanchezza
  cpuSubs(s) {
    const t = s.team;
    const bench = t.roster.filter((p) => !t.lineup.includes(p.id));
    const slots = FORMATIONS[t.formation];
    for (let i = 1; i < t.lineup.length; i++) {
      const cur = t.roster.find((p) => p.id === t.lineup[i]);
      if (this.stam[cur.id] > 70) continue;
      let best = null, bs = -1;
      for (const b of bench) {
        if (b.role === 'POR') continue;
        const sc = overall({ role: slots[i].r, stats: b.stats }) * (this.stam[b.id] / 100);
        if (sc > bs) { bs = sc; best = b; }
      }
      if (best && bs > overall({ role: slots[i].r, stats: cur.stats }) * (this.stam[cur.id] / 100)) {
        t.lineup[i] = best.id;
        bench.splice(bench.indexOf(best), 1, cur);
      }
    }
  }

  finish(pens) {
    this.ended = true;
    window.__matchActive = false;
    SFX.crowd(false);
    const res = {
      hg: this.sides[0].score, ag: this.sides[1].score, pens,
      stats: this.sides.map((s) => ({ ...s.stats })),
      poss: this.possT,
      events: this.events,
    };
    this.opts.onFullTime && this.opts.onFullTime(res, this);
  }

  // ---------------- rigori ----------------
  startPens() {
    this.state = 'pens';
    this.paused = false;
    window.__matchActive = true;
    this.banner = null;
    const order = this.sides.map((s) => s.players.filter((p) => !p.isGK).sort((a, b) => this.st(b, 'tir') - this.st(a, 'tir')));
    this.pens = { kicks: [[], []], turn: 0, order, idx: [0, 0], phase: 'setup', t: 0, aim: 0, dive: 0 };
    // tutti gli altri in fila a centrocampo
    let i = 0;
    for (const s of this.sides) for (const p of s.players) {
      p.x = MX - 200 + (i % 9) * 48 + (s.idx * 24); p.y = MY - 40 + s.idx * 70; p.face = 0; p.vx = p.vy = 0; p.dx = p.dy = 0; i++;
      p.dive = 0;
    }
    this.setupPenKick();
  }

  setupPenKick() {
    const P = this.pens;
    const ss = this.sides[P.turn], ds = this.other(ss);
    const list = P.order[ss.idx];
    const shooter = list[P.idx[ss.idx] % list.length];
    P.shooter = shooter; P.gk = ds.gk;
    // reset posizioni di chi aveva tirato prima
    let i = 0;
    for (const s of this.sides) for (const p of s.players) {
      if (p === shooter || p === ds.gk) continue;
      p.x = MX - 220 + (i % 9) * 46 + s.idx * 23; p.y = MY - 40 + s.idx * 70; p.face = 0; i++;
    }
    const spot = { x: PX1 - SPOT_D, y: MY };
    shooter.x = spot.x - 34; shooter.y = MY; shooter.face = 0; shooter.vx = shooter.vy = 0;
    ds.gk.x = PX1 - 8; ds.gk.y = MY; ds.gk.face = Math.PI; ds.gk.dive = 0;
    Object.assign(this.ball, { x: spot.x, y: spot.y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, receiver: null });
    P.phase = 'aim'; P.t = 0; P.aim = 0; P.dive = 0; P.result = null;
    P.userShoots = ss.isUser; P.userSaves = ds.isUser;
  }

  updatePens(dt) {
    const P = this.pens, b = this.ball;
    P.t += dt;
    const up = kp(...K_UP), down = kp(...K_DOWN);
    if (P.phase === 'aim') {
      if (P.userShoots) {
        if (up) P.aim = Math.max(-1, P.aim - 1);
        if (down) P.aim = Math.min(1, P.aim + 1);
        if (kp(...K_SHOOT) || P.t > 6) this.penKick();
      } else {
        if (up) P.dive = Math.max(-1, P.dive - 1);
        if (down) P.dive = Math.min(1, P.dive + 1);
        if (P.t > (P.userSaves ? 2.2 : 1.2) || (P.userSaves && kp(...K_SHOOT))) {
          P.aim = pick([-1, -1, 0, 1, 1]);
          this.penKick();
        }
      }
      return;
    }
    if (P.phase === 'flight') {
      const s = P.shooter;
      // rincorsa conclusa: il pallone vola verso la porta
      const k = clamp(P.t / 0.42, 0, 1);
      b.x = P.from.x + (P.to.x - P.from.x) * k;
      b.y = P.from.y + (P.to.y - P.from.y) * k;
      b.z = Math.sin(k * Math.PI) * 14 + k * P.lift;
      b.spin += dt * 20;
      const gk = P.gk;
      const gy = MY + P.dive * (GOAL_W / 2 - 18);
      gk.y += (gy - gk.y) * Math.min(1, dt * 9);
      if (P.dive !== 0) { gk.dive = 0.3; gk.diveDir = P.dive * (gk.face === Math.PI ? -1 : 1); }
      if (k >= 1 && !P.result) {
        P.result = P.outcome;
        if (P.outcome === 'gol') { SFX.cheer(1.5); this.showBanner('GOL!', 1.3, '#ffcc00', '#a64c12'); }
        else if (P.outcome === 'parato') { SFX.kick(0.4); this.showBanner('PARATO!', 1.3); b.x = gk.x - 30; }
        else this.showBanner('FUORI!', 1.3);
        this.pens.kicks[P.turn].push(P.outcome === 'gol');
        P.phase = 'result'; P.t = 0;
      }
      return;
    }
    if (P.phase === 'result') {
      if (P.t < 1.5) return;
      P.idx[P.turn]++;
      const [a, c] = P.kicks.map((k) => k.filter(Boolean).length);
      const [na, nc] = P.kicks.map((k) => k.length);
      let done = false;
      if (na <= 5 && nc <= 5) {
        if (a > c + (5 - nc) || c > a + (5 - na)) done = true;
        if (na === 5 && nc === 5 && a !== c) done = true;
      } else if (na === nc && a !== c) done = true;
      if (done) {
        SFX.whistle(true);
        this.state = 'ended';
        this.finish({ h: a, a: c });
        return;
      }
      P.turn = 1 - P.turn;
      this.setupPenKick();
    }
  }

  penKick() {
    const P = this.pens, s = P.shooter, gk = P.gk;
    const tir = this.st(s, 'tir'), por = this.st(gk, 'por');
    if (!P.userSaves) {
      // il portiere del computer sceglie un lato
      P.dive = pick([-1, -1, 0, 1, 1]);
    }
    let outcome = 'gol';
    let ty = MY + P.aim * (GOAL_W / 2 - 16);
    if (P.aim !== 0 && Math.random() < (100 - tir) / 380) { outcome = 'fuori'; ty = MY + P.aim * (GOAL_W / 2 + 22); }
    else if (P.dive === P.aim) {
      const ch = P.aim === 0 ? 0.7 : clamp(0.38 + (por - tir) / 120, 0.15, 0.75);
      if (Math.random() < ch) outcome = 'parato';
    } else if (Math.random() < 0.04) outcome = 'parato';
    P.from = { x: this.ball.x, y: this.ball.y };
    P.to = { x: PX1 + (outcome === 'gol' ? 26 : outcome === 'fuori' ? 30 : -10), y: ty };
    P.lift = outcome === 'fuori' ? 10 : 0;
    P.outcome = outcome;
    P.phase = 'flight'; P.t = 0;
    s.kickAnim = 0.2; s.x = this.ball.x - 16;
    SFX.kick(0.8);
  }

  // =================== DISEGNO ===================
  draw() {
    const g = this.g;
    g.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    g.clearRect(0, 0, VIEW_W, VIEW_H);
    const ox = Math.round(VIEW_W / 2 - this.cam.x), oy = Math.round(VIEW_H / 2 - this.cam.y);
    g.save();
    g.translate(ox, oy);
    g.drawImage(FIELD_CANVAS, 0, 0);
    this.drawGoals(g, false);
    this.drawFlags(g);

    const b = this.ball;
    // indicatori a terra
    if (this.ctrl && this.state !== 'pens') {
      const c = this.ctrl;
      g.save();
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(c.x, c.y, 20, 20, 0, 0, Math.PI * 2); g.stroke();
      g.restore();
    }
    if (b.receiver && this.userSide && b.receiver.side === this.userSide) {
      g.strokeStyle = 'rgba(255,204,0,0.9)'; g.lineWidth = 2; g.setLineDash([5, 5]);
      g.beginPath(); g.arc(b.receiver.x, b.receiver.y, 22, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    }
    // ombra palla
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.beginPath(); g.ellipse(b.x + 2 + b.z * 0.25, b.y + 3 + b.z * 0.15, 7, 5, 0, 0, Math.PI * 2); g.fill();

    const ents = [...this.all.map((p) => ({ y: p.y, p })), { y: this.ref.y, ref: true }];
    if (b.z < 6) ents.push({ y: b.y + 0.5, ball: true });
    ents.sort((a, c) => a.y - c.y);
    for (const e of ents) {
      if (e.p) this.drawPlayer(g, e.p);
      else if (e.ref) this.drawSprite(g, IMG.referee, this.ref.x, this.ref.y, this.ref.face, SCALE);
      else this.drawBall(g);
    }
    if (b.z >= 6) this.drawBall(g);
    this.drawGoals(g, true);

    // marcatore sopra il giocatore controllato
    if (this.ctrl && this.state !== 'pens') {
      const c = this.ctrl;
      const kit = KITS[c.side.kit];
      const y = c.y - 34 + Math.sin(this.t * 6) * 2;
      g.fillStyle = '#ffcc00'; g.strokeStyle = '#2b3a55'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(c.x - 9, y - 10); g.lineTo(c.x + 9, y - 10); g.lineTo(c.x, y); g.closePath(); g.stroke(); g.fill();
      outlinedText(g, String(c.d.number), c.x, y - 21, 15, '#fff', '#2b3a55', 4);
      if (c.charging && c.charge > 0) {
        g.fillStyle = 'rgba(43,58,85,0.8)'; roundRect(g, c.x - 22, c.y + 24, 44, 8, 4); g.fill();
        g.fillStyle = c.charge > 0.85 ? '#e86a17' : '#ffcc00'; roundRect(g, c.x - 21, c.y + 25, 42 * c.charge, 6, 3); g.fill();
      }
      void kit;
    }
    if (this.state === 'pens') this.drawPensWorld(g);
    g.restore();

    this.drawHUD(g);
  }

  drawGoals(g, front) {
    const net = IMG.net;
    for (const right of [false, true]) {
      const gx = right ? PX1 : PX0;
      if (!front) {
        if (net) {
          g.save();
          g.translate(gx, MY);
          if (!right) g.scale(-1, 1);
          g.drawImage(net, -3, -GOAL_W / 2 - 7, GOAL_DEPTH + 6, GOAL_W + 14);
          g.restore();
        } else {
          g.fillStyle = 'rgba(255,255,255,0.5)';
          g.fillRect(right ? gx : gx - GOAL_DEPTH, GY0, GOAL_DEPTH, GOAL_W);
        }
      } else {
        // pali
        g.fillStyle = '#ffffff'; g.strokeStyle = '#b8bcd8'; g.lineWidth = 2;
        for (const py of [GY0, GY1]) { g.beginPath(); g.arc(gx, py, 5, 0, Math.PI * 2); g.fill(); g.stroke(); }
      }
    }
  }

  drawFlags(g) {
    const f = IMG.flag;
    if (!f) return;
    for (const [x, y] of [[PX0, PY0], [PX1, PY0], [PX0, PY1], [PX1, PY1]]) {
      g.drawImage(f, x - 4, y - f.height * 0.7 + 4, f.width * 0.7, f.height * 0.7);
    }
  }

  drawSprite(g, img, x, y, ang, sc, extra) {
    if (!img) return;
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    if (extra) extra(g);
    g.drawImage(img, -img.width * sc / 2, -img.height * sc / 2, img.width * sc, img.height * sc);
    g.restore();
  }

  drawPlayer(g, p) {
    const img = p.isGK ? IMG[p.side.gkImg] : IMG[`${p.side.kit}_${p.d.look}`];
    if (!img) return;
    const moving = Math.hypot(p.vx, p.vy) > 20;
    const w = img.width * SCALE, h = img.height * SCALE;
    // ombra
    g.fillStyle = 'rgba(0,0,0,0.13)';
    g.beginPath(); g.ellipse(p.x + 3, p.y + 4, h * 0.42, h * 0.36, 0, 0, Math.PI * 2); g.fill();

    g.save();
    g.translate(p.x, p.y);
    let ang = p.face;
    if (p.slide > 0) ang = p.slideDir;
    g.rotate(ang);
    if (moving && p.slide <= 0) g.rotate(Math.sin(p.anim * 2.2) * 0.09);
    const armImg = p.isGK ? IMG.arm_skin : IMG[`${p.side.kit}_arm`];
    const holding = this.ball.owner === p && p.isGK && this.inOwnBox(p.side, p);
    const throwing = this.setpiece && this.setpiece.taker === p && this.setpiece.type === 'throw';
    if (armImg && (holding || throwing)) {
      // braccia in avanti (presa / rimessa)
      const aw = armImg.width * SCALE * 0.9, ah = armImg.height * SCALE * 0.9;
      g.drawImage(armImg, -2, -h / 2 + 1, aw, ah);
      g.drawImage(armImg, -2, h / 2 - ah - 1, aw, ah);
    }
    if (p.dive > 0 && armImg) {
      // tuffo: braccia distese verso il lato
      const s = p.diveDir;
      g.translate(0, s * 8);
      const aw = armImg.width * SCALE, ah = armImg.height * SCALE;
      g.save(); g.rotate(s * Math.PI / 2); g.drawImage(armImg, h / 2 - 8, -ah - 2, aw, ah); g.drawImage(armImg, h / 2 - 8, 2, aw, ah); g.restore();
    }
    if (p.slide > 0) g.scale(1.15, 0.9);
    if (p.kickAnim > 0) g.translate(3, 0);
    g.drawImage(img, -w / 2, -h / 2, w, h);
    g.restore();
    // stordito dopo un contrasto
    if (p.stun > 0.15 && !p.isGK) {
      g.fillStyle = '#ffcc00';
      for (let i = 0; i < 3; i++) {
        const a = this.t * 6 + i * 2.1;
        g.beginPath(); g.arc(p.x + Math.cos(a) * 14, p.y - 20 + Math.sin(a) * 5, 2.5, 0, Math.PI * 2); g.fill();
      }
    }
  }

  drawBall(g) {
    const b = this.ball, img = IMG.ball;
    const sc = 0.85 * (1 + b.z / 160);
    if (!img) { g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x, b.y - b.z * 0.6, 7, 0, 7); g.fill(); return; }
    this.drawSprite(g, img, b.x, b.y - b.z * 0.6, b.spin, sc);
  }

  drawPensWorld(g) {
    const P = this.pens;
    if (!P || P.phase !== 'aim') return;
    const gx = PX1;
    if (P.userShoots) {
      // mirino
      const y = MY + P.aim * (GOAL_W / 2 - 16);
      g.strokeStyle = '#ffcc00'; g.lineWidth = 4;
      g.beginPath(); g.arc(gx + 6, y, 12, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(gx - 4, y); g.lineTo(gx + 16, y); g.moveTo(gx + 6, y - 10); g.lineTo(gx + 6, y + 10); g.stroke();
    } else if (P.userSaves) {
      const y = MY + P.dive * (GOAL_W / 2 - 18);
      g.fillStyle = 'rgba(255,204,0,0.45)';
      g.beginPath(); g.arc(gx - 8, y, 18, 0, Math.PI * 2); g.fill();
    }
  }

  drawHUD(g) {
    // tabellone
    const s0 = this.sides[0], s1 = this.sides[1];
    const x = 18 + HUD_L, y = 16;
    g.fillStyle = '#2d5f8c'; roundRect(g, x, y + 5, 380, 52, 14); g.fill();
    g.fillStyle = '#ffffff'; roundRect(g, x, y, 380, 52, 14); g.fill();
    const kitDot = (cx, s) => {
      const k = KITS[s.kit];
      g.fillStyle = k.color; g.strokeStyle = k.dark; g.lineWidth = 3;
      g.beginPath(); g.arc(cx, y + 26, 10, 0, Math.PI * 2); g.fill(); g.stroke();
    };
    kitDot(x + 22, s0);
    g.font = `20px ${FONT}`; g.fillStyle = '#2b3a55'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(s0.team.abbr, x + 38, y + 27);
    g.fillStyle = '#2b3a55'; roundRect(g, x + 92, y + 9, 80, 34, 9); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `24px ${FONT}`;
    g.fillText(`${s0.score} - ${s1.score}`, x + 132, y + 27);
    g.fillStyle = '#2b3a55'; g.textAlign = 'left'; g.font = `20px ${FONT}`;
    g.fillText(s1.team.abbr, x + 182, y + 27);
    kitDot(x + 244, s1);
    const tm = Math.ceil(this.time);
    const mm = Math.floor(tm / 60), ss = String(tm % 60).padStart(2, '0');
    g.fillStyle = '#e86a17'; roundRect(g, x + 264, y + 9, 106, 34, 9); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `19px ${FONT}`;
    g.fillText(this.state === 'pens' ? 'RIGORI' : `${this.quarter}T ${mm}:${ss}`, x + 317, y + 27);

    // banner
    if (this.banner) {
      const bn = this.banner;
      const k = Math.min(1, (bn.max - bn.t) * 6);
      const sz = bn.text.length > 12 ? 52 : 84;
      outlinedText(this.g, bn.text, VIEW_W / 2, 150 - (1 - k) * 30, sz, bn.color, bn.stroke, 14);
    }

    if (this.state === 'pens') return this.drawPensHUD(g);

    // suggerimento per i calci piazzati del giocatore
    const sp = this.setpiece;
    if (sp && this.ctrl && sp.taker === this.ctrl && this.state === 'play') {
      const t = isTouchUI();
      const txt = sp.type === 'kickoff' ? 'Muoviti o passa per iniziare'
        : t ? (sp.type === 'corner' ? 'Joystick: mira · PASSA corto · tieni premuto per il cross' : 'Joystick: mira · PASSA · tieni premuto per il lancio')
        : sp.type === 'corner' ? 'Frecce: mira · X passaggio · C / Spazio cross' : 'Frecce: mira · X passaggio · C lancio';
      outlinedText(g, txt, VIEW_W / 2, VIEW_H - 40, 22, '#fff', '#2b3a55', 6);
    }

    // giocatore controllato
    if (this.ctrl) {
      const c = this.ctrl, k = KITS[c.side.kit];
      const bx = 18 + HUD_L, by = isTouchUI() ? 80 : VIEW_H - 74;
      g.fillStyle = '#2d5f8c'; roundRect(g, bx, by + 5, 270, 56, 14); g.fill();
      g.fillStyle = '#fff'; roundRect(g, bx, by, 270, 56, 14); g.fill();
      g.fillStyle = k.color; g.strokeStyle = k.dark; g.lineWidth = 3;
      roundRect(g, bx + 9, by + 9, 38, 38, 10); g.fill(); g.stroke();
      g.fillStyle = c.side.kit === 'white' ? '#2b3a55' : '#fff'; g.font = `20px ${FONT}`; g.textAlign = 'center';
      g.fillText(String(c.d.number), bx + 28, by + 29);
      g.fillStyle = '#2b3a55'; g.textAlign = 'left'; g.font = `16px ${FONT}`;
      g.fillText(shortName(c.d.name), bx + 58, by + 19);
      const st = this.stamina(c);
      g.fillStyle = '#e3e7f2'; roundRect(g, bx + 58, by + 32, 196, 12, 6); g.fill();
      g.fillStyle = st > 50 ? '#2ecc71' : st > 25 ? '#ffcc00' : '#e74c3c';
      roundRect(g, bx + 58, by + 32, Math.max(8, 196 * st / 100), 12, 6); g.fill();
    }
    this.drawRadar(g);
  }

  drawRadar(g) {
    const w = 210, h = w * PH / PW;
    const x = VIEW_W - w - 18 - HUD_R, y = isTouchUI() ? 18 : VIEW_H - h - 18;
    g.fillStyle = 'rgba(45,95,140,0.85)'; roundRect(g, x - 6, y - 6, w + 12, h + 12, 10); g.fill();
    g.fillStyle = 'rgba(46,204,113,0.9)'; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.5;
    g.strokeRect(x, y, w, h);
    g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.stroke();
    const sx = w / PW, sy = h / PH;
    g.strokeRect(x, y + (MY - BOX_W / 2 - PY0) * sy, BOX_D * sx, BOX_W * sy);
    g.strokeRect(x + w - BOX_D * sx, y + (MY - BOX_W / 2 - PY0) * sy, BOX_D * sx, BOX_W * sy);
    for (const s of this.sides) {
      const k = KITS[s.kit];
      for (const p of s.players) {
        g.fillStyle = p.isGK ? (s.gkImg === 'gk_yellow' ? '#ffcc00' : '#c8f031') : k.color;
        g.strokeStyle = p === this.ctrl ? '#ffcc00' : '#2b3a55'; g.lineWidth = p === this.ctrl ? 2.5 : 1.2;
        g.beginPath(); g.arc(x + (p.x - PX0) * sx, y + (p.y - PY0) * sy, p === this.ctrl ? 4.5 : 3.5, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    }
    const b = this.ball;
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1;
    g.beginPath(); g.arc(x + clamp(b.x - PX0, 0, PW) * sx, y + clamp(b.y - PY0, 0, PH) * sy, 3, 0, Math.PI * 2); g.fill(); g.stroke();
  }

  drawPensHUD(g) {
    const P = this.pens;
    if (!P) return;
    const x = VIEW_W / 2 - 200, y = VIEW_H - 120;
    g.fillStyle = '#2d5f8c'; roundRect(g, x, y + 5, 400, 96, 14); g.fill();
    g.fillStyle = '#fff'; roundRect(g, x, y, 400, 96, 14); g.fill();
    this.sides.forEach((s, i) => {
      const yy = y + 28 + i * 40;
      g.fillStyle = '#2b3a55'; g.font = `18px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(s.team.abbr, x + 16, yy);
      const ks = P.kicks[i];
      const n = Math.max(5, ks.length);
      for (let j = 0; j < Math.min(n, 9); j++) {
        const cx = x + 90 + j * 32;
        g.beginPath(); g.arc(cx, yy, 11, 0, Math.PI * 2);
        g.fillStyle = j < ks.length ? (ks[j] ? '#2ecc71' : '#e74c3c') : '#e3e7f2';
        g.fill();
      }
    });
    let hint = '';
    if (P.phase === 'aim') {
      const t = isTouchUI();
      if (P.userShoots) hint = t ? 'Joystick ↑ / ↓ scegli l\'angolo · TIRA' : '↑ / ↓ scegli l\'angolo · SPAZIO tira';
      else if (P.userSaves) hint = t ? 'Joystick ↑ / ↓ scegli dove tuffarti!' : '↑ / ↓ scegli dove tuffarti!';
    }
    if (hint) outlinedText(g, hint, VIEW_W / 2, y - 26, 22, '#fff', '#2b3a55', 6);
    if (P.shooter) outlinedText(g, `Tira: ${shortName(P.shooter.d.name)} (${P.shooter.side.team.abbr})`, VIEW_W / 2, 100, 22, '#fff', '#2b3a55', 6);
  }
}
