// Torneo: 2 gironi da 4 squadre (andata unica), semifinali incrociate e finale

const Tournament = {
  create(userTeam, difficulty) {
    const defs = shuffle([...CPU_TEAMS]).slice(0, 7);
    const levels = shuffle([0.82, 0.88, 0.94, 1.0, 1.06, 1.12, 1.2]);
    const cpu = defs.map((d, i) => makeCpuTeam(d, levels[i], difficulty, userTeam.kit));
    const ids = shuffle(cpu.map((t) => t.id));
    const groups = { A: ['user', ids[0], ids[1], ids[2]], B: [ids[3], ids[4], ids[5], ids[6]] };
    shuffle(groups.A);
    const fixtures = [];
    // calendario girone all'italiana a 4 squadre: 3 giornate
    const pairs = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
    for (const g of ['A', 'B']) {
      pairs.forEach((round, r) => {
        for (const [a, b] of round) {
          fixtures.push({ id: uid('f'), stage: g, round: r + 1, home: groups[g][a], away: groups[g][b], played: false, hg: 0, ag: 0 });
        }
      });
    }
    return {
      teams: cpu,
      difficulty,
      groups,
      fixtures,
      phase: 'groups', // groups | semis | final | done
      round: 1,
      champion: null,
      userOut: false,
      log: [],
    };
  },

  team(T, id) {
    if (id === 'user') return Save.data.team;
    return T.teams.find((t) => t.id === id);
  },

  standings(T, g) {
    const rows = T.groups[g].map((id) => ({ id, pg: 0, v: 0, n: 0, p: 0, gf: 0, gs: 0, pt: 0 }));
    const by = Object.fromEntries(rows.map((r) => [r.id, r]));
    for (const f of T.fixtures) {
      if (f.stage !== g || !f.played) continue;
      const h = by[f.home], a = by[f.away];
      h.pg++; a.pg++; h.gf += f.hg; h.gs += f.ag; a.gf += f.ag; a.gs += f.hg;
      if (f.hg > f.ag) { h.v++; a.p++; h.pt += 3; }
      else if (f.hg < f.ag) { a.v++; h.p++; a.pt += 3; }
      else { h.n++; a.n++; h.pt++; a.pt++; }
    }
    rows.sort((x, y) => y.pt - x.pt || (y.gf - y.gs) - (x.gf - x.gs) || y.gf - x.gf || this.h2h(T, g, x.id, y.id));
    return rows;
  },

  h2h(T, g, a, b) {
    const f = T.fixtures.find((f) => f.stage === g && f.played && ((f.home === a && f.away === b) || (f.home === b && f.away === a)));
    if (!f) return 0;
    const ga = f.home === a ? f.hg : f.ag, gb = f.home === a ? f.ag : f.hg;
    return gb - ga;
  },

  // prossima partita dell'utente nella fase corrente (o null)
  nextUserFixture(T) {
    return T.fixtures.find((f) => !f.played && (f.home === 'user' || f.away === 'user') && this.inCurrentRound(T, f)) || null;
  },

  inCurrentRound(T, f) {
    if (T.phase === 'groups') return (f.stage === 'A' || f.stage === 'B') && f.round === T.round;
    if (T.phase === 'semis') return f.stage === 'SF';
    if (T.phase === 'final') return f.stage === 'F';
    return false;
  },

  stageName(f) {
    if (f.stage === 'A' || f.stage === 'B') return `Girone ${f.stage} · Giornata ${f.round}`;
    if (f.stage === 'SF') return 'Semifinale';
    return 'Finale';
  },

  // simulazione rapida per le partite tra squadre del computer
  simulate(T, f) {
    const h = this.team(T, f.home), a = this.team(T, f.away);
    const sh = teamStrength(h), sa = teamStrength(a);
    const lh = clamp(1.7 * Math.pow(sh / sa, 2.2), 0.25, 4.5);
    const la = clamp(1.7 * Math.pow(sa / sh, 2.2), 0.25, 4.5);
    f.hg = poisson(lh); f.ag = poisson(la);
    if (f.stage === 'SF' || f.stage === 'F') {
      if (f.hg === f.ag) {
        // rigori
        const ph = sh / (sh + sa);
        let a1 = 0, a2 = 0;
        for (let i = 0; i < 5; i++) { if (Math.random() < 0.6 + (ph - 0.5) * 0.4) a1++; if (Math.random() < 0.6 - (ph - 0.5) * 0.4) a2++; }
        while (a1 === a2) { if (Math.random() < 0.7) a1++; if (Math.random() < 0.7) a2++; }
        f.pens = { h: a1, a: a2 };
      }
    }
    f.played = true;
  },

  winner(f) {
    if (f.hg !== f.ag) return f.hg > f.ag ? f.home : f.away;
    if (f.pens) return f.pens.h > f.pens.a ? f.home : f.away;
    return null;
  },

  // registra il risultato della partita dell'utente e fa avanzare il torneo
  recordUserResult(T, f, hg, ag, pens) {
    f.hg = hg; f.ag = ag; f.played = true;
    if (pens) f.pens = pens;
    this.finishRound(T);
  },

  finishRound(T) {
    // simula tutte le altre partite del turno corrente
    for (const f of T.fixtures) {
      if (!f.played && this.inCurrentRound(T, f)) this.simulate(T, f);
    }
    this.advance(T);
  },

  advance(T) {
    if (T.phase === 'groups') {
      if (T.round < 3) { T.round++; return; }
      const A = this.standings(T, 'A'), B = this.standings(T, 'B');
      T.qualified = { A: [A[0].id, A[1].id], B: [B[0].id, B[1].id] };
      T.fixtures.push({ id: uid('f'), stage: 'SF', round: 1, home: A[0].id, away: B[1].id, played: false, hg: 0, ag: 0 });
      T.fixtures.push({ id: uid('f'), stage: 'SF', round: 1, home: B[0].id, away: A[1].id, played: false, hg: 0, ag: 0 });
      T.phase = 'semis';
      if (![A[0].id, A[1].id].includes('user') && ![B[0].id, B[1].id].includes('user')) T.userOut = true;
      return;
    }
    if (T.phase === 'semis') {
      const sf = T.fixtures.filter((f) => f.stage === 'SF');
      const w = sf.map((f) => this.winner(f));
      T.fixtures.push({ id: uid('f'), stage: 'F', round: 1, home: w[0], away: w[1], played: false, hg: 0, ag: 0 });
      T.phase = 'final';
      if (!w.includes('user')) T.userOut = true;
      return;
    }
    if (T.phase === 'final') {
      const f = T.fixtures.find((f) => f.stage === 'F');
      T.champion = this.winner(f);
      T.phase = 'done';
    }
  },

  // se l'utente è eliminato, simula fino alla fine
  simulateRest(T) {
    let guard = 0;
    while (T.phase !== 'done' && guard++ < 10) this.finishRound(T);
  },
};

function poisson(l) {
  const L = Math.exp(-l);
  let k = 0, p = 1;
  do { k++; p *= Math.random(); } while (p > L);
  return k - 1;
}
