// Avvio, ciclo di gioco e collegamento tra partita, torneo e interfaccia
const App = {
  canvas: null,
  match: null,
  ctx: null,
  last: 0,
  acc: 0,

  async init() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    Save.load();
    SFX.setMuted(!!Save.data.settings.muted);
    Touch.init();
    this.fit();
    window.addEventListener('resize', () => this.fit());
    window.addEventListener('orientationchange', () => setTimeout(() => this.fit(), 200));
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    UI.init();
    this.drawLoading();
    await loadAssets();
    buildField();
    UI.menu();
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (e.code === 'KeyM') {
        const s = Save.data.settings; s.muted = !s.muted; SFX.setMuted(s.muted); Save.write();
        if (this.match && !s.muted) SFX.crowd(true);
        UI.toast(s.muted ? 'Audio spento' : 'Audio acceso');
      }
      if ((e.code === 'Escape' || e.code === 'KeyP') && this.match && !this.match.ended && this.match.state !== 'interval') {
        if (this.match.paused) this.resume(); else this.pause();
      }
    });
    requestAnimationFrame((t) => this.loop(t));
  },

  // adatta vista di gioco e interfaccia a qualsiasi schermo (desktop, tablet, telefono)
  fit() {
    const W = window.innerWidth, H = window.innerHeight;
    const base = Math.min(W / 1280, H / 720);
    const small = base < 0.72;
    document.body.classList.toggle('touch', Touch.enabled);
    document.body.classList.toggle('portrait', Touch.enabled && H > W);

    // vista di gioco: sui telefoni si inquadra meno campo (giocatori più grandi)
    const vh = small ? 560 : 720;
    const vw = clamp(Math.round(vh * W / H), 960, 1600);
    const s = Math.min(W / vw, H / vh);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const c = this.canvas;
    c.width = Math.round(vw * s * dpr);
    c.height = Math.round(vh * s * dpr);
    c.style.width = `${vw * s}px`;
    c.style.height = `${vh * s}px`;
    c.style.left = `${(W - vw * s) / 2}px`;
    c.style.top = `${(H - vh * s) / 2}px`;
    // margini di sicurezza (notch) letti dal CSS, in pixel dello schermo
    const { sal, sar } = this.safeInsets();
    setViewSize(vw, vh, s * dpr, sal / s, sar / s);

    // interfaccia: riempie lo schermo; sui telefoni usa un layout compatto che scorre
    const ui = document.getElementById('ui');
    let us = base;
    if (small) us = clamp(W / 1000, 0.5, 1);
    ui.style.width = `${W / us}px`;
    ui.style.height = `${H / us}px`;
    ui.style.transform = `scale(${us})`;
    ui.style.setProperty('--us', us);
    ui.classList.toggle('compact', small);

    if (this.match && !this.match.paused && !this.match.ended && this.match.state !== 'interval' && Touch.enabled && H > W) this.pause();
    if (Touch.visible) Touch.resetBase();
    if (!this.match) this.drawIdle(performance.now() / 1000);
  },

  // le variabili CSS con env() non si possono leggere direttamente: uso un elemento sonda
  safeInsets() {
    let p = this._probe;
    if (!p) {
      p = this._probe = document.createElement('div');
      p.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-left:env(safe-area-inset-left,0px);padding-right:env(safe-area-inset-right,0px)';
      document.body.appendChild(p);
    }
    const cs = getComputedStyle(p);
    return { sal: parseFloat(cs.paddingLeft) || 0, sar: parseFloat(cs.paddingRight) || 0 };
  },

  canFullscreen() {
    const d = document.documentElement;
    return !!(d.requestFullscreen || d.webkitRequestFullscreen);
  },

  toggleFullscreen() {
    const d = document.documentElement;
    const isFs = document.fullscreenElement || document.webkitFullscreenElement;
    if (isFs) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const req = d.requestFullscreen || d.webkitRequestFullscreen;
    const p = req && req.call(d);
    const lock = () => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} };
    if (p && p.then) p.then(lock).catch(() => {}); else lock();
  },

  drawLoading() {
    const g = this.ctx;
    g.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    g.fillStyle = '#3e7cb5'; g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.fillStyle = '#fff'; g.font = '32px sans-serif'; g.textAlign = 'center'; g.fillText('Caricamento…', VIEW_W / 2, VIEW_H / 2);
  },

  loop(t) {
    const dt = Math.min(0.1, (t - this.last) / 1000 || 0);
    this.last = t;
    if (this.match) {
      this.acc += dt;
      const step = 1 / 60;
      let n = 0;
      while (this.acc >= step && n < 6) {
        this.match.update(step);
        clearEdges();
        this.acc -= step; n++;
      }
      this.match.draw();
      Touch.setVisible(window.__matchActive && !this.match.paused && !this.match.ended);
    } else {
      Touch.setVisible(false);
      clearEdges();
      this.drawIdle(t / 1000);
    }
    requestAnimationFrame((tt) => this.loop(tt));
  },

  // sfondo animato dietro ai menu (campo con pallone che rotola)
  drawIdle(t) {
    if (!FIELD_CANVAS) return;
    const g = this.ctx;
    g.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    const cx = MX + Math.sin(t * 0.15) * 120, cy = MY + Math.cos(t * 0.11) * 80;
    g.drawImage(FIELD_CANVAS, -(cx - VIEW_W / 2), -(cy - VIEW_H / 2));
  },

  startMatch(pending) {
    const d = Save.data;
    this.pending = pending;
    const user = d.team;
    const f = pending.f;
    let home = user, away = pending.opp;
    if (f && f.away === 'user') { home = pending.opp; away = user; }
    const knockout = !!(f && (f.stage === 'SF' || f.stage === 'F'));
    UI.clear();
    this.acc = 0;
    window.__matchActive = true;
    SFX.resume();
    SFX.crowd(true);
    this.match = new Match(this.canvas, {
      home, away, knockout,
      quarterSec: d.settings.quarterMin * 60,
      difficulty: d.tournament && !pending.friendly ? d.tournament.difficulty || d.settings.difficulty : d.settings.difficulty,
      onQuarterEnd: (m) => { Save.write(); UI.interval(m); },
      onPenaltiesStart: (m) => UI.pensIntro(m),
      onFullTime: (res, m) => this.fullTime(res, m),
    });
  },

  pause() {
    if (!this.match) return;
    this.match.paused = true;
    window.__matchActive = false;
    UI.pauseMenu(this.match);
  },
  resume() {
    if (!this.match) return;
    UI.clear();
    this.match.paused = false;
    window.__matchActive = true;
  },
  nextQuarter() {
    const t = Save.data.team;
    const lp = t.lineup.map((id) => t.roster.find((p) => p.id === id));
    if (lp.some((p) => !p) || new Set(t.lineup).size !== t.lineup.length) { UI.toast('Formazione non valida'); return; }
    UI.clear();
    this.match.nextQuarter();
  },
  startPens() {
    UI.clear();
    this.match.startPens();
  },

  forfeit() {
    const m = this.match;
    const ui = m.userSide.idx;
    m.sides[ui].score = 0; m.sides[1 - ui].score = Math.max(3, m.sides[1 - ui].score);
    m.finish(null);
  },

  fullTime(res, m) {
    const d = Save.data, pend = this.pending;
    const ui = m.userSide ? m.userSide.idx : 0;
    const ug = ui === 0 ? res.hg : res.ag, og = ui === 0 ? res.ag : res.hg;
    let won = ug > og, draw = ug === og;
    if (res.pens) { const up = ui === 0 ? res.pens.h : res.pens.a, op = ui === 0 ? res.pens.a : res.pens.h; won = up > op; draw = false; }
    const points = pend.friendly ? 0 : won ? 6 : draw ? 4 : 2;
    d.team.trainingPoints = (d.team.trainingPoints || 0) + points;
    if (!pend.friendly) {
      const T = d.tournament;
      const f = T.fixtures.find((x) => x.id === pend.f.id);
      Tournament.recordUserResult(T, f, res.hg, res.ag, res.pens);
      for (const t of T.teams) autoLineup(t);
    }
    Save.write();
    UI.fullTime(res, m, { points: pend.friendly ? 0 : points, friendly: pend.friendly });
  },

  stopMatch() {
    if (this.match) {
      this.match = null;
      window.__matchActive = false;
      SFX.crowd(false);
    }
  },
};

window.addEventListener('load', () => App.init());
