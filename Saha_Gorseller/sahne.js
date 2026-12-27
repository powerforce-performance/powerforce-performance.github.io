/* Saha çalışması sahne çizici v78 – tepeden (kuşbakışı), dikey oynatıcı · SAHA DİZAYN · Dr. İsmail Çiçek · @powerforce_athletic
   Sahne: {W,H,p,z,st,n,pl,ev,b0,T,nm,code,steps,eq}
   draw(ctx, sc, t, {arrows, header, portrait, step, rep}) · thumb(sc,w,h) · player(el, sc) */
(function (G) {
  const TEAM = { R: ['#d7263d', '#8c1424', '#fff'], B: ['#1b65c9', '#0e3c82', '#fff'], Y: ['#f5c800', '#9a7a00', '#1e1e1e'], W: ['#f5f5f5', '#8a8a8a', '#1e1e1e'],
    G: ['#ff8214', '#a84f05', '#1e1e1e'], K: ['#2a2a30', '#0a0a0c', '#fff'], P: ['#8c46be', '#5a2882', '#fff'], N: ['#3cc878', '#1e8246', '#1e1e1e'] };
  const CONE = { o: ['#ff7a1a', '#c44f00'], y: ['#ffd21e', '#b38f00'], b: ['#2f86ee', '#1452a8'], r: ['#e0313b', '#951820'], w: ['#f5f5f5', '#a0a0a0'] };
  const AC = { pass: '#ffe14d', shot: '#ff4b3e', move: '#ffffff', dribble: '#ffffff', sprint: '#ffa030' };
  const SPEED = 1, HOLD = 1.6, REPS = 2;
  const ease = t => { if (t <= 0) return 0; if (t >= 1) return 1; const r = 0.22, v = 1 / (1 - r); return t < r ? v * t * t / (2 * r) : t > 1 - r ? 1 - v * (1 - t) * (1 - t) / (2 * r) : v * (t - r / 2) };   // kısa kalkış – sabit hız – kısa duruş
  // durmadan devam: arka arkaya gelen koşular arasında yavaşlama yok
  const ease2 = (t, j0, j1) => { if (t <= 0) return 0; if (t >= 1) return 1; const r0 = j0 ? 0 : .22, r1 = j1 ? 0 : .22, v = 1 / (1 - (r0 + r1) / 2); return t < r0 ? v * t * t / (2 * r0) : t > 1 - r1 ? 1 - v * (1 - t) * (1 - t) / (2 * r1) : v * (t - r0 / 2) };
  const TRAIL = { R: '#ff8f9c', B: '#38d3e6', Y: '#ffe680', W: '#ffffff', G: '#ffb978', K: '#c9ccd6', P: '#d3a6f0', N: '#9af0bd' };
  const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  const rgb = c => Array.isArray(c) ? `rgb(${c[0]},${c[1]},${c[2]})` : c;
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a / 255})`;

  function prep(sc) {
    if (sc._p) return sc;
    const P = {}; sc.pl.forEach(p => P[p[0]] = { team: p[1], pos: [p[2], p[3]], lab: p[4] || null });
    const mv = {}; Object.keys(P).forEach(k => mv[k] = []);
    const ev = sc.ev.map(e => ({ k: e[0], t0: e[1], t1: e[2], a: e[3], b: e[4], o: e[5] || {} })).sort((x, y) => x.t0 - y.t0 || x.t1 - y.t1);
    if (sc.v === 2 && !sc.noflow) flowify(sc, ev, P);
    ev.forEach(e => { if (e.k === 'move' || e.k === 'dribble') mv[e.a] && mv[e.a].push(e) });
    Object.keys(mv).forEach(k => { let cur = P[k].pos; mv[k].forEach(e => { e.frm = cur; if (e.o.path) { e.pts = smooth([cur].concat(e.o.path, [e.b])); e.cum = cumLen(e.pts) } cur = e.b });
      for (let i = 1; i < mv[k].length; i++) { const p = mv[k][i - 1], q = mv[k][i]; if (q.t0 - p.t1 < .3 && !q.o._sh && !p.o._sh) { p.t1 = q.t0; p.j1 = q.j0 = 1 } } });
    // v67: her oyuncunun sabit bir numarası olur (takip edilebilsin); kısa etiketi varsa o yazılır
    const cnt = {}; Object.keys(P).forEach(k => { const q = P[k], L = q.lab == null ? '' : String(q.lab);
      if (L && L.length <= 2) { q.num = L; q.lab = null } else if (q.team === 'K') { q.num = 'K' } });
    Object.keys(P).forEach(k => { const q = P[k]; if (q.num) return; const c = q.team === 'G' ? 'G' : q.team; const used = new Set(Object.values(P).filter(z => z.team === q.team).map(z => z.num));
      let n = cnt[c] || 1; while (used.has(String(n))) n++; q.num = String(n); cnt[c] = n + 1 });
    sc._P = P; sc._mv = mv; sc._ev = ev; sc._p = 1; sc._hd = {}; sc._ids = null; sc._ix = {}; Object.keys(P).forEach((id, i) => sc._ix[id] = i); sc._dv = sc._sg = sc._ss = null;
    const pp = (pid, t) => ppos(sc, pid, t);
    sc._bev = ev.filter(e => e.k === 'pass' || e.k === 'shot' || (e.k === 'dribble' && (!sc.v || e.o.bid)));
    sc._bev.forEach(e => { e.bid = e.o.bid || 'b'; if (e.k !== 'dribble') { e.pa = typeof e.a === 'string' ? pp(e.a, e.t0) : e.a; e.pb = typeof e.b === 'string' ? pp(e.b, e.t1) : e.b } });
    lanes(sc);
    sc._b0 = Array.isArray(sc.b0) ? sc.b0 : (sc.b0 != null ? [['b', sc.b0]] : []);
    const ids = new Set(sc._b0.map(x => x[0])); sc._bev.forEach(e => ids.add(e.bid)); sc._bids = [...ids];
    const nar = narrate(sc); if (nar) { sc.steps0 = sc.steps; sc.steps = nar } else (sc.steps || []).forEach(x => { x[1] = String(x[1]).replace(/^\d+[.)]\s+/, '') });
    // her adımın olayı (oku vurgulamak için)
    sc._stepEv = (sc.steps || []).map(s => ev.find(e => Math.abs(e.t0 - s[0]) < 0.011 && e.o.show !== false && (e.k !== 'move' || sc.steps.length)) || null);
    return sc;
  }

  // v39 akış: ölü zamanı sıkıştır, pas veren oyuncu pasından sonra hareket etsin, alıcı topa doğru gelsin (top ve oyuncu durmaz)
  function flowify(sc, ev, P) {
    const isPl = x => typeof x === 'string' && P[x];
    const st = id => (P[id] || {}).team;
    // 1) ölü zamanı sıkıştır
    const iv = ev.map(e => [e.t0, e.t1]).sort((a, b) => a[0] - b[0]);
    const gaps = []; let end = iv.length ? iv[0][1] : 0;
    for (const [a, b] of iv) { if (a > end + 0.14) gaps.push([end, a]); end = Math.max(end, b) }
    if (gaps.length) {
      const shiftAt = t => { let sh = 0; for (const [g0, g1] of gaps) { if (t >= g1) sh += (g1 - g0) - 0.1; else if (t > g0) sh += Math.max(0, (t - g0) - 0.1) } return sh };
      ev.forEach(e => { const s0 = shiftAt(e.t0); e.t0 -= s0; e.t1 -= s0 });
      (sc.steps || []).forEach(x => { x[0] = Math.max(0, x[0] - shiftAt(x[0])) });
      const tot = shiftAt(sc.T); sc.T = Math.max(1, sc.T - tot); if (sc.cyc) sc.cyc = Math.max(0.5, sc.cyc - shiftAt(sc.cyc));
    }
    // yardımcı: oyuncunun hareket aralıkları
    const busy = id => ev.filter(e => (e.k === 'move' || e.k === 'dribble') && e.a === id).map(e => [e.t0, e.t1]);
    const free = (id, a, b) => busy(id).every(([x, y]) => y <= a || x >= b);
    const posAt = (id, t) => { let cur = P[id].pos; ev.filter(e => (e.k === 'move' || e.k === 'dribble') && e.a === id && e.t1 <= t).sort((x, y) => x.t1 - y.t1).forEach(e => cur = e.b); return cur };
    const add = [];
    ev.filter(e => e.k === 'pass').forEach(e => {
      // 2) alıcı topa doğru gelir (pas sırasında)
      if (isPl(e.b) && isPl(e.a) && st(e.b) !== 'G' && st(e.b) !== 'N' && e.t1 - e.t0 > 0.45 && free(e.b, e.t0 + 0.1, e.t1 + 0.05)) {
        const pb = posAt(e.b, e.t0), pa = posAt(e.a, e.t0), dx = pa[0] - pb[0], dy = pa[1] - pb[1], d = Math.hypot(dx, dy) || 1, k = Math.min(1.1, d * 0.12);
        add.push({ k: 'move', t0: e.t0 + 0.1, t1: e.t1, a: e.b, b: [pb[0] + dx / d * k, pb[1] + dy / d * k], o: { show: false } });
      }
      // 3) pas veren pasından sonra ileri hareket eder (pas ver – koş)
      if (isPl(e.a) && st(e.a) !== 'G' && st(e.a) !== 'N') {
        const nxt = ev.filter(x => x !== e && x.t0 >= e.t0 + 0.01 && (x.a === e.a) && x.k !== 'pass' || (x.k === 'pass' && x.a === e.a && x.t0 > e.t0)).map(x => x.t0);
        const tn = nxt.length ? Math.min(...nxt) : sc.T;
        const t0 = e.t0 + 0.25, t1 = Math.min(e.t0 + 1.2, tn - 0.05);
        if (t1 - t0 > 0.35 && free(e.a, t0, t1) && add.every(m => m.a !== e.a || m.t1 <= t0 || m.t0 >= t1)) {
          const pa = posAt(e.a, e.t0), tg = typeof e.b === 'string' && P[e.b] ? posAt(e.b, e.t1) : e.b;
          if (tg) { const dx = tg[0] - pa[0], dy = tg[1] - pa[1], d = Math.hypot(dx, dy) || 1, k = Math.min(2.2, d * 0.18);
            add.push({ k: 'move', t0, t1, a: e.a, b: [pa[0] + dx / d * k, pa[1] + dy / d * k], o: { show: false } }) }
        }
      }
    });
    // eklenen hareketler mevcut aralıklarla çakışmasın
    add.forEach(m => { if (free(m.a, m.t0, m.t1)) ev.push(m) });
    ev.sort((x, y) => x.t0 - y.t0 || x.t1 - y.t1);
  }
  // v50: oyuncular birbirinin içinden geçmesin – her karede yumuşak ayırma (en az 1,0 m)
  function lanes(sc) {
    const ids = Object.keys(sc._P), tm = i => sc._P[i].team, D = []; sc._ids = ids;
    const need = Math.min(2.3, Math.max(1.35, .031 * Math.max(sc.W, sc.H)));
    for (let r = 0; r < 3; r++) { let add = 0;
      sc._bev.forEach(e => { if (e.k !== 'pass' || e.o.loft || !sc._P[e.a] || !/[RBWPN]/.test(tm(e.a))) return;
        const a = ppos(sc, e.a, e.t0), b = typeof e.b === 'string' && sc._P[e.b] ? ppos(sc, e.b, e.t1) : e.b, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 3) return;
        const Q = []; for (let k = 2; k < 29; k += 2) { const u = k / 30, t = e.t0 + (e.t1 - e.t0) * u; const M = {}; ids.forEach(i => M[i] = ppos(sc, i, t)); Q.push([u, t, M]) }
        ids.forEach(id => { if (id === e.a || id === e.b || tm(id) === tm(e.a) || !/[RBWPN]/.test(tm(id))) return;
          let m = 9, tc = 0, c = 0; for (const [u, t, M] of Q) { const p = M[id], al = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L; if (al < 1 || al > L - 1) continue; const d = Math.hypot(p[0] - a[0] - dx * u, p[1] - a[1] - dy * u); if (d < m) { m = d; tc = t; c = ((p[0] - a[0]) * -dy + (p[1] - a[1]) * dx) / L } }
          if (m >= need - .05) return; let sg = c >= 0 ? 1 : -1, am = need - Math.abs(c); if (am <= .05) return;
          const p = Q.find(x => x[1] === tc)[2][id], fx = p[0] - dy / L * sg * am, fy = p[1] + dx / L * sg * am; if (fx < .5 || fy < .5 || fx > sc.W - .5 || fy > sc.H - .5) { sg = -sg; am = need + Math.abs(c) }
          D.push({ p: id, tc, n: [-dy / L * sg * am, dx / L * sg * am] }); add++ }) });
      sc._dv = D; sc._sg = sc._ss = null; if (!add) break }
    sc._bev.forEach(e => { if (e.k !== 'dribble') { e.pa = typeof e.a === 'string' ? ppos(sc, e.a, e.t0) : e.a; e.pb = typeof e.b === 'string' ? ppos(sc, e.b, e.t1) : e.b } });
  }
  function sepAt(sc, k) {
    const G = sc._sg || (sc._sg = new Map()); let D = G.get(k); if (D) return D;
    const t = k * .1, ids = sc._ids || (sc._ids = Object.keys(sc._P)), r = ids.map(id => ppos0(sc, id, t)), q = r.map(p => [p[0], p[1]]);
    if (sc._dv) for (const v of sc._dv) { const d = Math.abs(t - v.tc); if (d < .8) { const w = Math.cos(d / .8 * Math.PI / 2) ** 2, i = sc._ix[v.p]; q[i][0] += v.n[0] * w; q[i][1] += v.n[1] * w } }
    const MIN = Math.min(1.9, Math.max(1.0, .029 * Math.max(sc.W, sc.H)));
    for (let it = 0; it < 4; it++) for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) {
      let dx = q[j][0] - q[i][0], dy = q[j][1] - q[i][1]; if (dx > MIN || dx < -MIN || dy > MIN || dy < -MIN) continue; let d = Math.hypot(dx, dy);
      if (d < MIN) { if (d < 1e-4) { dx = 0.7; dy = 0.7; d = 1 } const f = (MIN - d) / 2 / d; q[i][0] -= dx * f; q[i][1] -= dy * f; q[j][0] += dx * f; q[j][1] += dy * f } }
    D = q.map((p, i) => [p[0] - r[i][0], p[1] - r[i][1]]); G.set(k, D); return D;
  }
  const KW = [1, 2, 3, 2, 1];
  function sepS(sc, k) { const G = sc._ss || (sc._ss = new Map()); let D = G.get(k); if (D) return D; D = sc._ids ? sc._ids.map(() => [0, 0]) : null;
    for (let j = -2; j <= 2; j++) { const S = sepAt(sc, k + j); if (!D) D = S.map(() => [0, 0]); for (let i = 0; i < D.length; i++) { D[i][0] += S[i][0] * KW[j + 2] / 9; D[i][1] += S[i][1] * KW[j + 2] / 9 } } G.set(k, D); return D }
  function ppos(sc, pid, t) {
    const p = ppos0(sc, pid, t), i = sc._ix ? sc._ix[pid] : -1; if (!(i >= 0)) return p;
    const x = t * 10, k = Math.floor(x), f = x - k, A = sepS(sc, k)[i], B = sepS(sc, k + 1)[i]; return [p[0] + A[0] + (B[0] - A[0]) * f, p[1] + A[1] + (B[1] - A[1]) * f];
  }
  function ppos0(sc, pid, t) {
    let cur = sc._P[pid].pos;
    for (const e of sc._mv[pid]) {
      if (t >= e.t1) cur = e.b;
      else if (t >= e.t0) {
        const u = ease2((t - e.t0) / Math.max(1e-6, e.t1 - e.t0), e.j0, e.j1);
        if (e.pts) return atLen(e.pts, e.cum, u);
        if (e.o.via) { const a = e.frm, c = e.o.via, b = e.b; return [(1 - u) ** 2 * a[0] + 2 * u * (1 - u) * c[0] + u * u * b[0], (1 - u) ** 2 * a[1] + 2 * u * (1 - u) * c[1] + u * u * b[1]] }
        return lerp(e.frm, e.b, u);
      } else break;
    }
    return cur;
  }
  function smooth(P) {            // Catmull-Rom ile yumuşak yol
    if (P.length < 3) return P; const out = [];
    for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (let k = 0; k < 8; k++) { const t = k / 8, t2 = t * t, t3 = t2 * t;
        out.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                  0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]) } }
    out.push(P[P.length - 1]); return out }
  function cumLen(P) { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return c }
  function atLen(P, C, u) { const L = C[C.length - 1] * u; let i = 1; while (i < C.length - 1 && C[i] < L) i++; const s0 = C[i - 1], s1 = C[i], f = s1 > s0 ? (L - s0) / (s1 - s0) : 0; return lerp(P[i - 1], P[i], Math.max(0, Math.min(1, f))) }
  // top, oyuncunun önünde (bir sonraki pasın yönünde) durur; pas o noktadan çıkar, alıcının ayağında biter – hiç sıçramaz
  let OFF = 0.85;
  function ballSeq(sc, bid) {
    const C = sc._bs || (sc._bs = {}); if (C[bid]) return C[bid];
    const E = sc._bev.filter(e => e.bid === bid), z = sc._b0.find(x => x[0] === bid), S = [];
    const dir = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); return d < .05 ? null : [dx / d, dy / d] };
    const at = (h, t) => typeof h === 'string' ? ppos(sc, h, t) : h;
    let h = z ? z[1] : (E.length ? E[0].a : null), d = [1, 0];
    if (h == null) return C[bid] = null;
    const out = e => e.k === 'dribble' ? dir(at(e.a, e.t0), at(e.a, e.t1)) : dir(at(e.a, e.t0), e.pb);
    if (E.length) d = out(E[0]) || d;
    S.push({ t: -99, h, d, d0: d, turn: 0 });
    E.forEach((e, i) => { const nx = E[i + 1], cur = S[S.length - 1];
      const od = out(e) || cur.d, src = typeof e.a === 'string' ? e.a : cur.h;
      const hop = src !== cur.h && Math.hypot(at(src, e.t0)[0] - at(cur.h, e.t0)[0], at(src, e.t0)[1] - at(cur.h, e.t0)[1]) > .6;
      if (hop) S.push({ t: Math.max(cur.t, e.t0 - .6), h: src, d: od, d0: od, turn: 0, roll: cur.h, rd: cur.d, t1: e.t0 });
      if (e.k === 'dribble') { S.push({ t: e.t0, h: e.a, d: od, d0: od, turn: 0, drib: 1, t1: e.t1 }); return }
      const p0 = at(src, e.t0), a0 = typeof src === 'string' ? [p0[0] + od[0] * OFF, p0[1] + od[1] * OFF] : p0;
      const rc = typeof e.b === 'string', q = e.pb, b0 = rc ? [q[0] - od[0] * OFF * .9, q[1] - od[1] * OFF * .9] : q;
      S.push({ t: e.t0, fly: 1, a: a0, b: b0, t1: e.t1, loft: e.o.loft, k: e.k });
      const inD = rc ? [-od[0], -od[1]] : null, nd = nx && nx.k !== 'x' && (nx.a === e.b) ? out(nx) : inD;
      S.push({ t: e.t1, h: rc ? e.b : q, d: rc ? (nd || inD) : [0, 0], d0: inD || [0, 0], turn: nx ? Math.max(.12, Math.min(.35, nx.t0 - e.t1)) : .3 });
    });
    return C[bid] = S;
  }
  function bpos(sc, t, bid) {
    const S = ballSeq(sc, bid === undefined ? 'b' : bid); if (!S) return null;
    let k = S[0]; for (const x of S) { if (t >= x.t) k = x; else break }
    if (k.fly) { const u = Math.max(0, Math.min(1, (t - k.t) / Math.max(1e-6, k.t1 - k.t))), q = lerp(k.a, k.b, u), L = Math.hypot(k.b[0] - k.a[0], k.b[1] - k.a[1]); return [q[0], q[1], k.loft ? 4 * u * (1 - u) * .18 * L : 0] }
    const hp = typeof k.h === 'string' ? ppos(sc, k.h, t) : k.h; if (typeof k.h !== 'string') return [hp[0], hp[1], 0];
    let d = k.d;
    if (k.drib) { const p2 = ppos(sc, k.h, Math.min(t + .1, k.t1)), dx = p2[0] - hp[0], dy = p2[1] - hp[1], L = Math.hypot(dx, dy); if (L > .03 && t < k.t1 - .1) { d = [dx / L, dy / L]; k.ld = d } else d = k.ld || d }
    else if (k.turn && t < k.t + k.turn) { const u = ease((t - k.t) / k.turn), a0 = Math.atan2(k.d0[1], k.d0[0]); let da = Math.atan2(d[1], d[0]) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; d = [Math.cos(a0 + da * u), Math.sin(a0 + da * u)] }
    let q = [hp[0] + d[0] * OFF, hp[1] + d[1] * OFF];
    if (k.roll && t < k.t1) { const r = typeof k.roll === 'string' ? ppos(sc, k.roll, t) : k.roll, r2 = typeof k.roll === 'string' ? [r[0] + k.rd[0] * OFF, r[1] + k.rd[1] * OFF] : r; q = lerp(r2, q, ease((t - k.t) / Math.max(1e-6, k.t1 - k.t))) }
    return [q[0], q[1], 0];
  }

  // v67: adım yazısı doğrudan animasyondan üretilir – ekranda ne oluyorsa o yazar (numaralar oyuncuların üstündeki numaralar)
  const EK = n => { const m = String(n).match(/(\d)(0*)$/); if (!m) return "'ya"; const d = +m[1]; if (m[2] && d) return ({ 1: "'a", 2: "'ye", 3: "'a", 4: "'a", 5: "'ye" })[d] || "'a"; return ({ 0: "'a", 1: "'e", 2: "'ye", 3: "'e", 4: "'e", 5: "'e", 6: "'ya", 7: "'ye", 8: "'e", 9: "'a" })[d] };
  function narrate(sc) {
    const E = sc._bev; if (E.length < 2 || sc.own) return null;
    const P = sc._P, TN = { R: 'Kırmızı', B: 'Mavi', Y: 'Sarı', W: 'Beyaz', P: 'Mor', N: 'Yeşil' }, side = {};
    const T1 = sc._bids.map(b => { const L = E.filter(e => e.bid === b); return L.length ? { b, a: L[0].t0, z: L[L.length - 1].t1, L } : null }).filter(Boolean).sort((x, y) => x.a - y.a);
    const use = []; let end = -1, par = 0; T1.forEach(x => { if (x.a >= end - .4) { use.push(...x.L); end = x.z } else if (x.L.some(e => e.k === 'pass')) par++ }); if (use.length < 2) return null;
    const teams = new Set(); use.forEach(e => [e.a, e.b].forEach(i => { if (P[i]) teams.add(P[i].team) }));
    const fld = [...teams].filter(t => t !== 'K' && t !== 'G'), nums = Object.values(P).filter(q => q.team !== 'K' && q.team !== 'G').map(q => q.num), multi = fld.length > 1 || new Set(nums).size < nums.length;
    const nm = i => { const q = P[i]; if (!q) return ''; if (q.team === 'K') return 'Koç'; if (q.team === 'G') return 'Kaleci'; return (multi ? (TN[q.team] || '') + ' ' : '') + q.num };
    const dat = (i, a) => { const q = P[i]; return q.team === 'K' ? 'koça' : q.team === 'G' ? 'kaleciye' : (P[a] && P[a].team === q.team ? q.num : nm(i)) + (/^\d+$/.test(q.num) ? EK(q.num) : "'ye") };
    const run = (i, a, b) => (sc._mv[i] || []).some(e => e.k === 'move' && e.t0 < b && e.t1 > a && Math.hypot(e.b[0] - e.frm[0], e.b[1] - e.frm[1]) > 3);
    const labs = (sc.st || []).filter(a => a[0] === 'lab' && String(a[3]).length <= 3);
    const RB = i => P[i] && (P[i].team === 'R' || P[i].team === 'B'), ps = use.filter(e => e.k === 'pass' && RB(e.a) && RB(e.b)), oyun = /^(PRV|LSG|OKA|OOA|OBA|OGE|FAZ|TAK|OTS|RDO|BTS|POS|RTS)-/.test(sc.code), coop = !oyun && ps.filter(e => P[e.a].team !== P[e.b].team).length > .34 * ps.length;
    const S = [], HE = { A: "'ya", K: "'ya" };
    const near = (id, t) => { const q = ppos0(sc, id, t); let bs = null, bd = 6; labs.forEach(l => { const d = Math.hypot(l[1] - q[0], l[2] - q[1]); if (d < bd) { bd = d; bs = l[3] } }); return bs };
    const kos = (id, a, b) => { const m = (sc._mv[id] || []).find(e => e.k === 'move' && e.t0 < b && e.t1 > a && Math.hypot(e.b[0] - e.frm[0], e.b[1] - e.frm[1]) > 3); const nb = use.find(e => e.t0 > a + .2 && (e.a === id || e.b === id)); const l = m && (!nb || nb.t0 > m.t1 + .3) && near(id, nb ? Math.max(m.t1, nb.t0 - .4) : sc.T); return l && /^[A-Z]$/.test(l) ? ` ve ${l}${HE[l] || "'ye"} koşar` : ' ve koşar' };
    use.forEach((e, i) => { const nx = use[i + 1], same = nx && nx.bid === e.bid; let tx = '';
      if (!P[e.a]) return;
      if (e.k === 'pass' && e.a === e.b) { S.push([Math.max(0, e.t0 - .12), `${nm(e.a)} topu önüne açar.`]); return }
      if (e.k === 'dribble') { const d = Math.hypot(ppos0(sc, e.a, e.t1)[0] - ppos0(sc, e.a, e.t0)[0], ppos0(sc, e.a, e.t1)[1] - ppos0(sc, e.a, e.t0)[1]); if (d < 2.5 && i && use[i - 1].bid !== e.bid && !(same && nx.a === e.a)) return; tx = `${nm(e.a)} ${d < 2.5 ? 'topu kontrol eder' : 'topu sürer'}.` }
      else if (e.k === 'shot') tx = `${nm(e.a)} kaleye vurur.`;
      else { const pr = run(e.a, e.t0 - .1, e.t1 + .3);
        if (P[e.b]) { const opp = !coop && P[e.a].team !== P[e.b].team && RB(e.a) && RB(e.b);
          tx = opp ? `${nm(e.a)} pas verir, ${nm(e.b)} araya girip topu kapar.` : `${nm(e.a)}, ${run(e.b, e.t0, e.t1) ? 'koşan ' : ''}${dat(e.b, e.a)} ${e.o.loft ? 'havadan pas' : 'pas'} verir${pr ? kos(e.a, e.t0 - .1, e.t1 + .3) : ''}.` }
        else if (!(same && P[nx.a] && nx.a !== e.a) && (() => { let bd = 3.4; e.nr = null; Object.keys(P).forEach(id => { if (id === e.a) return; const q = ppos0(sc, id, e.t1), d = Math.hypot(q[0] - e.pb[0], q[1] - e.pb[1]); if (d < bd) { bd = d; e.nr = id } }); return e.nr })()) tx = `${nm(e.a)}, ${dat(e.nr, e.a)} pas verir.`;
        else tx = same && P[nx.a] && nx.a !== e.a ? `${nm(e.a)} boş alana oynar, ${nm(nx.a)} topa koşar.` : `${nm(e.a)} boş alana oynar.` }
      S.push([Math.max(0, e.t0 - .12), tx]);
      const t1 = nx ? nx.t0 : sc.T, M = Object.keys(P).filter(id => teams.has(P[id].team) && (sc._mv[id] || []).some(m => m.t0 >= e.t1 - .05 && m.t0 < t1 && Math.hypot(m.b[0] - m.frm[0], m.b[1] - m.frm[1]) > 2.5));
      if (!oyun && t1 - e.t1 > 1.1 && M.length > 1) { const go = M.map(id => { const bs = near(id, t1); return bs ? `${nm(id)} → ${bs}` : null }).filter(Boolean).slice(0, 4);
        if (nx && nx.bid !== e.bid && P[nx.a] && /[YKGN]/.test(P[nx.a].team) && !go.length) S.push([e.t1 + .15, 'Koşan oyuncu sıraya döner, sıradaki oyuncu başlar.']); else
        S.push([e.t1 + .15, 'Yer değişimi' + (go.length ? ': ' + go.join(', ') : ': oyuncular sıradaki yerine geçer') + (nx && nx.bid !== e.bid && P[nx.a] ? `. Sıradaki ${nm(nx.a)} başlar.` : '.')]) }
    });
    const t00 = S.length ? S[0][0] : 0, pre = (sc.steps || []).filter(x => x[0] < t00 - .6 && !(par || /grup|kare/i.test(x[1]))); S.unshift(...pre.map(x => [x[0], x[1].replace(/^\d+\.\s*/, '')])); if (par && S.length) S[0][1] += ' Diğer grup aynısını aynı anda yapar.'; S.par = par; return S;
  }

  function draw(ctx, sc, t, o) {
    prep(sc); o = o || {};
    const cw = ctx.canvas.width, ch = ctx.canvas.height;
    const live2 = o.arrows === 'faint';
    const hd = o.header === false ? 0 : Math.round(Math.min(ch * 0.07, cw * 0.11));
    const ft = o.footer ? Math.round(Math.min(ch * 0.16, cw * 0.26)) : 0;
    const W = sc.W, H = sc.H, rot = !!o.portrait && W >= H;
    const FW = rot ? H : W, FH = rot ? W : H;            // ekrandaki alan boyutları (m)
    const m = live2 ? Math.max(1.3, 0.035 * Math.max(W, H)) : Math.max(1.5, 0.07 * Math.max(W, H));
    const s = Math.min(cw / (FW + 2 * m), (ch - hd - ft) / (FH + 2 * m));
    const ox = (cw - FW * s) / 2, oy = hd + (ch - hd - ft - FH * s) / 2;
    const P = rot ? (x, y) => [ox + (H - y) * s, oy + (W - x) * s] : (x, y) => [ox + x * s, oy + (H - y) * s];
    const R = Math.min(cw, ch);
    const u0 = Math.max(R * (o.portrait ? 0.03 : 0.018), Math.min(s * 1.1, R * (o.portrait ? 0.048 : 0.034))) * (o.fig || 1);
    const u = live2 ? Math.max(R * .034, Math.min(s * 1.15, R * .062)) : u0;   // figür ölçeği (px)
    if (live2) { const of = Math.max(.7, u * .9 / s); if (Math.abs(of - (sc._of || 0)) > .02) { sc._of = of; sc._bs = null } OFF = of }
    const line = pts => { ctx.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]) }) };
    const arcPts = (cx, cy, r, a0, a1, n = 40) => { const a = []; for (let i = 0; i <= n; i++) { const t2 = a0 + (a1 - a0) * i / n; a.push([cx + r * Math.cos(t2), cy + r * Math.sin(t2)]) } return a };
    // çim (biçilmiş şeritler)
    ctx.fillStyle = '#5b7f35'; ctx.fillRect(0, 0, cw, ch);
    const sw = Math.max(1.5, Math.max(W, H) / 26) * s; ctx.fillStyle = '#648a3c';
    if (rot) { for (let y = oy - sw * 30, i = 0; y < ch; y += sw, i++) if (i % 2) ctx.fillRect(0, y, cw, sw) }
    else { for (let x = ox - sw * 30, i = 0; x < cw; x += sw, i++) if (i % 2) ctx.fillRect(x, 0, sw, ch) }
    // bölgeler
    (sc.z || []).forEach(z => { const [x0, y0, x1, y1, col, a, dash] = z; const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
      ctx.fillStyle = rgba(col, a); line(pts); ctx.fill(); if (dash) { ctx.save(); ctx.setLineDash([6, 5]); ctx.strokeStyle = rgb(col); ctx.lineWidth = 1.4; line(pts); ctx.stroke(); ctx.restore() } });
    // saha çizgileri
    if (sc.p !== 'open') {
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(1.6, s * 0.12);
      line([[0, 0], [W, 0], [W, H], [0, H], [0, 0]]); ctx.stroke(); ctx.lineWidth = Math.max(1.2, s * 0.1);
      const cy = H / 2;
      const pen = (x0, sg) => { [[16.5, 20.16], [5.5, 9.16]].forEach(([dx, hw]) => { line([[x0, cy - hw], [x0 + sg * dx, cy - hw], [x0 + sg * dx, cy + hw], [x0, cy + hw]]); ctx.stroke() });
        const a0 = Math.acos(5.5 / 9.15); line(sg > 0 ? arcPts(x0 + 11, cy, 9.15, -a0, a0) : arcPts(x0 - 11, cy, 9.15, Math.PI - a0, Math.PI + a0)); ctx.stroke();
        const q = P(x0 + sg * 11, cy); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(1.5, s * 0.15), 0, 7); ctx.fill() };
      if (sc.p === 'full') { pen(0, 1); pen(W, -1); line([[W / 2, 0], [W / 2, H]]); ctx.stroke(); line(arcPts(W / 2, cy, 9.15, 0, Math.PI * 2, 60)); ctx.stroke() }
      else if (sc.p === 'half') { pen(W, -1); line(arcPts(0, cy, 9.15, -Math.PI / 2, Math.PI / 2)); ctx.stroke() }
      else if (sc.p === 'halfL') { pen(0, 1); line(arcPts(W, cy, 9.15, Math.PI / 2, 3 * Math.PI / 2)); ctx.stroke() }
      else if (sc.p === 'third') pen(W, -1);
    }
    // zemin nesneleri (çizgi, merdiven, kale)
    const items = [];
    (sc.st || []).forEach(a => {
      const k = a[0];
      if (k === 'line') { const [, x0, y0, x1, y1, col, dash] = a; ctx.save(); if (dash) ctx.setLineDash([7, 6]); ctx.strokeStyle = rgb(col); ctx.lineWidth = 1.8; line([[x0, y0], [x1, y1]]); ctx.stroke(); ctx.restore() }
      else if (k === 'ladder') { const [, x, y, L, hz] = a; ctx.strokeStyle = '#ffd21e'; ctx.lineWidth = Math.max(1.4, u * 0.1); const w2 = 0.3;
        if (hz) { line([[x, y - w2], [x + L, y - w2]]); ctx.stroke(); line([[x, y + w2], [x + L, y + w2]]); ctx.stroke(); for (let i = 0; i <= L / 0.5; i++) { line([[x + i * .5, y - w2], [x + i * .5, y + w2]]); ctx.stroke() } }
        else { line([[x - w2, y], [x - w2, y + L]]); ctx.stroke(); line([[x + w2, y], [x + w2, y + L]]); ctx.stroke(); for (let i = 0; i <= L / 0.5; i++) { line([[x - w2, y + i * .5], [x + w2, y + i * .5]]); ctx.stroke() } } }
      else if (k === 'goal') { const [, x, y, face, gw, ori] = a; const big = gw > 3, dp = big ? 2 : 1.1, k2 = big ? 1 : Math.max(1, u / s * 1.6), hw = gw * k2 / 2, d2 = dp * (big ? 1 : k2 * 0.7);
        if (ori === 'h') {   // kale çizgisi yatay (alanın alt / üst çizgisi): ağzı x boyunca, ağ dışarı (−face·y)
          const net = [[x - hw, y], [x - hw, y - face * d2], [x + hw, y - face * d2], [x + hw, y]];
          ctx.fillStyle = 'rgba(255,255,255,0.18)'; line(net); ctx.closePath(); ctx.fill();
          ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1; for (let i = 1; i < 8; i++) { line([[x - hw + 2 * hw * i / 8, y], [x - hw + 2 * hw * i / 8, y - face * d2]]); ctx.stroke() } for (let i = 1; i < 4; i++) { line([[x - hw, y - face * d2 * i / 4], [x + hw, y - face * d2 * i / 4]]); ctx.stroke() } ctx.restore();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = big ? Math.max(2.5, u * .2) : Math.max(2, u * .16); line(net); ctx.stroke();
          ctx.lineWidth = big ? Math.max(4, u * .3) : Math.max(3, u * .24); line([[x - hw, y], [x + hw, y]]); ctx.stroke(); return }
        const net = [[x, y - hw], [x - face * d2, y - hw], [x - face * d2, y + hw], [x, y + hw]];
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; line(net); ctx.closePath(); ctx.fill();
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1; for (let i = 1; i < 8; i++) { line([[x, y - hw + 2 * hw * i / 8], [x - face * d2, y - hw + 2 * hw * i / 8]]); ctx.stroke() } for (let i = 1; i < 4; i++) { line([[x - face * d2 * i / 4, y - hw], [x - face * d2 * i / 4, y + hw]]); ctx.stroke() } ctx.restore();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = big ? Math.max(2.5, u * .2) : Math.max(2, u * .16); line(net); ctx.stroke();
        ctx.lineWidth = big ? Math.max(4, u * .3) : Math.max(3, u * .24); line([[x, y - hw], [x, y + hw]]); ctx.stroke() }
      else if (k === 'lab') { const q = P(a[1], a[2]), fs = Math.max(10, Math.round(u * .52)); ctx.font = `800 ${fs}px Inter,system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const w = Math.max(fs * 1.5, ctx.measureText(a[3]).width + fs * .7), h = fs * 1.45; ctx.fillStyle = 'rgba(18,24,34,0.62)'; rr(ctx, q[0] - w / 2, q[1] - h / 2, w, h, h / 2.2); ctx.fill();
        ctx.fillStyle = '#ffd98a'; ctx.fillText(a[3], q[0], q[1] + 1) }
      else items.push([P(a[1], a[2])[1], 0, a]);
    });
    // oklar (tüm akış soluk, şu anki adım parlak)
    const curEv = o.step != null && sc._stepEv ? sc._stepEv[o.step] : null;
    if (live2) { trails(ctx, sc, P, u, t) }
    else if (o.arrows !== false) {
      let n = 0; const placed = [];
      if (sc.v === 2) {               // v2: yalnızca o an olan hareketler (temiz akış); küçük resimde ilk tur
        const live = o.arrows === 'faint', be = sc._ev.filter(e => e.k === 'pass' || e.k === 'shot'), tl = Math.min(sc.cyc || 1e9, be.length > 7 && !live ? be[6].t0 : 1e9);
        sc._ev.forEach(e => {
          if (e.o.show === false && !(e.o.rot && live)) return;
          let al;
          if (live) { if (t < e.t0 - 0.35 || t > e.t1 + 0.45) return; al = t < e.t0 ? 0.45 : t <= e.t1 ? 1 : Math.max(0, 1 - (t - e.t1) / 0.45) }
          else { if (e.t0 >= tl) return; al = 0.95 }
          const hot = live && t >= e.t0 && t <= e.t1;
          if (e.k === 'pass' || e.k === 'shot') { n++; arrow(ctx, P, s, u, e.pa, e.pb, e.k, live ? null : n, null, false, placed, al, hot) }
          else if (e.frm && (e.frm[0] !== e.b[0] || e.frm[1] !== e.b[1])) arrow(ctx, P, s, u, e.frm, e.b, e.k, null, e.o.via, e.o.sprint, placed, al * 0.95, hot, e.pts);
        });
      } else
      sc._ev.forEach(e => {
        if (e.o.show === false) return;
        const hot = e === curEv, faint = o.arrows === 'faint' && !hot;
        if (e.k === 'pass' || e.k === 'shot') { n++; arrow(ctx, P, s, u, e.pa, e.pb, e.k, n, null, false, placed, faint ? 0.35 : 1, hot) }
        else if (e.frm && (e.frm[0] !== e.b[0] || e.frm[1] !== e.b[1])) arrow(ctx, P, s, u, e.frm, e.b, e.k, null, e.o.via, e.o.sprint, placed, faint ? 0.3 : 0.9, hot, e.pts);
      });
    }
    Object.keys(sc._P).forEach(pid => { const p = ppos(sc, pid, t), p2 = ppos(sc, pid, t + 0.12); const dx = p2[0] - p[0], dy = p2[1] - p[1];
      if (Math.hypot(dx, dy) > 0.02) sc._hd[pid] = Math.atan2(dy, dx); items.push([1e5 + P(p[0], p[1])[1], 1, pid, p]) });
    (sc._bids.length ? sc._bids : ['b']).forEach(bid => { const b = bpos(sc, t, bid); if (b) items.push([2e5, 2, b]) });
    items.sort((a, c) => a[0] - c[0] || a[1] - c[1]);
    items.forEach(it => {
      if (it[1] === 0) eqDraw(ctx, P, u, it[2]);
      else if (it[1] === 1) figure(ctx, P, u, sc._P[it[2]], it[3]);
      else { const [x, y, z] = it[2], g0 = P(x, y), r = Math.max(3, u * .3), gy = g0[1] - z * s * 0.55;
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(g0[0] + r * .3, g0[1] + r * .35, r * (z > .1 ? .8 : 1), r * .6, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#141414'; ctx.lineWidth = Math.max(1, r * .14); ctx.beginPath(); ctx.arc(g0[0], gy, r, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1e1e1e'; ctx.beginPath(); ctx.arc(g0[0], gy, r * .36, 0, 7); ctx.fill() }
    });
    // zemin yazıları
    ctx.font = `600 ${Math.max(10, Math.round(R * 0.026))}px Inter,system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const anyLab = Object.values(sc._P).some(q => q.lab);
    (sc.n || []).forEach(([x, y, tx]) => { if (tx.length > 26 || (anyLab && tx.trim().length <= 2)) return; const q = P(x, y), w = ctx.measureText(tx).width + 10, h2 = Math.max(16, R * .04); q[0] = Math.max(w / 2 + 30, Math.min(cw - w / 2 - 4, q[0])); ctx.fillStyle = 'rgba(18,24,34,0.88)'; rr(ctx, q[0] - w / 2, q[1] - h2 / 2, w, h2, 4); ctx.fill(); ctx.fillStyle = '#ffeb96'; ctx.fillText(tx, q[0], q[1]) });
    // ölçüler
    if (!sc.hd) { ctx.font = `700 ${Math.max(10, Math.round(R * 0.026))}px Inter,system-ui,sans-serif`;
      const dim = (tx, x, y) => { const w = ctx.measureText(tx).width + 10, h2 = Math.max(16, R * .042); ctx.fillStyle = 'rgba(18,24,34,0.9)'; rr(ctx, x - w / 2, y - h2 / 2, w, h2, 4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(tx, x, y) };
      const a = P(0, 0), b2 = P(W, H);
      const xl = Math.min(a[0], b2[0]), xr = Math.max(a[0], b2[0]), yt = Math.min(a[1], b2[1]), yb = Math.max(a[1], b2[1]);
      const hh = Math.max(16, R * .042), top0 = (o.header !== false ? hd : 0) + hh / 2 + 2;
      if (live2) { const tx = `${+W.toFixed(1)} x ${+H.toFixed(1)} m`; dim(tx, cw - ctx.measureText(tx).width / 2 - 12, (o.header !== false ? hd : 0) + hh / 2 + 6) } else {
      dim(`${+FW.toFixed(1)} m`, (xl + xr) / 2, Math.max(top0, yt - hh * 0.75));
      ctx.save(); ctx.translate(Math.max(hh / 2 + 2, xl - hh * 0.75), (yt + yb) / 2); ctx.rotate(-Math.PI / 2); dim(`${+FH.toFixed(1)} m`, 0, 0); ctx.restore() } }
    // başlık
    if (hd) { ctx.fillStyle = '#121a24'; ctx.fillRect(0, 0, cw, hd); const fs = Math.round(hd * 0.42); ctx.font = `800 ${fs}px Inter,system-ui,sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const cwid = ctx.measureText(sc.dn || sc.code).width + 16; ctx.fillStyle = '#f3a712'; rr(ctx, 10, hd * .17, cwid, hd * .66, 5); ctx.fill(); ctx.fillStyle = '#121a24'; ctx.fillText(sc.dn || sc.code, 18, hd / 2);
      ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.round(hd * 0.36)}px Inter,system-ui,sans-serif`; let nm = sc.nm || ''; const mx = cw - cwid - 32;
      while (nm.length > 8 && ctx.measureText(nm + '…').width > mx) nm = nm.slice(0, -1); ctx.fillText(nm === (sc.nm || '') ? nm : nm + '…', cwid + 20, hd / 2);
    }
    // alt yazı: şu anki adım + malzeme
    if (ft) { ctx.fillStyle = '#121a24'; ctx.fillRect(0, ch - ft, cw, ft); const pad = Math.round(cw * 0.04); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      const S = sc.steps || [], i = o.step, fs = Math.round(Math.min(ft * 0.2, cw * 0.042));
      ctx.font = `700 ${Math.round(fs * .8)}px Inter,system-ui,sans-serif`; ctx.fillStyle = '#f3a712';
      ctx.fillText(S.length ? (i != null && i >= 0 ? `HAMLE ${i + 1} / ${S.length}` : 'BAŞLANGIÇ DİZİLİŞİ') : 'AKIŞ', pad, ch - ft + pad * .6);
      ctx.font = `600 ${fs}px Inter,system-ui,sans-serif`; ctx.fillStyle = '#fff';
      const txt = S.length ? (i != null && i >= 0 ? S[i][1] : (sc.v === 2 ? !sc._bids.length ? 'Başlangıç: oyuncular yerinde.' : 'Başlangıç: oyuncular yerinde, top ' + (sc._b0.length > 1 ? sc._b0.length + ' grupta' : 'ilk oyuncuda') + '.' : 'Oyuncular yerini alır · ' + (S[0] ? S[0][1] : ''))) : 'Oyuncular okların gösterdiği yönde hareket eder.';
      wrap(ctx, txt.charAt(0).toUpperCase() + txt.slice(1), pad, ch - ft + pad * .6 + fs * 1.15, cw - 2 * pad, fs * 1.2, 2);
      if (sc.eq && !(o.step >= 0)) { ctx.font = `500 ${Math.round(fs * .72)}px Inter,system-ui,sans-serif`; ctx.fillStyle = '#9fb0c2';
        const eqs = Object.entries(sc.eq).map(([k, v]) => k === 'top' ? 'top' : v + ' ' + k).join(' · '); ctx.fillText('Malzeme: ' + eqs, pad, ch - pad * .6 - fs * .8) } }
  }

  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath() }
  function wrap(ctx, tx, x, y, mw, lh, maxL) { const w = tx.split(' '); let l = '', n = 0; for (let i = 0; i < w.length; i++) { const t2 = l ? l + ' ' + w[i] : w[i]; if (ctx.measureText(t2).width > mw && l) { ctx.fillText(n === maxL - 1 && i < w.length ? l + '…' : l, x, y + n * lh); n++; l = w[i]; if (n >= maxL) return } else l = t2 } if (l && n < maxL) ctx.fillText(l, x, y + n * lh) }

  // malzeme çizimleri (tepeden)
  function eqDraw(ctx, P, u, a) {
    const k = a[0], q = P(a[1], a[2]), gx = q[0], gy = q[1];
    if (k === 'cone') {           // huni: tepeden koni – geniş taban halkası + daralan gövde + uç
      const c = CONE[a[3]] || CONE.o, r = u * .34;
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(gx + r * .45, gy + r * .45, r * 1.05, r * .95, 0, 0, 7); ctx.fill();
      ctx.fillStyle = c[1]; ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.fill();
      ctx.fillStyle = c[0]; ctx.beginPath(); ctx.arc(gx - r * .08, gy - r * .08, r * .72, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(gx - r * .12, gy - r * .12, r * .22, 0, 7); ctx.fill();
    } else if (k === 'disc') {    // kapak: yassı daire, ortası delik
      const c = CONE[a[3]] || CONE.o, r = u * .3;
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(gx + r * .15, gy + r * .18, r, r * .9, 0, 0, 7); ctx.fill();
      ctx.fillStyle = c[0]; ctx.strokeStyle = c[1]; ctx.lineWidth = Math.max(1, r * .18); ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5b7f35'; ctx.beginPath(); ctx.arc(gx, gy, r * .32, 0, 7); ctx.fill();
    } else if (k === 'pole') {    // çubuk: dik direk, uzun gölge
      const c = CONE[a[3]] || CONE.y, r = u * .16;
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = r * 1.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + u * .9, gy + u * .5); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(gx, gy, r * 1.6, 0, 7); ctx.fill();
      ctx.fillStyle = c[0]; ctx.beginPath(); ctx.arc(gx, gy, r * 1.15, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(gx - r * .3, gy - r * .3, r * .35, 0, 7); ctx.fill();
    } else if (k === 'hoop') {    // koordinasyon halkası: içi boş renkli halka
      const c = CONE[a[3]] || CONE.r, r = u * .38;
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = Math.max(1.4, u * .1); ctx.beginPath(); ctx.arc(gx + 1.5, gy + 1.5, r, 0, 7); ctx.stroke();
      ctx.strokeStyle = c[0]; ctx.lineWidth = Math.max(1.4, u * .1); ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.stroke();
    } else if (k === 'pad') {     // denge pedi: mavi yarım küre
      const r = u * .34;
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(gx + r * .25, gy + r * .3, r, r * .9, 0, 0, 7); ctx.fill();
      const g = ctx.createRadialGradient(gx - r * .35, gy - r * .35, r * .1, gx, gy, r); g.addColorStop(0, '#7fb6ff'); g.addColorStop(1, '#1c5fbf');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.fill();
    } else if (k === 'mann') {    // manken
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(gx + u * .15, gy + u * .2, u * .55, u * .3, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#2346a8'; ctx.strokeStyle = '#0f2466'; ctx.lineWidth = 1.5; rr(ctx, gx - u * .5, gy - u * .2, u, u * .4, u * .18); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3a63d6'; ctx.beginPath(); ctx.arc(gx, gy, u * .2, 0, 7); ctx.fill();
    } else if (k === 'hurdle') {  // mini engel: çubuk + iki ayak
      const hz = a[3] === 'h', a2 = hz ? P(a[1] - .45, a[2]) : P(a[1], a[2] - .45), b2 = hz ? P(a[1] + .45, a[2]) : P(a[1], a[2] + .45);
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = u * .2; ctx.beginPath(); ctx.moveTo(a2[0] + 3, a2[1] + 3); ctx.lineTo(b2[0] + 3, b2[1] + 3); ctx.stroke();
      ctx.strokeStyle = '#ffd21e'; ctx.lineWidth = u * .18; ctx.beginPath(); ctx.moveTo(a2[0], a2[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke();
      ctx.fillStyle = '#c99a00'; [a2, b2].forEach(p => { ctx.beginPath(); ctx.arc(p[0], p[1], u * .15, 0, 7); ctx.fill() });
    }
  }
  // v67: oyuncu = numaralı disk
  function figure(ctx, P, u, Pl, p) {
    const c = TEAM[Pl.team] || TEAM.R, q = P(p[0], p[1]), gx = q[0], gy = q[1], r = u * .62;
    ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.beginPath(); ctx.arc(gx + r * .12, gy + r * .18, r * 1.04, 0, 7); ctx.fill();
    ctx.fillStyle = c[0]; ctx.strokeStyle = Pl.team === 'W' ? '#5a5a5a' : '#fff'; ctx.lineWidth = Math.max(1.3, r * .14); ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c[2]; ctx.font = `800 ${Math.round(r * (Pl.num.length > 1 ? 1.0 : 1.2))}px Inter,system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(Pl.num, gx, gy + r * .06);
    if (Pl.lab) { const fs = Math.round(u * .55); ctx.font = `700 ${fs}px Inter,system-ui,sans-serif`; const w = ctx.measureText(Pl.lab).width + fs * .8, h = fs * 1.4, ty = gy - r - h * .7;
      ctx.fillStyle = 'rgba(18,24,34,0.85)'; rr(ctx, gx - w / 2, ty - h / 2, w, h, h / 2.4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(Pl.lab, gx, ty + 1) }
  }
  // kuyruklu iz: oyuncunun ve topun nereden geldiği (ok yok, ekran sade)
  function comet(ctx, P, pts, w, col, al) {
    const q = pts.map(p => P(p[0], p[1])); let L = 0; for (let i = 1; i < q.length; i++) L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (L < w * .5) return;
    const A = [], B = [], n = q.length - 1;
    for (let i = 0; i <= n; i++) { const a = q[Math.max(0, i - 1)], b = q[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, h = w * (i / n) / 2; A.push([q[i][0] - dy / d * h, q[i][1] + dx / d * h]); B.unshift([q[i][0] + dy / d * h, q[i][1] - dx / d * h]) }
    ctx.save(); ctx.globalAlpha = al; ctx.fillStyle = col; ctx.beginPath(); A.concat(B).forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function trails(ctx, sc, P, u, t) {
    Object.keys(sc._P).forEach(id => { const N = 10, D = .75, pts = []; for (let i = 0; i <= N; i++) pts.push(ppos0(sc, id, Math.max(0, t - D * (1 - i / N)))); comet(ctx, P, pts, u * .75, TRAIL[sc._P[id].team] || '#fff', .8) });
    (sc._bids.length ? sc._bids : ['b']).forEach(bid => { (ballSeq(sc, bid) || []).forEach(k => { if (!k.fly || t < k.t || t > k.t1 + .5) return;
      const u2 = Math.min(1, (t - k.t) / Math.max(1e-6, k.t1 - k.t)), e = lerp(k.a, k.b, u2), f = t > k.t1 ? 1 - (t - k.t1) / .5 : 1; comet(ctx, P, [k.a, lerp(k.a, e, .5), e], u * .34, k.k === 'shot' ? '#ff6a5c' : '#fdfbe6', .95 * f) }) });
  }

  function arrow(ctx, P, s, u, a, b, kind, n, via, sprint, placed, alpha, hot, path) {
    let L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.6 && !path) return;
    let N = Math.max(8, Math.round(L * 3)), pts = [];
    if (path) { const C = cumLen(path); L = C[C.length - 1]; if (L < 0.6) return; N = Math.max(16, Math.round(L * 3)); for (let i = 0; i <= N; i++) pts.push(atLen(path, C, i / N)) }
    else for (let i = 0; i <= N; i++) { const t2 = i / N; pts.push(via ? [(1 - t2) ** 2 * a[0] + 2 * t2 * (1 - t2) * via[0] + t2 * t2 * b[0], (1 - t2) ** 2 * a[1] + 2 * t2 * (1 - t2) * via[1] + t2 * t2 * b[1]] : lerp(a, b, t2)) }
    const cut = Math.min(0.12, 0.9 / L); let Q = pts.slice(Math.floor(N * cut), Math.max(Math.floor(N * cut) + 2, Math.floor(N * (1 - cut * 1.3))));
    if (kind === 'dribble') Q = Q.map((p, i) => { const q = Q[Math.min(i + 1, Q.length - 1)], q0 = Q[Math.max(i - 1, 0)], dx = q[0] - q0[0], dy = q[1] - q0[1], nn = Math.hypot(dx, dy) || 1, off = 0.35 * Math.sin(i * 1.5) * (i > Q.length - 4 ? 0 : 1); return [p[0] - dy / nn * off, p[1] + dx / nn * off] });
    const sp = Q.map(p => P(p[0], p[1])), col = sprint ? AC.sprint : AC[kind];
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.fillStyle = col;
    ctx.lineWidth = (kind === 'pass' || kind === 'shot' ? 2.6 : 2.1) * (hot ? 1.6 : 1) * Math.max(1, u / 18);
    if (kind === 'pass') ctx.setLineDash([8, 6]);
    if (hot) { ctx.shadowColor = col; ctx.shadowBlur = 8 }
    ctx.beginPath(); sp.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); ctx.setLineDash([]);
    const [x1, y1] = sp[sp.length - 1], [x0, y0] = sp[Math.max(0, sp.length - 3)], ang = Math.atan2(y1 - y0, x1 - x0), hl = Math.max(9, u * .6) * (hot ? 1.2 : 1);
    ctx.beginPath(); ctx.moveTo(x1 + hl * .6 * Math.cos(ang), y1 + hl * .6 * Math.sin(ang)); ctx.lineTo(x1 - hl * Math.cos(ang - .45), y1 - hl * Math.sin(ang - .45)); ctx.lineTo(x1 - hl * Math.cos(ang + .45), y1 - hl * Math.sin(ang + .45)); ctx.fill();
    ctx.shadowBlur = 0;
    if (n != null) { let [mx, my] = sp[Math.floor(sp.length / 2)]; const rr2 = Math.max(8, u * .42);
      for (const fr of [0.5, 0.35, 0.65, 0.25, 0.75]) { const q = sp[Math.min(sp.length - 1, Math.floor(sp.length * fr))]; if (placed.every(z => Math.hypot(q[0] - z[0], q[1] - z[1]) > rr2 * 2.2)) { [mx, my] = q; break } }
      placed.push([mx, my]); ctx.fillStyle = hot ? '#f3a712' : '#141820'; ctx.beginPath(); ctx.arc(mx, my, rr2, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = hot ? '#141820' : '#fff'; ctx.font = `800 ${Math.round(rr2 * 1.15)}px Inter,system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, mx, my + .5) }
    ctx.restore();
  }

  function stepAt(sc, t) { const S = sc.steps || []; let i = -1; for (let k = 0; k < S.length; k++) if (t >= S[k][0] - 0.01) i = k; return i }

  function thumb(sc, w, h) { const c = document.createElement('canvas'); c.width = w || 360; c.height = h || 225; draw(c.getContext('2d'), sc, 0, { arrows: true, header: false }); return c }

  // v78: 3B oynatıcı. Olmazsa (eski telefon) aşağıdaki 2B oynatıcı açılır
  const SRC = typeof document === 'undefined' ? '' : (document.currentScript || {}).src || '';
  let P3 = null;
  const load3 = () => P3 || (P3 = new Promise((ok, no) => { if (G.SAHNE3D) return ok(G.SAHNE3D); const s = document.createElement('script'); s.src = SRC.replace(/sahne\.js/, 'sahne3d.min.js'); s.onload = () => G.SAHNE3D ? ok(G.SAHNE3D) : no(); s.onerror = () => { P3 = null; no() }; document.head.appendChild(s) }));
  function player(el, sc, opt) {
    opt = opt || {}; let gl = null; try { gl = !G.S2D && !!document.createElement('canvas').getContext('webgl2') } catch (e) {}
    if (!gl) return player2(el, sc, opt);
    const geri = () => { if (el.isConnected) player2(el, sc, opt) };
    el.innerHTML = '<div style="padding:60px 0;text-align:center;opacity:.6">Yükleniyor…</div>';
    load3().then(M => { if (el.isConnected || el.parentNode) { try { player3(M, el, sc, opt, geri) } catch (e) { console.warn(e); geri() } } }, geri);
  }
  function player3(M, el, sc, opt, geri) {
    prep(sc); el.innerHTML = '';
    const box = document.createElement('div'), c = document.createElement('canvas'), cap = document.createElement('div'), ol = document.createElement('div'), bar = document.createElement('div');
    box.style.cssText = 'position:relative;border-radius:10px;overflow:hidden;background:#121a24;margin:0 auto'; c.style.cssText = 'display:block;width:100%;border-radius:0;margin:0';
    ol.style.cssText = 'position:absolute;right:8px;top:8px;background:rgba(12,20,30,.8);color:#fff;border-radius:7px;padding:3px 8px;font:700 12px Inter,system-ui,sans-serif'; ol.textContent = `${+sc.W.toFixed(1)} x ${+sc.H.toFixed(1)} m`;
    cap.style.cssText = 'color:#fff;font:700 15px/1.3 Inter,system-ui,sans-serif;min-height:40px;padding:9px 12px;display:flex;align-items:center;justify-content:center;text-align:center';
    box.append(c, ol, cap); el.append(box, bar); bar.className = 'sahne-bar';
    bar.innerHTML = '<button data-k="z" aria-label="Başa sar">⏮</button><button data-k="rw" aria-label="2 sn geri">«</button><button data-k="p" aria-label="Duraklat">❚❚</button><button data-k="ff" aria-label="2 sn ileri">»</button><button data-k="h" aria-label="Hız">1x</button><input type="range" min="0" max="1000" value="0" aria-label="Zaman">';
    const as = M.oran(sc), rng = bar.querySelector('input'), pb = bar.querySelector('[data-k=p]'), hb = bar.querySelector('[data-k=h]');
    const V = M.make(c, sc, {}), taban = sc.wt ? 1 : Math.max(.75, Math.min(1, 8.8 / (V.mv || 1))); let t = 0, play = true, last = null, si = -9, HZ = [1, .5, 1.5], hi = 0, dpr = Math.min(2, window.devicePixelRatio || 1), n = 0, sum = 0, lv = 0, dirty = true;
    const fit = () => { const cs = getComputedStyle(el), w0 = (el.clientWidth || 380) - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0), hm = (opt.maxH || Math.max(420, (window.innerHeight || 800) * .82)) - 58; let w = w0, h = Math.round(w / as); if (h > hm) { h = Math.round(hm); w = Math.min(w0, Math.round(h * Math.max(as, 1.25))) } box.style.width = w + 'px'; c.style.height = h + 'px'; V.fit(w, h, dpr); dirty = true };
    fit(); window.addEventListener('resize', fit);
    const set = p => { play = p; pb.textContent = p ? '❚❚' : '▶' };
    bar.onclick = e => { const k = e.target.dataset.k; if (!k) return; dirty = true;
      if (k === 'p') { if (!play && t >= sc.T) t = 0; set(!play) } if (k === 'z') { t = 0; set(true) } if (k === 'rw') t = Math.max(0, t - 2); if (k === 'ff') t = Math.min(sc.T, t + 2);
      if (k === 'h') { hi = (hi + 1) % 3; hb.textContent = ['1x', '0,5x', '1,5x'][hi] } };
    rng.oninput = () => { t = rng.value / 1000 * sc.T; set(false); dirty = true };
    const son = () => { window.removeEventListener('resize', fit); V.dispose() };
    c.addEventListener('webglcontextlost', () => { if (c.isConnected) { window.removeEventListener('resize', fit); geri() } });
    const loop = ts => { if (!c.isConnected) return son();
      const ms = last == null ? 0 : ts - last; last = ts;
      if (play && !document.hidden) { t += Math.min(.1, ms / 1000) * HZ[hi] * taban; if (t >= sc.T) { t = sc.T; set(false) } dirty = true;
        if (ms > 0 && ms < 400) { sum += ms; if (++n === 40) { const a = sum / n; n = sum = 0; if (a > 42) { lv++; if (lv === 1) { dpr = 1; fit() } else if (lv === 2) V.light(); else if (lv === 4 && a > 110) { son(); return geri() } } } } }
      if (dirty) { V.render(t); dirty = false; rng.value = Math.round(t / sc.T * 1000); const S = sc.steps || [], i = stepAt(sc, t); if (i !== si) { si = i; const x = i >= 0 ? S[i][1] : S[0] ? S[0][1] : ''; cap.textContent = x ? x.charAt(0).toUpperCase() + x.slice(1) : 'Akışı izle' } }
      requestAnimationFrame(loop) };
    requestAnimationFrame(loop);
  }

  // oynatıcı: dikey, yavaş, her tekrar en az 2 kez, adım adım alt yazı
  function player2(el, sc, opt) {
    opt = opt || {};
    const c = document.createElement('canvas'), ctx = c.getContext('2d'); el.innerHTML = ''; el.appendChild(c);
    const bar = document.createElement('div'); bar.className = 'sahne-bar';
    bar.innerHTML = '<button data-k="z" aria-label="Başa sar">⏮</button><button data-k="b" aria-label="Önceki adım">‹</button><button data-k="rw" aria-label="2 sn geri">«</button><button data-k="p" aria-label="Duraklat">❚❚</button><button data-k="ff" aria-label="2 sn ileri">»</button><button data-k="f" aria-label="Sonraki adım">›</button><input type="range" min="0" max="1000" value="0" aria-label="Zaman">';
    el.appendChild(bar);
    const rng = bar.querySelector('input'); let t = -0.6, play = true, last = null, rep = 1, hold = 0, spd = SPEED;
    const land = sc.W >= sc.H;          // v53: yatay saha, tepeden bakış (döndürme yok)
    const fit = () => { const cs = getComputedStyle(el), w = (el.clientWidth || 380) - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0), dpr = window.devicePixelRatio || 1; const hmax = opt.maxH || Math.max(420, (window.innerHeight || 800) * 0.82);
      const k = land ? (sc.H / sc.W + 0.5) : 1.65;
      const h = Math.min(hmax, Math.round(w * k)); const w2 = Math.min(w, Math.round(h / k * 1.05));
      c.style.width = w2 + 'px'; c.style.height = h + 'px'; c.style.margin = '0 auto'; c.width = Math.round(w2 * dpr); c.height = Math.round(h * dpr) };
    fit(); window.addEventListener('resize', fit);
    const jump = d => { const S = sc.steps || []; if (!S.length) return; let i = stepAt(sc, t) + d; i = Math.max(0, Math.min(S.length - 1, i)); t = S[i][0]; play = false; bar.querySelector('[data-k=p]').textContent = '▶' };
    bar.onclick = e => { const k = e.target.dataset.k; if (!k) return;
      const pb = bar.querySelector('[data-k=p]');
      if (k === 'p') { play = !play; pb.textContent = play ? '❚❚' : '▶'; if (play && t >= sc.T) { t = -0.4 } }
      if (k === 'z') { t = -0.4; play = true; pb.textContent = '❚❚' }
      if (k === 'rw') { t = Math.max(-0.4, t - 2) } if (k === 'ff') { t = Math.min(sc.T, t + 2) }
      if (k === 'b') jump(-1); if (k === 'f') jump(1);
      };
    rng.oninput = () => { t = rng.value / 1000 * sc.T; play = false; bar.querySelector('[data-k=p]').textContent = '▶' };
    const loop = ts => {
      if (!c.isConnected) return;
      if (last != null && play) { const dt = Math.min(0.1, (ts - last) / 1000);
        if (t >= sc.T) { t = sc.T; play = false; bar.querySelector('[data-k=p]').textContent = '▶' } else t += dt * spd }   // rotasyonda hızlan
      last = ts;
      const tt = Math.max(0, Math.min(t, sc.T));
      draw(ctx, sc, tt, { arrows: 'faint', portrait: !land, footer: true, fig: land ? 1.6 : 1, step: stepAt(sc, tt) });
      rng.value = Math.round(Math.max(0, Math.min(1, t / sc.T)) * 1000); requestAnimationFrame(loop) };
    requestAnimationFrame(loop);
  }
  G.SAHNE = { draw, thumb, player, prep, stepAt, ppos, bpos, ballSeq, setOff: (sc, v) => { OFF = v; sc._bs = null; sc._of = v } };
})(window);
