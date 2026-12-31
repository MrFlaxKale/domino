/* Dominó — juego sin publicidad, pensado para jugar con calma.
   Todo funciona en el propio teléfono: sin servidores, sin anuncios, sin datos personales. */
'use strict';

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

/* ================= CONFIGURACIÓN ================= */
const MODES = {
  uno:     { name: 'Uno contra uno',           desc: 'Tú contra un rival. Si no tienes ficha, robas del montón.', icon: '👥', players: 2, pozo: true,  teams: false },
  unoSin:  { name: 'Uno contra uno sin robar', desc: 'Tú contra un rival. Si no tienes ficha, pasas.',            icon: '✋', players: 2, pozo: false, teams: false },
  parejas: { name: 'Por parejas',              desc: 'Tú y tu pareja contra otros dos.',                     icon: '🤝', players: 4, pozo: false, teams: true },
  todos:   { name: 'Cuatro jugadores',         desc: 'Todos contra todos, cada uno para sí.',                 icon: '🎲', players: 4, pozo: false, teams: false },
};
/* Quién es quién. El jugador elige su personaje (cara y brazo, ver ARMS) y su nombre en «Nueva partida»;
   los demás salen al azar. Nadie cambia de sitio ni de cara hasta la partida siguiente: cada jugador lleva el suyo en who.
   A los demás se les puede cambiar el nombre en Ajustes */
const DEFAULT_NAMES = { abuelo: 'Antonio', abuela: 'Rosa', sombrero: 'Ramón', ana: 'Ana', carmen: 'Carmen', flequillo: 'Lucía', pepe: 'Pepe', luis: 'Luis', gorra: 'Dani' };
const PEOPLE = Object.keys(DEFAULT_NAMES);
const myWho = () => (PEOPLE.includes(settings.who) ? settings.who : 'abuelo');
function pickOthers(n) {
  const last = n === 1 && settings.lastRival;                                // uno contra uno: nunca dos veces seguidas el mismo
  const who = shuffle(PEOPLE.filter((w) => w !== myWho() && w !== last)).slice(0, n);
  if (n === 1) { settings.lastRival = who[0]; saveSettings(); }
  return who;
}
function cleanName(v, def) {
  const n = String(v || '').replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
  return n || def;
}
function myName() { return cleanName(settings.myName, ''); }
function nameOf(who) { return cleanName((settings.names || {})[who], DEFAULT_NAMES[who]); }
/* Si se cambia un nombre en Ajustes, también en la partida en curso */
function applyNames() {
  if (!G) return;
  G.players.forEach((p, i) => { if (i) p.name = nameOf(p.who); });
  if (G.result && G.result.hands) G.result.hands.forEach((h, i) => { h.name = G.players[i].name; });
  saveGame();
}
/* Lo guardado por versiones anteriores: los rivales eran siempre los mismos, y los nombres iban por sitio */
function updateOldData() {
  const old = { r1: 'ana', p1: 'pepe', p2: 'carmen', p3: 'luis', ab: 'abuelo' }, names = settings.names;
  if (names && Object.keys(old).some((k) => k in names)) {
    settings.names = {};
    Object.entries(old).forEach(([k, who]) => { if (names[k]) settings.names[who] = names[k]; });
    saveSettings();
  }
  if (G && G.players.some((p) => !PEOPLE.includes(p.who))) {
    const seats = G.players.length === 2 ? ['', 'ana'] : ['', 'pepe', 'carmen', 'luis'];
    G.players.forEach((p, i) => { p.who = !i ? myWho() : seats[i] === myWho() ? 'abuelo' : seats[i]; });
    saveGame();
  }
}
const THINK_MS = { normal: 1000, tranquila: 2500 };         // lo que piensan los rivales antes de jugar
const PIP_COLORS = { 1: '#1565c0', 2: '#2e7d32', 3: '#c62828', 4: '#6a1b9a', 5: '#e65100', 6: '#00838f' };

const DEFAULT_SETTINGS = { speed: 'normal', sound: true, colors: false, myName: '', who: 'abuelo',
                           target: 100, difficulty: 'normal', mode: 'uno' };
let settings = load('domino.settings', DEFAULT_SETTINGS);
settings = Object.assign({}, DEFAULT_SETTINGS, settings);
if (!THINK_MS[settings.speed]) settings.speed = settings.speed === 'lenta' ? 'tranquila' : 'normal';   // ajustes de versiones anteriores
delete settings.big;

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
/* Ruidos y tonos cortos con los que se hacen los golpes */
function thump(c, t, dest, vol) {
  const out = c.createGain(); out.gain.value = vol;
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 6; comp.attack.value = 0.001; comp.release.value = 0.12;
  const post = c.createGain(); post.gain.value = 2.3;
  out.connect(comp); comp.connect(post); post.connect(dest);
  const noise = (at, len, freq, q, vol, pow) => {
    const n = Math.floor(c.sampleRate * len), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, pow);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(out); src.start(t + at);
  };
  const tone = (at, f0, f1, len, vol, type) => {
    const o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(f1, t + at + len * 0.7);
    g.gain.setValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.001, t + at + len);
    o.connect(g); g.connect(out); o.start(t + at); o.stop(t + at + len + 0.02);
  };
  return { noise, tone };
}
/* Golpe seco de la ficha contra la mesa: chasquido + cuerpo de madera + grave + rebote */
function buildSlam(c, t, dest, strong) {
  const { noise, tone } = thump(c, t, dest, strong ? 1 : 0.85);
  noise(0, 0.045, 2700, 1.1, 1.9, 4);        // chasquido
  noise(0, 0.11, 620, 1.3, 1.5, 3);          // madera
  tone(0, 185, 62, 0.2, 0.75);               // grave de la mesa
  tone(0, 430, 300, 0.09, 0.35, 'triangle'); // cuerpo de la ficha
  noise(0.075, 0.03, 3100, 1.5, 0.45, 4);    // pequeño rebote
}
function sndSlam(strong) { const c = audio(); if (c) buildSlam(c, c.currentTime, c.destination, strong); }
/* Nudillos en la mesa: más hueco, corto y suave que la ficha */
function buildKnock(c, t, dest, vol) {
  const { noise, tone } = thump(c, t, dest, vol);
  noise(0, 0.022, 1500, 1.2, 0.8, 4);        // piel y hueso
  noise(0, 0.06, 430, 1.6, 1.1, 3);          // madera
  tone(0, 250, 150, 0.09, 0.6);              // hueco de la mesa
}
function sndKnock(vol) { const c = audio(); if (c) buildKnock(c, c.currentTime, c.destination, vol); }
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
  G = {
    mode, target: settings.target, difficulty: settings.difficulty,
    players: [myWho(), ...pickOthers(m.players - 1)].map((who, i) => ({ who, name: i ? nameOf(who) : (myName() || 'Tú'), human: i === 0, hand: [], team: m.teams ? i % 2 : i })),
    scores: new Array(m.teams ? 2 : m.players).fill(0),
    round: 0, nextStarter: null,
  };
  loadArms();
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
  dropFly();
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
  if (idx < 0 || UI.fly) return;
  // Dónde está la ficha en la mano, para que el brazo la coja de ahí
  let from = null;
  const ht = pi === 0 && $(`#hand .ht[data-key="${key(tile)}"]`);
  if (ht && canFly()) {
    const r = ht.getBoundingClientRect(), L = $('#armLayer').getBoundingClientRect();
    from = { x: r.left - L.left + r.width / 2, y: r.top - L.top + r.height / 2, w: r.width };
  }
  p.hand.splice(idx, 1);
  const [a, b] = tile;
  if (side === 'C' || !G.line.length) { G.line = [[a, b]]; G.origin = 0; }
  else if (side === 'L') { const e = G.line[0][0]; G.line.unshift(b === e ? [a, b] : [b, a]); G.origin++; }
  else { const e = G.line[G.line.length - 1][1]; G.line.push(a === e ? [a, b] : [b, a]); }
  G.lastKey = key(tile); UI.animKey = key(tile);
  G.mustPlay = null; G.passes = 0; UI.selected = null;
  const after = () => { if (!p.hand.length) endRound('domino', pi); else nextTurn(); };
  if (!canFly()) { sndSlam(isDouble(tile)); after(); return; }
  clearTimeout(UI.timer);
  UI.animKey = null; UI.busy = true;
  UI.fly = { key: key(tile), tile, pi, held: ht || null };
  render();
  flyTile(pi, tile, from, after);
}

/* ================= EL BRAZO QUE PONE LA FICHA ================= */
/* Visto desde arriba: un brazo coge la ficha, la levanta y la planta de golpe en la mesa.
   Cada personaje tiene el suyo (arms/*.webp): nueve posturas de la mano, el antebrazo y el brazo.
   Aquí se mueven como un brazo de verdad: hombro, codo, muñeca y dedos.
   La jugada ya está decidida cuando empieza; si algo la interrumpe (menú, cambiar de app…),
   settleFly() la termina al instante para que la partida nunca se quede a medias. */
const FLY_MS = 1120;                                        // desde que aparece el brazo hasta el golpe (los rivales, algo menos)
/* Momentos de la jugada, en partes del total: alarga la mano, coge la ficha y la lleva hasta su sitio (3.º).
   El antebrazo empieza a subir (4.º) antes de llegar, para que sea un solo gesto; arriba del todo (5.º), cae: el golpe es el final */
const STEPS = { mine: [0.225, 0.295, 0.75, 0.58, 0.885], other: [0, 0, 0.7, 0.49, 0.87] };
const RAISE = 0.62;                                         // cuánto sube el antebrazo sobre el codo (radianes)
const HOLD_MS = 170, BACK_MS = 470;                         // mano apoyada tras el golpe, y retirada
/* grip: dónde queda el centro de la ficha respecto a la muñeca (cm), de mano plana a mano cerrada.
   long: manga larga (la mano sale de dentro). lift y swing: cuánto levanta la ficha y cuánta curva hace */
const ARMS = {
  abuelo: { title: 'El abuelo', color: '#2fae6b', seat: 0, lift: 1, swing: 1, grip: [[-0.88, 15.9], [-1.61, 15], [-2.11, 14.28], [-2.46, 13.86]], knock: [-0.66, 9.58] },
  ana: { title: 'Ana', color: '#e2574c', seat: 2, lift: 0.9, swing: 1.3, grip: [[-0.78, 15.67], [-1.43, 14.79], [-1.85, 14.1], [-2.11, 13.7]], knock: [-0.57, 9.55] },
  pepe: { title: 'Pepe', color: '#8e5bd6', seat: 1, lift: 1.25, swing: 0.6, grip: [[-0.96, 15.9], [-1.77, 15], [-2.35, 14.28], [-2.77, 13.86]], knock: [-0.74, 9.58] },
  carmen: { title: 'Carmen', color: '#2f8fe6', seat: 2, lift: 0.9, swing: 1.2, long: true, grip: [[-0.82, 15.67], [-1.49, 14.79], [-1.94, 14.1], [-2.24, 13.7]], knock: [-0.6, 9.55] },
  abuela: { title: 'La abuela', color: '#c07ab0', seat: 0, lift: 0.85, swing: 1.2, long: true, grip: [[-0.78, 15.67], [-1.43, 14.79], [-1.85, 14.1], [-2.11, 13.7]], knock: [-0.57, 9.55] },
  sombrero: { title: 'El del sombrero', color: '#5fa889', seat: 0, lift: 1.1, swing: 0.8, grip: [[-0.91, 15.9], [-1.67, 15], [-2.21, 14.28], [-2.58, 13.86]], knock: [-0.69, 9.58] },
  gorra: { title: 'El de la gorra', color: '#e0b020', seat: 0, lift: 1.2, swing: 1.1, long: true, grip: [[-0.84, 15.9], [-1.54, 15], [-2, 14.28], [-2.31, 13.86]], knock: [-0.62, 9.58] },
  flequillo: { title: 'La del flequillo', color: '#22a39a', seat: 0, lift: 0.95, swing: 1.4, long: true, grip: [[-0.77, 15.67], [-1.4, 14.79], [-1.82, 14.1], [-2.07, 13.7]], knock: [-0.56, 9.55] },
  luis: { title: 'Luis', color: '#f08a24', seat: 3, lift: 1.1, swing: 0.9, long: true, left: true, grip: [[-0.87, 15.9], [-1.58, 15], [-2.08, 14.28], [-2.41, 13.86]], knock: [-0.65, 9.58] },
};
const ARM_CELLS = { hand: { x: -8, y: -4, w: 15, h: 24, ppc: 24 }, fore: { x: -7, y: -31, w: 14, h: 35, ppc: 20, sx: 1800, sy: 0 }, upper: { x: -8, y: -44, w: 16, h: 50, ppc: 14, sx: 2080, sy: 0 } };
const FORE_CM = 25, UPPER_CM = 30;
const ARM = { list: [], raf: 0, sheets: {} };
const armOf = (pi) => G.players[pi].who;
const seatOf = (pi) => (G.players.length === 2 && pi ? 2 : pi);              // 0 abajo, 1 derecha, 2 arriba, 3 izquierda
/* La luz viene siempre del mismo lado, así que hay un dibujo por cada sitio donde se sienta: ana.webp, ana-0.webp */
const sheetOf = (pi) => { const who = armOf(pi), seat = seatOf(pi); return ARMS[who].seat === seat ? who : `${who}-${seat}`; };
/* La cara de cada jugador (faces/*.webp): la misma persona que su brazo, sobre un fondo de su color.
   Se guardan ya cargadas para que no parpadeen al redibujar la pantalla. Si una no carga, sale la inicial */
const FACES = {};
function loadFaces() { for (const n of Object.keys(ARMS)) if (!FACES[n]) { FACES[n] = new Image(); FACES[n].src = `faces/${n}.webp`; } }
function faceHTML(who, name) {
  return `<span class="face" style="background-color:${ARMS[who].color}"><img src="faces/${who}.webp" alt="${name}" decoding="sync" onerror="this.replaceWith(this.alt.slice(0, 1))"></span>`;
}
const THINKING = '<span class="thinking"><i></i><i></i><i></i></span>';
const avatarHTML = (pi, turn) => `<span class="avatar">${faceHTML(armOf(pi), G.players[pi].name)}${turn ? THINKING : ''}</span>`;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = { out: (t) => 1 - Math.pow(1 - t, 3), inOut: (t) => t * t * (3 - 2 * t), in: (t) => t * t * t };

function armCell(part, frame) {
  const c = ARM_CELLS[part];
  return part === 'hand' ? { ...c, sx: (frame % 5) * 360, sy: Math.floor(frame / 5) * 576 } : c;
}
function loadArm(name) {
  if (ARM.sheets[name]) return;
  const s = ARM.sheets[name] = { img: new Image(), ready: false, shadows: {} };
  s.img.onload = () => {
    // Las sombras: la silueta de cada pieza, pequeña y difuminada
    const make = (part, frame) => {
      const c = armCell(part, frame), k = 5, pad = 2, cv = document.createElement('canvas');
      cv.width = (c.w + pad * 2) * k; cv.height = (c.h + pad * 2) * k;
      const x = cv.getContext('2d');
      x.shadowColor = '#03140a'; x.shadowBlur = 5; x.shadowOffsetX = 1000;
      x.drawImage(s.img, c.sx, c.sy, c.w * c.ppc, c.h * c.ppc, pad * k - 1000, pad * k, c.w * k, c.h * k);
      s.shadows[part + (frame || 0)] = cv;
    };
    for (let i = 0; i <= KNOCK.frame; i++) make('hand', i);
    make('fore', 0); make('upper', 0);
    s.ready = true;
  };
  s.img.onerror = () => { delete ARM.sheets[name]; };
  s.img.src = `arms/${name}.webp`;
}
function loadArms() {
  if (!G) return;
  const need = G.players.map((_, pi) => sheetOf(pi));
  Object.keys(ARM.sheets).forEach((n) => { if (!need.includes(n)) delete ARM.sheets[n]; });      // los que ya no juegan, fuera de la memoria
  need.forEach(loadArm);
}

function canFly() {
  return $('#game').classList.contains('active') && document.visibilityState === 'visible' && !!Element.prototype.animate
    && !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* Paso: el puño toca dos veces la mesa, como en una partida de verdad. Es más corto que poner una ficha, porque se pasa mucho.
   Primer toque, segundo toque, lo que se queda apoyado y lo que tarda en irse (ms); frame: el dibujo del puño */
const KNOCK = { one: 330, two: 520, hold: 90, back: 380, frame: 9 };
function knockPath(f, t) {
  const { rest, to } = f, { one, two, hold, back, frame } = KNOCK, lift = one * 0.7;
  const k = ease.inOut(clamp((t - two - hold) / back, 0, 1)), q = t < lift ? ease.out(t / lift) : 1 - k;
  const fall = clamp((t - lift) / (one - lift), 0, 1), b = clamp((t - one) / (two - one), 0, 1);
  const up = t < one ? 0.8 * ease.inOut(clamp(t / lift, 0, 1)) * (1 - fall * fall) : 2.1 * b * (1 - b);       // baja, bota y vuelve a bajar
  return { p: { x: mix(rest.x, to.x, q), y: mix(rest.y, to.y, q) }, z: 0.45 * Math.sin(Math.min(1, k * 1.6) * Math.PI / 2), up, wind: 0.4 * Math.sin(Math.PI * k), frame, open: 0, carry: 1 };
}
/* Dónde está todo en el instante t (ms). Solo depende de t: nunca puede dar saltos */
function armPath(f, t) {
  if (f.knock) return knockPath(f, t);
  const { hit, u, side, start, to, rest, reach, style } = f;
  const [a, b, c, e, d] = STEPS[reach ? 'mine' : 'other'].map((k) => k * hit);
  const seg = (x, y) => clamp((t - x) / (y - x), 0, 1);
  const between = (p, q, k) => ({ x: mix(p.x, q.x, k), y: mix(p.y, q.y, k) });
  const low = 0.5 * style.lift;                   // altura a la que lleva la ficha
  let p, z, up = 0, wind = 0, frame, carry = 0;
  if (t < a) {                                    // alarga la mano hacia la ficha
    const k = seg(0, a); p = between(rest, start, ease.out(k)); z = mix(0.5, 0, ease.inOut(k)); frame = k < 0.75 ? mix(0, 3, k / 0.75) : mix(3, 6, (k - 0.75) * 4);
  } else if (t < b) { p = start; z = 0; frame = mix(6, 8, seg(a, b)); }
  else if (t < d) {                               // la lleva hasta su sitio y, sin pararse, va subiendo el antebrazo: es un solo gesto
    const k = seg(b, c), q = ease.inOut(k), arc = Math.sin(Math.PI * q) * 3 * u * style.swing;
    p = between(start, to, q); p.x += side.x * arc; p.y += side.y * arc;
    z = mix(reach ? 0 : 0.5, low, ease.out(k)); wind = ease.inOut(k) * 0.4; frame = 8; carry = q;
    up = ease.inOut(seg(e, d));
  }
  else if (t < hit) {                             // ¡y golpe!
    const k = seg(d, hit), q = k * k * (1.6 - 0.6 * k); p = to; up = 1 - q; z = low * (1 - q); wind = 0.4 * (1 - q); frame = mix(8, 5, q); carry = 1;
  } else {
    const s = t - hit, h = Math.min(1, s / HOLD_MS), k = ease.inOut(clamp((s - HOLD_MS) / BACK_MS, 0, 1));
    p = between(to, rest, k); z = s < HOLD_MS ? 0.07 * Math.sin(Math.PI * h) * (1 - h) : 0.55 * Math.sin(Math.min(1, k * 1.6) * Math.PI / 2);
    frame = s < HOLD_MS * 0.6 ? 5 : s < HOLD_MS + 90 ? mix(5, 3, (s - HOLD_MS * 0.6) / (HOLD_MS * 0.4 + 90)) : mix(3, 0, clamp((s - HOLD_MS - 90) / 200, 0, 1));
    wind = 0.5 * Math.sin(Math.PI * k); carry = 1;
  }
  return { p, z, up, wind, frame: Math.round(frame), open: frame, carry };
}
function armPose(f, t) {
  const { u, n, side, edge, off, arm } = f, q = armPath(f, t);
  const dot = (v, w) => v.x * w.x + v.y * w.y, ang = (v) => Math.atan2(v.x, -v.y), turn = side.x * -n.y + side.y * n.x;   // +1: el lado de la mano queda a la derecha
  const g = clamp(q.open - 5, 0, 3), g0 = arm.grip[Math.floor(g)], g1 = arm.grip[Math.ceil(g)], grip = f.knock ? arm.knock : [0, 1].map((i) => mix(g0[i], g1[i], g % 1)), kh = 1 + 0.13 * q.z, my = 1 - 0.13 * q.wind;
  // La muñeca se queda un poco atrás cuando la mano se mueve de lado
  const before = armPath(f, Math.max(0, t - 45)).p, lag = clamp(dot({ x: q.p.x - before.x, y: q.p.y - before.y }, side) / u * 0.05, -0.2, 0.2);
  const seat = ang(n);
  let wrist = { x: q.p.x - n.x * 14 * u, y: q.p.y - n.y * 14 * u }, hand = seat, elbow, shoulder, fa;
  for (let i = 0; i < 4; i++) {
    const rel = { x: wrist.x - edge.x, y: wrist.y - edge.y };
    // Hacia dónde apunta el brazo: siempre hacia la mesa y poco cruzado (el cuerpo también acompaña)
    const lean = clamp(Math.atan2(dot(rel, side) - off, Math.max(dot(rel, n) + 34 * u, 30 * u)) * 0.55, -0.42, 0.42);
    const dir = { x: n.x * Math.cos(lean) + side.x * Math.sin(lean), y: n.y * Math.cos(lean) + side.y * Math.sin(lean) };
    const perp = { x: side.x * Math.cos(lean) - n.x * Math.sin(lean), y: side.y * Math.cos(lean) - n.y * Math.sin(lean) };
    const A = UPPER_CM * u, B = FORE_CM * u, far = Math.hypot(rel.x + n.x * 22 * u - side.x * off, rel.y + n.y * 22 * u - side.y * off);
    const d = clamp(far, 48 * u, 53.4 * u) - q.wind * 0.8 * u;            // lejos, el brazo se estira… y el cuerpo se inclina
    shoulder = { x: wrist.x - dir.x * d, y: wrist.y - dir.y * d };
    const x = (d * d + A * A - B * B) / (2 * d), y = Math.sqrt(Math.max(0, A * A - x * x));
    elbow = { x: shoulder.x + dir.x * x + perp.x * y, y: shoulder.y + dir.y * x + perp.y * y };
    fa = { x: wrist.x - elbow.x, y: wrist.y - elbow.y };
    const open = Math.atan2(dot(fa, side), dot(fa, n));                       // giro del antebrazo hacia su lado
    const bent = clamp(open * 0.5 - lag, open - 0.3, open + 0.3);             // la muñeca corrige, con tope
    hand = seat + turn * bent;
    const gx = grip[0] * turn * u * kh, gy = grip[1] * u * kh * my;
    wrist = { x: q.p.x - (Math.cos(hand) * gx + Math.sin(hand) * gy), y: q.p.y - (Math.sin(hand) * gx - Math.cos(hand) * gy) };
  }
  // El antebrazo sube girando sobre el codo, que no se mueve: visto desde arriba se acorta y la mano se acerca a la vista
  const al = q.up * RAISE * arm.lift, tilt = Math.cos(al * 1.1), near = 1 + 0.4 * Math.sin(al);
  wrist = { x: elbow.x + (wrist.x - elbow.x) * Math.cos(al), y: elbow.y + (wrist.y - elbow.y) * Math.cos(al) };
  const gx = grip[0] * turn * u * kh * near, gy = grip[1] * u * kh * my * near * tilt;
  const p = al ? { x: wrist.x + Math.cos(hand) * gx + Math.sin(hand) * gy, y: wrist.y + Math.sin(hand) * gx - Math.cos(hand) * gy } : q.p;
  // Alturas sobre la mesa (cm): separan la sombra de la muñeca y de la ficha
  const hWrist = FORE_CM * Math.sin(al), hTile = hWrist + 13 * Math.sin(al * 1.1);
  fa = { x: wrist.x - elbow.x, y: wrist.y - elbow.y };
  return { ...q, p, wrist, elbow, shoulder, hand, kh: kh * near, my: my * tilt, tilt, near, hWrist, hTile, turn, fore: ang(fa), foreK: Math.hypot(fa.x, fa.y) / (FORE_CM * u), upper: ang({ x: elbow.x - shoulder.x, y: elbow.y - shoulder.y }) };
}

function drawArm(f, t) {
  const o = armPose(f, t), { u } = f, sh = ARM.sheets[f.name];
  // La luz viene de arriba a la izquierda: cuanto más alto, más lejos cae la sombra
  const drop = (p, z, cm, k = 1) => ({ x: p.x + (z * 1.9 * k + cm * 0.25) * u + 3 * k, y: p.y + (z * 2.9 * k + cm * 0.38) * u + 5 * k });
  if (!f.taken && t >= f.grab) f.take();
  if (!f.landed) {
    const k = mix(f.k0, 1, o.carry) * (1 + 0.16 * o.z), rot = mix(f.rot0, 0, ease.inOut(clamp(o.carry * 1.25, 0, 1))), h = o.hand * 180 / Math.PI, s = drop(o.p, o.z, o.hTile, 0.9);
    const lean = (big) => `rotate(${h}deg) scale(${k * big},${k * big * o.tilt}) rotate(${rot - h}deg)`;       // se inclina con la mano
    f.tile.style.transform = `translate(${o.p.x}px,${o.p.y}px) ${lean(o.near)}`;
    f.tileSh.style.transform = `translate(${s.x}px,${s.y}px) ${lean(1)}`;
    // Al subir el antebrazo la ficha se inclina y asoma su canto por el lado de los dedos. De frente, desde arriba, no se ve
    const L = 0.36 * f.tw * Math.sqrt(1 - o.tilt * o.tilt) / o.tilt, a = o.hand - rot * Math.PI / 180, edge = [];
    if (L > 0.4) {
      const n = Math.ceil(L / 1.2);
      for (let i = 1; i <= n; i++) edge.push(`${(Math.sin(a) * L * i / n).toFixed(2)}px ${(-Math.cos(a) * L * i / n).toFixed(2)}px 0 ${i < n ? '-.3px #e6dcc2' : '.4px #5b4a36'}`);
    }
    f.tile.style.boxShadow = edge.join();
  }
  if (!sh || !sh.ready) return;
  const put = (ctx, shadow, part, frame, at, a, kx, ky) => {
    const c = armCell(part, frame), D = shadow ? ARM.dprS : ARM.dpr;
    ctx.setTransform(D, 0, 0, D, 0, 0); ctx.translate(at.x, at.y); ctx.rotate(a); ctx.scale(u * kx * o.turn, u * ky);
    if (shadow) ctx.drawImage(sh.shadows[part + (frame || 0)], c.x - 2, -(c.y + c.h) - 2, c.w + 4, c.h + 4);
    else ctx.drawImage(sh.img, c.sx, c.sy, c.w * c.ppc, c.h * c.ppc, c.x, -(c.y + c.h), c.w, c.h);
  };
  const all = (ctx, shadow) => {
    const wrist = shadow ? drop(o.wrist, o.z, o.hWrist) : o.wrist, elbow = shadow ? drop(o.elbow, o.z, 0, 1.4) : o.elbow;
    const fx = wrist.x - elbow.x, fy = wrist.y - elbow.y, big = shadow ? 1 / o.near : 1;
    const hand = () => put(ctx, shadow, 'hand', o.frame, wrist, o.hand, o.kh * big, o.kh * o.my * big);
    const len = Math.hypot(fx, fy) / (FORE_CM * u), turned = Math.atan2(fx, -fy);
    const fore = () => {
      if (shadow) { put(ctx, true, 'fore', 0, wrist, turned, 1, len); return; }
      // La muñeca está más cerca de la vista que el codo: se dibuja en franjas, cada vez más anchas hacia la mano
      const c = ARM_CELLS.fore, N = 50, h = c.h / N, top = c.y + c.h, thin = 1 + 0.04 * o.z;
      ctx.setTransform(ARM.dpr, 0, 0, ARM.dpr, 0, 0); ctx.translate(wrist.x, wrist.y); ctx.rotate(turned); ctx.scale(u * o.turn, u * len);
      for (let i = N - 1; i >= 0; i--) {
        const w = mix(o.kh, thin, clamp(((i + 0.5) * h - top) / FORE_CM, 0, 1)), more = i < N - 1 ? 1 : 0;      // un píxel de solape
        ctx.drawImage(sh.img, c.sx, c.sy + i * h * c.ppc, c.w * c.ppc, h * c.ppc + more, c.x * w, i * h - top, c.w * w, h + more / c.ppc);
      }
    };
    put(ctx, shadow, 'upper', 0, elbow, o.upper, 1 + 0.04 * o.z, 1);
    if (f.arm.long) { hand(); fore(); } else { fore(); hand(); }
  };
  all(ARM.ctxS, true); all(ARM.ctx, false);
}
function armStage(W, H) {
  const layer = $('#armLayer');
  if (!ARM.cv) {
    ARM.cvS = document.createElement('canvas'); ARM.cvS.className = 'arm-shadows';
    ARM.tiles = document.createElement('div');
    ARM.cv = document.createElement('canvas');
    ARM.ctxS = ARM.cvS.getContext('2d'); ARM.ctx = ARM.cv.getContext('2d');
    layer.replaceChildren(ARM.cvS, ARM.tiles, ARM.cv);
  }
  ARM.dpr = Math.min(2, window.devicePixelRatio || 1); ARM.dprS = 0.5;
  const size = (cv, d) => { const w = Math.ceil(W * d), h = Math.ceil(H * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };
  size(ARM.cv, ARM.dpr); size(ARM.cvS, ARM.dprS);
}
function armFrame() {
  const now = performance.now();
  [ARM.ctx, ARM.ctxS].forEach((c) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); });
  ARM.list = ARM.list.filter((f) => now - f.t0 < f.end);
  ARM.list.forEach((f) => drawArm(f, now - f.t0));
  ARM.raf = ARM.list.length ? requestAnimationFrame(armFrame) : 0;
}
/* Quita todos los brazos de la pantalla */
function clearArms() {
  if (!ARM.cv) return;
  cancelAnimationFrame(ARM.raf); ARM.list = []; ARM.tiles.innerHTML = ''; armFrame();
}

/* Medidas de una jugada: seat 0 abajo, 1 derecha, 2 arriba, 3 izquierda; to y from, centros de la ficha */
function armSetup(seat, arm, W, H, tw, to, from) {
  const n = [{ x: 0, y: -1 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 0 }][seat];      // hacia la mesa
  const edge = [{ x: W / 2, y: H }, { x: W, y: H * 0.45 }, { x: W / 2, y: 0 }, { x: 0, y: H * 0.45 }][seat];
  const sg = arm.left ? -1 : 1, side = { x: -n.y * sg, y: n.x * sg };        // el lado de la mano con la que juega
  const dot = (v, w) => v.x * w.x + v.y * w.y, rel = (p) => ({ x: p.x - edge.x, y: p.y - edge.y });
  // Píxeles por centímetro: a escala con la ficha y con la mesa. Es igual para todos y en toda la partida:
  // el brazo mide siempre lo mismo, y llega a la otra punta sin que se vea el hombro
  const u = Math.max(clamp(tw / 3.3, 8.5, 15), H * 0.8 / 57, W * 0.85 / 57);
  const off = Math.min(6 * u, (seat % 2 ? H : W) * 0.3);
  const lat = (dot(rel(from || to), side) + off) / 2;
  const rest = { x: edge.x + side.x * lat - n.x * 10 * u, y: edge.y + side.y * lat - n.y * 10 * u };
  return { u, n, side, edge, off, to, start: from || rest, rest, arm, style: arm, reach: !!from };
}
/* from: {x, y, w} de la ficha en la mano (solo el jugador). after(): lo que sigue tras el golpe */
function flyTile(pi, tile, from, after) {
  const el = $('#board .bt.flying');
  if (!el) { UI.fly = null; after(); return; }
  const L = $('#armLayer').getBoundingClientRect(), B = $('#boardWrap').getBoundingClientRect(), W = L.width, H = L.height;
  // Su sitio definitivo en la mesa (aunque la mesa se esté deslizando)
  const px = (k) => parseFloat(el.style[k]), r = { left: B.left + px('left'), top: B.top + px('top'), width: px('width'), height: px('height') };
  loadArms(); armStage(W, H);
  const vertical = r.height > r.width, tw = Math.min(r.width, r.height);     // ancho de la ficha en la mesa
  const to = { x: r.left - L.left + r.width / 2, y: r.top - L.top + r.height / 2 };
  const seat = seatOf(pi), name = sheetOf(pi), arm = ARMS[armOf(pi)];
  // La ficha se dibuja como quedará en la mesa y empieza girada como estaba en la mano
  const first = Number(el.dataset.first);
  const rot0 = !from ? 0 : vertical ? (first === tile[0] ? 0 : 180) : (first === tile[0] ? 90 : -90);
  const box = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.style.cssText = `width:${r.width}px;height:${r.height}px;left:${-r.width / 2}px;top:${-r.height / 2}px`; d.innerHTML = html; ARM.tiles.appendChild(d); return d; };
  const f = UI.fly;
  Object.assign(f, {
    ...armSetup(seat, arm, W, H, tw, to, from), game: G, round: G.round, after, name, rot0, tw,
    k0: from ? from.w / tw : 1, hit: FLY_MS * (from ? 1 : 0.85),
    tileSh: box('fly-shadow', ''), tile: box('fly-tile', el.querySelector('svg').outerHTML), t0: performance.now(),
  });
  f.end = f.hit + HOLD_MS + BACK_MS;
  f.tile.style.borderRadius = tw * 0.14 + 'px';
  f.grab = from ? f.hit * STEPS.mine[1] : 0;
  f.tile.style.visibility = f.tileSh.style.visibility = 'hidden';
  f.take = () => {                                          // la mano la coge: deja su hueco entre las demás
    f.taken = true;
    f.tile.style.visibility = f.tileSh.style.visibility = 'visible';
    if (f.held) f.held.style.visibility = 'hidden';
  };
  f.land = () => {
    if (!f.taken) f.take();
    f.landed = true;
    f.tile.remove(); f.tileSh.remove();
    const t = $('#board .bt.flying'); if (t) t.classList.remove('flying');
    return t;
  };
  f.slam = () => {
    sndSlam(isDouble(tile));
    f.land();
    const ring = document.createElement('div'); ring.className = 'slam-ring';
    ring.style.cssText = `left:${to.x}px;top:${to.y}px;width:${tw * 3}px;height:${tw * 3}px`;
    ARM.tiles.appendChild(ring); setTimeout(() => ring.remove(), 400);
    // Tiembla la mesa entera, un instante; las fichas no se mueven unas respecto a otras
    $('#boardWrap').animate([{ transform: 'none' }, { transform: 'translate(3px,4px)' }, { transform: 'translate(-2px,-2px)' }, { transform: 'none' }], { duration: 170 });
  };
  f.t1 = setTimeout(f.slam, f.hit);
  f.t2 = setTimeout(() => { if (UI.fly === f) { UI.fly = null; if (G === f.game && G.round === f.round) after(); } }, f.hit + 380);
  ARM.list.push(f);
  if (!ARM.raf) armFrame();
}
/* El jugador pi toca la mesa con el puño y luego sigue la partida: after() */
function knock(pi, after) {
  const arm = ARMS[armOf(pi)], name = sheetOf(pi), sh = ARM.sheets[name], seat = seatOf(pi);
  if (!canFly() || !arm.knock || !sh || !sh.ready) { after(); return; }
  const at = (q) => { const r = $(q).getBoundingClientRect(), L = $('#armLayer').getBoundingClientRect(); return { left: r.left - L.left, right: r.right - L.left, top: r.top - L.top, bottom: r.bottom - L.top, w: L.width, h: L.height }; };
  const B = at('#boardWrap'), W = B.w, H = B.h, tile = $('#board .bt'), tw = tile ? Math.min(tile.offsetWidth, tile.offsetHeight) : 0;
  // Toca en el borde de la mesa, delante de él y por el lado de su mano: nadie cruza el brazo para pasar
  const { u, side } = armSetup(seat, arm, W, H, tw, { x: 0, y: 0 });
  let to;
  if (seat === 0) to = { x: W / 2 + side.x * W * 0.24, y: B.bottom - 2 * u };
  else if (seat === 2) to = { x: W / 2 + side.x * W * 0.24, y: B.top + 2.5 * u };
  else {
    const c = at(seat === 1 ? '#sideR .sopp' : '#sideL .sopp');
    to = { x: seat === 1 ? B.right - 2.5 * u : B.left + 2.5 * u, y: clamp(side.y < 0 ? c.top - 5 * u : c.bottom + 5 * u, B.top + 4 * u, B.bottom - 4 * u) };
  }
  clearTimeout(UI.timer);
  armStage(W, H);
  const f = UI.fly = { ...armSetup(seat, arm, W, H, tw, to), knock: true, pi, key: '', name, game: G, round: G.round, after, hit: KNOCK.two, end: KNOCK.two + KNOCK.hold + KNOCK.back, taken: true, landed: true, t0: performance.now() };
  UI.busy = true; render();
  const tap = (vol) => {
    sndKnock(vol);
    $('#boardWrap').animate([{ transform: 'none' }, { transform: 'translate(0,1.5px)' }, { transform: 'none' }], { duration: 90 });
  };
  f.t1 = setTimeout(() => { tap(0.8); f.t1 = setTimeout(() => tap(0.7), KNOCK.two - KNOCK.one); }, KNOCK.one);
  f.t2 = setTimeout(() => { if (UI.fly === f) { UI.fly = null; if (G === f.game && G.round === f.round) after(); } }, KNOCK.two + 150);
  ARM.list.push(f);
  if (!ARM.raf) armFrame();
}
/* Termina ya la jugada en curso (sin animación) */
function settleFly() {
  const f = UI.fly; if (!f) return;
  dropFly();
  if (f.after && G && G === f.game && G.round === f.round) f.after();
}
function dropFly() {
  const f = UI.fly; if (!f) return;
  clearTimeout(f.t1); clearTimeout(f.t2); UI.fly = null;
  if (f.land) f.land();
  ARM.list = ARM.list.filter((x) => x !== f);
}

function doPass(pi) {
  showBubble(pi, 'Paso');
  knock(pi, () => passed(pi));
}
function passed(pi) {
  const e = ends();
  if (e) e.forEach((v) => { if (!G.passedOn[pi].includes(v)) G.passedOn[pi].push(v); });
  G.passes++;
  if (G.passes >= G.players.length) { endRound('tranque'); return; }
  nextTurn();
}

function nextTurn() {
  G.turn = (G.turn + 1) % G.players.length;
  saveGame(); render(); schedule();
}

function clearTimers() { if (UI.reveal) UI.reveal.cancel(); clearTimeout(UI.timer); clearTimeout(UI.roundTimer); UI.busy = false; }

// Unas veces piensan un poco más y otras un poco menos, como las personas
function thinkMs() { return THINK_MS[settings.speed] * (0.75 + Math.random() * 0.5); }

function schedule() {
  clearTimeout(UI.timer);
  if (!G || G.phase !== 'play' || UI.fly || !$('#game').classList.contains('active')) return;
  const p = G.players[G.turn];
  if (p.human) {
    UI.busy = false;
    sndTurn();
    render();
  } else {
    UI.busy = true;
    UI.timer = setTimeout(aiTurn, thinkMs() + (canFly() ? 0 : 700));      // sin brazo, un poco más, para poder seguirlo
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
  if (drawn) UI.timer = setTimeout(go, Math.max(1000, thinkMs())); else go();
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
// Me toca robar. El montón no se abre solo: antes se ve la mesa tranquila, y se abre con el botón «Robar» (UI.drawing)
function humanMustDraw() { return G && G.phase === 'play' && G.turn === 0 && !humanCanPlay() && G.pozo.length > 0; }
function humanMustPick() { return humanMustDraw() && !UI.busy && UI.drawing; }
function openPile() { UI.drawing = true; UI.pileAt = Date.now(); render(); }
function pileHead(last, flash) {
  const e = ends();
  const need = e ? (e[0] === e[1] ? `un ${e[0]}` : `un ${e[0]} o un ${e[1]}`) : '';
  return `<div class="pile-head${flash ? ' new' : ''}">${last
    ? `<span class="pile-last">${tileSVG(last[0], last[1], false)}</span><span>Te salió el ${tileName(last)}: no sirve.<br><small>Coge otra${need ? ` · necesitas ${need}` : ''}</small></span>`
    : `<span>Elige una ficha del montón${need ? `<br><small>Necesitas ${need}</small>` : ''}</span>`}</div>`;
}
function renderPile() {
  const pile = $('#pile');
  if (UI.reveal) return;                                   // se está enseñando la ficha que ha salido
  if (!humanMustDraw()) UI.drawing = false;                // ya no hay que robar: la próxima vez, otra vez con el botón
  if (!humanMustPick()) { pile.hidden = true; pile.innerHTML = ''; UI.lastDrawn = null; return; }
  ensurePilePos();
  // El montón ocupa la mesa y la zona de la mano (mientras roba no puede jugar ninguna ficha)
  const wrap = $('#boardWrap'), game = $('#game');
  const top = wrap.getBoundingClientRect().top - game.getBoundingClientRect().top;
  pile.style.top = top + 'px';
  const cw = game.clientWidth - 16, ch = game.clientHeight - top - 10;
  const head = 64;
  const { tw, pos } = pileLayout(cw, ch - head - 4);
  let html = pileHead(UI.lastDrawn, UI.headFlash);
  UI.headFlash = false;
  G.pozoPos.forEach((p, i) => {
    const q = pos[p.id]; if (!q) return;
    html += `<button class="pt" data-i="${i}" data-id="${p.id}" data-rot="${q.rot}" aria-label="Ficha boca abajo" style="left:${q.cx - tw / 2}px;top:${head + q.cy - tw}px;width:${tw}px;height:${tw * 2}px;transform:rotate(${q.rot}deg)">${backSVG()}</button>`;
  });
  pile.innerHTML = html;
  pile.hidden = false;
}
/* Al tocar una ficha del montón se da la vuelta en su sitio, bien grande, para que se vea cuál ha salido.
   Si no sirve, va al aviso de arriba, que se ilumina. La ficha ya es del jugador desde el primer momento:
   lo demás es solo enseñarla, y se puede cortar cuando sea. */
function onPileTap(e) {
  const b = e.target.closest('.pt'); if (!b || Date.now() - UI.pileAt < 450) return;   // el segundo toque de un doble toque en «Robar» no coge ficha
  if (!UI.reveal) { if (humanMustPick()) pickFromPile(b); return; }
  if (!UI.reveal.seen) return;                             // un doble toque sin querer no cuenta
  UI.reveal.finish();                                      // con prisa: se toca otra y se sigue
  const next = $(`#pile .pt[data-id="${b.dataset.id}"]`);
  if (next && humanMustPick()) pickFromPile(next);
}
/* Una ficha con volumen: el dorso, la cara y el canto, que mide un tercio del ancho, como las de verdad.
   El canto son tablillas que siguen el contorno, con las esquinas redondas. Solo se ponen las que llegan a verse al girar. */
function solidTile(t, w) {
  const T = w * 0.36, hw = w * 0.49, hh = w * 0.99, r = w * 0.145, N = 4, step = Math.PI / 2 / N, walls = [];
  const wall = (x, y, a, len) => {
    const nx = Math.cos(a), ny = Math.sin(a); if (nx > -0.01 && ny < 0.01) return;
    const light = Math.round(80 + 9 * nx * -1 - 13 * ny);             // la luz viene de arriba
    walls.push(`<i style="width:${len + 0.8}px;height:${T}px;margin:${-T / 2}px 0 0 ${-(len + 0.8) / 2}px;--l:${light}%;transform:translate3d(${x}px,${y}px,0) rotateZ(${a + Math.PI / 2}rad) rotateX(90deg)"></i>`);
  };
  wall(-hw, 0, Math.PI, 2 * (hh - r)); wall(0, hh, Math.PI / 2, 2 * (hw - r));
  for (let q = 0; q < 4; q++) for (let j = 0; j < N; j++) {
    const a = q * Math.PI / 2 + (j + 0.5) * step, c = Math.cos(a), d = Math.sin(a), R = r * Math.cos(step / 2);
    wall(Math.sign(c) * (hw - r) + c * R, Math.sign(d) * (hh - r) + d * R, a, 2 * r * Math.sin(step / 2));
  }
  return `<div class="cuerpo"><div class="cara" style="transform:translateZ(${T / 2}px)">${backSVG()}<b></b></div>
    <div class="cara" style="transform:rotateY(180deg) translateZ(${T / 2}px)">${tileSVG(t[0], t[1], true)}<b></b></div><div class="canto">${walls.join('')}</div></div>`;
}
function pickFromPile(b) {
  audio();
  const pile = $('#pile'), tw = b.offsetWidth, rot = Number(b.dataset.rot), x = b.offsetLeft + tw / 2, y = b.offsetTop + tw;
  const t = pozoTake(Number(b.dataset.i));
  G.players[0].hand.push(t);
  const good = humanCanPlay(), more = !good && G.pozo.length > 0;
  UI.busy = true; UI.freshKey = key(t); UI.lastDrawn = good ? null : t;
  sndDraw(); saveGame();
  // La ficha, más grande y derecha, sin salirse del montón
  const k = clamp(74 / tw, 1.25, 2), W = pile.clientWidth, H = pile.clientHeight, hw = tw * k / 2;
  const cx = clamp(x, hw + 10, W - hw - 10), cy = clamp(y, 64 + hw * 2 + 6, Math.max(64 + hw * 2 + 6, H - hw * 2 - 10));
  // Se dibuja ya a su tamaño grande, para que se vea nítida, y empieza encogida
  const at = (px, py, r, s) => ({ transform: `translate(${px}px,${py}px) translate(-50%,-50%) rotate(${r}deg) scale(${s})` });
  const el = document.createElement('div');
  el.className = 'drawn' + (good ? ' good' : '');
  el.style.cssText = `width:${tw * k}px;height:${tw * k * 2}px;transform:${at(cx, cy, 0, 1).transform}`;
  el.innerHTML = `<div class="sombra"></div>${good ? '<div class="halo"></div>' : ''}${solidTile(t, tw * k)}`;
  b.remove(); pile.classList.add('showing'); pile.appendChild(el);
  const still = !el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const solid = el.querySelector('.cuerpo'), shade = el.querySelector('.sombra'), [backB, faceB] = el.querySelectorAll('.cara b');
  const turn = { duration: 620, easing: 'cubic-bezier(.35,.05,.3,1)' };
  if (!still) {                                            // se levanta, gira sobre su lado largo y queda un poco ladeada
    el.animate([at(x, y, rot, 1 / k), Object.assign(at(mix(x, cx, 0.7), mix(y, cy, 0.7), rot * 0.25, 1.06), { offset: 0.6 }), at(cx, cy, 0, 1)], turn);
    solid.animate([{ transform: 'rotateX(0deg) rotateY(0deg)' }, { transform: 'rotateX(14deg) rotateY(162deg)' }], turn);
    shade.animate([{ transform: 'translate(2px,3px)', opacity: 0.6 }, { transform: 'translate(7px,14px) scaleX(.5)', opacity: 0.8, offset: 0.5 }, { transform: 'translate(6px,11px)', opacity: 1 }], turn);
    if (good) el.querySelector('.halo').animate([{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], turn);      // brilla cuando ya se ve cuál es
    backB.animate([{ opacity: 0 }, { opacity: 0.4, offset: 0.5 }, { opacity: 0.4 }], turn);
    faceB.animate([{ opacity: 0.4 }, { opacity: 0.4, offset: 0.5 }, { opacity: 0 }], turn);
  }
  const timers = [], later = (f, ms) => timers.push(setTimeout(f, ms));
  const rv = UI.reveal = { seen: false, cancel() {
    timers.forEach(clearTimeout); el.remove(); pile.classList.remove('showing'); UI.reveal = null; UI.busy = false;
  }, finish() {
    rv.cancel();
    UI.headFlash = more; render();
    if (good) flashStatus(`¡Te salió el ${tileName(t)}! Ya puedes jugar`);
    else if (!more) flashStatus(`Te salió el ${tileName(t)}: no sirve`);
  } };
  later(() => { rv.seen = true; }, 850);
  if (!more || still) { later(rv.finish, good ? 1300 : 1550); return; }
  later(() => {                                            // al aviso de arriba
    const probe = document.createElement('div');
    probe.style.visibility = 'hidden'; probe.innerHTML = pileHead(t); pile.appendChild(probe);
    const r = probe.querySelector('.pile-last').getBoundingClientRect(), o = pile.getBoundingClientRect(); probe.remove();
    const go = { duration: 420, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' };
    el.animate([at(cx, cy, 0, 1), at(r.left - o.left + r.width / 2, r.top - o.top + r.height / 2, -90, r.height / (tw * k))], go);
    solid.animate([{ transform: 'rotateX(14deg) rotateY(162deg)' }, { transform: 'rotateX(0deg) rotateY(180deg)' }], go);
  }, 1500);
  later(rv.finish, 1900);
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
  const rows = r.hands.map((h, i) =>
    `<div class="res-row">${faceHTML(armOf(i), h.name)}<span class="nm">${h.name}</span>${h.hand.map((t) => tileSVG(t[0], t[1], true)).join('') || '<span>—</span>'}<span class="pts">${h.pips} pts</span></div>`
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

/* La mesa no se mueve: el tamaño y el sitio se deciden al empezar la mano, con la primera ficha en el
   centro, y cada ficha se queda donde se puso. Para eso hay que saber de antemano cuánto ocupará la fila:
   ancho de la mesa (en fichas) -> cuánto llega a alejarse del centro, medido simulando 1500 manos (98 %). */
const SNAKE = {
  montón: { 8: 9.5, 9: 8.5, 10: 7.5, 11: 7, 12: 6.5, 13: 5.5, 14: 5.5, 16: 5, 18: 5, 20: 4.5 },
  sinMontón: { 8: 6.5, 9: 5.5, 10: 5, 11: 4.5, 12: 4.5, 13: 4.5, 14: 3.5, 16: 3, 18: 3, 20: 3 },
  cuatro: { 8: 9.5, 9: 8.5, 10: 7.5, 11: 6.5, 12: 6.5, 13: 5.5, 14: 5, 16: 5, 18: 4.5, 20: 4.5 },
};
const EDGE = 8;                                             // margen de la mesa
function chooseView(cw, ch) {
  const need = SNAKE[G.players.length === 4 ? 'cuatro' : MODES[G.mode].pozo ? 'montón' : 'sinMontón'];
  let best = null;
  Object.keys(need).forEach((w) => {
    const u = Math.min((cw - EDGE * 2) / w, (ch - EDGE * 2) / (need[w] * 2), 64);
    if (!best || u > best.u) best = { W: Number(w), u, ox: cw / 2, oy: ch / 2 };
  });
  return best;
}
/* Solo si algo no cabe (casi nunca): la mesa entera se desliza lo justo, y deja sitio para la fila siguiente */
function fitView(v, all, ch) {
  const top = Math.min(...all.map((it) => it.y)), bot = Math.max(...all.map((it) => it.y + it.h)), h = bot - top;
  if (v.oy + top * v.u >= EDGE - 3 && v.oy + bot * v.u <= ch - EDGE + 3) return v;
  const u = Math.min(v.u, (ch - EDGE * 2) / h), spare = Math.min(ch - EDGE * 2 - h * u, 2 * u);
  const oy = v.oy + top * u < EDGE ? EDGE + spare - top * u : ch - EDGE - spare - bot * u;
  return Object.assign({}, v, { u, oy });
}
function reviewView(v, all, cw, ch) {
  const a = (k, d) => all.map((it) => it[k] + (d ? it[d] : 0));
  const x0 = Math.min(...a('x')), x1 = Math.max(...a('x', 'w')), y0 = Math.min(...a('y')), y1 = Math.max(...a('y', 'h'));
  const u = Math.min((cw - EDGE * 2) / Math.max(x1 - x0, 6), (ch - EDGE * 2) / Math.max(y1 - y0, 3), 44);
  return Object.assign({}, v, { u, ox: cw / 2 - (x0 + x1) / 2 * u, oy: ch / 2 - (y0 + y1) / 2 * u });
}
function renderBoard() {
  const wrap = $('#boardWrap'), board = $('#board');
  const cw = wrap.clientWidth, ch = wrap.clientHeight;
  if (!cw || !ch) return;
  let v = UI.view;
  if (!v || v.game !== G || v.round !== G.round || v.cw !== cw || (!G.line.length && v.ch !== ch)) {
    v = Object.assign(chooseView(cw, ch), { game: G, round: G.round, cw, ch, fresh: true });
  }
  const sel = UI.selected;
  const { items, ghosts } = boardLayout(v.W, sel ? sel.sides : null, sel ? sel.tile : null);
  if (!items.length && !ghosts.length) {
    let msg = '';
    if (G.phase === 'play' && G.mustPlay) {
      msg = G.turn === 0 ? `Tienes el ${tileName(G.mustPlay)}.<br>Tócalo para empezar.`
                         : `${G.players[G.turn].name} tiene el ${tileName(G.mustPlay)} y empieza.`;
    } else if (G.phase === 'play' && G.turn === 0) msg = 'Empiezas tú.<br>Pon la ficha que quieras.';
    board.innerHTML = `<div class="board-empty">${msg}</div>`;
    UI.view = v; return;
  }
  const all = items.concat(ghosts), old = v;
  v = G.phase !== 'play' && UI.reviewing ? reviewView(v, all, cw, ch) : fitView(v, all, ch);
  if (v !== old && !old.fresh && (Math.abs(v.u - old.u) > 0.01 || Math.abs(v.ox - old.ox) + Math.abs(v.oy - old.oy) > 0.5)) {
    const k = old.u / v.u;
    board.animate([{ transform: `translate(${old.ox - v.ox * k}px,${old.oy - v.oy * k}px) scale(${k})` }, { transform: 'none' }], { duration: 480, easing: 'ease-in-out' });
  }
  v.fresh = false; UI.view = v;
  const { u, ox, oy } = v;
  let html = '';
  for (const it of items) {
    const cls = ['bt'];
    if (it.key === G.lastKey) cls.push('last');
    if (UI.fly && !UI.fly.landed && UI.fly.key === it.key) cls.push('flying');
    if (it.key === UI.animKey) cls.push('new');
    html += `<div class="${cls.join(' ')}" data-key="${it.key}" data-first="${it.vals[0]}" style="left:${ox + it.x * u}px;top:${oy + it.y * u}px;width:${it.w * u}px;height:${it.h * u}px">${tileSVG(it.vals[0], it.vals[1], it.v)}</div>`;
  }
  for (const g of ghosts) {
    html += `<div class="slot" data-side="${g.side}" style="left:${ox + g.x * u}px;top:${oy + g.y * u}px;width:${g.w * u}px;height:${g.h * u}px"><span>+</span></div>`;
  }
  board.innerHTML = html;
  UI.animKey = null;
}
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
    const open = G.phase !== 'play' && UI.reviewing;
    // Con montón puede juntar muchas fichas: van en su propia fila, a todo lo ancho, y el texto arriba.
    // Mientras piensa, los puntos salen en una burbujita junto a la cara, para no quitarles sitio
    return `<div class="opp${turn ? ' turn' : ''} wide${open && n ? ' shown' : ''}${!open && MODES[G.mode].pozo ? ' two' : ''}">
      <div class="who">${avatarHTML(i, turn)}
        <span class="id"><span class="nm">${p.name}</span>${teams && p.team === G.players[0].team ? '<span class="tag">Tu pareja</span>' : ''}</span></div>
      ${!open
        ? `<div class="backs">${'<i></i>'.repeat(n)}</div>
           <div class="count">${n} ${n === 1 ? 'ficha' : 'fichas'}</div>`
        : `<div class="open">${p.hand.map((t) => tileSVG(t[0], t[1], true)).join('') || '¡Sin fichas!'}</div>
           <div class="count"><b>${handPips(p)}</b> puntos</div>`}
      ${b ? `<div class="bubble${b === 'Paso' ? (ARMS[armOf(i)].left ? ' to-left' : ' to-right') : ''}${Date.now() - (UI.bubbleAt[i] || 0) < 80 ? " anim" : ""}">${b}</div>` : ""}
    </div>`;
  }).join('') + (MODES[G.mode].pozo
    ? `<div class="opp pozo"><div class="who">Montón</div><div class="count"><b>${G.pozo.length}</b> ${G.pozo.length === 1 ? 'ficha' : 'fichas'}</div></div>`
    : '');
}

/* Nombre bajo la cara de los jugadores de los lados: la letra más grande que quepa en el hueco.
   Si son dos palabras y en una línea quedarían muy pequeñas, van en dos líneas. */
const SIDE_NAME = { width: 43.5, spacing: -0.02, max: 15, min: 11, wrap: 12.3 };
let nameCtx = null;
function sideNameHTML(name) {
  if (!nameCtx) nameCtx = document.createElement('canvas').getContext('2d');
  nameCtx.font = `700 100px ${getComputedStyle(document.body).fontFamily}`;
  const fit = (text) => SIDE_NAME.width / (nameCtx.measureText(text).width / 100 + text.length * SIDE_NAME.spacing || 1);
  const words = name.trim().split(/\s+/);
  const two = words.length > 1 && fit(name) < SIDE_NAME.wrap;
  const lines = two ? [words[0], words.slice(1).join(' ')] : [name];
  const size = Math.floor(10 * Math.max(SIDE_NAME.min, Math.min(SIDE_NAME.max, ...lines.map(fit)))) / 10;
  return `<div class="sname" style="font-size:${size}px">${lines.map((l) => `<span>${l}</span>`).join('')}</div>`;
}

function sideHTML(i, where) {
  const p = G.players[i];
  const turn = G.phase === 'play' && G.turn === i;
  const n = p.hand.length;
  const b = UI.bubbles[i];
  const body = G.phase === 'play' || !UI.reviewing
    ? `<div class="sbacks">${'<i></i>'.repeat(Math.min(n, 9))}</div><div class="snum">${n}</div>`
    : `<div class="sopen">${p.hand.map((t) => tileSVG(t[0], t[1], true)).join('')}</div><div class="snum">${handPips(p)}<small>pts</small></div>`;
  return `<div class="sopp ${where}${turn ? ' turn' : ''}">
    ${avatarHTML(i, turn)}
    ${sideNameHTML(p.name)}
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
  } else if (UI.fly && G.turn === 0) {
    txt = UI.fly.knock ? 'Pasas' : `Pones el ${tileName(UI.fly.tile)}`;
  } else if (G.turn === 0) {
    mine = true;
    if (UI.selected) txt = '¿Dónde la pones? Toca un ➕';
    else if (G.mustPlay) txt = `Te toca: pon el ${tileName(G.mustPlay)}`;
    else if (humanCanPlay()) txt = 'Te toca: elige una ficha';
    else if (G.pozo.length) txt = 'No tienes ficha que sirva: roba';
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
  $('#statusRow').classList.toggle('review', G.phase !== 'play' && UI.reviewing);
  if (G.phase !== 'play' && UI.reviewing) {
    a.innerHTML = G.phase === 'gameEnd'
      ? `<button class="btn primary" data-act="again">Jugar otra partida</button><button class="btn" data-act="summary">Resultado</button><button class="btn" data-act="home">Ir al inicio</button>`
      : `<button class="btn" data-act="summary">Resumen</button><button class="btn primary" data-act="next">Siguiente mano ▶</button>`;
  } else if (myTurn && !humanCanPlay()) {
    a.innerHTML = G.pozo.length
      ? `<button class="btn primary" data-act="draw">Robar</button>`
      : `<button class="btn primary" data-act="pass">Paso</button>`;
  } else if (myTurn && UI.selected) {
    a.innerHTML = `<button class="btn" data-act="cancel">Cambiar</button>`;
  } else a.innerHTML = '';
  $('#statusRow').classList.toggle('has-act', !!a.innerHTML);
}

/* Tamaño de las fichas de la mano y cuántas caben por fila */
function handSize(n, cw, review) {
  const gap = 8;
  if (review) {
    // Mirando la mesa: la mano usa solo el sitio que sobra tras dejar un buen hueco para la mesa
    const used = ['.topbar', '#opponents', '#statusRow'].reduce((h, q) => h + $('#game ' + q).offsetHeight, 0);
    const free = $('#game').clientHeight - used - 40 - Math.max(150, window.innerHeight * 0.32);
    let best = { tw: 14, per: Math.max(1, n) };
    for (let r = 1; r <= 3; r++) {
      const per = Math.max(1, Math.ceil(n / r));
      const tw = Math.min(72, Math.floor((cw - gap * (per - 1) - 8) / per), Math.floor((free - gap * (r - 1)) / (2 * r)));
      if (tw > best.tw) best = { tw, per };
    }
    return best;
  }
  // Se calcula siempre para 7 fichas o más: así no cambian de tamaño durante la mano
  const m = Math.max(7, n);
  const per = m <= 8 ? m : Math.min(10, Math.ceil(m / 2));
  const rows = Math.ceil(m / per);
  const share = rows > 1 ? 0.28 : 0.36;   // parte de la pantalla que puede ocupar la mano
  const byHeight = Math.floor((window.innerHeight * share - 22 - gap * (rows - 1)) / (2 * rows));
  return { tw: Math.max(30, Math.min(72, byHeight, Math.floor((cw - gap * (per - 1) - 8) / per))), per };
}
/* La mano se reparte al recibir fichas y ya no se toca: al poner una queda su hueco,
   y las de su fila se acercan despacio hasta cerrarlo. */
function renderHand() {
  renderActions();
  const hand = $('#hand'), me = G.players[0];
  const review = G.phase !== 'play' && UI.reviewing;
  const myTurn = G.phase === 'play' && G.turn === 0 && !UI.busy;
  hand.classList.toggle('review', review);
  hand.classList.toggle('myturn', myTurn);
  if (UI.fly && UI.fly.pi === 0) return;                    // quieta hasta que la ficha esté en la mesa
  const cw = hand.clientWidth || window.innerWidth - 16;
  const keys = me.hand.map(key), sig = [cw, window.innerHeight, settings.colors, review].join();
  let v = UI.hand;
  if (!(v && v.game === G && v.round === G.round && v.sig === sig && keys.every((k) => v.rows.some((r) => r.includes(k))))) {
    const { tw, per } = handSize(keys.length, cw, review), rows = [];
    for (let i = 0; i < keys.length || !i; i += per) rows.push(keys.slice(i, i + per));
    v = UI.hand = { game: G, round: G.round, sig, rows };
    hand.innerHTML = rows.map((row) => `<div class="hrow" style="height:${tw * 2}px">${row.map((k) => {
      const t = me.hand.find((h) => key(h) === k);
      return `<button class="ht${UI.freshKey === k ? ' fresh' : ''}" data-key="${k}" style="width:${tw}px;height:${tw * 2}px" aria-label="Ficha ${t[0]} y ${t[1]}">${tileSVG(t[0], t[1], true)}</button>`;
    }).join('')}</div>`).join('');
  } else if (v.rows.flat().length !== keys.length) {
    const all = [...hand.querySelectorAll('.ht')], stay = all.filter((b) => keys.includes(b.dataset.key));
    const before = stay.map((b) => b.getBoundingClientRect());
    all.forEach((b) => { if (!stay.includes(b)) b.remove(); });
    v.rows = v.rows.map((r) => r.filter((k) => keys.includes(k)));
    while (v.rows.length > 1 && !v.rows[0].length) { v.rows.shift(); hand.firstElementChild.remove(); }
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      stay.forEach((b, i) => {
        const now = b.getBoundingClientRect(), dx = before[i].left - now.left, dy = before[i].top - now.top;
        if (Math.abs(dx) + Math.abs(dy) > 0.5) b.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.45,0,.25,1)' });
      });
    }
  }
  UI.freshKey = null;
  hand.querySelectorAll('.ht').forEach((b) => {
    const t = me.hand.find((h) => key(h) === b.dataset.key), ok = myTurn && movesFor(t).length > 0;
    b.classList.toggle('ok', ok); b.classList.toggle('no', !ok);
    b.classList.toggle('sel', !!UI.selected && UI.selected.key === b.dataset.key);
  });
}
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
  if (act === 'draw') {
    openPile();
  } else if (act === 'pass') {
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
function confirmDialog(text, yes, onYes, no = 'No, volver') {
  openDialog(`<h2>${text}</h2>
    <button class="btn big red" data-act="yes">${yes}</button>
    <button class="btn big ghost" data-act="no">${no}</button>`,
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
  if (UI.reveal) UI.reveal.cancel();
  settleFly(); clearArms();
  if (id === 'game') loadArms();
  const cur = $('.screen.active');
  if (cur && (id === 'help' || id === 'settings')) prevScreen = cur.id;
  $$('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  if (id === 'home') refreshHome();
  const sc = $('#' + id + ' .scroll'); if (sc) sc.scrollTop = 0;
  if (id === 'setup') buildSetup();
  if (id === 'settings') buildSettings();
  if (id === 'game') {
    requestWakeLock();
    if (G && G.phase === 'play') { render(); schedule(); }
    else if (G) { render(); showRoundDialog(); }
  } else {
    clearTimeout(UI.timer); clearTimeout(UI.roundTimer);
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
  showMe();
  $('#btnMe').onclick = chooseMe;
  $('#modeList').innerHTML = Object.entries(MODES).map(([k, m]) =>
    `<button class="mode${k === settings.mode ? ' sel' : ''}" data-mode="${k}"><span class="mi">${m.icon}</span><span><b>${m.name}</b><span>${m.desc}</span></span></button>`
  ).join('');
  $('#modeList').onclick = (e) => {
    const b = e.target.closest('.mode'); if (!b) return;
    settings.mode = b.dataset.mode; saveSettings();
    $$('.mode').forEach((x) => x.classList.toggle('sel', x === b));
  };
  seg($('#segTarget'), [[50, '50'], [100, '100'], [150, '150'], [200, '200']], settings.target, (v) => { settings.target = v; saveSettings(); });
  seg($('#segLevel'), [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']], settings.difficulty, (v) => { settings.difficulty = v; saveSettings(); });
}
function showMyFace() { $('#logoFace').innerHTML = faceHTML(myWho(), ''); }
function buildSettings() {
  seg($('#segSpeed'), [['normal', 'Normal'], ['tranquila', 'Tranquila']], settings.speed, (v) => { settings.speed = v; saveSettings(); });
  seg($('#segSound'), [[true, 'Sí'], [false, 'No']], settings.sound, (v) => { settings.sound = v; saveSettings(); if (v) sndSlam(); });
  const preview = () => { $('#colorPreview').innerHTML = [[1, 2], [3, 4], [5, 6]].map(([a, b]) => tileSVG(a, b, true)).join(''); };
  seg($('#segColors'), [[false, 'Negros'], [true, 'De colores']], settings.colors, (v) => { settings.colors = v; saveSettings(); preview(); });
  preview();
  // Un nombre por personaje. El botón de volver a los de siempre solo sale si se ha cambiado alguno
  const resetBtn = () => { $('#btnResetNames').hidden = PEOPLE.every((w) => nameOf(w) === DEFAULT_NAMES[w]); };
  resetBtn();
  $('#nameList').innerHTML = PEOPLE.map((w) => `<label>${faceHTML(w, '')}<input data-who="${w}" maxlength="12" autocomplete="off" enterkeyhint="done" aria-label="Nombre de ${ARMS[w].title}" placeholder="${DEFAULT_NAMES[w]}" value="${nameOf(w)}"></label>`).join('');
  $$('#nameList input').forEach((el) => {
    const w = el.dataset.who;
    el.oninput = () => { settings.names = Object.assign({}, settings.names, { [w]: el.value }); saveSettings(); applyNames(); resetBtn(); };
    el.onblur = () => { el.value = nameOf(w); };
    el.onkeydown = (e) => { if (e.key === 'Enter') el.blur(); };
  });
  $('#btnResetNames').onclick = () => confirmDialog('¿Poner los nombres de siempre?<br><small>Se borrarán los que has cambiado.</small>', 'Sí, ponerlos', () => {
    settings.names = {}; saveSettings(); applyNames(); resetBtn();
    $$('#nameList input').forEach((el) => { el.value = nameOf(el.dataset.who); });
  }, 'No, dejarlos así');
}
/* Quién eres: solo se elige antes de empezar una partida nueva */
function showMe() { $('#btnMe').innerHTML = `${faceHTML(myWho(), '')}<span><b>${myName() || 'Tú'}</b><span>Toca para cambiar</span></span>`; }
function chooseMe() {
  openDialog(`<h2>¿Quién eres?</h2>
    <div class="people">${PEOPLE.map((w) => `<button data-who="${w}" aria-label="${ARMS[w].title}" aria-pressed="${w === myWho()}">${faceHTML(w, '')}</button>`).join('')}</div>
    <label class="my-name">Tu nombre <small>(si quieres)</small><input id="nmMe" maxlength="12" autocomplete="off" enterkeyhint="done" placeholder="Tú" value="${myName()}"></label>
    <button class="btn big primary" data-act="ok">Listo</button>`, closeDialog);
  const me = $('#nmMe');
  me.oninput = () => { settings.myName = me.value; saveSettings(); showMe(); };
  me.onblur = () => { me.value = myName(); };
  me.onkeydown = (e) => { if (e.key === 'Enter') me.blur(); };
  $('#dialog .people').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    settings.who = b.dataset.who; saveSettings(); showMe(); showMyFace();
    $$('#dialog .people button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  };
}

/* ---------- pantalla siempre encendida mientras se juega ---------- */
let wakeLock = null;
async function requestWakeLock() {
  try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) {}
}
window.addEventListener('pagehide', settleFly);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') settleFly();
  if (document.visibilityState === 'visible' && $('#game').classList.contains('active')) requestWakeLock();
});

/* ================= ARRANQUE ================= */
function init() {
  updateOldData();
  injectDefs();
  // La ficha del inicio es el logo: siempre con los puntos negros, elija lo que elija en Ajustes
  const colors = settings.colors; settings.colors = false;
  loadFaces();
  $('#logoTile').innerHTML = tileSVG(6, 5, true);
  showMyFace();
  settings.colors = colors;
  $('#btnContinue').onclick = () => { goFullscreen(); UI.drawing = false; show('game'); };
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
