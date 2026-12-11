// Interfaccia (DOM) in stile Kenney: menu, roster, formazione, torneo, intervalli
const UI = {
  root: null,
  editSel: null,
  lineupSel: null,

  init() {
    this.root = document.getElementById('ui');
    this.root.addEventListener('click', (e) => {
      const el = e.target.closest('[data-a]');
      if (!el || el.disabled) return;
      SFX.resume();
      SFX.click();
      const a = el.dataset.a;
      if (this.actions[a]) this.actions[a].call(this, el.dataset.v, el, e);
    });
    this.root.addEventListener('change', (e) => {
      const el = e.target.closest('[data-c]');
      if (!el) return;
      if (this.changes[el.dataset.c]) this.changes[el.dataset.c].call(this, el.dataset.v, el, e);
    });
  },

  // sostituisce la schermata; se è la stessa schermata mantiene la posizione di scorrimento
  set(html, id = null) {
    const keep = id && id === this.screenId;
    const prev = keep ? [...this.root.querySelectorAll('.screen, .scroll')].map((e) => e.scrollTop) : null;
    this.root.innerHTML = html;
    this.screenId = id;
    if (prev) [...this.root.querySelectorAll('.screen, .scroll')].forEach((e, i) => { if (prev[i]) e.scrollTop = prev[i]; });
  },
  clear() { this.root.innerHTML = ''; },

  toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    this.root.appendChild(t);
    setTimeout(() => t.remove(), 2000);
  },

  esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },

  kitDot(kit) { const k = KITS[kit]; return `<span class="kitdot" style="background:${k.color};border-color:${k.dark}"></span>`; },
  avatar(kit, look, size = 54) { return `<div class="avatar" style="width:${size}px;height:${size}px"><img src="${playerSpriteSrc(kit, look)}" alt=""></div>`; },
  teamName(id) { const T = Save.data.tournament; const t = T ? Tournament.team(T, id) : null; return t ? t.name : '?'; },

  // ======================= MENU =======================
  menu() {
    App.stopMatch();
    const d = Save.data;
    const T = d.tournament;
    const hasT = T && T.phase !== 'done';
    this.set(`
      <div class="screen pitch-bg">
        <div class="menu-wrap">
          <div class="menu-left">
            <h1 class="title-big">SOCCER<br><span class="u13">U13</span></h1>
            <div class="row" style="gap:10px">
              <span class="tag">Calcio a 9</span>
              <span class="tag">4 tempi da ${d.settings.quarterMin}'</span>
              <span class="tag">Torneo a 8 squadre</span>
            </div>
            ${d.team ? `<div class="panel row" style="width:420px">${this.avatar(d.team.kit, d.team.roster[2].look)}<div class="grow"><div class="h2" style="margin:0">${this.esc(d.team.name)}</div><div class="muted">${this.esc(d.team.formation)} · valore ${Math.round(teamStrength(d.team))}${hasT ? ' · torneo in corso' : ''}</div></div></div>` : ''}
          </div>
          <div class="menu-buttons">
            ${hasT ? `<button class="btn big" data-a="hub">Continua torneo</button>` : ''}
            <button class="btn ${hasT ? 'blue' : 'big'}" data-a="newTournament">Nuovo torneo</button>
            <button class="btn orange" data-a="editTeam">${d.team ? 'La mia squadra' : 'Crea la squadra'}</button>
            <button class="btn blue" data-a="friendly">Amichevole</button>
            <button class="btn white" data-a="settings">Impostazioni</button>
            <button class="btn white" data-a="controls">Comandi</button>
            ${Touch.enabled && App.canFullscreen() ? '<button class="btn white" data-a="fullscreen">Schermo intero</button>' : ''}
          </div>
        </div>
        <div class="foot-note">Grafica: Kenney Sports Pack (CC0)${Touch.enabled ? '' : ' · M = audio on/off'}</div>
      </div>`);
  },

  settings() {
    const s = Save.data.settings;
    const seg = (name, opts, cur) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(v) === String(cur) ? 'on' : ''}" data-a="setOpt" data-v="${name}:${v}">${l}</button>`).join('')}</div>`;
    this.set(`
      <div class="screen overlay">
        <div class="panel modal col" style="gap:18px;min-width:min(560px, 100%)">
          <div class="h1" style="color:#fff">Impostazioni</div>
          <div class="row"><div class="grow">Durata di ogni tempo</div>${seg('quarterMin', [[1, "1'"], [2, "2'"], [3, "3'"], [5, "5'"]], s.quarterMin)}</div>
          <div class="row"><div class="grow">Difficoltà (nuovo torneo)</div>${seg('difficulty', Object.entries(DIFFICULTY).map(([k, v]) => [k, v.name]), s.difficulty)}</div>
          <div class="row"><div class="grow">Audio</div>${seg('muted', [[false, 'Acceso'], [true, 'Spento']], s.muted)}</div>
          <div class="row"><div class="grow muted">Cancella squadra e torneo salvati</div><button class="btn small orange" data-a="resetAll">Azzera</button></div>
          <div class="row"><div class="spacer"></div><button class="btn" data-a="menu">Fatto</button></div>
        </div>
      </div>`);
  },

  controlsHTML() {
    if (Touch.enabled) return `
      <div class="keys">
        <span><b>Joystick</b> (pollice sinistro)</span><span>Muovi il giocatore · spingilo fino al bordo per scattare</span>
        <span><span class="chip CEN" style="width:70px">PASSA</span></span><span>Tocco: passaggio · tieni premuto: cross / lancio lungo · senza palla: cambia giocatore</span>
        <span><span class="chip ATT" style="width:70px">TIRA</span></span><span>Tieni premuto per caricare il tiro · senza palla: scivolata</span>
        <span><b>II</b></span><span>Pausa</span>
      </div>
      <p class="muted" style="margin:12px 0 0">Mentre tiri, inclina il joystick in su o in giù per mirare all'angolo. Il passaggio va al compagno nella direzione del joystick.</p>`;
    return `
      <div class="keys">
        <span><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> / <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span><span>Muovi il giocatore</span>
        <span><kbd>Shift</kbd></span><span>Scatto (consuma energia)</span>
        <span><kbd>X</kbd> / <kbd>J</kbd></span><span>Passaggio rasoterra · senza palla: cambia giocatore</span>
        <span><kbd>C</kbd> / <kbd>L</kbd></span><span>Lancio lungo / cross</span>
        <span><kbd>Spazio</kbd> / <kbd>K</kbd></span><span>Tiro (tieni premuto per caricare) · senza palla: scivolata</span>
        <span><kbd>Esc</kbd> / <kbd>P</kbd></span><span>Pausa</span>
        <span><kbd>M</kbd></span><span>Audio on/off</span>
      </div>
      <p class="muted" style="margin:12px 0 0">Mentre tiri, tieni ↑ o ↓ per mirare all'angolo. Il passaggio va al compagno nella direzione in cui premi.</p>`;
  },

  controls() {
    this.set(`
      <div class="screen overlay">
        <div class="panel modal col" style="gap:12px">
          <div class="h1" style="color:#fff">Comandi</div>
          ${this.controlsHTML()}
          <div class="row"><div class="spacer"></div><button class="btn" data-a="menu">Ok</button></div>
        </div>
      </div>`);
  },

  // ======================= SQUADRA / ROSTER =======================
  editTeam(after) {
    const d = Save.data;
    if (!d.team) d.team = makeUserTeam();
    this.editAfter = after || this.editAfter || 'menu';
    const t = d.team;
    const inT = !!(d.tournament && d.tournament.phase !== 'done');
    if (!this.editSel || !t.roster.find((p) => p.id === this.editSel)) this.editSel = t.roster[0].id;
    const sel = t.roster.find((p) => p.id === this.editSel);
    const pool = (p) => CREATION_POINTS + (p.trained || 0) - spentPoints(p);

    const rows = t.roster.map((p) => {
      const starter = t.lineup.includes(p.id);
      return `<tr class="${p.id === this.editSel ? 'sel' : ''}" data-a="selPlayer" data-v="${p.id}">
        <td><input type="text" class="num" maxlength="2" value="${p.number}" data-c="pNum" data-v="${p.id}"></td>
        <td style="width:40px"><img src="${playerSpriteSrc(t.kit, p.look)}" style="transform:rotate(-90deg);height:30px;cursor:pointer" data-a="pLook" data-v="${p.id}" title="Cambia aspetto"></td>
        <td style="text-align:left"><input type="text" maxlength="20" value="${this.esc(p.name)}" data-c="pName" data-v="${p.id}" style="width:170px"></td>
        <td><select data-c="pRole" data-v="${p.id}">${ROLES.map((r) => `<option ${r === p.role ? 'selected' : ''}>${r}</option>`).join('')}</select></td>
        ${STATS.map((s) => `<td>${p.stats[s.k]}</td>`).join('')}
        <td><span class="ovr">${overall(p)}</span></td>
        <td>${pool(p) > 0 ? `<b style="color:#219a55">${pool(p)}</b>` : '<span class="muted">0</span>'}</td>
        <td>${starter ? '<span class="chip CEN">TIT</span>' : '<span class="muted">pan</span>'}</td>
      </tr>`;
    }).join('');

    const sp = pool(sel);
    const canPlus = (k) => sel.stats[k] < (inT ? STAT_MAX : STAT_MAX_CREATION) && (sp > 0 || (inT && t.trainingPoints > 0));
    const canMinus = (k) => !inT && sel.stats[k] > STAT_BASE;
    const statRows = STATS.map((s) => `
      <div class="stat-row">
        <span class="lab">${s.name}</span>
        <button class="btn tiny white" data-a="statMinus" data-v="${s.k}" ${canMinus(s.k) ? '' : 'disabled'}>−</button>
        <div class="bar"><i style="width:${sel.stats[s.k]}%;background:${sel.stats[s.k] >= 75 ? '#e86a17' : sel.stats[s.k] >= 60 ? '#2ecc71' : '#419fdd'}"></i></div>
        <button class="btn tiny" data-a="statPlus" data-v="${s.k}" ${canPlus(s.k) ? '' : 'disabled'}>+</button>
        <span class="val">${sel.stats[s.k]}</span>
      </div>`).join('');

    this.set(`
      <div class="screen">
        <div class="row" style="margin-bottom:12px">
          <h1 class="h1" style="margin:0">La mia squadra</h1>
          <div class="spacer"></div>
          ${inT ? `<span class="tag">Punti allenamento: <b style="color:#219a55">${t.trainingPoints}</b></span>` : ''}
          <button class="btn small white" data-a="randomRoster" ${inT ? 'disabled' : ''}>Nuovo roster casuale</button>
          <button class="btn small blue" data-a="lineupFromEdit">Formazione</button>
          <button class="btn small" data-a="saveTeam">${this.editAfter === 'startTournament' ? 'Inizia il torneo!' : 'Salva'}</button>
        </div>
        <div class="row fill stack-c" style="align-items:stretch">
          <div class="panel col grow" style="min-height:0">
            <div class="row">
              <label class="muted">Nome</label><input type="text" maxlength="22" value="${this.esc(t.name)}" data-c="tName" style="width:180px">
              <label class="muted">Sigla</label><input type="text" maxlength="3" value="${this.esc(t.abbr)}" data-c="tAbbr" style="width:66px;text-transform:uppercase">
              <label class="muted">Maglia</label>
              <div class="kit-pick">${KIT_KEYS.map((k) => `<button class="${t.kit === k ? 'on' : ''}" data-a="kit" data-v="${k}" title="${KITS[k].name}"><img src="${playerSpriteSrc(k, 1)}"></button>`).join('')}</div>
            </div>
            <div class="scroll fill iscroll">
              <table class="roster-table">
                <tr><th>N°</th><th></th><th style="text-align:left">Nome</th><th>Ruolo</th>${STATS.map((s) => `<th>${s.name.slice(0, 3).toUpperCase()}</th>`).join('')}<th>OVR</th><th>Punti</th><th></th></tr>
                ${rows}
              </table>
            </div>
          </div>
          <div class="panel col side-panel">
            <div class="row">${this.avatar(t.kit, sel.look, 64)}<div class="grow"><div class="h2" style="margin:0">${this.esc(sel.name)}</div><div class="row" style="gap:6px"><span class="chip ${sel.role}">${sel.role}</span><span class="muted">${ROLE_NAMES[sel.role]} · n° ${sel.number}${sel.goals ? ` · ${sel.goals} gol` : ''}</span></div></div><span class="ovr" style="width:46px;height:34px;line-height:34px;font-size:18px">${overall(sel)}</span></div>
            <div class="panel soft" style="padding:10px 14px">
              <div class="row"><span class="grow">Punti abilità liberi</span><b style="font-size:22px;color:#219a55">${Math.max(0, sp)}</b></div>
              ${inT ? `<div class="muted">Finiti i punti del giocatore usi i punti allenamento della squadra (${t.trainingPoints}).</div>` : `<div class="muted">Ogni giocatore ha ${CREATION_POINTS} punti da distribuire (max ${STAT_MAX_CREATION}).</div>`}
            </div>
            ${statRows}
            <div class="row" style="margin-top:auto">
              <button class="btn small white grow" data-a="autoStats" ${inT ? 'disabled' : ''}>Distribuisci auto</button>
              <button class="btn small white grow" data-a="resetStats" ${inT ? 'disabled' : ''}>Azzera punti</button>
            </div>
            <div class="muted" style="font-size:12px">Abilità: la <b>Velocità</b> fa correre, il <b>Tiro</b> dà potenza e precisione, il <b>Passaggio</b> precisione nei passaggi, il <b>Dribbling</b> protegge palla, la <b>Difesa</b> vince i contrasti, la <b>Parata</b> serve ai portieri.</div>
          </div>
        </div>
      </div>`, 'edit');
  },

  // ======================= FORMAZIONE =======================
  lineupHTML(team, stam) {
    const slots = FORMATIONS[team.formation];
    const sel = this.lineupSel;
    const pById = (id) => team.roster.find((p) => p.id === id);
    const slotHTML = slots.map((s, i) => {
      const p = pById(team.lineup[i]);
      const on = sel && sel.type === 'slot' && sel.i === i;
      const mismatch = p && p.role !== s.r;
      return `<div class="slot ${on ? 'on' : ''}" style="left:${5 + s.x / 0.68 * 85}%;top:${8 + s.y * 84}%" data-a="slot" data-v="${i}">
        <div class="disc" style="border-color:${mismatch ? '#e86a17' : '#2b3a55'}">${p ? p.number : '?'}</div>
        <div class="nm">${s.r} · ${p ? this.esc(shortName(p.name)) : ''}</div></div>`;
    }).join('');
    const list = [...team.roster].sort((a, b) => (team.lineup.includes(b.id) - team.lineup.includes(a.id)) || team.lineup.indexOf(a.id) - team.lineup.indexOf(b.id) || ROLES.indexOf(a.role) - ROLES.indexOf(b.role));
    const items = list.map((p) => {
      const si = team.lineup.indexOf(p.id);
      const on = sel && sel.type === 'player' && sel.id === p.id;
      const st = stam ? Math.round(stam[p.id]) : null;
      return `<div class="pitem ${si >= 0 ? 'starter' : ''} ${on ? 'on' : ''}" data-a="lplayer" data-v="${p.id}">
        <span class="n">${p.number}</span><span class="chip ${p.role}">${p.role}</span>
        <span class="grow">${this.esc(p.name)}</span>
        ${st !== null ? `<span class="stam" title="Energia ${st}%"><i style="width:${st}%;background:${st > 50 ? '#2ecc71' : st > 25 ? '#ffcc00' : '#e74c3c'}"></i></span>` : ''}
        <span class="ovr" style="width:32px;height:22px;line-height:22px;font-size:12px">${overall(p)}</span>
        <span class="muted" style="width:44px;text-align:right">${si >= 0 ? slots[si].r : 'pan.'}</span>
      </div>`;
    }).join('');
    return `
      <div class="row fill" style="align-items:stretch;gap:16px">
        <div class="col lineup-pitch">
          <div class="row"><span class="muted">Modulo</span><div class="seg">${FORMATION_KEYS.map((f) => `<button class="${team.formation === f ? 'on' : ''}" data-a="formation" data-v="${f}">${f}</button>`).join('')}</div><div class="spacer"></div><button class="btn small white" data-a="autoLineup">Auto</button></div>
          <div class="mini-pitch">
            <div class="ln" style="left:2%;top:4%;right:2%;bottom:4%"></div>
            <div class="ln" style="left:50%;top:4%;bottom:4%;width:0;border-width:0 0 0 2px"></div>
            <div class="ln" style="left:calc(50% - 9%);top:calc(50% - 14%);width:18%;height:28%;border-radius:50%"></div>
            <div class="ln" style="left:2%;top:24%;width:14%;height:52%"></div>
            <div class="ln" style="right:2%;top:24%;width:14%;height:52%"></div>
            ${slotHTML}
          </div>
          <div class="muted">${Touch.enabled ? 'Tocca' : 'Clicca'} un ruolo in campo e poi un giocatore (o viceversa) per scambiarli. Bordo arancione = giocatore fuori ruolo.</div>
        </div>
        <div class="col grow scroll iscroll" style="min-height:0"><div class="plist">${items}</div></div>
      </div>`;
  },

  lineupClick(type, v) {
    const team = Save.data.team;
    const sel = this.lineupSel;
    if (type === 'slot') {
      const i = +v;
      if (sel && sel.type === 'player') { this.assign(team, i, sel.id); this.lineupSel = null; }
      else if (sel && sel.type === 'slot' && sel.i !== i) { const a = team.lineup[sel.i]; team.lineup[sel.i] = team.lineup[i]; team.lineup[i] = a; this.lineupSel = null; }
      else this.lineupSel = sel && sel.type === 'slot' && sel.i === i ? null : { type: 'slot', i };
    } else {
      if (sel && sel.type === 'slot') { this.assign(team, sel.i, v); this.lineupSel = null; }
      else if (sel && sel.type === 'player' && sel.id !== v) {
        const ia = team.lineup.indexOf(sel.id), ib = team.lineup.indexOf(v);
        if (ia >= 0 && ib >= 0) { team.lineup[ia] = v; team.lineup[ib] = sel.id; }
        else if (ia >= 0) team.lineup[ia] = v;
        else if (ib >= 0) team.lineup[ib] = sel.id;
        this.lineupSel = null;
      } else this.lineupSel = sel && sel.type === 'player' && sel.id === v ? null : { type: 'player', id: v };
    }
    Save.write();
    this.refreshLineup();
  },

  assign(team, i, id) {
    const cur = team.lineup.indexOf(id);
    if (cur >= 0) { team.lineup[cur] = team.lineup[i]; }
    team.lineup[i] = id;
  },

  refreshLineup() {
    const box = document.getElementById('lineupBox');
    if (box) box.innerHTML = this.lineupHTML(Save.data.team, this.lineupStam);
  },

  lineupScreen(back) {
    this.lineupBack = back;
    this.lineupStam = null;
    this.set(`
      <div class="screen">
        <div class="row" style="margin-bottom:12px"><h1 class="h1" style="margin:0">Formazione</h1><div class="spacer"></div><button class="btn" data-a="lineupDone">Fatto</button></div>
        <div class="panel col fill" id="lineupBox">${this.lineupHTML(Save.data.team)}</div>
      </div>`);
  },

  // ======================= TORNEO =======================
  standingsHTML(T, g) {
    const rows = Tournament.standings(T, g);
    return `<table class="std">
      <tr><th></th><th style="text-align:left">Girone ${g}</th><th>G</th><th>V</th><th>N</th><th>P</th><th>GF</th><th>GS</th><th>PT</th></tr>
      ${rows.map((r, i) => { const t = Tournament.team(T, r.id); return `<tr class="${r.id === 'user' ? 'me' : ''} ${i < 2 ? 'q' : ''}"><td>${i + 1}</td><td class="tn">${this.kitDot(t.kit)} ${this.esc(t.name)}</td><td>${r.pg}</td><td>${r.v}</td><td>${r.n}</td><td>${r.p}</td><td>${r.gf}</td><td>${r.gs}</td><td><b>${r.pt}</b></td></tr>`; }).join('')}
    </table>`;
  },

  fixtureHTML(T, f) {
    const h = Tournament.team(T, f.home), a = Tournament.team(T, f.away);
    const me = f.home === 'user' || f.away === 'user';
    const sc = f.played ? `${f.hg} - ${f.ag}${f.pens ? `<br><small>(${f.pens.h}-${f.pens.a} rig.)</small>` : ''}` : 'vs';
    return `<div class="fixture ${me ? 'me' : ''}"><span class="t r">${this.esc(h.name)} ${this.kitDot(h.kit)}</span><span class="sc">${sc}</span><span class="t">${this.kitDot(a.kit)} ${this.esc(a.name)}</span></div>`;
  },

  bracketHTML(T) {
    const sf = T.fixtures.filter((f) => f.stage === 'SF');
    const fi = T.fixtures.find((f) => f.stage === 'F');
    const bm = (f, label) => {
      if (!f) return `<div class="bmatch"><div class="muted">${label}</div><div class="bl">—</div><div class="bl">—</div></div>`;
      const w = f.played ? Tournament.winner(f) : null;
      const line = (id, g) => `<div class="bl ${w === id ? 'w' : ''}"><span>${this.kitDot(Tournament.team(T, id).kit)} ${this.esc(Tournament.team(T, id).name)}</span><b>${f.played ? g : ''}</b></div>`;
      return `<div class="bmatch"><div class="muted">${label}${f.pens ? ` · rig. ${f.pens.h}-${f.pens.a}` : ''}</div>${line(f.home, f.hg)}${line(f.away, f.ag)}</div>`;
    };
    return `<div class="bracket"><div class="col">${bm(sf[0], 'Semifinale 1 (1ª A – 2ª B)')}${bm(sf[1], 'Semifinale 2 (1ª B – 2ª A)')}</div><div style="font-size:40px;color:#cbcee9">➜</div>${bm(fi, 'FINALE')}${T.champion ? `<div class="col" style="align-items:center"><div class="trophy">🏆</div><b>${this.esc(Tournament.team(T, T.champion).name)}</b></div>` : ''}</div>`;
  },

  hub() {
    App.stopMatch();
    const d = Save.data, T = d.tournament;
    if (!T) return this.menu();
    if (T.phase === 'done') return this.tournamentEnd();
    if (T.userOut) return this.eliminated();
    const nf = Tournament.nextUserFixture(T);
    const roundFx = T.fixtures.filter((f) => Tournament.inCurrentRound(T, f));
    const opp = nf ? Tournament.team(T, nf.home === 'user' ? nf.away : nf.home) : null;
    const phaseTitle = T.phase === 'groups' ? `Fase a gironi · Giornata ${T.round} di 3` : T.phase === 'semis' ? 'Semifinali' : 'Finale';
    this.set(`
      <div class="screen">
        <div class="row" style="margin-bottom:12px">
          <h1 class="h1" style="margin:0">Torneo U13</h1><span class="tag">${phaseTitle}</span>
          <div class="spacer"></div>
          <button class="btn small white" data-a="menu">Menu</button>
          <button class="btn small orange" data-a="editTeamHub">Squadra${d.team.trainingPoints ? ` (+${d.team.trainingPoints})` : ''}</button>
        </div>
        <div class="row fill stack-c" style="align-items:stretch">
          <div class="col grow">
            <div class="panel">${this.standingsHTML(T, 'A')}</div>
            <div class="panel">${this.standingsHTML(T, 'B')}</div>
            ${T.phase !== 'groups' ? `<div class="panel">${this.bracketHTML(T)}</div>` : '<div class="muted" style="color:#d6e6f5">Le prime due di ogni girone vanno in semifinale: 1ª A contro 2ª B e 1ª B contro 2ª A.</div>'}
          </div>
          <div class="col side-panel-w">
            ${nf ? `
            <div class="panel col" style="align-items:center;gap:8px">
              <div class="muted">${Tournament.stageName(nf)}</div>
              <div class="row" style="gap:20px">
                <div class="col" style="align-items:center">${this.avatar(d.team.kit, d.team.roster[2].look, 70)}<b>${this.esc(d.team.name)}</b></div>
                <div style="font-size:30px">VS</div>
                <div class="col" style="align-items:center">${this.avatar(opp.kit, opp.roster[3].look, 70)}<b>${this.esc(opp.name)}</b></div>
              </div>
              <div class="muted">Avversario: modulo ${opp.formation} · valore ${Math.round(teamStrength(opp))} (tuo ${Math.round(teamStrength(d.team))})</div>
              <button class="btn big" data-a="prematch" style="width:100%">Gioca</button>
            </div>` : ''}
            <div class="panel">
              <div class="h2">Partite del turno</div>
              ${roundFx.map((f) => this.fixtureHTML(T, f)).join('')}
            </div>
            ${T.phase === 'groups' ? `<div class="panel scroll fill iscroll"><div class="h2">Risultati</div>${T.fixtures.filter((f) => f.played).map((f) => this.fixtureHTML(T, f)).join('') || '<div class="muted">Nessuna partita giocata.</div>'}</div>` : ''}
          </div>
        </div>
      </div>`);
  },

  prematch(friendlyOpp) {
    const d = Save.data, T = d.tournament;
    let opp, label, f = null;
    if (friendlyOpp) { opp = friendlyOpp; label = 'Amichevole'; }
    else { f = Tournament.nextUserFixture(T); opp = Tournament.team(T, f.home === 'user' ? f.away : f.home); label = Tournament.stageName(f); }
    this.pending = { f, opp, friendly: !!friendlyOpp };
    this.lineupSel = null;
    this.lineupStam = null;
    this.set(`
      <div class="screen">
        <div class="row" style="margin-bottom:12px">
          <h1 class="h1" style="margin:0">${this.esc(label)}</h1>
          <span class="tag">${this.kitDot(d.team.kit)} ${this.esc(d.team.name)} &nbsp;vs&nbsp; ${this.esc(opp.name)} ${this.kitDot(opp.kit === d.team.kit ? ['white', 'red', 'blue', 'green'].find((k) => k !== d.team.kit) : opp.kit)}</span>
          <div class="spacer"></div>
          <button class="btn small white" data-a="${friendlyOpp ? 'menu' : 'hub'}">Indietro</button>
          <button class="btn orange" data-a="kickoff">Calcio d'inizio!</button>
        </div>
        <div class="panel col fill" id="lineupBox">${this.lineupHTML(d.team)}</div>
      </div>`);
  },

  // ======================= PARTITA =======================
  pauseMenu(m) {
    this.set(`
      <div class="screen overlay">
        <div class="panel modal col" style="gap:14px">
          <div class="h1" style="color:#fff">Pausa</div>
          ${this.controlsHTML()}
          <div class="row"><button class="btn white" data-a="quitMatch">Abbandona</button><div class="spacer"></div><button class="btn" data-a="resume">Riprendi</button></div>
        </div>
      </div>`);
  },

  statsHTML(m) {
    const s = m.sides;
    const pt = m.possT[0] + m.possT[1] || 1;
    const line = (k, a, b) => `<div>${a}</div><div class="k">${k}</div><div>${b}</div>`;
    return `<div class="statgrid">
      ${line('Possesso', Math.round(m.possT[0] / pt * 100) + '%', Math.round(m.possT[1] / pt * 100) + '%')}
      ${line('Tiri', s[0].stats.shots, s[1].stats.shots)}
      ${line('Tiri in porta', s[0].stats.onTarget, s[1].stats.onTarget)}
      ${line('Passaggi', s[0].stats.passes, s[1].stats.passes)}
    </div>`;
  },

  scorersHTML(m) {
    if (!m.events.length) return '<div class="muted" style="text-align:center">Nessun gol</div>';
    return `<div class="row" style="align-items:flex-start;font-size:14px">
      ${[0, 1].map((i) => `<div class="grow" style="text-align:${i ? 'left' : 'right'}">${m.events.filter((e) => e.side === i).map((e) => `⚽ ${this.esc(e.name)}${e.own ? ' (aut.)' : ''} <span class="muted">${e.q}T ${Math.floor(e.t / 60)}:${String(e.t % 60).padStart(2, '0')}</span>`).join('<br>')}</div>`).join('<div style="width:20px"></div>')}
    </div>`;
  },

  scoreHTML(m) {
    const [a, b] = m.sides;
    return `<div class="score-big">${this.kitDot(a.kit)} <b>${this.esc(a.team.name)}</b> <span class="n">${a.score}</span><span>-</span><span class="n">${b.score}</span> <b>${this.esc(b.team.name)}</b> ${this.kitDot(b.kit)}</div>`;
  },

  interval(m) {
    this.lineupSel = null;
    this.lineupStam = m.stam;
    const half = m.quarter === 2;
    this.set(`
      <div class="screen overlay" style="padding:20px">
        <div class="panel col interval-panel">
          <div class="row"><div class="h2" style="margin:0">Fine ${m.quarter}° tempo${half ? ' · si cambia campo' : ''}</div><div class="spacer"></div><span class="muted">Cambi liberi: puoi sostituire chi è stanco</span><button class="btn orange" data-a="nextQuarter">Inizia ${m.quarter + 1}° tempo</button></div>
          ${this.scoreHTML(m)}
          <div class="row" style="align-items:flex-start"><div class="grow">${this.scorersHTML(m)}</div><div style="width:380px">${this.statsHTML(m)}</div></div>
          <div class="col fill" id="lineupBox">${this.lineupHTML(Save.data.team, m.stam)}</div>
        </div>
      </div>`);
  },

  pensIntro(m) {
    this.set(`
      <div class="screen overlay">
        <div class="panel modal col" style="gap:14px;align-items:center">
          ${this.scoreHTML(m)}
          <div class="h1" style="color:#fff">Calci di rigore!</div>
          <div class="muted" style="text-align:center">Quando tiri: ↑/↓ per scegliere l'angolo e SPAZIO per calciare.<br>Quando difendi: ↑/↓ per scegliere dove si tuffa il portiere.</div>
          <button class="btn big orange" data-a="startPens">Via!</button>
        </div>
      </div>`);
  },

  fullTime(res, m, info) {
    const d = Save.data;
    const userIdx = m.userSide ? m.userSide.idx : 0;
    const ug = userIdx === 0 ? res.hg : res.ag, og = userIdx === 0 ? res.ag : res.hg;
    let outcome = ug > og ? 'VITTORIA!' : ug < og ? 'SCONFITTA' : 'PAREGGIO';
    if (res.pens) {
      const up = userIdx === 0 ? res.pens.h : res.pens.a, op = userIdx === 0 ? res.pens.a : res.pens.h;
      outcome = up > op ? 'VITTORIA AI RIGORI!' : 'SCONFITTA AI RIGORI';
    }
    this.set(`
      <div class="screen overlay">
        <div class="panel modal col" style="gap:14px;width:760px">
          <div class="h1" style="color:#fff;text-align:center">${outcome}</div>
          ${this.scoreHTML(m)}
          ${res.pens ? `<div style="text-align:center">Rigori: <b>${res.pens.h} - ${res.pens.a}</b></div>` : ''}
          ${this.scorersHTML(m)}
          ${this.statsHTML(m)}
          ${info.points ? `<div class="panel soft" style="text-align:center">Punti allenamento guadagnati: <b style="color:#219a55;font-size:22px">+${info.points}</b><br><span class="muted">Usali in "Squadra" per migliorare le abilità dei tuoi giocatori.</span></div>` : ''}
          <div class="row"><div class="spacer"></div><button class="btn big" data-a="${info.friendly ? 'menu' : 'hub'}">Continua</button></div>
        </div>
      </div>`);
  },

  eliminated() {
    const T = Save.data.tournament;
    this.set(`
      <div class="screen">
        <div class="row" style="margin-bottom:12px"><h1 class="h1" style="margin:0">Eliminati!</h1><div class="spacer"></div><button class="btn small white" data-a="menu">Menu</button></div>
        <div class="panel col" style="gap:14px;align-items:center">
          <div class="h2">La tua squadra è fuori dal torneo. Peccato!</div>
          <div class="muted">Puoi simulare il resto del torneo e vedere chi vince.</div>
          ${T.phase !== 'groups' ? this.bracketHTML(T) : ''}
          <div class="row"><button class="btn orange" data-a="simRest">Simula fino alla fine</button><button class="btn" data-a="newTournament">Nuovo torneo</button></div>
        </div>
      </div>`);
  },

  tournamentEnd() {
    const T = Save.data.tournament;
    const won = T.champion === 'user';
    const champ = Tournament.team(T, T.champion);
    this.set(`
      <div class="screen pitch-bg" style="align-items:center;justify-content:center;gap:18px">
        <div class="trophy">🏆</div>
        <h1 class="title-big" style="font-size:72px;text-align:center">${won ? 'CAMPIONI!' : 'TORNEO FINITO'}</h1>
        <div class="panel col" style="align-items:center;gap:10px">
          <div class="row">${this.avatar(champ.kit, champ.roster[2].look, 70)}<div><div class="muted">Vince il torneo</div><div class="h2" style="margin:0;font-size:28px">${this.esc(champ.name)}</div></div></div>
          ${this.bracketHTML(T)}
        </div>
        <div class="row"><button class="btn white" data-a="menu">Menu</button><button class="btn big orange" data-a="newTournament">Nuovo torneo</button></div>
      </div>`);
  },

  // ======================= AZIONI =======================
  actions: {
    menu() { this.menu(); },
    hub() { this.hub(); },
    settings() { this.settings(); },
    controls() { this.controls(); },
    fullscreen() { App.toggleFullscreen(); },
    setOpt(v) {
      const [k, val] = v.split(':');
      const s = Save.data.settings;
      if (k === 'quarterMin') s.quarterMin = +val;
      if (k === 'difficulty') s.difficulty = val;
      if (k === 'muted') { s.muted = val === 'true'; SFX.setMuted(s.muted); }
      Save.write(); this.settings();
    },
    resetAll() {
      if (!confirm('Cancellare squadra e torneo salvati?')) return;
      Save.data.team = null; Save.data.tournament = null; Save.write(); this.menu();
    },
    newTournament() {
      const d = Save.data;
      if (d.tournament && d.tournament.phase !== 'done' && !d.tournament.userOut && !confirm('C\'è già un torneo in corso. Ricominciare da capo?')) return;
      d.tournament = null;
      if (!d.team) d.team = makeUserTeam();
      Save.write();
      this.editTeam('startTournament');
    },
    editTeam() { this.editTeam('menu'); },
    editTeamHub() { this.editTeam('hub'); },
    friendly() {
      const d = Save.data;
      if (!d.team) { d.team = makeUserTeam(); Save.write(); }
      const opp = makeCpuTeam(pick(CPU_TEAMS), rnd(0.9, 1.1), d.settings.difficulty, d.team.kit);
      this.prematch(opp);
    },
    selPlayer(v, el, e) {
      if (e.target.closest('input,select,[data-a="pLook"]')) return;
      this.editSel = v; this.editTeam();
    },
    pLook(v) {
      const p = Save.data.team.roster.find((x) => x.id === v);
      p.look = (p.look % LOOKS.length) + 1; this.editSel = v; Save.write(); this.editTeam();
    },
    kit(v) { Save.data.team.kit = v; Save.write(); this.editTeam(); },
    statPlus(k) {
      const t = Save.data.team, p = t.roster.find((x) => x.id === this.editSel);
      const inT = !!(Save.data.tournament && Save.data.tournament.phase !== 'done');
      const pool = CREATION_POINTS + (p.trained || 0) - spentPoints(p);
      if (p.stats[k] >= (inT ? STAT_MAX : STAT_MAX_CREATION)) return;
      if (pool > 0) p.stats[k]++;
      else if (inT && t.trainingPoints > 0) { t.trainingPoints--; p.trained = (p.trained || 0) + 1; p.stats[k]++; }
      Save.write(); this.editTeam();
    },
    statMinus(k) {
      const p = Save.data.team.roster.find((x) => x.id === this.editSel);
      if (p.stats[k] > STAT_BASE) p.stats[k]--;
      Save.write(); this.editTeam();
    },
    autoStats() {
      const p = Save.data.team.roster.find((x) => x.id === this.editSel);
      const pool = CREATION_POINTS + (p.trained || 0) - spentPoints(p);
      distributePoints(p.stats, p.role, pool, STAT_MAX_CREATION);
      Save.write(); this.editTeam();
    },
    resetStats() {
      const p = Save.data.team.roster.find((x) => x.id === this.editSel);
      p.stats = baseStats(); p.trained = 0;
      Save.write(); this.editTeam();
    },
    randomRoster() {
      if (!confirm('Generare un nuovo roster casuale? I giocatori attuali verranno sostituiti.')) return;
      const t = Save.data.team;
      t.roster = makeRoster(); autoLineup(t); this.editSel = null; Save.write(); this.editTeam();
    },
    lineupFromEdit() { this.lineupScreen('edit'); },
    lineupDone() { if (this.lineupBack === 'edit') this.editTeam(); else this.hub(); },
    saveTeam() {
      const d = Save.data, t = d.team;
      const nums = t.roster.map((p) => p.number);
      if (new Set(nums).size !== nums.length) { this.toast('Ci sono numeri di maglia doppi!'); return; }
      const lineupPlayers = t.lineup.map((id) => t.roster.find((p) => p.id === id));
      if (lineupPlayers[0].role !== 'POR') this.toast('Attenzione: in porta non c\'è un portiere');
      Save.write();
      if (this.editAfter === 'startTournament') {
        d.tournament = Tournament.create(t, d.settings.difficulty);
        t.trainingPoints = 0;
        for (const p of t.roster) { p.goals = 0; }
        Save.write();
        this.editAfter = 'hub';
        this.hub();
      } else if (this.editAfter === 'hub') this.hub();
      else this.menu();
    },
    slot(v) { this.lineupClick('slot', v); },
    lplayer(v) { this.lineupClick('player', v); },
    formation(v) { const t = Save.data.team; t.formation = v; Save.write(); this.refreshLineup(); },
    autoLineup() { autoLineup(Save.data.team); Save.write(); this.lineupSel = null; this.refreshLineup(); },
    prematch() { this.prematch(); },
    kickoff() { App.startMatch(this.pending); },
    resume() { App.resume(); },
    quitMatch() {
      if (!confirm('Abbandonare la partita? Verrà persa a tavolino 0-3.')) return;
      App.forfeit();
    },
    nextQuarter() { App.nextQuarter(); },
    startPens() { App.startPens(); },
    simRest() { Tournament.simulateRest(Save.data.tournament); Save.write(); this.tournamentEnd(); },
  },

  changes: {
    tName(v, el) { const t = Save.data.team; t.name = el.value.trim() || 'U13'; Save.write(); },
    tAbbr(v, el) { const t = Save.data.team; t.abbr = (el.value.trim() || 'U13').toUpperCase().slice(0, 3); el.value = t.abbr; Save.write(); },
    pName(v, el) { const p = Save.data.team.roster.find((x) => x.id === v); p.name = el.value.trim() || p.name; Save.write(); },
    pNum(v, el) { const p = Save.data.team.roster.find((x) => x.id === v); const n = parseInt(el.value, 10); if (n >= 1 && n <= 99) p.number = n; el.value = p.number; Save.write(); },
    pRole(v, el) { const p = Save.data.team.roster.find((x) => x.id === v); p.role = el.value; Save.write(); this.editSel = v; this.editTeam(); },
  },
};
