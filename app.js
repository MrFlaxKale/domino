/* Dominó — juego sin publicidad, pensado para jugar con calma.
   Todo funciona en el propio teléfono: sin servidores, sin anuncios, sin datos personales. */
'use strict';

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

/* ================= CONFIGURACIÓN ================= */
const MODES = {
  uno:     { name: 'Uno contra uno',           desc: 'Tú contra {r1}. Si no tienes ficha, robas del montón.', icon: '👥', players: 2, pozo: true,  teams: false },
  unoSin:  { name: 'Uno contra uno sin robar', desc: 'Tú contra {r1}. Si no tienes ficha, pasas.',            icon: '✋', players: 2, pozo: false, teams: false },
  parejas: { name: 'Por parejas',              desc: 'Tú y {p2} contra {p1} y {p3}.',                       icon: '🤝', players: 4, pozo: false, teams: true },
  todos:   { name: 'Cuatro jugadores',         desc: 'Todos contra todos, cada uno para sí.',                 icon: '🎲', players: 4, pozo: false, teams: false },
};
const PLAYERS2 = [{ name: 'Tú', color: '#2fae6b' }, { name: 'Ana', color: '#e2574c' }];
const PLAYERS4 = [{ name: 'Tú', color: '#2fae6b' }, { name: 'Pepe', color: '#8e5bd6' },
                  { name: 'Carmen', color: '#2f8fe6' }, { name: 'Luis', color: '#f08a24' }];
/* Nombres de los rivales (se pueden cambiar en Ajustes) */
const DEFAULT_NAMES = { r1: 'Ana', p1: 'Pepe', p2: 'Carmen', p3: 'Luis' };
const SEAT_KEYS = { 2: [null, 'r1'], 4: [null, 'p1', 'p2', 'p3'] };
function cleanName(v, def) {
  const n = String(v || '').replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
  return n || def;
}
function myName() { return cleanName(settings.myName, ''); }
function rivalName(k) { return cleanName((settings.names || {})[k], DEFAULT_NAMES[k]); }
function withNames(text) { return text.replace(/\{(r1|p1|p2|p3)\}/g, (_, k) => rivalName(k)); }
/* Aplica los nombres actuales también a la partida en curso */
function applyNames() {
  if (!G) return;
  const keys = SEAT_KEYS[G.players.length];
  G.players.forEach((p, i) => { p.name = keys[i] ? rivalName(keys[i]) : (myName() || 'Tú'); });
  if (G.result && G.result.hands) G.result.hands.forEach((h, i) => { h.name = keys[i] ? rivalName(keys[i]) : (myName() || 'Tú'); });
  saveGame();
}
const SPEED_MS = { lenta: 2300, normal: 1500, rapida: 750 };
const PIP_COLORS = { 1: '#1565c0', 2: '#2e7d32', 3: '#c62828', 4: '#6a1b9a', 5: '#e65100', 6: '#00838f' };

const DEFAULT_SETTINGS = { speed: 'normal', sound: true, colors: false, big: false, myName: '',
                           target: 100, difficulty: 'normal', mode: 'uno' };
let settings = load('domino.settings', DEFAULT_SETTINGS);
settings = Object.assign({}, DEFAULT_SETTINGS, settings);

let G = load('domino.game', null);           // estado de la partida (se guarda)
const UI = { bubbleAt: {}, reviewing: false, selected: null, bubbles: {}, freshKey: null, animKey: null, timer: null, busy: false, roundTimer: null };

function load(k, def) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } }
function saveSettings() { localStorage.setItem('domino.settings', JSON.stringify(settings)); }
function saveGame() { if (G) localStorage.setItem('domino.game', JSON.stringify(G)); else localStorage.removeItem('domino.game'); }

/* ================= DIBUJO DE FICHAS ================= */
const PIPS = {
  0: [], 1: [[50, 50]], 2: [[27, 27], [73, 73]], 3: [[27, 27], [50, 50], [73, 73]],
  4: [[27, 27], [73, 27], [27, 73], [73, 73]], 5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  6: [[29, 22], [71, 22], [29, 50], [71, 50], [29, 78], [71, 78]],
};
function pipsSVG(v, ox, oy, rotate) {
  const col = settings.colors ? PIP_COLORS[v] : '#1d1d1d';
  return PIPS[v].map(([x, y]) => {
    const px = rotate ? y : x, py = rotate ? x : y;
    return `<circle cx="${ox + px}" cy="${oy + py}" r="9.5" fill="${col}"/>`;
  }).join('');
}
/* v1 = mitad de arriba (o izquierda), v2 = mitad de abajo (o derecha) */
function tileSVG(v1, v2, vertical) {
  const W = vertical ? 100 : 200, H = vertical ? 200 : 100;
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">`;
  s += `<rect x="2.5" y="2.5" width="${W - 5}" height="${H - 5}" rx="13" fill="url(#gIvory)" stroke="#5b4a36" stroke-width="3"/>`;
  if (vertical) {
    s += `<line x1="14" y1="100" x2="86" y2="100" stroke="#5b4a36" stroke-width="3.5" stroke-linecap="round"/>`;
    s += pipsSVG(v1, 0, 0, false) + pipsSVG(v2, 0, 100, false);
  } else {
    s += `<line x1="100" y1="14" x2="100" y2="86" stroke="#5b4a36" stroke-width="3.5" stroke-linecap="round"/>`;
    s += pipsSVG(v1, 0, 0, true) + pipsSVG(v2, 100, 0, true);
  }
  s += `<circle cx="${W / 2}" cy="${H / 2}" r="4" fill="url(#gPin)"/>`;
  return s + '</svg>';
}
function injectDefs() {
  const d = document.createElement('div');
  d.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="gIvory" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffef8"/><stop offset="1" stop-color="#eee4c8"/></linearGradient>
    <linearGradient id="gBack" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffef9"/><stop offset="1" stop-color="#e6dcc0"/></linearGradient>
    <radialGradient id="gPin"><stop offset="0" stop-color="#fbeeb5"/><stop offset="1" stop-color="#9a7726"/></radialGradient>
  </defs></svg>`;
  document.body.appendChild(d.firstChild);
}

/* ================= SONIDO ================= */
let AC = null;
function audio() {
  if (!settings.sound) return null;
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    return AC;
  } catch (e) { return null; }
}
function sndClack() {
  const c = audio(); if (!c) return;
  const t = c.currentTime;
  const len = Math.floor(c.sampleRate * 0.06);
  const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 5);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 1.4;
  const g = c.createGain(); g.gain.value = 1.1;
  src.connect(f); f.connect(g); g.connect(c.destination); src.start(t);
  const o = c.createOscillator(), og = c.createGain();
  o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(80, t + 0.08);
  og.gain.setValueAtTime(0.3, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  o.connect(og); og.connect(c.destination); o.start(t); o.stop(t + 0.14);
}
function sndNotes(freqs, step = 0.13, dur = 0.35, vol = 0.18, type = 'sine') {
  const c = audio(); if (!c) return;
  freqs.forEach((fq, i) => {
    const t = c.currentTime + i * step;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = fq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  });
}
const sndTurn = () => sndNotes([660, 880], 0.12, 0.3, 0.12);
// Fin de mano: corto y discreto. Fin de partida: una melodía completa, para que se distingan bien
const sndWin = () => sndNotes([587, 740, 880], 0.09, 0.28, 0.14, 'triangle');
const sndLose = () => sndNotes([392, 330], 0.16, 0.3, 0.11, 'triangle');
// Cada nota: [frecuencia, cuándo empieza, cuánto dura]
function sndTune(notes, vol) {
  const c = audio(); if (!c) return;
  const t0 = c.currentTime + 0.05;
  notes.forEach(([fq, at, dur]) => {
    const t = t0 + at, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = fq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  });
}
const sndGameWin = () => sndTune([
  [523, 0, .25], [659, .16, .25], [784, .32, .25], [1047, .48, .5],
  [880, .88, .25], [988, 1.04, .25], [1047, 1.2, .3],
  [523, 1.6, 1.5], [659, 1.6, 1.5], [784, 1.6, 1.5], [1047, 1.6, 1.5]], 0.15);
const sndGameLose = () => sndTune([
  [440, 0, .45], [392, .32, .45], [330, .64, .55], [349, 1.06, .45], [392, 1.38, .5],
  [262, 1.85, 1.4], [330, 1.85, 1.4], [392, 1.85, 1.4]], 0.11);
const sndDraw = () => sndNotes([330], 0, 0.12, 0.12, 'square');
const sndNope = () => sndNotes([247, 196], 0.09, 0.16, 0.16, 'triangle');

/* ================= REGLAS ================= */
const key = (t) => `${t[0]}-${t[1]}`;
const pips = (t) => t[0] + t[1];
const handPips = (p) => p.hand.reduce((s, t) => s + pips(t), 0);
const isDouble = (t) => t[0] === t[1];
const tileName = (t) => isDouble(t) ? `doble ${t[0]}` : `${t[1]}-${t[0]}`;
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function sortHand(h) { return h.sort((x, y) => (x[0] - y[0]) || (x[1] - y[1])); }

/* Para frases como "puntos para ti" / "para Ana" / "para Nosotros" */
function forName(t) {
  if (!MODES[G.mode].teams && t === 0) return myName() || 'ti';
  return teamName(t);
}
function teamName(t) {
  if (MODES[G.mode].teams) return t === 0 ? 'Nosotros' : 'Ellos';
  return G.players[t].name;
}

function newGame(mode) {
  const m = MODES[mode];
  const base = m.players === 2 ? PLAYERS2 : PLAYERS4;
  G = {
    mode, target: settings.target, difficulty: settings.difficulty,
    players: base.map((p, i) => ({ name: SEAT_KEYS[m.players][i] ? rivalName(SEAT_KEYS[m.players][i]) : (myName() || p.name), color: p.color, human: i === 0, hand: [], team: m.teams ? i % 2 : i })),
    scores: new Array(m.teams ? 2 : m.players).fill(0),
    round: 0, nextStarter: null,
  };
  newRound();
}

function newRound() {
  clearTimers();
  const m = MODES[G.mode];
  const set = [];
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) set.push([a, b]);
  shuffle(set);
  G.players.forEach((p) => { p.hand = sortHand(set.splice(0, 7)); });
  G.pozo = m.pozo ? set : [];
  G.pozoPos = pilePositions(G.pozo.length);
  G.pileAll = G.pozoPos.map((p) => Object.assign({}, p));
  G.line = []; G.origin = 0; G.passes = 0; G.lastKey = null;
  G.passedOn = G.players.map(() => []);
  G.round++; G.phase = 'play'; G.result = null;
  UI.selected = null; UI.bubbles = {}; UI.freshKey = null; UI.reviewing = false;

  if (G.nextStarter == null) {
    // Primera mano: empieza quien tenga el doble más alto (y debe ponerlo)
    let best = null, who = 0;
    G.players.forEach((p, i) => p.hand.forEach((t) => {
      const score = (isDouble(t) ? 100 : 0) + pips(t) * 2 + Math.max(t[0], t[1]) * 0.1;
      if (!best || score > best.score) { best = { t, score }; who = i; }
    }));
    G.turn = who; G.mustPlay = best.t;
  } else {
    G.turn = G.nextStarter; G.mustPlay = null;
  }
  G.roundStarter = G.turn;
  saveGame(); render(); schedule();
}

function ends() { return G.line.length ? [G.line[0][0], G.line[G.line.length - 1][1]] : null; }

function movesFor(t) {
  if (G.mustPlay && key(t) !== key(G.mustPlay)) return [];
  const e = ends();
  if (!e) return ['C'];
  const r = [];
  if (t[0] === e[0] || t[1] === e[0]) r.push('L');
  if (t[0] === e[1] || t[1] === e[1]) r.push('R');
  return r;
}
function allMoves(pi) {
  const r = [];
  G.players[pi].hand.forEach((t) => movesFor(t).forEach((side) => r.push({ tile: t, side })));
  return r;
}
function resultingEnds(mv) {
  const e = ends(); const [a, b] = mv.tile;
  if (!e) return [a, b];
  if (mv.side === 'L') return [a === e[0] ? b : a, e[1]];
  return [e[0], a === e[1] ? b : a];
}

function place(pi, tile, side) {
  const p = G.players[pi];
  const idx = p.hand.findIndex((t) => key(t) === key(tile));
  if (idx < 0) return;
  p.hand.splice(idx, 1);
  const [a, b] = tile;
  if (side === 'C' || !G.line.length) { G.line = [[a, b]]; G.origin = 0; }
  else if (side === 'L') { const e = G.line[0][0]; G.line.unshift(b === e ? [a, b] : [b, a]); G.origin++; }
  else { const e = G.line[G.line.length - 1][1]; G.line.push(a === e ? [a, b] : [b, a]); }
  G.lastKey = key(tile); UI.animKey = key(tile);
  G.mustPlay = null; G.passes = 0; UI.selected = null;
  sndClack();
  if (!p.hand.length) { endRound('domino', pi); return; }
  nextTurn();
}

function doPass(pi) {
  const e = ends();
  if (e) e.forEach((v) => { if (!G.passedOn[pi].includes(v)) G.passedOn[pi].push(v); });
  G.passes++;
  showBubble(pi, 'Paso');
  if (G.passes >= G.players.length) { endRound('tranque'); return; }
  nextTurn();
}

function nextTurn() {
  G.turn = (G.turn + 1) % G.players.length;
  saveGame(); render(); schedule();
}

function clearTimers() { clearTimeout(UI.timer); clearTimeout(UI.roundTimer); UI.busy = false; }

function schedule() {
  clearTimeout(UI.timer);
  if (!G || G.phase !== 'play' || !$('#game').classList.contains('active')) return;
  const p = G.players[G.turn];
  if (p.human) {
    UI.busy = false;
    sndTurn();
    render();
  } else {
    UI.busy = true;
    UI.timer = setTimeout(aiTurn, SPEED_MS[settings.speed]);
  }
}

/* ================= RIVALES (MÁQUINA) ================= */
function aiTurn() {
  if (!G || G.phase !== 'play') return;
  const pi = G.turn, p = G.players[pi];
  let opts = allMoves(pi), drawn = 0;
  while (!opts.length && G.pozo.length) { p.hand.push(pozoTake(Math.floor(Math.random() * G.pozo.length))); drawn++; opts = allMoves(pi); }
  if (drawn) {
    sndDraw();
    showBubble(pi, drawn === 1 ? 'Robó 1 ficha' : `Robó ${drawn} fichas`);
    saveGame(); render();
  }
  const go = () => {
    if (!G || G.phase !== 'play') return;
    if (!opts.length) { doPass(pi); return; }
    const mv = chooseMove(pi, opts);
    place(pi, mv.tile, mv.side);
  };
  if (drawn) UI.timer = setTimeout(go, SPEED_MS[settings.speed] * 0.7); else go();
}

function chooseMove(pi, opts) {
  const lvl = G.difficulty;
  if (lvl === 'facil') {
    if (Math.random() < 0.7) return opts[Math.floor(Math.random() * opts.length)];
  }
  const p = G.players[pi], n = G.players.length, teams = MODES[G.mode].teams;
  let best = null, bestScore = -Infinity;
  for (const mv of opts) {
    let s = pips(mv.tile) + (isDouble(mv.tile) ? 4 : 0);
    if (lvl === 'dificil') {
      const re = resultingEnds(mv);
      const rest = p.hand.filter((t) => key(t) !== key(mv.tile));
      s += rest.filter((t) => re.includes(t[0]) || re.includes(t[1])).length * 3;   // mantener el control
      G.players.forEach((q, qi) => {
        if (qi === pi) return;
        const passed = G.passedOn[qi];
        const hit = re.filter((v) => passed.includes(v)).length;
        if (teams && q.team === p.team) s -= hit * 5;                                 // no cerrar al compañero
        else s += hit * 4 + (hit === 2 ? 6 : 0) + (qi === (pi + 1) % n ? hit * 2 : 0); // cerrar a los rivales
        if (!(teams && q.team === p.team) && q.hand.length <= 2) s += hit * 6;        // urgente si van a ganar
      });
      s += Math.random() * 1.5;
    } else {
      s += Math.random() * 4;
    }
    if (s > bestScore) { bestScore = s; best = mv; }
  }
  return best;
}


/* ================= MONTÓN (robar eligiendo ficha) =================
   Las fichas del montón ya están barajadas desde el reparto: cada ficha boca abajo
   es una ficha concreta. Al tocar una, te llevas justo esa (el azar es real). */
function pilePositions(n) {
  // Cada ficha guarda una "semilla": su sitio se calcula siempre igual, sin depender de las demás que se roben
  return [...Array(n).keys()].map((id) => ({ id, seed: Math.floor(Math.random() * 2147483647), rot: -85 + Math.random() * 170 }));
}
function ensurePilePos() {
  if (!G.pozoPos || G.pozoPos.length !== G.pozo.length || G.pozoPos.some((p) => p.id == null)) {
    G.pozoPos = pilePositions(G.pozo.length);
    G.pileAll = null;
  }
  if (!G.pileAll) G.pileAll = G.pozoPos.map((p) => Object.assign({}, p));
}
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function rectCorners(cx, cy, w, h, deg) {
  const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), hw = w / 2, hh = h / 2;
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
}
/* ¿Se tocan dos rectángulos girados? (teorema del eje separador) */
function rectsOverlap(A, B) {
  for (const P of [A, B]) {
    for (let i = 0; i < 4; i++) {
      const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % 4];
      const ax = y1 - y2, ay = x2 - x1;
      let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
      for (const [x, y] of A) { const p = x * ax + y * ay; if (p < minA) minA = p; if (p > maxA) maxA = p; }
      for (const [x, y] of B) { const p = x * ax + y * ay; if (p < minB) minB = p; if (p > maxB) maxB = p; }
      if (maxA < minB || maxB < minA) return false;
    }
  }
  return true;
}
let pileCache = null;
/* Coloca TODAS las fichas originales del montón sin que se toquen (las robadas simplemente no se dibujan,
   así las que quedan nunca cambian de sitio) */
function pileLayout(W, H) {
  const all = G.pileAll;
  const ck = [G.round, Math.round(W), Math.round(H), all.length, all[0] && all[0].seed].join('|');
  if (pileCache && pileCache.k === ck) return pileCache.v;
  let tw = Math.max(24, Math.min(52, Math.sqrt(0.31 * W * H / (2 * all.length))));
  const gap = 5;
  for (let tries = 0; tries < 8; tries++, tw *= 0.92) {
    const placed = [], pos = {};
    let ok = true;
    for (const p of all) {
      const rand = seededRandom(p.seed);
      let rot = p.rot, spot = null, cx = 0, cy = 0;
      for (let k = 0; k < 400; k++) {
        if (k === 200) rot = rot > 0 ? rot - 90 : rot + 90;   // probar también la otra orientación
        const r = rot * Math.PI / 180, ac = Math.abs(Math.cos(r)), as = Math.abs(Math.sin(r));
        const hx = (tw * ac + 2 * tw * as) / 2, hy = (tw * as + 2 * tw * ac) / 2;
        cx = hx + 4 + rand() * Math.max(0, W - 2 * hx - 8);
        cy = hy + 4 + rand() * Math.max(0, H - 2 * hy - 8);
        const C = rectCorners(cx, cy, tw + gap * 2, 2 * tw + gap * 2, rot);
        if (!placed.some((Q) => rectsOverlap(C, Q))) { placed.push(C); spot = { cx, cy, rot }; break; }
      }
      if (!spot) { ok = false; break; }
      pos[p.id] = spot;
    }
    if (ok || tries === 7) {
      if (!ok) all.forEach((p, i) => { if (!pos[p.id]) pos[p.id] = { cx: W / 2, cy: H / 2, rot: p.rot }; });
      pileCache = { k: ck, v: { tw, pos } };
      return pileCache.v;
    }
  }
}
function pozoTake(idx) {
  ensurePilePos();
  const t = G.pozo.splice(idx, 1)[0];
  G.pozoPos.splice(idx, 1);
  return t;
}
function backSVG() {
  return `<svg viewBox="0 0 100 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="2.5" y="2.5" width="95" height="195" rx="13" fill="url(#gBack)" stroke="#5b4a36" stroke-width="3"/></svg>`;
}
function humanMustPick() {
  return G && G.phase === 'play' && G.turn === 0 && !UI.busy && !humanCanPlay() && G.pozo.length > 0;
}
function renderPile() {
  const pile = $('#pile');
  if (!humanMustPick()) { pile.hidden = true; pile.innerHTML = ''; UI.lastDrawn = null; return; }
  ensurePilePos();
  // El montón ocupa la mesa y la zona de la mano (mientras roba no puede jugar ninguna ficha)
  const wrap = $('#boardWrap'), game = $('#game');
  const top = wrap.getBoundingClientRect().top - game.getBoundingClientRect().top;
  pile.style.top = top + 'px';
  const cw = game.clientWidth - 16, ch = game.clientHeight - top - 10;
  const head = 64;
  const { tw, pos } = pileLayout(cw, ch - head - 4);
  const e = ends();
  const need = e ? (e[0] === e[1] ? `un ${e[0]}` : `un ${e[0]} o un ${e[1]}`) : '';
  const last = UI.lastDrawn;
  let html = `<div class="pile-head">${last
    ? `<span class="pile-last">${tileSVG(last[0], last[1], false)}</span><span>Te salió el ${tileName(last)}: no sirve.<br><small>Coge otra${need ? ` · necesitas ${need}` : ''}</small></span>`
    : `<span>Elige una ficha del montón${need ? `<br><small>Necesitas ${need}</small>` : ''}</span>`}</div>`;
  G.pozoPos.forEach((p, i) => {
    const q = pos[p.id]; if (!q) return;
    html += `<button class="pt" data-i="${i}" aria-label="Ficha boca abajo" style="left:${q.cx - tw / 2}px;top:${head + q.cy - tw}px;width:${tw}px;height:${tw * 2}px;transform:rotate(${q.rot}deg)">${backSVG()}</button>`;
  });
  pile.innerHTML = html;
  pile.hidden = false;
}
function onPileTap(e) {
  const b = e.target.closest('.pt'); if (!b || !humanMustPick()) return;
  audio();
  b.classList.add('picked');
  UI.busy = true;
  const game = G, round = G.round;
  setTimeout(() => {
    if (G !== game || G.round !== round) return; // se empezó otra partida mientras tanto
    UI.busy = false;
    const t = pozoTake(Number(b.dataset.i));
    G.players[0].hand.push(t);
    UI.freshKey = key(t);
    UI.lastDrawn = humanCanPlay() ? null : t;
    sndDraw();
    saveGame(); render();
    if (humanCanPlay()) flashStatus(`¡Te salió el ${tileName(t)}! Ya puedes jugar`);
  }, 260);
}

/* ================= FIN DE MANO ================= */
function endRound(type, winnerIdx) {
  clearTimeout(UI.timer);
  const n = G.players.length;
  let winTeam = null, winner = null, tie = false;
  if (type === 'domino') {
    winner = winnerIdx; winTeam = G.players[winnerIdx].team;
  } else {
    const teamPips = {};
    G.players.forEach((p) => { teamPips[p.team] = (teamPips[p.team] || 0) + handPips(p); });
    const min = Math.min(...Object.values(teamPips));
    const lows = Object.keys(teamPips).filter((t) => teamPips[t] === min).map(Number);
    if (lows.length > 1) tie = true;
    else {
      winTeam = lows[0];
      let wp = null;
      G.players.forEach((p, i) => { if (p.team === winTeam && (wp == null || handPips(p) < handPips(G.players[wp]))) wp = i; });
      winner = wp;
    }
  }
  let points = 0;
  if (!tie) G.players.forEach((p) => { if (p.team !== winTeam) points += handPips(p); });
  if (!tie) G.scores[winTeam] += points;
  G.nextStarter = tie ? G.roundStarter : winner;
  G.result = {
    type, tie, winTeam, winner, points,
    hands: G.players.map((p) => ({ name: p.name, hand: p.hand.map((t) => t.slice()), pips: handPips(p) })),
  };
  G.phase = (!tie && G.scores[winTeam] >= G.target) ? 'gameEnd' : 'roundEnd';
  UI.busy = true;
  saveGame(); render();
  UI.reviewing = false;
  UI.roundTimer = setTimeout(showRoundDialog, 1400);
}

function humanWon() {
  const r = G.result;
  return !r.tie && r.winTeam === G.players[0].team;
}

function showRoundDialog(quiet) {
  const r = G.result; if (!r) return;
  const gameOver = G.phase === 'gameEnd';
  const won = humanWon();
  let icon, title, sub = '';
  if (r.tie) { icon = '🔒'; title = 'Mano cerrada: empate'; sub = 'Nadie suma puntos esta vez.'; }
  else {
    const wname = G.players[r.winner].name;
    if (gameOver) {
      icon = won ? '🏆' : '👏';
      title = won ? (MODES[G.mode].teams ? '¡Habéis ganado la partida!' : '¡Has ganado la partida!')
                  : `${MODES[G.mode].teams ? 'Ellos ganan' : wname + ' gana'} la partida`;
    } else if (r.type === 'domino') {
      icon = won ? '🎉' : '💪';
      title = r.winner === 0 ? '¡Ganaste la mano!' : (won ? `¡${wname} cerró! Gana tu pareja` : `${wname} ganó esta mano`);
    } else {
      icon = '🔒';
      title = 'Mano cerrada (tranque)';
      sub = `Gana ${r.winner === 0 ? 'quien menos puntos tiene: ¡tú!' : 'quien menos puntos tiene: ' + wname}`;
    }
  }
  const rows = r.hands.map((h) =>
    `<div class="res-row"><span class="nm">${h.name}</span>${h.hand.map((t) => tileSVG(t[0], t[1], true)).join('') || '<span>—</span>'}<span class="pts">${h.pips} pts</span></div>`
  ).join('');
  const scores = G.scores.map((s, t) => `<div>${teamName(t)}<b>${s}</b></div>`).join('');
  const html = `
    ${gameOver ? '<p class="final-tag">Fin de la partida</p>' : ''}
    <div class="trophy${gameOver && !quiet ? (won ? ' game-win' : ' game-lose') : ''}">${icon}</div>
    <h2>${title}</h2>
    ${sub ? `<p>${sub}</p>` : ''}
    ${!r.tie ? `<p class="big-points">+${r.points}</p><p>puntos para <b>${forName(r.winTeam)}</b></p>` : ''}
    <div>${rows}</div>
    <p><b>Marcador</b> (se gana a ${G.target})</p>
    <div class="res-scores">${scores}</div>
    ${gameOver
      ? `<button class="btn big primary" data-act="again">Jugar otra partida</button>
         <button class="btn big ghost" data-act="look">Ver la mesa</button>
         <button class="btn big ghost" data-act="home">Ir al inicio</button>`
      : `<button class="btn big primary" data-act="next">Siguiente mano ▶</button>
         <button class="btn big ghost" data-act="look">Ver la mesa</button>`}`;
  openDialog(html, (act) => {
    closeDialog();
    if (act === 'next') newRound();
    else if (act === 'look') { UI.reviewing = true; render(); }
    else if (act === 'again') newGame(G.mode);
    else if (act === 'home') { G = null; saveGame(); show('home'); }
  }, false);
  if (quiet) return;
  if (gameOver) { if (won) { sndGameWin(); confetti(); } else sndGameLose(); }
  else if (won) sndWin();
  else if (!r.tie) sndLose();
}

function confetti() {
  const colors = ['#ffd54a', '#e2574c', '#4aa3ff', '#2fae6b', '#ffffff', '#8e5bd6'];
  for (let i = 0; i < 80; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    c.style.animationDuration = 2.5 + Math.random() * 2 + 's';
    c.style.animationDelay = Math.random() * 1.2 + 's';
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 6000);
  }
}

/* ================= TABLERO (colocación en serpiente) ================= */
/* Cada ficha mide 2×1 unidades. La primera ficha va en el centro y las dos
   ramas crecen hacia los lados; al llegar al borde giran y vuelven. */
function layoutArm(tiles, sign, half, W) {
  const out = [], lim = W / 2;
  let cursor = sign * half, y = 0, dir = sign, justTurned = false;
  for (const [inner, outer] of tiles) {
    const dbl = inner === outer;
    const w = (dbl && !justTurned) ? 1 : 2;
    const fits = dir > 0 ? cursor + w + 1 <= lim : cursor - w - 1 >= -lim;
    if (!fits) {
      const x = dir > 0 ? cursor : cursor - 1;
      const yy = sign > 0 ? y - 0.5 : y - 1.5;
      out.push({ x, y: yy, w: 1, h: 2, v: true, vals: sign > 0 ? [inner, outer] : [outer, inner] });
      cursor = dir > 0 ? cursor + 1 : cursor - 1;
      dir = -dir; y += 2 * sign; justTurned = true;
      continue;
    }
    if (dbl && w === 1) {
      out.push({ x: dir > 0 ? cursor : cursor - 1, y: y - 1, w: 1, h: 2, v: true, vals: [inner, outer] });
    } else {
      out.push({ x: dir > 0 ? cursor : cursor - 2, y: y - 0.5, w: 2, h: 1, v: false, vals: dir > 0 ? [inner, outer] : [outer, inner] });
    }
    cursor += dir * w; justTurned = false;
  }
  return out;
}
function boardLayout(W, ghostSides, ghostTile) {
  const items = [], ghosts = [];
  if (!G.line.length) {
    if (ghostSides && ghostSides.includes('C')) {
      const t = ghostTile;
      ghosts.push(isDouble(t) ? { side: 'C', x: -0.5, y: -1, w: 1, h: 2, v: true, vals: t } : { side: 'C', x: -1, y: -0.5, w: 2, h: 1, v: false, vals: t });
    }
    return { items, ghosts };
  }
  const c = G.line[G.origin], cd = isDouble(c);
  items.push(cd ? { x: -0.5, y: -1, w: 1, h: 2, v: true, vals: c, key: key(c.slice().sort()) }
                : { x: -1, y: -0.5, w: 2, h: 1, v: false, vals: c, key: key(c.slice().sort()) });
  const right = G.line.slice(G.origin + 1).map((t) => [t[0], t[1]]);
  const left = G.line.slice(0, G.origin).reverse().map((t) => [t[1], t[0]]);
  const half = cd ? 0.5 : 1;
  const R = layoutArm(right, 1, half, W), L = layoutArm(left, -1, half, W);
  R.forEach((it, i) => { it.key = key(right[i].slice().sort((a, b) => a - b)); items.push(it); });
  L.forEach((it, i) => { it.key = key(left[i].slice().sort((a, b) => a - b)); items.push(it); });
  if (ghostSides) {
    const e = ends();
    for (const side of ghostSides) {
      const [a, b] = ghostTile;
      if (side === 'R') {
        const inner = e[1], outer = a === inner ? b : a;
        const g = layoutArm(right.concat([[inner, outer]]), 1, half, W).pop();
        ghosts.push(Object.assign(g, { side }));
      } else if (side === 'L') {
        const inner = e[0], outer = a === inner ? b : a;
        const g = layoutArm(left.concat([[inner, outer]]), -1, half, W).pop();
        ghosts.push(Object.assign(g, { side }));
      }
    }
  }
  return { items, ghosts };
}

function renderBoard() {
  const wrap = $('#boardWrap'), board = $('#board');
  const cw = wrap.clientWidth, ch = wrap.clientHeight;
  if (!cw || !ch) return;
  const W = Math.max(10, Math.min(16, Math.floor(cw / 36 / 2) * 2));
  const sel = UI.selected;
  const { items, ghosts } = boardLayout(W, sel ? sel.sides : null, sel ? sel.tile : null);

  if (!items.length && !ghosts.length) {
    let msg = '';
    if (G.phase === 'play' && G.mustPlay) {
      msg = G.turn === 0 ? `Tienes el ${tileName(G.mustPlay)}.<br>Tócalo para empezar.`
                         : `${G.players[G.turn].name} tiene el ${tileName(G.mustPlay)} y empieza.`;
    } else if (G.phase === 'play' && G.turn === 0) msg = 'Empiezas tú.<br>Pon la ficha que quieras.';
    board.innerHTML = `<div class="board-empty">${msg}</div>`;
    return;
  }
  const all = items.concat(ghosts);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  all.forEach((it) => { x0 = Math.min(x0, it.x); y0 = Math.min(y0, it.y); x1 = Math.max(x1, it.x + it.w); y1 = Math.max(y1, it.y + it.h); });
  // Si aún hay pocas fichas, reservamos el ancho completo para que no "salten" de tamaño
  const bw = Math.max(x1 - x0, 6), bh = Math.max(y1 - y0, 3);
  const pad = $('#game').classList.contains('four') ? 8 : 14;
  const u = Math.min((cw - pad * 2) / Math.max(bw, W * 0.75), (ch - pad * 2) / bh, 64);
  const ox = (cw - (x1 - x0) * u) / 2 - x0 * u;
  const oy = (ch - (y1 - y0) * u) / 2 - y0 * u;
  let html = '';
  for (const it of items) {
    const cls = ['bt'];
    if (it.key === G.lastKey) cls.push('last');
    if (it.key === UI.animKey) cls.push('new');
    html += `<div class="${cls.join(' ')}" style="left:${ox + it.x * u}px;top:${oy + it.y * u}px;width:${it.w * u}px;height:${it.h * u}px">${tileSVG(it.vals[0], it.vals[1], it.v)}</div>`;
  }
  for (const g of ghosts) {
    html += `<div class="slot" data-side="${g.side}" style="left:${ox + g.x * u}px;top:${oy + g.y * u}px;width:${g.w * u}px;height:${g.h * u}px"><span>+</span></div>`;
  }
  board.innerHTML = html;
  UI.animKey = null;
}

/* ================= PANTALLA DE JUEGO ================= */
function render() {
  if (!G || !$('#game').classList.contains('active')) return;
  // El tablero se dibuja al final: necesita saber cuánto espacio dejan la mano y los botones
  renderScores(); renderOpponents(); renderStatus(); renderHand(); renderBoard(); renderPile();
}

function renderScores() {
  const html = G.scores.map((s, t) => {
    const me = G.players[0].team === t;
    return `<div class="score${me ? ' me' : ''}"><span>${teamName(t)}</span><b>${s}</b></div>`;
  }).join('') + `<span class="target-label">a ${G.target}</span>`;
  $('#scoreBar').innerHTML = html;
  $('#scoreBar').classList.toggle('compact', G.scores.length > 2);
}

function renderOpponents() {
  // Con 4 jugadores: enfrente arriba y los de los lados en tiras finas junto a la mesa
  const four = G.players.length === 4;
  const order = four ? [2] : [1];
  const teams = MODES[G.mode].teams;
  const sideL = $('#sideL'), sideR = $('#sideR');
  sideL.hidden = sideR.hidden = !four;
  $('#game').classList.toggle('four', four);
  if (four) { sideL.innerHTML = sideHTML(3, 'left'); sideR.innerHTML = sideHTML(1, 'right'); }
  $('#opponents').innerHTML = order.map((i) => {
    const p = G.players[i];
    const turn = G.phase === 'play' && G.turn === i;
    const n = p.hand.length;
    const b = UI.bubbles[i];
    return `<div class="opp${turn ? ' turn' : ''} wide${G.phase !== 'play' && n ? ' shown' : ''}">
      <div class="who"><span class="avatar" style="background:${p.color}">${p.name[0]}</span>${p.name}${turn ? '<span class="thinking"><i></i><i></i><i></i></span>' : ''}</div>
      ${teams && p.team === G.players[0].team ? '<span class="tag">Tu pareja</span>' : ''}
      ${G.phase === 'play'
        ? `<div class="backs">${'<i></i>'.repeat(Math.min(n, 9))}</div>
           <div class="count">${n} ${n === 1 ? 'ficha' : 'fichas'}</div>`
        : `<div class="open">${p.hand.map((t) => tileSVG(t[0], t[1], true)).join('') || '¡Sin fichas!'}</div>
           <div class="count"><b>${handPips(p)}</b> puntos</div>`}
      ${b ? `<div class="bubble${Date.now() - (UI.bubbleAt[i] || 0) < 80 ? " anim" : ""}">${b}</div>` : ""}
    </div>`;
  }).join('') + (MODES[G.mode].pozo
    ? `<div class="opp pozo"><div class="who">Montón</div><div class="count"><b>${G.pozo.length}</b> ${G.pozo.length === 1 ? 'ficha' : 'fichas'}</div></div>`
    : '');
}

function sideHTML(i, where) {
  const p = G.players[i];
  const turn = G.phase === 'play' && G.turn === i;
  const n = p.hand.length;
  const b = UI.bubbles[i];
  const body = G.phase === 'play'
    ? `<div class="sbacks">${'<i></i>'.repeat(Math.min(n, 9))}</div><div class="snum">${n}</div>`
    : `<div class="sopen">${p.hand.map((t) => tileSVG(t[0], t[1], true)).join('')}</div><div class="snum">${handPips(p)}<small>pts</small></div>`;
  return `<div class="sopp ${where}${turn ? ' turn' : ''}">
    <span class="avatar" style="background:${p.color}">${p.name[0]}</span>
    ${turn ? '<span class="thinking"><i></i><i></i><i></i></span>' : ''}
    ${body}
    ${b ? `<div class="sbubble${Date.now() - (UI.bubbleAt[i] || 0) < 80 ? ' anim' : ''}"><b>${p.name}</b>${b}</div>` : ''}
  </div>`;
}

function showBubble(pi, text) {
  if (pi === 0) return;
  UI.bubbles[pi] = text; UI.bubbleAt[pi] = Date.now();
  renderOpponents();
  setTimeout(() => { if (UI.bubbles[pi] === text) { delete UI.bubbles[pi]; if (G) renderOpponents(); } }, 2400);
}

function humanCanPlay() { return allMoves(0).length > 0; }

function renderStatus() {
  const st = $('#status');
  let txt = '', txt2 = '', mine = false;
  if (G.phase !== 'play') {
    const r = G.result;
    if (UI.reviewing && r) {
      txt = 'Así quedó la mesa';
      txt2 = r.tie ? 'Empate: nadie suma puntos'
                   : `+${r.points} ${r.points === 1 ? 'punto' : 'puntos'} para ${forName(r.winTeam)}`;
    } else if (G.phase === 'gameEnd') txt = 'Fin de la partida';
    else txt = r && r.tie ? 'Mano cerrada' : (r && r.winner === 0 ? '¡Ganaste la mano!' : 'Fin de la mano');
  } else if (G.turn === 0) {
    mine = true;
    if (UI.selected) txt = '¿Dónde la pones? Toca un ➕';
    else if (G.mustPlay) txt = `Te toca: pon el ${tileName(G.mustPlay)}`;
    else if (humanCanPlay()) txt = 'Te toca: elige una ficha';
    else if (G.pozo.length) txt = 'No tienes ficha que sirva: elige una del montón';
    else txt = 'No tienes ficha que sirva: pasa';
  } else {
    txt = `Juega ${G.players[G.turn].name}…`;
  }
  st.textContent = txt;
  if (txt2) {
    const sub = document.createElement('span');
    sub.className = 'status-sub';
    sub.textContent = txt2;
    st.appendChild(sub);
  }
  st.classList.toggle('two', !!txt2);
  st.classList.toggle('mine', mine);
}

function renderActions() {
  const a = $('#actions');
  const myTurn = G.phase === 'play' && G.turn === 0 && !UI.busy;
  a.classList.toggle('final', G.phase === 'gameEnd' && UI.reviewing);
  if (G.phase !== 'play' && UI.reviewing) {
    a.innerHTML = G.phase === 'gameEnd'
      ? `<button class="btn primary" data-act="again">Jugar otra partida</button><button class="btn" data-act="summary">Resultado</button><button class="btn" data-act="home">Ir al inicio</button>`
      : `<button class="btn" data-act="summary">Resumen</button><button class="btn primary" data-act="next">Siguiente mano ▶</button>`;
  } else if (myTurn && !humanCanPlay()) {
    a.innerHTML = G.pozo.length
      ? ''
      : `<button class="btn primary" data-act="pass">Paso</button>`;
  } else if (myTurn && UI.selected) {
    a.innerHTML = `<button class="btn" data-act="cancel">Cambiar de ficha</button>`;
  } else a.innerHTML = '';
}

function renderHand() {
  renderActions();
  const hand = $('#hand');
  const me = G.players[0];
  const myTurn = G.phase === 'play' && G.turn === 0 && !UI.busy;
  const n = me.hand.length;
  const cw = hand.clientWidth || window.innerWidth - 16;
  // Grande: la mano ocupa dos filas para que las fichas se vean mucho más grandes
  const perRow = settings.big ? Math.max(4, Math.min(7, Math.ceil(n / 2)))
                              : (n <= 7 ? Math.max(n, 5) : Math.min(10, Math.ceil(n / 2)));
  const gap = 8;
  // En pantallas bajas limitamos el tamaño para que quepan todas las filas y quede sitio para la mesa
  const rows = Math.ceil(n / perRow) || 1;
  const maxByHeight = Math.floor((window.innerHeight * 0.40 - 30 - 8 * (rows - 1)) / (2 * rows));
  let tw = Math.max(30, Math.min(72, maxByHeight, Math.floor((cw - gap * (perRow - 1) - 8) / perRow)));
  const review = G.phase !== 'play' && UI.reviewing;
  hand.classList.toggle('review', review);
  if (review && n) {
    // Mirando la mesa: la mano usa solo el sitio que sobra tras dejar un buen hueco para la mesa
    const used = ['.topbar', '#opponents', '#status', '#actions'].reduce((h, q) => h + $('#game ' + q).offsetHeight, 0);
    const free = $('#game').clientHeight - used - 40 - Math.max(150, window.innerHeight * 0.32);
    let best = 14;
    for (let r = 1; r <= 3; r++) {
      const per = Math.ceil(n / r);
      best = Math.max(best, Math.min(Math.floor((cw - gap * (per - 1) - 8) / per), Math.floor((free - gap * (r - 1)) / (2 * r))));
    }
    tw = Math.min(tw, best);
  }
  hand.classList.toggle('myturn', myTurn);
  hand.innerHTML = me.hand.map((t) => {
    const k = key(t);
    const ok = myTurn && movesFor(t).length > 0;
    const cls = ['ht', ok ? 'ok' : 'no'];
    if (UI.selected && UI.selected.key === k) cls.push('sel');
    if (UI.freshKey === k) cls.push('fresh');
    return `<button class="${cls.join(' ')}" data-key="${k}" style="width:${tw}px;height:${tw * 2}px" aria-label="Ficha ${t[0]} y ${t[1]}">${tileSVG(t[0], t[1], true)}</button>`;
  }).join('');
  UI.freshKey = null;
}

/* ================= TOQUES DEL JUGADOR ================= */
function onHandTap(e) {
  const btn = e.target.closest('.ht'); if (!btn || !G) return;
  audio();
  if (G.phase !== 'play' || G.turn !== 0 || UI.busy) { shake(btn); sndNope(); return; }
  const t = G.players[0].hand.find((h) => key(h) === btn.dataset.key);
  const sides = movesFor(t);
  if (!sides.length) {
    shake(btn); sndNope();
    flashStatus(G.mustPlay ? `Primero hay que poner el ${tileName(G.mustPlay)}` : 'Esa ficha no sirve ahora');
    return;
  }
  if (UI.selected && UI.selected.key === key(t)) { UI.selected = null; render(); return; }
  const e2 = ends();
  if (sides.length === 1) { place(0, t, sides[0]); return; }
  // Cabe en los dos lados: si da igual, la ponemos en la rama más corta
  const resL = resultingEnds({ tile: t, side: 'L' }).slice().sort().join();
  const resR = resultingEnds({ tile: t, side: 'R' }).slice().sort().join();
  if (resL === resR || (e2 && e2[0] === e2[1])) {
    place(0, t, G.origin <= G.line.length - 1 - G.origin ? 'L' : 'R');
    return;
  }
  UI.selected = { key: key(t), tile: t, sides };
  render();
}
function onBoardTap(e) {
  const g = e.target.closest('.slot');
  if (!g || !UI.selected || G.turn !== 0) { if (UI.selected && !g) { UI.selected = null; render(); } return; }
  place(0, UI.selected.tile, g.dataset.side);
}
function onActionTap(e) {
  const b = e.target.closest('[data-act]'); if (!b || !G) return;
  audio();
  const act = b.dataset.act;
  if (act === 'pass') {
    doPass(0);
  } else if (act === 'cancel') {
    UI.selected = null; render();
  } else if (act === 'summary') {
    showRoundDialog(true);
  } else if (act === 'next') {
    UI.reviewing = false; newRound();
  } else if (act === 'again') {
    UI.reviewing = false; newGame(G.mode);
  } else if (act === 'home') {
    UI.reviewing = false; G = null; saveGame(); show('home');
  }
}
function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
let statusTimer = null;
function flashStatus(txt) {
  const st = $('#status'); st.textContent = txt;
  clearTimeout(statusTimer); statusTimer = setTimeout(() => G && renderStatus(), 2200);
}

/* ================= VENTANAS ================= */
let dialogHandler = null, dialogClosable = true;
function openDialog(html, handler, closable = true) {
  $('#dialog').innerHTML = html;
  dialogHandler = handler; dialogClosable = closable;
  $('#overlay').hidden = false;
}
function closeDialog() { $('#overlay').hidden = true; dialogHandler = null; }
function confirmDialog(text, yes, onYes) {
  openDialog(`<h2>${text}</h2>
    <button class="btn big red" data-act="yes">${yes}</button>
    <button class="btn big ghost" data-act="no">No, volver</button>`,
  (a) => { closeDialog(); if (a === 'yes') onYes(); });
}
function openMenu() {
  openDialog(`<h2>Menú</h2>
    <button class="btn big primary" data-act="resume">Seguir jugando</button>
    <button class="btn big ghost" data-act="new">Nueva partida</button>
    <button class="btn big ghost" data-act="help">¿Cómo se juega?</button>
    <button class="btn big ghost" data-act="settings">Ajustes</button>
    <button class="btn big ghost" data-act="home">Ir al inicio</button>`,
  (a) => {
    closeDialog();
    if (a === 'new') confirmDialog('¿Empezar una partida nueva?<br><small>Se perderá la actual.</small>', 'Sí, nueva partida', () => { clearTimers(); show('setup'); });
    else if (a === 'help') show('help');
    else if (a === 'settings') show('settings');
    else if (a === 'home') { clearTimers(); show('home'); }
  });
}

/* ================= NAVEGACIÓN ================= */
let prevScreen = 'home';
function show(id) {
  const cur = $('.screen.active');
  if (cur && (id === 'help' || id === 'settings')) prevScreen = cur.id;
  $$('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  if (id === 'home') refreshHome();
  const sc = $('#' + id + ' .scroll'); if (sc) sc.scrollTop = 0;
  if (id === 'setup') buildSetup();
  if (id === 'settings') buildSettings();
  if (id === 'help') fillHelpNames();
  if (id === 'game') {
    requestWakeLock();
    if (G && G.phase === 'play') { render(); schedule(); }
    else if (G) { render(); showRoundDialog(); }
  } else {
    clearTimeout(UI.timer);
  }
  if (id !== 'home') history.pushState({ s: id }, '');
}
function goBack() {
  if (!$('#overlay').hidden) {
    if (dialogClosable) closeDialog();
    return;
  }
  const cur = $('.screen.active').id;
  if (cur === 'game') openMenu();
  else if (cur === 'help' || cur === 'settings') show(prevScreen === 'game' && G ? 'game' : prevScreen);
  else if (cur === 'setup') show('home');
}
window.addEventListener('popstate', () => {
  const cur = $('.screen.active').id;
  if (cur === 'home' && $('#overlay').hidden) return;  // en el inicio, "atrás" sale de la app
  goBack();
  if ($('.screen.active').id !== 'home' && history.state == null) history.pushState({ s: 'x' }, '');
});

function refreshHome() {
  $('#btnContinue').hidden = !(G && G.phase !== 'gameEnd');
  $('#btnInstall').hidden = isInstalled();
}

/* ---------- instalar como app / pantalla completa ---------- */
let installEvent = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; refreshHome(); });
window.addEventListener('appinstalled', () => { installEvent = null; refreshHome(); });
function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches ||
         window.matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
}
async function installApp() {
  if (installEvent) {
    installEvent.prompt();
    try { await installEvent.userChoice; } catch (e) {}
    installEvent = null; refreshHome();
    return;
  }
  openDialog(`<h2>Instalar el dominó</h2>
    <p style="text-align:left">1. Toca los <b>tres puntitos ⋮</b> de arriba a la derecha de Chrome.</p>
    <p style="text-align:left">2. Toca <b>«Añadir a pantalla de inicio»</b> o <b>«Instalar aplicación»</b>.</p>
    <p style="text-align:left">3. Si te pregunta, elige <b>«Instalar»</b> (no «Crear acceso directo»).</p>
    <button class="btn big primary" data-act="ok">Entendido</button>`, () => closeDialog());
}
/* Si se abre desde el navegador (no instalada), al menos ocultamos la barra de direcciones */
function goFullscreen() {
  if (isInstalled() || document.fullscreenElement) return;
  const el = document.documentElement;
  if (el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}

/* ---------- elegir partida ---------- */
function seg(el, options, current, onChange) {
  el.innerHTML = options.map(([v, label]) => `<button data-v="${String(v)}" class="${String(v) === String(current) ? 'sel' : ''}">${label}</button>`).join('');
  el.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const opt = options.find(([v]) => String(v) === b.dataset.v);
    el.querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x === b));
    onChange(opt[0]);
  };
}
function buildSetup() {
  $('#modeList').innerHTML = Object.entries(MODES).map(([k, m]) =>
    `<button class="mode${k === settings.mode ? ' sel' : ''}" data-mode="${k}"><span class="mi">${m.icon}</span><span><b>${m.name}</b><span>${withNames(m.desc)}</span></span></button>`
  ).join('');
  $('#modeList').onclick = (e) => {
    const b = e.target.closest('.mode'); if (!b) return;
    settings.mode = b.dataset.mode; saveSettings();
    $$('.mode').forEach((x) => x.classList.toggle('sel', x === b));
  };
  seg($('#segTarget'), [[50, '50'], [100, '100'], [150, '150'], [200, '200']], settings.target, (v) => { settings.target = v; saveSettings(); });
  seg($('#segLevel'), [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']], settings.difficulty, (v) => { settings.difficulty = v; saveSettings(); });
}
function buildSettings() {
  seg($('#segSpeed'), [['lenta', 'Lenta'], ['normal', 'Normal'], ['rapida', 'Rápida']], settings.speed, (v) => { settings.speed = v; saveSettings(); });
  seg($('#segSound'), [[true, 'Sí'], [false, 'No']], settings.sound, (v) => { settings.sound = v; saveSettings(); if (v) sndClack(); });
  const preview = () => { $('#colorPreview').innerHTML = [[1, 2], [3, 4], [5, 6]].map(([a, b]) => tileSVG(a, b, true)).join(''); };
  seg($('#segSize'), [[false, 'Normal'], [true, 'Grande']], settings.big, (v) => { settings.big = v; saveSettings(); });
  seg($('#segColors'), [[false, 'Negros'], [true, 'De colores']], settings.colors, (v) => { settings.colors = v; saveSettings(); preview(); });
  preview();
  const me = $('#nmMe');
  me.value = myName();
  me.oninput = () => { settings.myName = me.value; saveSettings(); applyNames(); };
  me.onblur = () => { me.value = myName(); };
  me.onkeydown = (e) => { if (e.key === 'Enter') me.blur(); };
  const inputs = { r1: '#nmR1', p1: '#nmP1', p2: '#nmP2', p3: '#nmP3' };
  Object.entries(inputs).forEach(([k, sel]) => {
    const el = $(sel);
    el.value = rivalName(k);
    el.placeholder = DEFAULT_NAMES[k];
    el.oninput = () => { settings.names = Object.assign({}, settings.names, { [k]: el.value }); saveSettings(); applyNames(); };
    el.onblur = () => { el.value = rivalName(k); };
    el.onkeydown = (e) => { if (e.key === 'Enter') el.blur(); };
  });
  $('#btnResetNames').onclick = () => {
    settings.names = Object.assign({}, DEFAULT_NAMES); saveSettings(); applyNames();
    Object.entries(inputs).forEach(([k, sel]) => { $(sel).value = rivalName(k); });
  };
}
function fillHelpNames() { $$('[data-name]').forEach((el) => { el.textContent = rivalName(el.dataset.name); }); }

/* ---------- pantalla siempre encendida mientras se juega ---------- */
let wakeLock = null;
async function requestWakeLock() {
  try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && $('#game').classList.contains('active')) requestWakeLock();
});

/* ================= ARRANQUE ================= */
function init() {
  injectDefs();
  // La ficha del inicio es el logo: siempre con los puntos negros, elija lo que elija en Ajustes
  const colors = settings.colors; settings.colors = false;
  $('#logoTile').innerHTML = tileSVG(6, 5, true);
  settings.colors = colors;
  $('#btnContinue').onclick = () => { goFullscreen(); show('game'); };
  $('#btnInstall').onclick = installApp;
  $('#btnNew').onclick = () => {
    if (G && G.phase !== 'gameEnd') confirmDialog('¿Empezar una partida nueva?<br><small>Se perderá la que tienes a medias.</small>', 'Sí, nueva partida', () => show('setup'));
    else show('setup');
  };
  $('#btnHelpHome').onclick = () => show('help');
  $('#btnSettingsHome').onclick = () => show('settings');
  $('#btnStart').onclick = () => { audio(); goFullscreen(); newGame(settings.mode); show('game'); };
  $('#btnMenu').onclick = openMenu;
  $$('[data-back]').forEach((b) => { b.onclick = () => history.back(); });
  $('#hand').addEventListener('click', onHandTap);
  $('#board').addEventListener('click', onBoardTap);
  $('#actions').addEventListener('click', onActionTap);
  $('#pile').addEventListener('click', onPileTap);
  $('#overlay').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (b && dialogHandler) dialogHandler(b.dataset.act);
    else if (e.target.id === 'overlay' && dialogClosable) closeDialog();
  });
  let rt, lastSize = innerWidth + 'x' + innerHeight;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { const sz = innerWidth + 'x' + innerHeight; if (sz !== lastSize) { lastSize = sz; render(); } }, 120);
  });
  refreshHome();
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !local) {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && $('#home').classList.contains('active') && $('#overlay').hidden) location.reload();
    });
  }
}
init();
