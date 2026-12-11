// Comandi touch per telefono e tablet: joystick virtuale + 2 pulsanti (TIRA, PASSA)
// PASSA: tocco = passaggio rasoterra · tenuto premuto = cross / lancio lungo
// Senza palla: PASSA cambia giocatore, TIRA fa la scivolata
const Touch = {
  enabled: false,
  vec: { x: 0, y: 0 },
  mag: 0,
  visible: false,
  stickId: null,
  origin: { x: 0, y: 0 },
  passHold: null,
  HOLD: 0.28, // secondi per trasformare il passaggio in cross

  detect() {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return !!(coarse || (navigator.maxTouchPoints > 0 && 'ontouchstart' in window));
  },

  init() {
    this.enabled = this.detect();
    const el = document.createElement('div');
    el.id = 'touch';
    el.innerHTML = `
      <div class="t-zone" id="tZone"></div>
      <div class="t-base" id="tBase"><div class="t-knob" id="tKnob"></div></div>
      <button class="t-pause" id="tPause" aria-label="Pausa">II</button>
      <div class="t-buttons">
        <button class="t-btn t-pass" id="tPass"><span class="t-ring" id="tRing"></span><span class="t-lab" id="tPassLab">PASSA</span></button>
        <button class="t-btn t-shoot" id="tShoot"><span class="t-lab">TIRA</span></button>
      </div>`;
    document.body.appendChild(el);
    this.el = el;
    this.base = el.querySelector('#tBase');
    this.knob = el.querySelector('#tKnob');
    this.ring = el.querySelector('#tRing');
    this.passLab = el.querySelector('#tPassLab');
    const zone = el.querySelector('#tZone');

    // ---- joystick (appare dove appoggi il pollice) ----
    zone.addEventListener('pointerdown', (e) => {
      if (this.stickId !== null) return;
      e.preventDefault();
      SFX.resume();
      this.stickId = e.pointerId;
      try { zone.setPointerCapture(e.pointerId); } catch (_) {}
      this.origin = { x: e.clientX, y: e.clientY };
      this.base.classList.add('on');
      this.placeBase(e.clientX, e.clientY);
      this.moveStick(e.clientX, e.clientY);
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.stickId) return;
      e.preventDefault();
      this.moveStick(e.clientX, e.clientY);
    });
    const endStick = (e) => {
      if (e.pointerId !== this.stickId) return;
      this.stickId = null;
      this.base.classList.remove('on');
      this.resetBase();
      this.setDir(0, 0);
    };
    zone.addEventListener('pointerup', endStick);
    zone.addEventListener('pointercancel', endStick);

    // ---- TIRA: tenere premuto carica il tiro ----
    const shoot = el.querySelector('#tShoot');
    shoot.addEventListener('pointerdown', (e) => {
      e.preventDefault(); SFX.resume();
      try { shoot.setPointerCapture(e.pointerId); } catch (_) {}
      shoot.classList.add('down');
      vkey('Space', true);
    });
    const endShoot = () => { shoot.classList.remove('down'); vkey('Space', false); };
    shoot.addEventListener('pointerup', endShoot);
    shoot.addEventListener('pointercancel', endShoot);

    // ---- PASSA: tocco breve = passaggio, lungo = cross ----
    const pass = el.querySelector('#tPass');
    pass.addEventListener('pointerdown', (e) => {
      e.preventDefault(); SFX.resume();
      try { pass.setPointerCapture(e.pointerId); } catch (_) {}
      pass.classList.add('down');
      if (!this.userHasBall()) { vtap('KeyX'); this.passHold = null; return; } // cambia giocatore
      this.passHold = performance.now();
      this.animPass();
    });
    const endPass = (e, cancel) => {
      pass.classList.remove('down');
      if (this.passHold !== null && !cancel) {
        const held = (performance.now() - this.passHold) / 1000;
        vtap(held >= this.HOLD ? 'KeyC' : 'KeyX');
      }
      this.passHold = null;
      this.ring.style.setProperty('--p', 0);
      this.passLab.textContent = 'PASSA';
    };
    pass.addEventListener('pointerup', (e) => endPass(e, false));
    pass.addEventListener('pointercancel', (e) => endPass(e, true));

    el.querySelector('#tPause').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (App.match && !App.match.paused) App.pause();
    });

    // evita zoom e scorrimento indesiderati durante la partita
    el.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    // un tocco su un dispositivo "non rilevato" attiva comunque i comandi touch
    window.addEventListener('touchstart', () => {
      if (!this.enabled) { this.enabled = true; App.fit(); }
    }, { passive: true });
    this.resetBase();
  },

  userHasBall() {
    const m = App.match;
    return !!(m && m.ctrl && m.ball.owner === m.ctrl && m.state === 'play');
  },

  animPass() {
    if (this.passHold === null) return;
    const k = Math.min(1, (performance.now() - this.passHold) / 1000 / this.HOLD);
    this.ring.style.setProperty('--p', k);
    this.passLab.textContent = k >= 1 ? 'CROSS' : 'PASSA';
    requestAnimationFrame(() => this.animPass());
  },

  radius() { return Math.max(42, Math.min(70, window.innerHeight * 0.13)); },

  placeBase(x, y) {
    const r = this.radius();
    this.base.style.width = this.base.style.height = `${r * 2}px`;
    this.base.style.left = `${x - r}px`;
    this.base.style.top = `${y - r}px`;
  },

  resetBase() {
    // posizione di riposo in basso a sinistra (mostra dove usare il pollice)
    const r = this.radius();
    this.placeBase(r + 40 + (this.safeLeft() || 0), window.innerHeight - r - 34);
    this.knob.style.transform = 'translate(-50%, -50%)';
    this.knob.classList.remove('sprint');
  },

  safeLeft() {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--sal');
    return parseFloat(v) || 0;
  },

  moveStick(x, y) {
    const r = this.radius();
    let dx = x - this.origin.x, dy = y - this.origin.y;
    const d = Math.hypot(dx, dy);
    // se il pollice va oltre il bordo, la base lo segue
    if (d > r) {
      const k = (d - r) / d;
      this.origin.x += dx * k; this.origin.y += dy * k;
      this.placeBase(this.origin.x, this.origin.y);
      dx = x - this.origin.x; dy = y - this.origin.y;
    }
    this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    this.setDir(dx / r, dy / r);
  },

  setDir(x, y) {
    const m = Math.min(1, Math.hypot(x, y));
    this.mag = m < 0.12 ? 0 : m;
    this.vec = this.mag ? { x, y } : { x: 0, y: 0 };
    const t = 0.38;
    vkey('ArrowLeft', x < -t); vkey('ArrowRight', x > t);
    vkey('ArrowUp', y < -t); vkey('ArrowDown', y > t);
    // joystick spinto fino al bordo = scatto
    const sprint = this.mag > 0.94;
    vkey('ShiftLeft', sprint);
    this.knob.classList.toggle('sprint', sprint);
  },

  setVisible(on) {
    on = !!(on && this.enabled);
    if (on === this.visible) return;
    this.visible = on;
    this.el.classList.toggle('show', on);
    if (!on) {
      this.stickId = null; this.passHold = null;
      this.base.classList.remove('on');
      this.setDir(0, 0);
      vkey('Space', false);
      this.resetBase();
    }
  },
};

// tasti "virtuali": i comandi touch si comportano come la tastiera
function vkey(code, down) {
  if (down) {
    if (!Keys.down[code]) Keys.pressed[code] = true;
    Keys.down[code] = true;
  } else {
    if (Keys.down[code]) Keys.released[code] = true;
    Keys.down[code] = false;
  }
}
function vtap(code) { Keys.pressed[code] = true; }
