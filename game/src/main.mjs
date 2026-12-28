// Ice Slam Curling — game flow, input, HUD wiring, particles and the main loop.
// Rules: 8 stones per team per end, alternating throws, hammer team throws last.
// Only stones in the house score; the team holding the shot scores one point per stone closer
// than the opponent's nearest. A scoring team gives up the hammer; a blank end keeps it.
// Delivered stones must fully cross the hog line; stones past the back line are out of play.
import {
  HOUSE_X, HOUSE_Y, HOUSE_R, STONE_R, HACK_X, HACK_Y, V_MAX, TEAM_RED, TEAM_YELLOW, clamp,
  newStone, stepStones, simulateShot, allStopped, scoreHouse, hammerAfterEnd, STEP, distToButton,
} from './physics.mjs';
import { aiChooseShot } from './ai.mjs';
import * as audio from './audio.mjs';
import { drawFrame, makeView, screenToWorld } from './render.mjs';
import { DEMOS } from './demo.mjs';

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
let layout = makeView(window.innerWidth, window.innerHeight);
let pxScale = 1;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
  canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
  layout = makeView(window.innerWidth, window.innerHeight);
  pxScale = canvas.width / layout.w;
}
resize();
window.addEventListener('resize', () => { resize(); if (paused) draw(); });

const dom = {
  overlay: document.getElementById('overlay'), oTitle: document.getElementById('oTitle'), oMsg: document.getElementById('oMsg'),
  keys: document.getElementById('keys'), difficultyRow: document.getElementById('difficultyRow'), bPrimary: document.getElementById('bPrimary'),
  card: document.querySelector('#overlay .card'),
};

const MAX_PER_END = 8;
const TOTAL_ENDS = 3;
const POWER_DIST = 520;
const AIM_SPAN = 0.255;        // widest launch angle off the centre line (keeps stones on the ice)

// ---- state ----
let phase = 'menu';
let difficulty = 'medium';
let endNo = 1;
let hammerTeam = TEAM_YELLOW;   // hammer team throws last; yellow starts with hammer so red (player) throws first
let throwCount = 0;
let stones = [];
let totalScore = [0, 0];
let endScore = [0, 0];
let endHistory = [];
let hud = { status: 'Siap', turn: 'Siap bermain' };
let sweepActive = false;
let paused = false;
let autoMode = false;
let aimAngle = -Math.PI / 2;
let aimPower = 0.6;
let dragging = false;
let pointer = { x: HOUSE_X, y: HOUSE_Y };
let lastTime = 0, acc = 0;
let particles = [];
let aiAim = null;
let aiTimer = null;
let lastSweepSfx = 0;
let silent = false;          // demo playthroughs render without audio

// ---- turn / hammer helpers ----
function teamForThrow(idx) { return idx % 2 === 0 ? 1 - hammerTeam : hammerTeam; }
function currentTeam() { return teamForThrow(throwCount); }
function throwsMadeBy(team) {
  let n = 0;
  for (let i = 0; i < throwCount; i++) if (teamForThrow(i) === team) n++;
  return n;
}

// ---- flow ----
function showMenu() {
  phase = 'menu';
  dom.keys.style.display = 'flex';
  dom.difficultyRow.style.display = 'flex';
  dom.bPrimary.style.display = 'none';
  dom.card.classList.remove('compact');
  dom.overlay.classList.remove('left');
  dom.oTitle.textContent = 'Ice Slam Curling';
  dom.oMsg.innerHTML = 'Geser kursor untuk mengarahkan batu dari hack. Tahan tombol kiri dan tarik untuk mengatur kekuatan, lalu lepas untuk melempar. Tekan <b>S</b> saat batu meluncur untuk menyapu. Kamu bermain sebagai <b style="color:#ff8080">Merah</b> melawan AI <b style="color:#ffd166">Kuning</b>.';
  dom.overlay.classList.add('show');
}
function showResult(title, msg, btn) {
  dom.keys.style.display = 'none';
  dom.difficultyRow.style.display = 'none';
  dom.bPrimary.style.display = 'inline-block';
  dom.oTitle.textContent = title;
  dom.oMsg.innerHTML = msg;
  dom.bPrimary.textContent = btn;
  dom.card.classList.add('compact');
  dom.overlay.classList.add('left');
  dom.overlay.classList.add('show');
}
function hideOverlay() { dom.overlay.classList.remove('show'); }

function clearTimers() {
  if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
}

function resetAll() {
  clearTimers();
  endNo = 1; hammerTeam = TEAM_YELLOW; throwCount = 0; stones = []; particles = [];
  totalScore = [0, 0]; endScore = [0, 0]; endHistory = []; sweepActive = false; dragging = false; aiAim = null;
  paused = false;
  showMenu();
  syncUI();
}

function startGame(diff) {
  clearTimers();
  difficulty = diff;
  endNo = 1; totalScore = [0, 0]; endScore = [0, 0]; endHistory = []; stones = []; particles = [];
  hammerTeam = TEAM_YELLOW; throwCount = 0; sweepActive = false; dragging = false; aiAim = null;
  paused = false;
  hideOverlay();
  audio.sfxClick();
  startEnd();
}

function startEnd() {
  clearTimers();
  stones = []; particles = []; throwCount = 0; endScore = [0, 0]; sweepActive = false; dragging = false; aiAim = null;
  pointer = { x: HOUSE_X, y: HOUSE_Y };
  phase = currentTeam() === TEAM_RED ? 'aim' : 'ai';
  if (phase === 'aim') updateAimFromPointer(); else scheduleAI();
  syncUI();
}

function endThrow() {
  for (const s of stones) s.trail = null;
  throwCount++;
  aiAim = null;
  sweepActive = false;
  if (throwCount >= MAX_PER_END * 2) { scoreEnd(); return; }
  pointer = { x: HOUSE_X, y: HOUSE_Y };
  phase = currentTeam() === TEAM_RED ? 'aim' : 'ai';
  if (phase === 'aim') updateAimFromPointer(); else scheduleAI();
  syncUI();
}

function scheduleAI() {
  phase = 'ai';
  if (autoMode) return;
  const shot = aiChooseShot(stones, currentTeam(), difficulty);
  const trace = [];
  simulateShot(stones, currentTeam(), shot.angle, shot.power, trace);
  aiAim = { ...shot, trace };
  syncUI();
  if (aiTimer) clearTimeout(aiTimer);
  aiTimer = setTimeout(() => {
    aiTimer = null;
    if (phase !== 'ai') return;
    const shot = aiAim || aiChooseShot(stones, currentTeam(), difficulty);
    aiAim = null;
    throwWith(shot.angle, shot.power);
  }, 700 + Math.random() * 450);
}

function throwWith(angle, power) {
  aimAngle = angle;
  aimPower = power;
  const v = clamp(power, 0.08, 1) * V_MAX;
  const s = newStone(HACK_X, HACK_Y, currentTeam(), Math.cos(angle) * v, Math.sin(angle) * v);
  s.delivered = true;
  stones.push(s);
  phase = 'moving';
  sweepActive = false;
  acc = 0;
  if (!silent) audio.sfxThrow();
  spawnThrowFx();
  syncUI();
}

function scoreEnd() {
  endScore = scoreHouse(stones);
  endHistory.push([endScore[0], endScore[1]]);
  totalScore[0] += endScore[0];
  totalScore[1] += endScore[1];

  const scoringTeam = endScore[0] > endScore[1] ? TEAM_RED : endScore[1] > endScore[0] ? TEAM_YELLOW : -1;
  hammerTeam = hammerAfterEnd(hammerTeam, endScore);   // scoring gives up the hammer; blank keeps it

  const hammerName = hammerTeam === TEAM_RED ? 'Merah' : 'Kuning';
  if (endNo >= TOTAL_ENDS) {
    phase = 'gameOver';
    const finalLabel = totalScore[0] > totalScore[1] ? 'Merah menang!' : totalScore[1] > totalScore[0] ? 'Kuning menang!' : 'Seri!';
    audio.sfxWin();
    showResult('Permainan Selesai', `${finalLabel}<br>Skor akhir: <span style="color:#ff8080">${totalScore[0]}</span> – <span style="color:#ffd166">${totalScore[1]}</span>`, 'Main Lagi');
  } else {
    phase = 'endScore';
    let head;
    if (scoringTeam === -1) {
      head = `Blank end (0–0). Hammer tetap di <b>${hammerName}</b>.`;
    } else {
      const winnerName = scoringTeam === TEAM_RED ? 'Merah' : 'Kuning';
      head = `<b>${winnerName}</b> mendapat <b>${endScore[scoringTeam]}</b> poin. Hammer berikutnya: <b>${hammerName}</b>.`;
    }
    const totalLine = `Total: <span style="color:#ff8080">${totalScore[0]}</span> – <span style="color:#ffd166">${totalScore[1]}</span>.`;
    audio.sfxScore();
    showResult(`End ${endNo} — Skor`, `${head}<br>${totalLine}`, 'End Berikutnya');
  }
  syncUI();
}

function nextEnd() {
  if (endNo >= TOTAL_ENDS) { resetAll(); return; }
  endNo++;
  startEnd();
}

// ---- HUD state (painted on the canvas by render.mjs) ----
function syncUI() {
  const t = currentTeam();
  const live = phase !== 'menu' && phase !== 'endScore' && phase !== 'gameOver';
  let turn, status;
  if (phase === 'menu') turn = 'Siap bermain';
  else if (!live) turn = phase === 'endScore' ? 'End selesai' : 'Permainan selesai';
  else turn = 'Giliran: ' + (t === TEAM_RED ? 'Merah' : 'Kuning (AI)');

  if (phase === 'menu') status = 'Siap';
  else if (phase === 'aim' || phase === 'power') status = phase === 'power' ? 'Atur kekuatan' : 'Siap lempar';
  else if (phase === 'ai') status = 'AI berpikir…';
  else if (phase === 'moving') status = sweepActive ? 'Menyapu!' : 'Batu meluncur';
  else if (phase === 'endScore') status = 'Skor diperbarui';
  else status = 'Selesai';
  hud = { status, turn };
}

// ---- input ----
function canvasPoint(ev) {
  // pointer in world (sheet) coordinates, e.g. for aiming at the house on the right
  const rect = canvas.getBoundingClientRect();
  const lx = (ev.clientX - rect.left) * (layout.w / rect.width);
  const ly = (ev.clientY - rect.top) * (layout.h / rect.height);
  return screenToWorld(layout, lx, ly);
}
function updateAimFromPointer() {
  const dx = pointer.x - HACK_X, dy = pointer.y - HACK_Y;
  const d = Math.hypot(dx, dy);
  if (d > 1) {
    const a = Math.atan2(dy, dx);
    aimAngle = clamp(a, -Math.PI / 2 - AIM_SPAN, -Math.PI / 2 + AIM_SPAN);
  }
  aimPower = clamp(d / POWER_DIST, 0.08, 1);
}

canvas.addEventListener('mousedown', (ev) => {
  if (phase !== 'aim') return;
  ev.preventDefault();
  dragging = true;
  phase = 'power';
  pointer = canvasPoint(ev);
  updateAimFromPointer();
  audio.unlockAudio();
  syncUI();
});
window.addEventListener('mousemove', (ev) => {
  if (phase === 'aim' || phase === 'power') {
    pointer = canvasPoint(ev);
    updateAimFromPointer();
  }
});
window.addEventListener('mouseup', () => {
  if (phase === 'power' && dragging) {
    dragging = false;
    throwWith(aimAngle, aimPower);
  }
});
window.addEventListener('keydown', (ev) => {
  if (ev.key === 's' || ev.key === 'S') sweepActive = true;
  if (ev.key === 'm' || ev.key === 'M') {
    const m = !audio.isMuted();
    audio.setMuted(m);
    if (!m) { audio.unlockAudio(); audio.sfxClick(); }
    syncUI();
  }
  if (ev.key === ' ' || ev.key === 'Enter') {
    if (phase === 'endScore') { hideOverlay(); nextEnd(); }
    else if (phase === 'gameOver') { resetAll(); }
  }
});
window.addEventListener('keyup', (ev) => {
  if (ev.key === 's' || ev.key === 'S') sweepActive = false;
});

dom.bPrimary.addEventListener('click', () => {
  audio.sfxClick();
  if (phase === 'endScore') { hideOverlay(); nextEnd(); }
  else if (phase === 'gameOver') { resetAll(); }
});
dom.difficultyRow.querySelectorAll('button.diff').forEach(btn => {
  btn.addEventListener('click', () => { audio.unlockAudio(); startGame(btn.dataset.diff || 'medium'); });
});

// ---- particles ----
function spawnHitFx(x, y, strength) {
  const n = Math.min(18, 6 + Math.floor(strength * 8));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 240 * Math.min(1, strength);
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.34 + Math.random() * 0.28, max: 0.62, r: 1.4 + Math.random() * 2.2, color: 'rgba(220,244,255,0.95)', kind: 'spark' });
  }
  particles.push({ x, y, vx: 0, vy: 0, life: 0.32, max: 0.32, r: 8, color: 'rgba(200,240,255,0.75)', kind: 'ring' });
}
function spawnThrowFx() {
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (Math.random() * 2 - 1) * 1.2;
    const sp = 30 + Math.random() * 90;
    particles.push({ x: HACK_X, y: HACK_Y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, max: 0.35, r: 1 + Math.random() * 1.6, color: 'rgba(210,240,255,0.8)', kind: 'spark' });
  }
}
function spawnSweepFx() {
  const m = stones.find(s => s.alive && !s.stopped);
  if (!m) return;
  for (let i = 0; i < 3; i++) {
    const k = i === 0 ? 0 : (i === 1 ? -1 : 1);
    particles.push({
      x: m.x + k * 30 + (Math.random() * 2 - 1) * 8,
      y: m.y - 34 + (Math.random() * 2 - 1) * 22,
      vx: (Math.random() * 2 - 1) * 80, vy: 40 + Math.random() * 110,
      life: 0.3 + Math.random() * 0.22, max: 0.52, r: 0.9 + Math.random() * 1.9,
      color: 'rgba(238,251,255,0.94)', kind: 'spark',
    });
  }
}
function updateParticles(dt) {
  for (const p of particles) {
    p.life -= dt;
    if (p.kind === 'spark') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; }
  }
  particles = particles.filter(p => p.life > 0);
  if (particles.length > 420) particles.splice(0, particles.length - 420);
}

// ---- loop ----
function buildView() {
  // while the player aims, predict the real path of the throw (curl and bounces included)
  let aimTrace = null;
  if (phase === 'aim' || phase === 'power') {
    aimTrace = [];
    simulateShot(stones, TEAM_RED, aimAngle, aimPower, aimTrace);
  }
  const live = phase !== 'menu' && phase !== 'endScore' && phase !== 'gameOver';
  const inHouse = stones
    .filter(s => s.alive && distToButton(s) <= HOUSE_R + STONE_R)
    .sort((a, b) => distToButton(a) - distToButton(b));
  const shot = inHouse.length
    ? { team: inHouse[0].team, dist: distToButton(inHouse[0]), x: inHouse[0].x, y: inHouse[0].y }
    : null;
  const made = [0, 0];
  for (const s of stones) if (s.delivered && s.alive) made[s.team]++;
  const stonesLeft = [Math.max(0, MAX_PER_END - made[0]), Math.max(0, MAX_PER_END - made[1])];
  return {
    w: layout.w, h: layout.h, s: layout.s,
    stones, particles, phase, sweepActive, pointer, aimAngle, aimPower, aiAim, aimTrace,
    time: performance.now() / 1000,
    endNo, totalEnds: TOTAL_ENDS, totalScore, endScore, endHistory, hammerTeam, throwCount,
    maxPerEnd: MAX_PER_END, currentTeam: live ? currentTeam() : null, live,
    status: hud.status, turn: hud.turn, shot, stonesLeft, muted: audio.isMuted(),
  };
}
function draw() { drawFrame(ctx, pxScale, buildView()); }

function onHit(impact, x, y) {
  spawnHitFx(x, y, impact);
  if (!silent) audio.sfxHit(impact);
}

function update(dt) {
  if (phase === 'moving') {
    acc += dt;
    while (acc >= STEP) {
      stepStones(stones, sweepActive, onHit);
      if (sweepActive) spawnSweepFx();
      for (const s of stones) {
        if (s.alive && !s.stopped) {
          if (!s.trail) s.trail = [];
          s.trail.push({ x: s.x, y: s.y });
          if (s.trail.length > 90) s.trail.shift();
        }
      }
      acc -= STEP;
      if (allStopped(stones)) { endThrow(); break; }
    }
    if (sweepActive && phase === 'moving') {
      const now = performance.now();
      if (now - lastSweepSfx > 120) { lastSweepSfx = now; audio.sfxSweep(); }
    }
  }
  updateParticles(dt);
}

function frame(t) {
  requestAnimationFrame(frame);
  if (paused) return;
  const dt = Math.min((t - lastTime) / 1000 || 0, 0.05);
  lastTime = t;
  update(dt);
  draw();
}

// ---- demo playthroughs (?demo=cover|aim|sweep|end) ----
// Plays real throws through the same flow as the interactive game: throwWith, stepStones,
// trails, particles, endThrow and scoreEnd. Only the clock is driven by hand so a screenshot
// can freeze an exact moment (e.g. a stone sliding under the broom).
function demoStep(sweeping) {
  stepStones(stones, sweeping, onHit);
  if (sweeping) spawnSweepFx();
  for (const s of stones) {
    if (s.alive && !s.stopped) {
      if (!s.trail) s.trail = [];
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 90) s.trail.shift();
    }
  }
  updateParticles(STEP);
}

function runDemo(name) {
  const plan = DEMOS[name];
  if (!plan) return false;
  silent = true;
  autoMode = true;
  paused = true;
  clearTimers();
  hideOverlay();

  difficulty = 'medium'; endNo = 1; totalScore = [0, 0]; endScore = [0, 0]; endHistory = [];
  stones = []; particles = []; hammerTeam = TEAM_YELLOW; throwCount = 0;
  sweepActive = false; dragging = false; aiAim = null;
  startEnd();

  for (let i = 0; i < plan.throws.length; i++) {
    if (phase !== 'aim' && phase !== 'ai') break;
    const th = plan.throws[i];
    throwWith(th.angle, th.power);
    let guard = 0;
    while (phase === 'moving' && guard++ < 4000) {
      demoStep(false);
      if (allStopped(stones)) { sweepActive = false; endThrow(); break; }
    }
    if (phase === 'endScore') {
      if (i < plan.throws.length - 1 || plan.action.type !== 'rest') {
        hideOverlay();
        nextEnd();
      }
    }
  }

  if (plan.action.type === 'aim') {
    pointer = { ...plan.action.pointer };
    updateAimFromPointer();
  } else if (plan.action.type === 'freeze') {
    const act = plan.action;
    if (phase === 'aim' || phase === 'ai') {
      throwWith(act.shot.angle, act.shot.power);
      let step = 0;
      while (phase === 'moving' && step < act.atStep) {
        step++;
        demoStep(step >= act.sweepFrom);
      }
      sweepActive = true;
    }
  }

  syncUI();
  draw();
  document.title = 'DEMO ' + name + ' end=' + endNo + ' score=' + totalScore.join('-') +
    ' hammer=' + hammerTeam + ' throws=' + throwCount + ' phase=' + phase;
  return true;
}

// ---- boot ----
audio.initAudio();
const params = new URLSearchParams(location.search);
const demo = params.get('demo');
if (demo && runDemo(demo)) {
  // frozen on a demo frame
} else {
  resetAll();
  requestAnimationFrame(frame);
}
