import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildWorld, WORLD } from './world.js';
import {
  createCharacter, animateCharacter, createCar, createBriefcase,
  createWaypoint, carPreset,
} from './entities.js';
import { AudioEngine } from './audio.js';

const $ = id => document.getElementById(id);
const canvas = $('scene');
const audio = new AudioEngine();

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
const angleLerp = (a, b, t) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};
const fmtMoney = n => '$' + Math.round(n).toLocaleString('en-US');
const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const state = {
  mode: 'boot',
  health: 100,
  armor: 40,
  cash: 0,
  wanted: 0,
  ammo: 12,
  mag: 12,
  reloading: 0,
  reloadTotal: 1.15,
  aim: false,
  stage: 0,
  completed: false,
  paradise: false,
  flamingos: 0,
  evade: 0,
  evadeShown: false,
  lastDamage: 99,
  shake: 0,
  recoil: 0,
  inVehicle: null,
  vehicleSpeed: 0,
  target: null,
  touchX: 0,
  touchY: 0,
  touchSprint: false,
  clock: 19 * 60 + 42,
  toastTimer: 0,
  subtitleTimer: 0,
  splashTimer: 0,
  resultShown: false,
  fireCooldown: 0,
  clickedOnce: false,
  policeTimer: 0,
};

const input = {
  keys: new Set(),
  mouseDown: false,
  rightDown: false,
  mouseMoved: 0,
  lastMouse: performance.now(),
};

let scene, camera, renderer, composer, bloomPass;
let world;
let player;
let camYaw = Math.PI / 2;
let camPitch = 0.14;
let camDist = 5.8;
let camTarget = new THREE.Vector3();
let camSmooth = new THREE.Vector3(160, 40, 40);
let titleAngle = 0;
let titleClock = 0;
let lastTime = performance.now();
let elapsed = 0;
let looking = false;
let missionCase = null;
let waypoint = null;
let guards = [];
let police = [];
let vehicles = [];
let effects = [];
let pickups = [];
let guardCount = 0;
let markers = { start: new THREE.Vector3(), marina: new THREE.Vector3(181, 0, 125), club: new THREE.Vector3(-75, 0, 5) };
let minimapCtx = null;
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const raycaster = new THREE.Raycaster();

const STREET_X = {
  '-150': 'COLINS AVE', '-100': 'MERIDIAN AVE', '-50': 'LINCOLN ROAD',
  '0': 'NEON BOULEVARD', '50': 'PALMETTO WAY', '100': 'OCEAN DRIVE',
};
const STREET_Z = {
  '-150': 'SOUTH POINTE', '-100': 'CORAL WAY', '-50': 'SUNSET TERRACE',
  '0': 'VICE BEACH BLVD', '50': 'STARDUST LANE', '100': 'MARINA WAY', '150': 'PIER ROAD',
};

const MITCH = { speaker: 'LUZ', text: "One last score, and we're out of this city. The pink Banshee is right there." };

/* ————————————————————————————— boot ————————————————————————————— */
async function boot() {
  try {
    setBoot(8, 'TUNING THE RADIO…');
    if (document.fonts?.ready) await document.fonts.ready;
    setBoot(30, 'PAVING OCEAN DRIVE…');

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(63, innerWidth / innerHeight, .1, 1200);
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    renderer.setSize(innerWidth, innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .62, .58, .82);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    setBoot(52, 'LIGHTING THE NEON…');
    world = buildWorld(scene, renderer);
    vehicles = [world.hero, ...world.parked, ...world.traffic];
    pickups = world.collectibles;
    markers.start.copy(world.hero.position);

    setBoot(72, 'CASTING THE NIGHT SHIFT…');
    player = createCharacter({
      skin: 0xb77555,
      hairColor: 0x1a0e12,
      shirt: 0xf3e6d4,
      pants: 0x29253e,
      accent: 0xff477f,
      shoes: 0xf6e9d7,
      longHair: true,
      glasses: true,
      gun: true,
    });
    player.position.copy(WORLD.startPlayer);
    player.rotation.y = -Math.PI / 2;
    player.visible = false;
    scene.add(player);
    player.userData.grounded = true;
    player.userData.vy = 0;
    player.userData.speed = 0;
    player.userData.weapon = 'NIGHTFALL 9';

    missionCase = createBriefcase();
    missionCase.position.set(183, .48, 125);
    missionCase.visible = false;
    scene.add(missionCase);
    waypoint = createWaypoint(0xffd36b);
    waypoint.visible = false;
    scene.add(waypoint);

    minimapCtx = $('minimap').getContext('2d');
    buildCompass();
    createDamageFlash();
    setBoot(91, 'WARMING THE ENGINE…');

    setupEvents();
    setCash(0, true);
    setWanted(0);
    updateHealthUI();
    setBoot(100, 'READY.');
    buildMiniMapBase();
    requestAnimationFrame(loop);

    setTimeout(() => {
      $('boot').classList.add('ready');
      $('titleScreen').classList.remove('hidden');
      state.mode = 'title';
      titleClock = 0;
      camera.position.set(266, 53, -42);
      camera.lookAt(20, 15, 4);
    }, 450);
  } catch (error) {
    console.error(error);
    setBoot(100, 'THE NIGHT COULD NOT LOAD');
    $('bootStatus').textContent = 'WebGL error — try a modern browser.';
  }
}

function setBoot(pct, text) {
  $('bootProgress').style.width = pct + '%';
  if (text) $('bootStatus').textContent = text;
}

/* ————————————————————————————— UI ————————————————————————————— */
function setCash(value, silent = false) {
  state.cash = Math.max(0, Math.round(value));
  const el = $('cashText');
  el.textContent = fmtMoney(state.cash);
  if (!silent) {
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }
  $('pauseCash').textContent = fmtMoney(state.cash);
}

function resetPickups() {
  state.flamingos = 0;
  state.paradise = false;
  $('resultScreen')?.classList.remove('paradise');
  for (const f of pickups) {
    f.visible = true;
    f.userData.collected = false;
  }
  $('collectCount').textContent = '0';
  $('pauseFlamingos').textContent = '0 / 10';
}

function addCash(v) {
  setCash(state.cash + v);
}

function setWanted(n, opts = {}) {
  const old = state.wanted;
  state.wanted = clamp(Math.round(n), 0, 5);
  [...$('wantedStars').children].forEach((s, i) => s.classList.toggle('on', i < state.wanted));
  $('wanted').classList.toggle('active', state.wanted > 0);
  $('pauseWanted').textContent = state.wanted ? '★'.repeat(state.wanted) : 'Clear';
  if (state.wanted === 0) {
    state.evade = 0;
    state.evadeShown = false;
    $('evadeBar').style.width = '0%';
    $('evade').classList.remove('show');
    if (!opts.keepPolice) clearPolice();
    if (state.mode === 'playing' && state.stage === 4) setTimeout(() => { if (state.mode === 'playing' && state.stage === 4 && state.wanted === 0) setStage(5); }, 250);
  } else if (old === 0 && !opts.silent) {
    state.policeTimer = 8;
    toast('HEAT RISING', 'The VCPD has your plate.');
  }
  updateHealthUI();
}

function updateHealthUI() {
  const hp = clamp(state.health, 0, 100);
  const ar = clamp(state.armor, 0, 100);
  $('healthBar').style.width = hp + '%';
  $('armorBar').style.width = ar + '%';
  $('healthText').textContent = Math.ceil(hp);
  document.body.classList.toggle('low-health', hp < 25 && state.mode === 'playing');
}

function updateAmmoUI() {
  $('ammoText').textContent = state.reloading > 0 ? '—' : state.ammo;
  $('weaponName').textContent = state.reloading > 0 ? 'RELOADING' : 'NIGHTFALL 9';
}

function toast(title, body, ms = 2800) {
  const el = $('toast');
  $('toastTitle').textContent = title;
  $('toastBody').textContent = body;
  el.classList.add('show');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function subtitle(speaker, text, ms = 4200) {
  $('subtitleSpeaker').textContent = speaker;
  $('subtitleText').textContent = text;
  const el = $('subtitle');
  el.classList.add('show');
  clearTimeout(state.subtitleTimer);
  state.subtitleTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function showSplash(kicker, title, place, time, ms = 3400) {
  const el = $('missionSplash');
  $('splashKicker').textContent = kicker;
  $('splashTitle').textContent = title;
  $('splashPlace').textContent = place;
  $('splashTime').textContent = time;
  el.classList.remove('hidden', 'hide');
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(state.splashTimer);
  state.splashTimer = setTimeout(() => {
    el.classList.remove('show');
    el.classList.add('hide');
    setTimeout(() => el.classList.add('hidden'), 700);
  }, ms);
}

function setObjective(text, target = null, pct = null) {
  $('objectiveText').textContent = text;
  state.target = target ? target.clone() : null;
  if (target) {
    waypoint.position.set(target.x, groundHeight(target.x, target.z) + .1, target.z);
    waypoint.visible = true;
  } else {
    waypoint.visible = false;
  }
  if (pct != null) $('jobProgress').style.width = clamp(pct, 0, 100) + '%';
}

function updateObjectiveDistance() {
  if (!state.target) {
    $('objectiveDistance').textContent = '—';
    return;
  }
  const origin = state.inVehicle ? state.inVehicle.position : player.position;
  const d = Math.hypot(origin.x - state.target.x, origin.z - state.target.z);
  $('objectiveDistance').textContent = Math.round(d) + ' M';
  const bearing = (-camYaw * 180 / Math.PI + 360) % 360;
  const targetBearing = (Math.atan2(state.target.x - origin.x, -(state.target.z - origin.z)) * 180 / Math.PI + 360) % 360;
  const rel = ((targetBearing - bearing + 540) % 360) - 180;
  $('objectiveArrow').style.transform = `rotate(${rel}deg)`;
}

function buildCompass() {
  const strip = $('compassStrip');
  let html = '';
  const cardinals = { 0: 'N', 90: 'E', 180: 'S', 270: 'W', 360: 'N', 450: 'E', 540: 'S', 630: 'W', 720: 'N' };
  for (let d = 0; d <= 720; d += 15) {
    const label = cardinals[d] ?? (d % 30 === 0 ? String((d / 10) % 36 * 10).padStart(2, '0') : '·');
    const cls = cardinals[d] ? 'cardinal' : (d % 30 === 0 ? 'tick' : 'dot');
    html += `<span class="${cls}" style="left:${d * 3}px">${label}</span>`;
  }
  strip.innerHTML = html;
}

function updateCompass() {
  const bearing = ((-camYaw * 180 / Math.PI) % 360 + 360) % 360;
  const strip = $('compassStrip');
  const w = $('compass').clientWidth || 400;
  strip.style.transform = `translateX(${w / 2 - (bearing + 360) * 3 - 12}px)`;
  const nearest = nearestRoad();
  $('streetName').textContent = nearest;
}

function nearestRoad() {
  const p = state.inVehicle ? state.inVehicle.position : player.position;
  if (p.x > 119) return p.x > 148 ? 'ATLANTIC OCEAN' : 'VICE BEACH BOARDWALK';
  let best = null;
  for (const x of WORLD.roadsX) {
    const d = Math.abs(p.x - x);
    if (!best || d < best.d) best = { d, name: STREET_X[String(x)] };
  }
  for (const z of WORLD.roadsZ) {
    const d = Math.abs(p.z - z);
    if (!best || d < best.d) best = { d, name: STREET_Z[String(z)] };
  }
  return best.d < 8 ? best.name : districtName();
}

function districtName() {
  const p = state.inVehicle ? state.inVehicle.position : player.position;
  if (p.x > 118) return 'VICE BEACH';
  if (p.z > 85) return 'MARINA DISTRICT';
  if (p.z < -90) return 'SOUTH POINTE';
  if (p.x < -85) return 'STARDUST HEIGHTS';
  if (p.x > 60) return 'OCEAN DRIVE';
  return 'NEON DISTRICT';
}

/* ————————————————————————————— minimap ————————————————————————————— */
let mapBase = null;
function buildMiniMapBase() {
  const c = document.createElement('canvas');
  c.width = 840;
  c.height = 600;
  mapBase = c;
}
function drawMiniMap() {
  if (!minimapCtx || !world) return;
  const ctx = minimapCtx;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const playerPos = state.inVehicle ? state.inVehicle.position : player.position;
  const zoom = 3.25;
  const cx = W / 2, cy = H / 2;
  const toX = x => cx + (x - playerPos.x) * zoom;
  const toY = z => cy + (z - playerPos.z) * zoom;

  ctx.clearRect(0, 0, W, H);
  // water
  const water = ctx.createLinearGradient(0, 0, 0, H);
  water.addColorStop(0, '#0b263b');
  water.addColorStop(1, '#07151f');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, W, H);

  // land mass
  const landX = toX(151);
  ctx.fillStyle = '#211d2e';
  ctx.fillRect(-50, -50, landX + 50, H + 100);
  // sand
  ctx.fillStyle = '#8c7057';
  ctx.fillRect(toX(121), -50, 30 * zoom, H + 100);
  // road bed
  ctx.fillStyle = '#4b4356';
  for (const x of WORLD.roadsX) {
    const sx = toX(x);
    if (sx > -20 && sx < W + 20) ctx.fillRect(sx - 4.5 * zoom, -20, 9 * zoom, H + 40);
  }
  for (const z of WORLD.roadsZ) {
    const sy = toY(z);
    if (sy > -20 && sy < H + 20) ctx.fillRect(-20, sy - 4.5 * zoom, W + 40, 9 * zoom);
  }
  // blocks
  for (const x of WORLD.blockCentersX) {
    for (const z of WORLD.blockCentersZ) {
      const sx = toX(x - 19), sy = toY(z - 19);
      if (sx > W || sy > H || sx + 38 * zoom < 0 || sy + 38 * zoom < 0) continue;
      ctx.fillStyle = (x === -75 && z === 25) ? '#5d2e4b' : '#342c40';
      ctx.fillRect(sx, sy, 38 * zoom, 38 * zoom);
    }
  }
  // buildings
  for (const c of world.colliders) {
    const sx = toX(c.x - c.hw), sy = toY(c.z - c.hd);
    if (sx > W || sy > H || sx + c.hw * 2 * zoom < 0 || sy + c.hd * 2 * zoom < 0) continue;
    ctx.fillStyle = 'rgba(95,72,111,.54)';
    ctx.fillRect(sx, sy, c.hw * 2 * zoom, c.hd * 2 * zoom);
    ctx.strokeStyle = 'rgba(255,206,146,.1)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx, sy, c.hw * 2 * zoom, c.hd * 2 * zoom);
  }
  // pier
  ctx.fillStyle = '#79604c';
  ctx.fillRect(toX(126), toY(119), (240 - 126) * zoom, 12 * zoom);
  // flamingos
  for (const f of pickups) {
    if (f.userData.collected) continue;
    const sx = toX(f.position.x), sy = toY(f.position.z);
    if (sx < -20 || sy < -20 || sx > W + 20 || sy > H + 20) continue;
    ctx.fillStyle = '#ff5a9b';
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // traffic dots
  ctx.fillStyle = 'rgba(255,235,205,.5)';
  for (const car of world.traffic) {
    if (car === state.inVehicle) continue;
    const sx = toX(car.position.x), sy = toY(car.position.z);
    if (sx > 0 && sy > 0 && sx < W && sy < H) ctx.fillRect(sx - 2, sy - 2, 4, 4);
  }
  // police
  for (const cop of police) {
    const sx = toX(cop.car.position.x), sy = toY(cop.car.position.z);
    if (sx < 0 || sy < 0 || sx > W || sy > H) continue;
    const pulse = .5 + .5 * Math.sin(elapsed * 10);
    ctx.fillStyle = pulse > .5 ? '#ff3e63' : '#3c8dff';
    ctx.beginPath();
    ctx.arc(sx, sy, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // mission route + marker
  if (state.target) {
    const tx = toX(state.target.x), ty = toY(state.target.z);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,211,107,.72)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 9]);
    ctx.lineDashOffset = -elapsed * 18;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.restore();
    const pulse = 8 + Math.sin(elapsed * 4) * 2;
    ctx.strokeStyle = '#ffd36b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(tx, ty, pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd36b';
    ctx.beginPath();
    ctx.moveTo(tx, ty - 7);
    ctx.lineTo(tx + 6, ty);
    ctx.lineTo(tx, ty + 7);
    ctx.lineTo(tx - 6, ty);
    ctx.closePath();
    ctx.fill();
  }
  // compass ring
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(255,243,228,.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffd36b';
  ctx.font = 'bold 13px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -32);
  // player arrow
  const rot = state.inVehicle ? state.inVehicle.rotation.y : player.rotation.y;
  ctx.rotate(rot);
  ctx.fillStyle = '#fff3e4';
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(9, 10);
  ctx.lineTo(0, 6);
  ctx.lineTo(-9, 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#151020';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  $('districtName').textContent = districtName();
  $('clockText').textContent = formatClock();
}

function formatClock() {
  const total = Math.floor(state.clock) % (24 * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/* ————————————————————————————— events ————————————————————————————— */
function setupEvents() {
  window.addEventListener('resize', onResize);
  $('startBtn').addEventListener('click', () => { audio.ui(); startGame(); });
  $('titleAudio').addEventListener('click', e => {
    e.stopPropagation();
    audio.start();
    const muted = audio.toggleMute();
    $('titleAudio').textContent = muted ? 'SOUND OFF' : 'SOUND ON';
  });
  $('resumeBtn').addEventListener('click', resumeGame);
  $('restartBtn').addEventListener('click', () => { restartMission(); resumeGame(); toast('JOB RESTARTED', 'Sunset Score'); });
  $('quitBtn').addEventListener('click', quitToTitle);
  $('continueBtn').addEventListener('click', continueFreeRoam);
  $('respawnBtn').addEventListener('click', respawn);

  canvas.addEventListener('click', () => {
    if (state.mode === 'playing' && !looking) requestLock();
  });
  document.addEventListener('pointerlockchange', () => {
    looking = document.pointerLockElement === canvas;
    $('pointerHint').classList.toggle('hidden', looking || state.mode !== 'playing');
    if (!looking && state.mode === 'playing' && state.clickedOnce) {
      setTimeout(() => {
        if (state.mode === 'playing' && !looking) $('pointerHint').classList.remove('hidden');
      }, 120);
    }
    state.clickedOnce = true;
  });
  document.addEventListener('mousemove', e => {
    if (!looking || state.mode !== 'playing') return;
    const sens = state.aim ? .00135 : .0018;
    camYaw -= e.movementX * sens;
    camPitch = clamp(camPitch - e.movementY * sens, -.12, .88);
    input.mouseMoved = performance.now();
  });
  window.addEventListener('mousedown', e => {
    if (state.mode !== 'playing' || !looking) return;
    if (e.button === 0) {
      input.mouseDown = true;
      shoot();
    }
    if (e.button === 2) input.rightDown = true;
  });
  window.addEventListener('mouseup', e => {
    if (e.button === 0) input.mouseDown = false;
    if (e.button === 2) input.rightDown = false;
  });
  window.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('wheel', e => {
    if (state.mode !== 'playing' || state.inVehicle) return;
    camDist = clamp(camDist + Math.sign(e.deltaY) * .5, 3.7, 8.5);
  }, { passive: true });

  window.addEventListener('keydown', e => {
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    input.keys.add(e.code);
    if (state.mode === 'title' && (e.code === 'Enter' || e.code === 'NumpadEnter')) {
      audio.start();
      startGame();
      return;
    }
    if (state.mode === 'paused' && e.code === 'Escape') { resumeGame(); return; }
    if (state.mode === 'playing' && e.code === 'Escape') { pauseGame(); return; }
    if (state.mode === 'dead' && (e.code === 'Enter' || e.code === 'NumpadEnter')) { respawn(); return; }
    if (state.mode === 'result' && (e.code === 'Enter' || e.code === 'NumpadEnter')) { continueFreeRoam(); return; }
    if (state.mode !== 'playing') return;
    switch (e.code) {
      case 'KeyE': interact(); break;
      case 'KeyM': {
        const muted = audio.toggleMute();
        $('radioCard').classList.toggle('muted', muted);
        toast('RADIO', muted ? 'MUTED' : audio.trackName.split('·')[0].trim());
        break;
      }
      case 'KeyN': {
        const t = audio.nextTrack();
        $('radioText').textContent = t.name;
        toast('RADIO', t.name.split('·')[1].trim());
        break;
      }
      case 'KeyR': if (!state.inVehicle) reload(); break;
      case 'Space':
        if (state.inVehicle) state.inVehicle.userData.handbrake = true;
        else jump();
        break;
    }
  });
  window.addEventListener('keyup', e => {
    input.keys.delete(e.code);
    if (e.code === 'Space' && state.inVehicle) state.inVehicle.userData.handbrake = false;
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
    input.rightDown = false;
  });

  // touch interface
  if (matchMedia('(pointer: coarse)').matches) setupTouch();
}

function setupTouch() {
  const stick = $('touchStick');
  const knob = stick.querySelector('i');
  let id = null;
  const move = e => {
    if (e.pointerId !== id) return;
    const rect = stick.getBoundingClientRect();
    let dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    let dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    state.touchX = dx;
    state.touchY = -dy;
    knob.style.transform = `translate(${dx * 24}px, ${dy * 24}px)`;
  };
  stick.addEventListener('pointerdown', e => {
    id = e.pointerId;
    try { stick.setPointerCapture(id); } catch {}
    move(e);
  });
  stick.addEventListener('pointermove', move);
  const end = () => { id = null; state.touchX = 0; state.touchY = 0; knob.style.transform = ''; };
  stick.addEventListener('pointerup', end);
  stick.addEventListener('pointercancel', end);
  document.querySelector('[data-touch="fire"]').addEventListener('pointerdown', e => { e.preventDefault(); if (state.mode === 'playing') shoot(true); });
  document.querySelector('[data-touch="enter"]').addEventListener('pointerdown', e => { e.preventDefault(); if (state.mode === 'playing') interact(); });
  document.querySelector('[data-touch="sprint"]').addEventListener('pointerdown', e => { e.preventDefault(); state.touchSprint = true; });
  document.querySelector('[data-touch="sprint"]').addEventListener('pointerup', () => { state.touchSprint = false; });
}

function requestLock() {
  try {
    const p = canvas.requestPointerLock?.();
    if (p?.catch) p.catch(() => {});
  } catch {}
}

function onResize() {
  if (!renderer) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  bloomPass.setSize(innerWidth, innerHeight);
}

function createDamageFlash() {
  const el = document.createElement('div');
  el.id = 'damageFlash';
  el.className = 'damage-flash';
  $('game').appendChild(el);
}

/* ————————————————————————————— start / pause / end ————————————————————————————— */
function startGame() {
  if (state.mode !== 'title') return;
  audio.start();
  requestLock();
  $('fade').classList.add('black');
  setTimeout(() => {
    $('titleScreen').classList.add('hidden');
    $('hud').classList.remove('hidden');
    document.body.classList.add('playing');
    state.mode = 'playing';
    state.health = 100;
    state.armor = 40;
    state.ammo = 12;
    setCash(0, true);
    setWanted(0, { keepPolice: true });
    resetPickups();
    resetMission(false);
    updateHealthUI();
    updateAmmoUI();
    player.visible = true;
    player.position.copy(WORLD.startPlayer);
    player.rotation.y = -Math.PI / 2;
    camYaw = Math.PI / 2 + .62;
    camPitch = .13;
    camSmooth.copy(player.position).add(new THREE.Vector3(4, 3, 0));
    camTarget.copy(player.position).add(new THREE.Vector3(0, 1.35, 0));
    $('fade').classList.remove('black');
    $('pointerHint').classList.remove('hidden');
    setTimeout(() => requestLock(), 50);
    showSplash('NEW JOB', 'SUNSET SCORE', 'VICE BEACH', '7:42 PM', 3600);
    setTimeout(() => subtitle('LUZ', MITCH.text, 5600), 1000);
    setTimeout(() => {
      if (state.mode === 'playing' && !looking) $('pointerHint').classList.remove('hidden');
    }, 1200);
    updateMissionHUD();
    drawMiniMap();
  }, 420);
}

function pauseGame() {
  if (state.mode !== 'playing') return;
  state.mode = 'paused';
  input.mouseDown = false;
  input.rightDown = false;
  document.exitPointerLock?.();
  $('pauseMission').textContent = state.paradise ? 'NEON LEGEND · 100%' : state.completed ? 'FREE ROAM' : 'SUNSET SCORE';
  $('pauseFlamingos').textContent = `${state.flamingos} / 10`;
  $('pauseScreen').classList.remove('hidden');
  $('pointerHint').classList.add('hidden');
}

function resumeGame() {
  if (state.mode !== 'paused') return;
  $('pauseScreen').classList.add('hidden');
  state.mode = 'playing';
  requestLock();
}

function quitToTitle() {
  $('pauseScreen').classList.add('hidden');
  $('resultScreen').classList.add('hidden');
  $('wastedScreen').classList.add('hidden');
  $('hud').classList.add('hidden');
  $('titleScreen').classList.remove('hidden');
  document.body.classList.remove('playing');
  state.mode = 'title';
  document.exitPointerLock?.();
  if (state.inVehicle) {
    state.inVehicle.position.y = groundHeight(state.inVehicle.position.x, state.inVehicle.position.z);
    state.inVehicle = null;
  }
  player.visible = false;
  clearPolice();
  guards.forEach(g => g.mesh.parent?.remove(g.mesh));
  guards = [];
  if (missionCase) missionCase.visible = false;
  if (waypoint) waypoint.visible = false;
  resetMission(false);
  player.visible = false;
  titleClock = 0;
  $('fade').classList.remove('black');
}

function completeMission() {
  if (state.completed || state.mode !== 'playing') return;
  state.completed = true;
  state.stage = 6;
  state.mode = 'result';
  state.resultShown = true;
  state.target = null;
  waypoint.visible = false;
  setWanted(0);
  document.exitPointerLock?.();
  $('pointerHint').classList.add('hidden');
  $('jobLabel').textContent = 'JOB COMPLETE';
  $('jobTitle').textContent = 'SUNSET SCORE';
  $('objectiveText').textContent = 'The night is yours.';
  $('jobProgress').style.width = '100%';
  addCash(25000);
  audio.pickup();
  $('resultScreen').classList.remove('paradise');
  $('resultKicker').textContent = 'JOB COMPLETE';
  $('resultTitle').innerHTML = 'MISSION<br />PASSED';
  $('resultCopy').textContent = 'Word travels fast on the beach. Tonight, the city knows your name.';
  $('continueBtn').innerHTML = 'KEEP THE NIGHT GOING <kbd>↵</kbd>';
  $('resultPayout').textContent = '$25,000';
  $('resultFlames').textContent = `${state.flamingos} / 10`;
  $('resultHeat').textContent = 'CLEARED';
  setTimeout(() => $('resultScreen').classList.remove('hidden'), 650);
}

function finishParadise() {
  if (state.paradise || !state.completed || state.flamingos < 10) return;
  if (state.mode !== 'playing') { setTimeout(finishParadise, 1200); return; }
  state.paradise = true;
  state.mode = 'result';
  state.resultShown = true;
  state.target = null;
  waypoint.visible = false;
  document.exitPointerLock?.();
  $('pointerHint').classList.add('hidden');
  $('jobLabel').textContent = '100% COMPLETE';
  $('jobTitle').textContent = 'NEON LEGEND';
  $('objectiveText').textContent = 'Paradise found.';
  $('jobProgress').style.width = '100%';
  $('resultKicker').textContent = 'PARADISE FOUND';
  $('resultTitle').innerHTML = 'NEON<br />LEGEND';
  $('resultStars').textContent = '★★★★★';
  $('resultPayout').textContent = '$5,000';
  $('resultFlames').textContent = '10 / 10';
  $('resultHeat').textContent = 'CLEARED';
  $('resultCopy').textContent = 'Every flamingo. Every backstreet. The city belongs to you now.';
  $('continueBtn').innerHTML = 'KEEP CRUISING <kbd>↵</kbd>';
  $('resultScreen').classList.add('paradise');
  $('resultScreen').classList.remove('hidden');
  audio.pickup();
  addImpact(player.position.clone().setY(2.4), 0xff5a9b, 8);
  toast('NEON LEGEND', '100% complete · The night is yours', 5200);
}

function continueFreeRoam() {
  $('resultScreen').classList.add('hidden');
  state.mode = 'playing';
  state.stage = 6;
  state.resultShown = false;
  if (state.paradise) {
    $('jobLabel').textContent = '100% COMPLETE';
    $('jobTitle').textContent = 'NEON LEGEND';
    $('objectiveText').textContent = 'The city is yours';
    $('jobProgress').style.width = '100%';
    setObjective('The city is yours', null, 100);
    requestLock();
    drawMiniMap();
    toast('NEON LEGEND', 'Every flamingo found. Keep cruising Vice Beach.');
    return;
  }
  $('jobLabel').textContent = 'FREE ROAM';
  $('jobTitle').textContent = 'VICE BEACH';
  const nearest = nearestFlamingo();
  if (nearest) {
    setObjective('Find the neon flamingos', nearest.position, 100);
  } else {
    setObjective('Collect the neon flamingos', null, 100);
  }
  $('jobProgress').style.width = `${state.flamingos * 10}%`;
  requestLock();
  drawMiniMap();
  toast('FREE ROAM', 'The city is yours. Find 10 neon flamingos.');
  if (state.flamingos >= 10) setTimeout(finishParadise, 1200);
}

function nearestFlamingo() {
  let best = null, bd = Infinity;
  for (const f of pickups) {
    if (f.userData.collected) continue;
    const d = dist2D(player.position, f.position);
    if (d < bd) { bd = d; best = f; }
  }
  return best;
}

/* ————————————————————————————— mission ————————————————————————————— */
function resetMission(showToast = true) {
  state.stage = 0;
  state.completed = false;
  state.resultShown = false;
  state.target = null;
  guardCount = 0;
  clearPolice();
  setWanted(0, { keepPolice: true, silent: true });
  guards.forEach(g => g.mesh.parent?.remove(g.mesh));
  guards = [];
  if (missionCase) missionCase.visible = false;
  if (waypoint) waypoint.visible = false;
  // put hero back
  if (state.inVehicle) exitVehicle(true);
  world.hero.position.copy(WORLD.startCar);
  world.hero.position.y = groundHeight(WORLD.startCar.x, WORLD.startCar.z);
  world.hero.rotation.set(0, 0, 0);
  world.hero.userData.physics = null;
  world.hero.userData.driver = null;
  world.hero.visible = true;
  player.visible = true;
  player.position.copy(WORLD.startPlayer);
  player.position.y = groundHeight(player.position.x, player.position.z);
  player.rotation.y = -Math.PI / 2;
  state.inVehicle = null;
  state.health = 100;
  state.armor = 40;
  state.ammo = 12;
  state.reloading = 0;
  state.evade = 0;
  updateHealthUI();
  updateAmmoUI();
  $('driveHud').classList.add('hidden');
  $('jobLabel').textContent = 'CURRENT JOB';
  $('jobTitle').textContent = 'SUNSET SCORE';
  $('jobProgress').style.width = '4%';
  $('collectCount').textContent = state.flamingos;
  setObjective('Steal the neon Banshee', world.hero.position, 6);
  if (showToast) toast('SUNSET SCORE', 'Steal the neon Banshee');
}

function restartMission() {
  $('resultScreen').classList.add('hidden');
  $('wastedScreen').classList.add('hidden');
  state.completed = false;
  state.resultShown = false;
  resetMission(false);
  updateMissionHUD();
  updateHealthUI();
  updateAmmoUI();
  drawMiniMap();
  showSplash('JOB RESTARTED', 'SUNSET SCORE', 'VICE BEACH', '7:42 PM', 2800);
  toast('JOB RESTARTED', 'Back to Ocean Drive');
}

function setStage(n) {
  if (state.stage === n && n !== 0) return;
  state.stage = n;
  updateMissionHUD();
  switch (n) {
    case 0:
      setObjective('Steal the neon Banshee', world.hero.position, 6);
      break;
    case 1:
      setObjective('Drive to Marina 9', markers.marina, 19);
      toast('NEW OBJECTIVE', 'DRIVE TO MARINA 9');
      subtitle('LUZ', 'Marina Nine. South end of the beach. Keep the paint clean.');
      break;
    case 2:
      setObjective('Clear the marina crew 0/4', markers.marina, 32);
      spawnGuards();
      toast('WARNING', 'ARMED CREW AT THE DOCK');
      subtitle('LUZ', 'Four of them. They made this loud. Let\'s make it quiet.');
      break;
    case 3:
      setObjective('Grab the briefcase', missionCase.position, 46);
      missionCase.visible = true;
      toast('OBJECTIVE', 'GRAB THE BRIEFCASE');
      break;
    case 4:
      missionCase.visible = false;
      setObjective('Lose the VCPD', null, 64);
      setWanted(3);
      ensurePolice(3);
      toast('HEAT LEVEL 3', 'LOSE THE COPS');
      subtitle('LUZ', 'Of course. Cops. Lose them before they box us in.');
      break;
    case 5:
      setObjective('Deliver the case to Neon Palms', markers.club, 82);
      toast('NEW OBJECTIVE', 'DELIVER TO NEON PALMS');
      subtitle('LUZ', 'Neon Palms. The one place in this city that never asks questions.');
      break;
    case 6:
      completeMission();
      break;
  }
}

function updateMissionHUD() {
  const stages = [
    ['STEAL THE BANSHEE', 6],
    ['DRIVE TO MARINA 9', 19],
    ['CLEAR THE DOCK', 32],
    ['GRAB THE CASE', 46],
    ['LOSE THE COPS', 64],
    ['DELIVER TO NEON PALMS', 82],
    ['THE NIGHT IS YOURS', 100],
  ];
  const s = stages[clamp(state.stage, 0, 6)];
  $('jobLabel').textContent = state.stage === 6 ? 'FREE ROAM' : 'CURRENT JOB';
  $('jobTitle').textContent = state.stage === 6 ? 'VICE BEACH' : 'SUNSET SCORE';
  if (state.stage !== 6) $('objectiveText').textContent = s[0];
  $('jobProgress').style.width = s[1] + '%';
}

function spawnGuards() {
  if (guards.length) return;
  const specs = [
    [181, 121.5, 0xf6ca77, 0x3b2a53],
    [187.5, 129.5, 0xff708d, 0x201c35],
    [194, 119.8, 0x50d3c7, 0x2c233b],
    [198, 130.2, 0xffb25e, 0x201a32],
  ];
  guardCount = specs.length;
  specs.forEach(([x, z, shirt, pants], i) => {
    const mesh = createCharacter({
      skin: [0x8d5a43, 0xc88b66, 0x6b4234, 0xe6b18b][i],
      shirt, pants, accent: 0xffd56b, hairColor: 0x120c10,
      glasses: false, gun: true,
    });
    mesh.position.set(x, groundHeight(x, z), z);
    mesh.rotation.y = Math.atan2(player.position.x - x, player.position.z - z);
    mesh.userData.hp = 100;
    mesh.userData.alive = true;
    mesh.userData.state = 'guarded';
    mesh.userData.fireTimer = .8 + Math.random() * 1.4;
    mesh.userData.panic = 0;
    mesh.userData.baseY = groundHeight(x, z);
    mesh.userData.index = i;
    const hb = makeHealthBar();
    hb.position.y = 2.18;
    mesh.add(hb);
    mesh.userData.healthBar = hb;
    scene.add(mesh);
    guards.push({ mesh, hp: 100, alive: true, fireTimer: 1 + i * .3, deathTime: 0, healthBar: hb });
  });
}

function makeHealthBar() {
  const g = new THREE.Group();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(.8, .09), new THREE.MeshBasicMaterial({ color: 0x0a0715, transparent: true, opacity: .75, depthTest: false }));
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(.74, .055), new THREE.MeshBasicMaterial({ color: 0xff476d, depthTest: false }));
  fg.position.z = .002;
  g.add(bg, fg);
  g.userData.fg = fg;
  g.visible = false;
  g.renderOrder = 8;
  return g;
}

function updateGuardHealthBar(guard) {
  const ratio = clamp(guard.hp / 100, 0, 1);
  guard.healthBar.visible = ratio < .999 && guard.alive;
  const fg = guard.healthBar.userData.fg;
  fg.scale.x = ratio;
  fg.position.x = -.37 * (1 - ratio);
}

/* ————————————————————————————— police ————————————————————————————— */
function spawnPoliceCar() {
  const car = createCar('police');
  const p = player.position;
  const xRoad = WORLD.roadsX[Math.floor(Math.random() * WORLD.roadsX.length)];
  const zRoad = WORLD.roadsZ[Math.floor(Math.random() * WORLD.roadsZ.length)];
  let x, z;
  if (Math.random() > .5) {
    x = xRoad + (Math.random() > .5 ? 6 : -6);
    z = clamp(p.z + (Math.random() > .5 ? 1 : -1) * (65 + Math.random() * 40), -168, 168);
  } else {
    x = clamp(p.x + (Math.random() > .5 ? 1 : -1) * (65 + Math.random() * 40), -168, 168);
    z = zRoad + (Math.random() > .5 ? 6 : -6);
  }
  car.position.set(x, 0, z);
  const rainbow = Math.atan2(p.x - x, p.z - z);
  car.rotation.y = rainbow;
  car.userData.driver = 'police';
  car.userData.physics = { speed: 7, steer: 0 };
  car.userData.police = { hp: 180, fire: 1.2, stuck: 0, lights: .1 };
  car.userData.alive = true;
  scene.add(car);
  vehicles.push(car);
  police.push({ car, hp: 180, alive: true });
  world.root.add(car);
}

function ensurePolice(count = 2) {
  let alive = police.filter(p => p.alive).length;
  while (alive < Math.min(count, 5)) {
    spawnPoliceCar();
    alive++;
  }
}

function clearPolice() {
  for (const p of police) {
    p.car.parent?.remove(p.car);
    const idx = vehicles.indexOf(p.car);
    if (idx >= 0) vehicles.splice(idx, 1);
  }
  police = [];
}

function updatePolice(dt) {
  const target = state.inVehicle ? state.inVehicle.position : player.position;
  for (const cop of police) {
    if (!cop.alive) continue;
    const car = cop.car;
    const ph = car.userData.physics;
    const dx = target.x - car.position.x;
    const dz = target.z - car.position.z;
    const d = Math.hypot(dx, dz);
    const desired = Math.atan2(dx, dz);
    car.rotation.y = angleLerp(car.rotation.y, desired, clamp(dt * 3.0, 0, 1));
    const maxSpeed = 24;
    const targetSpeed = d > 10 ? maxSpeed : 3;
    ph.speed = damp(ph.speed, targetSpeed, 1.6, dt);
    const fwd = _v1.set(Math.sin(car.rotation.y), 0, Math.cos(car.rotation.y));
    car.position.addScaledVector(fwd, ph.speed * dt);
    car.position.y = groundHeight(car.position.x, car.position.z);
    const hit = resolveCollision(car.position, 1.55);
    if (hit) {
      ph.speed = -3;
      car.position.addScaledVector(fwd, -3.2);
      car.userData.police.stuck += dt;
      if (car.userData.police.stuck > 3.5) {
        respawnCop(car, target);
        car.userData.police.stuck = 0;
      }
    } else {
      car.userData.police.stuck = Math.max(0, car.userData.police.stuck - dt * .4);
    }
    if (d > 165) respawnCop(car, target);

    // wheels
    for (const w of car.userData.wheels) w.rotation.x += ph.speed * dt * 1.7;
    car.rotation.z = damp(car.rotation.z, clamp(-ph.speed * .001, -.03, .03), 3, dt);

    // lights
    const lights = car.userData.policeLights;
    if (lights) {
      const t = Math.floor(elapsed * 7) % 2;
      lights[0].material.color.setHex(t ? 0xff1f4e : 0x220811);
      lights[1].material.color.setHex(t ? 0x111a5f : 0x3d8cff);
    }

    // fire at on-foot player
    if (!state.inVehicle && d < 38 && d > 7) {
      car.userData.police.fire -= dt;
      if (car.userData.police.fire <= 0) {
        car.userData.police.fire = 1.1 + Math.random() * .8;
        const from = new THREE.Vector3(car.position.x, 1.6, car.position.z);
        const to = new THREE.Vector3(player.position.x, 1.2, player.position.z);
        addTracer(from, to, 0xffd9a1);
        if (Math.random() < .62 && !losBlocked(car.position.x, car.position.z, player.position.x, player.position.z)) {
          damagePlayer(5.5, car.position);
        }
      }
    }
    // ram player
    if (d < 3.1 && ph.speed > 3) {
      damagePlayer(8, car.position);
      if (!state.inVehicle) {
        player.position.x += Math.sin(car.rotation.y) * -3;
        player.position.z += Math.cos(car.rotation.y) * -3;
      }
      ph.speed *= .4;
    }
  }

  // police siren proximity
  let nearest = Infinity;
  for (const cop of police) nearest = Math.min(nearest, dist2D(cop.car.position, target));
  audio.setSiren(state.wanted > 0 && police.length > 0, clamp(1 - nearest / 90, .1, 1));
  state.policeTimer -= dt;
  if (state.wanted > 0 && state.policeTimer <= 0) {
    state.policeTimer = 10;
    ensurePolice(Math.min(5, state.wanted + 1));
  }
}

function respawnCop(car, target) {
  const angle = Math.random() * Math.PI * 2;
  let x = clamp(target.x + Math.cos(angle) * 95, -160, 140);
  let z = clamp(target.z + Math.sin(angle) * 95, -168, 168);
  car.position.set(x, 0, z);
  car.rotation.y = Math.atan2(target.x - x, target.z - z);
  car.userData.physics.speed = 9;
  car.userData.police.stuck = 0;
}

/* ————————————————————————————— interactions ————————————————————————————— */
function nearestVehicle() {
  if (state.inVehicle) return state.inVehicle;
  let best = null, bd = 4.7;
  for (const v of vehicles) {
    if (v === state.inVehicle) continue;
    if (v.userData.driver === 'police') continue;
    if (v.position.x > 245 || v.position.x < -180) continue;
    const d = dist2D(player.position, v.position);
    if (d < bd) { bd = d; best = v; }
  }
  return best;
}

function enterVehicle(car) {
  if (!car || state.mode !== 'playing') return;
  if (state.inVehicle) return;
  const preset = car.userData.preset || carPreset('banshee');
  car.userData.driver = 'player';
  car.userData.physics = car.userData.physics || { speed: 0, steer: 0 };
  car.userData.physics.speed = Math.min(car.userData.physics.speed || 0, 12);
  state.inVehicle = car;
  player.visible = false;
  camYaw = car.rotation.y + Math.PI;
  camPitch = .13;
  camDist = 8.4;
  $('driveHud').classList.remove('hidden');
  $('carName').textContent = preset.name;
  $('weaponCard').style.opacity = '.35';
  $('interactText').textContent = 'EXIT VEHICLE';
  audio.ui();
  toast('VEHICLE', preset.name);
  if (state.stage === 0) setStage(1);
  updateVehiclePrompt(true);
}

function exitVehicle(silent = false) {
  if (!state.inVehicle) return;
  const car = state.inVehicle;
  car.userData.physics && (car.userData.physics.speed = 0);
  car.userData.driver = null;
  const side = new THREE.Vector3(Math.cos(car.rotation.y), 0, -Math.sin(car.rotation.y));
  let placed = false;
  for (const s of [2.35, -2.35]) {
    const px = car.position.x + side.x * s;
    const pz = car.position.z + side.z * s;
    if (!pointInCollider(px, pz, .45) && (px < 148.5 || onPier(px, pz))) {
      player.position.set(px, groundHeight(px, pz), pz);
      placed = true;
      break;
    }
  }
  if (!placed) player.position.set(car.position.x, groundHeight(car.position.x, car.position.z), car.position.z + 2.2);
  player.visible = true;
  player.rotation.y = car.rotation.y + Math.PI / 2;
  state.inVehicle = null;
  camYaw = car.rotation.y + Math.PI;
  camDist = 5.8;
  $('driveHud').classList.add('hidden');
  $('weaponCard').style.opacity = '1';
  if (!silent) audio.ui();
  updateVehiclePrompt(true);
}

function nearestCase() {
  if (state.stage !== 3 || !missionCase.visible) return false;
  return dist2D(player.position, missionCase.position) < 2.8;
}

function interact() {
  if (state.mode !== 'playing') return;
  if (state.inVehicle) { exitVehicle(); return; }
  if (nearestCase()) { grabCase(); return; }
  const car = nearestVehicle();
  if (car) enterVehicle(car);
}

function grabCase() {
  if (state.stage !== 3) return;
  missionCase.visible = false;
  addCash(2500);
  audio.pickup();
  toast('BRIEFCASE SECURED', '+$2,500 ADVANCE');
  setStage(4);
}

function updateVehiclePrompt(force = false) {
  if (state.mode !== 'playing') return;
  const el = $('interact');
  if (state.inVehicle) {
    $('interactText').textContent = 'EXIT VEHICLE';
    el.classList.add('show');
    return;
  }
  if (nearestCase()) {
    $('interactText').textContent = 'GRAB THE BRIEFCASE';
    el.classList.add('show');
    return;
  }
  const car = nearestVehicle();
  if (car) {
    const n = car.userData.preset?.name || 'VEHICLE';
    $('interactText').textContent = `ENTER ${n}`;
    el.classList.add('show');
    return;
  }
  el.classList.remove('show');
}

/* ————————————————————————————— player ————————————————————————————— */
function jump() {
  if (!player.userData.grounded) return;
  player.userData.vy = 8.1;
  player.userData.grounded = false;
}

function updatePlayer(dt) {
  if (!player.visible) return;
  const moveX = (input.keys.has('KeyD') || input.keys.has('ArrowRight') ? 1 : 0) - (input.keys.has('KeyA') || input.keys.has('ArrowLeft') ? 1 : 0) + state.touchX;
  const moveZ = (input.keys.has('KeyW') || input.keys.has('ArrowUp') ? 1 : 0) - (input.keys.has('KeyS') || input.keys.has('ArrowDown') ? 1 : 0) + state.touchY;
  const sprint = (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight') || state.touchSprint) && !state.aim;
  const maxSpeed = state.aim ? 2.25 : sprint ? 8.3 : 4.5;
  const hasInput = Math.hypot(moveX, moveZ) > .05;

  const fwd = _v1.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  const right = _v2.set(-Math.cos(camYaw), 0, Math.sin(camYaw));
  const wish = _v3.set(0, 0, 0).addScaledVector(fwd, moveZ).addScaledVector(right, moveX);
  if (wish.lengthSq() > 0) wish.normalize();
  const targetSpeed = hasInput ? maxSpeed : 0;
  player.userData.speed = damp(player.userData.speed || 0, targetSpeed, hasInput ? 12 : 16, dt);
  if (hasInput) {
    const desiredHeading = state.aim ? camYaw + Math.PI : Math.atan2(wish.x, wish.z);
    player.rotation.y = angleLerp(player.rotation.y, desiredHeading, clamp(dt * (state.aim ? 15 : 12), 0, 1));
  }
  if (player.userData.speed > .05) {
    player.position.x += wish.x * player.userData.speed * dt;
    player.position.z += wish.z * player.userData.speed * dt;
  }

  // gravity / jump
  if (!player.userData.grounded) {
    player.userData.vy -= 22 * dt;
    player.position.y += player.userData.vy * dt;
    const gy = groundHeight(player.position.x, player.position.z);
    if (player.position.y <= gy) {
      player.position.y = gy;
      player.userData.vy = 0;
      player.userData.grounded = true;
    }
  } else {
    player.position.y = groundHeight(player.position.x, player.position.z);
  }

  // world limits / water — the marina pier is walkable past the beach line
  const onDock = onPier(player.position.x, player.position.z);
  if (!onDock && player.position.x > 148.2) player.position.x = 148.2;
  player.position.x = clamp(player.position.x, WORLD.xMin + 2, onDock ? 238 : 146);
  player.position.z = clamp(player.position.z, WORLD.zMin + 2, WORLD.zMax - 2);
  resolveCollision(player.position, .42);

  animateCharacter(player, dt, player.userData.speed, state.aim);
  // aim / fire pose
  state.aim = input.rightDown && !state.inVehicle && state.mode === 'playing';
  const gun = player.userData.gun;
  gun.visible = true;
  $('reticle').classList.toggle('aim', state.aim);

  // regen
  state.lastDamage += dt;
  if (state.health > 0 && state.health < 55 && state.lastDamage > 7) {
    state.health = Math.min(55, state.health + dt * 4.5);
    updateHealthUI();
  }
  // low health heartbeat could be audio; keep visual only
}

function updateVehicle(dt) {
  const car = state.inVehicle;
  if (!car) return;
  const ph = car.userData.physics || (car.userData.physics = { speed: 0, steer: 0 });
  const preset = car.userData.preset || carPreset('banshee');
  const max = preset.speed || 38;
  const throttle = (input.keys.has('KeyW') || input.keys.has('ArrowUp') ? 1 : 0) - (input.keys.has('KeyS') || input.keys.has('ArrowDown') ? 1 : 0) + state.touchY;
  const steer = (input.keys.has('KeyA') || input.keys.has('ArrowLeft') ? 1 : 0) - (input.keys.has('KeyD') || input.keys.has('ArrowRight') ? 1 : 0) - state.touchX;
  const boost = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
  const handbrake = !!car.userData.handbrake;

  if (throttle > 0) ph.speed += (boost ? 27 : 17) * dt;
  else if (throttle < 0) {
    if (ph.speed > .8) ph.speed -= 26 * dt;
    else ph.speed -= 12 * dt;
  } else {
    ph.speed -= ph.speed * (handbrake ? 3.3 : .75) * dt;
  }
  if (handbrake) ph.speed -= ph.speed * 2.4 * dt;
  ph.speed = clamp(ph.speed, -9, max);
  const speedRatio = Math.min(1, Math.abs(ph.speed) / max);
  const steerRate = (.55 + speedRatio * 1.6) * (handbrake ? 1.55 : 1);
  car.rotation.y += steer * steerRate * dt * (ph.speed >= 0 ? 1 : -1) * Math.min(1, 0.25 + speedRatio);
  const fwd = _v1.set(Math.sin(car.rotation.y), 0, Math.cos(car.rotation.y));
  car.position.addScaledVector(fwd, ph.speed * dt);
  car.position.y = damp(car.position.y, groundHeight(car.position.x, car.position.z), 14, dt);

  // world bounds, ocean edge
  if (car.position.x > 147 && !onPier(car.position.x, car.position.z)) {
    car.position.x = 147;
    ph.speed *= -.22;
    state.shake = Math.max(state.shake, .1);
  }
  if (car.position.x > 243) { car.position.x = 243; ph.speed *= -.25; }
  if (car.position.x < WORLD.xMin + 2) { car.position.x = WORLD.xMin + 2; ph.speed *= -.25; }
  if (car.position.z < WORLD.zMin + 2 || car.position.z > WORLD.zMax - 2) { ph.speed *= -.25; }
  car.position.z = clamp(car.position.z, WORLD.zMin + 2, WORLD.zMax - 2);
  const hit = resolveCollision(car.position, 1.5);
  if (hit) {
    ph.speed *= -.26;
    state.shake = Math.max(state.shake, Math.min(.35, Math.abs(ph.speed) * .015));
  }

  car.rotation.z = damp(car.rotation.z, clamp(-steer * speedRatio * .045, -.045, .045), 4, dt);
  for (const w of car.userData.wheels) w.rotation.x += ph.speed * dt * 1.6;
  // exhaust glow for hero
  if (car.userData.hero) {
    const tail = car.userData.headlights?.[1];
    if (tail?.color) tail.color.setHex(ph.speed < 0 ? 0xfff1d2 : 0xff3158);
  }
  state.vehicleSpeed = ph.speed;
  state.shake = Math.max(0, state.shake - dt * 1.4);
  audio.setEngine(ph.speed, max);
  $('speedText').textContent = Math.round(Math.abs(ph.speed) * 2.237);
  $('gearText').textContent = ph.speed < -.5 ? 'R' : 'D';
  $('driveHud').classList.remove('hidden');

  // mobile assist
  if (matchMedia('(pointer: coarse)').matches && input.keys.size === 0 && state.touchY === 0) {
    // nothing
  }
}

function updateCamera(dt) {
  if (state.inVehicle) {
    const car = state.inVehicle;
    if (performance.now() - input.mouseMoved > 1500) {
      camYaw = angleLerp(camYaw, car.rotation.y + Math.PI, clamp(dt * 1.25, 0, 1));
    }
    camTarget.set(car.position.x, car.position.y + 1.45, car.position.z);
    const pitch = camPitch + .02;
    const dist = camDist;
    const target = _v1.set(
      camTarget.x + Math.sin(camYaw) * Math.cos(pitch) * dist,
      camTarget.y + 1.3 + Math.sin(pitch) * dist,
      camTarget.z + Math.cos(camYaw) * Math.cos(pitch) * dist
    );
    camSmooth.x = damp(camSmooth.x, target.x, 10, dt);
    camSmooth.y = damp(camSmooth.y, target.y, 10, dt);
    camSmooth.z = damp(camSmooth.z, target.z, 10, dt);
    camSmooth.y = Math.max(camSmooth.y, .8);
    camera.position.copy(camSmooth);
    if (state.shake > 0) {
      camera.position.x += (Math.random() - .5) * state.shake;
      camera.position.y += (Math.random() - .5) * state.shake;
    }
    camera.lookAt(camTarget);
    camera.fov = damp(camera.fov, 67 + Math.min(7, Math.abs(state.vehicleSpeed) * .12), 3, dt);
    camera.updateProjectionMatrix();
    return;
  }
  const aim = state.aim;
  camTarget.set(player.position.x, player.position.y + 1.48, player.position.z);
  if (aim) {
    camTarget.x += -Math.cos(camYaw) * .48;
    camTarget.z += Math.sin(camYaw) * .48;
  }
  const pitch = clamp(camPitch + (aim ? -.015 : 0), -.12, .88);
  const dist = aim ? 4.25 : camDist;
  const desired = _v1.set(
    camTarget.x + Math.sin(camYaw) * Math.cos(pitch) * dist,
    camTarget.y + .7 + Math.sin(pitch) * dist,
    camTarget.z + Math.cos(camYaw) * Math.cos(pitch) * dist
  );
  // prevent camera from going below the street
  desired.y = Math.max(desired.y, .55);
  camSmooth.x = damp(camSmooth.x, desired.x, 12, dt);
  camSmooth.y = damp(camSmooth.y, desired.y, 12, dt);
  camSmooth.z = damp(camSmooth.z, desired.z, 12, dt);
  camera.position.copy(camSmooth);
  if (state.shake > 0) {
    camera.position.x += (Math.random() - .5) * state.shake;
    camera.position.y += (Math.random() - .5) * state.shake;
  }
  camera.lookAt(camTarget);
  const targetFov = aim ? 53 : 63;
  camera.fov = damp(camera.fov, targetFov, 10, dt);
  camera.updateProjectionMatrix();
  state.recoil = damp(state.recoil, 0, 14, dt);
}

/* ————————————————————————————— combat ————————————————————————————— */
function reload() {
  if (state.reloading > 0 || state.ammo === state.mag || state.inVehicle) return;
  state.reloading = state.reloadTotal;
  updateAmmoUI();
  audio.ui();
}

function shoot(fromTouch = false) {
  if (state.mode !== 'playing' || state.inVehicle) return;
  if (!fromTouch && !looking) return;
  if (state.reloading > 0) return;
  if (state.fireCooldown > 0) return;
  if (state.ammo <= 0) { reload(); return; }
  state.ammo--;
  state.fireCooldown = .22;
  state.shake = Math.max(state.shake, .11);
  state.recoil = Math.max(state.recoil, .04);
  audio.shot();
  updateAmmoUI();

  player.updateMatrixWorld(true);
  const muzzle = _v2.set(0, 0, 0);
  player.userData.gun.getWorldPosition(muzzle);
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const spread = state.aim ? .0015 : .014;
  dir.x += (Math.random() - .5) * spread;
  dir.y += (Math.random() - .5) * spread;
  dir.z += (Math.random() - .5) * spread;
  dir.normalize();
  const origin = camera.position.clone().addScaledVector(dir, 1.4);
  raycaster.set(origin, dir);
  raycaster.far = 150;

  let hitT = 150;
  const wallPoint = new THREE.Vector3();
  const boxTmp = new THREE.Box3();
  for (const c of world.colliders) {
    if (Math.abs(c.x - camera.position.x) > 160 || Math.abs(c.z - camera.position.z) > 160) continue;
    boxTmp.min.set(c.x - c.hw, -.2, c.z - c.hd);
    boxTmp.max.set(c.x + c.hw, 70, c.z + c.hd);
    const p = raycaster.ray.intersectBox(boxTmp, _v1);
    if (p) {
      const t = p.distanceTo(origin);
      if (t < hitT) { hitT = t; wallPoint.copy(p); }
    }
  }

  // enemies
  let targetEnemy = null;
  let targetPoint = null;
  let headshot = false;
  for (const g of guards) {
    if (!g.alive) continue;
    const body = new THREE.Sphere(_v3.set(g.mesh.position.x, g.mesh.position.y + 1.05, g.mesh.position.z), .56);
    const p = raycaster.ray.intersectSphere(body, new THREE.Vector3());
    if (p) {
      const t = p.distanceTo(origin);
      if (t < hitT) { hitT = t; targetEnemy = g; targetPoint = p; headshot = false; }
    }
    const head = new THREE.Sphere(_v3.set(g.mesh.position.x, g.mesh.position.y + 1.7, g.mesh.position.z), .26);
    const hp = raycaster.ray.intersectSphere(head, new THREE.Vector3());
    if (hp) {
      const t = hp.distanceTo(origin);
      if (t < hitT) { hitT = t; targetEnemy = g; targetPoint = hp; headshot = true; }
    }
  }

  // police cars
  let targetCop = null;
  for (const cop of police) {
    if (!cop.alive) continue;
    const sphere = new THREE.Sphere(_v3.set(cop.car.position.x, 1.0, cop.car.position.z), 1.7);
    const p = raycaster.ray.intersectSphere(sphere, new THREE.Vector3());
    if (p) {
      const t = p.distanceTo(origin);
      if (t < hitT) { hitT = t; targetCop = cop; targetPoint = p; targetEnemy = null; }
    }
  }

  const endpoint = targetPoint ? targetPoint.clone() : origin.clone().addScaledVector(dir, Math.min(hitT, 150));
  addTracer(muzzle, endpoint, 0xffe5b0);
  addMuzzleFlash(muzzle);

  if (targetEnemy) {
    damageGuard(targetEnemy, headshot ? 120 : 38 + Math.random() * 12);
    showHitmarker();
  } else if (targetCop) {
    targetCop.hp -= 24;
    showHitmarker();
    addImpact(targetPoint, 0xffd37d);
    if (targetCop.hp <= 0) explodeCop(targetCop);
  } else if (hitT < 150) {
    addImpact(wallPoint, 0xffd0a0);
  }
  if (state.ammo === 0) setTimeout(reload, 220);
}

function damageGuard(guard, amount) {
  if (!guard.alive) return;
  guard.hp -= amount;
  guard.mesh.userData.hp = guard.hp;
  updateGuardHealthBar(guard);
  addImpact(new THREE.Vector3(guard.mesh.position.x, guard.mesh.position.y + 1.2, guard.mesh.position.z), 0xff9a8f);
  if (guard.hp <= 0) {
    guard.alive = false;
    guard.mesh.userData.alive = false;
    guard.deathTime = 0;
    guard.healthBar.visible = false;
    audio.hit();
    addCash(120);
    // ensure guard count updates
    const alive = guards.filter(g => g.alive).length;
    if (state.stage === 2) {
      setObjective(`Clear the marina crew ${guards.length - alive}/${guards.length}`, markers.marina, 32 + (guards.length - alive) * 2);
      if (alive === 0) {
        toast('DOCK CLEARED', 'Find the briefcase.');
        setTimeout(() => setStage(3), 750);
      }
    }
  }
}

function explodeCop(cop) {
  cop.alive = false;
  addImpact(new THREE.Vector3(cop.car.position.x, 1.2, cop.car.position.z), 0xffb45c, 5);
  cop.car.parent?.remove(cop.car);
  const idx = vehicles.indexOf(cop.car);
  if (idx >= 0) vehicles.splice(idx, 1);
  audio.hit();
  setWanted(Math.min(5, state.wanted + 1), { silent: true });
}

function showHitmarker() {
  const el = $('hitmarker');
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  audio.hit();
}

function addTracer(a, b, color = 0xffe5b0) {
  const geo = new THREE.BufferGeometry().setFromPoints([a.clone(), b.clone()]);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const line = new THREE.Line(geo, mat);
  line.renderOrder = 5;
  scene.add(line);
  effects.push({ type: 'tracer', obj: line, life: .09, ttl: .09 });
}

function addMuzzleFlash(pos) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(.55, .55), mat);
  mesh.position.copy(pos);
  mesh.lookAt(camera.position);
  mesh.rotation.z = Math.random() * Math.PI;
  scene.add(mesh);
  effects.push({ type: 'flash', obj: mesh, life: .06, ttl: .06 });
}

function addImpact(pos, color = 0xffd0a0, size = 1) {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(.08 * size, 5, 4), mat);
  mesh.position.copy(pos);
  scene.add(mesh);
  effects.push({ type: 'impact', obj: mesh, life: .25, ttl: .25, size });
}

function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.life -= dt;
    if (e.obj.material) e.obj.material.opacity = Math.max(0, e.life / e.ttl);
    if (e.type === 'impact') e.obj.scale.setScalar(1 + (1 - e.life / e.ttl) * 3);
    if (e.type === 'flash') e.obj.scale.setScalar(1 + (1 - e.life / e.ttl));
    if (e.life <= 0) {
      e.obj.parent?.remove(e.obj);
      if (e.obj.geometry) e.obj.geometry.dispose();
      if (e.obj.material) e.obj.material.dispose();
      effects.splice(i, 1);
    }
  }
}

function damagePlayer(amount, from = null) {
  if (state.mode !== 'playing' || state.health <= 0) return;
  state.lastDamage = 0;
  let dmg = amount;
  if (state.armor > 0) {
    const absorbed = Math.min(state.armor, dmg * .64);
    state.armor -= absorbed;
    dmg -= absorbed;
  }
  state.health -= dmg;
  updateHealthUI();
  state.shake = Math.max(state.shake, .22);
  audio.hurt();
  const flash = $('damageFlash');
  flash.classList.remove('hit');
  void flash.offsetWidth;
  flash.classList.add('hit');
  if (state.health <= 0) {
    state.health = 0;
    updateHealthUI();
    die();
  }
}

function die() {
  state.mode = 'dead';
  document.exitPointerLock?.();
  $('wastedKicker').textContent = state.completed ? 'YOU DIED' : 'JOB FAILED';
  $('wastedCopy').textContent = state.completed ? 'The night always wins.' : 'Sunset Score will be waiting when you get up.';
  $('wastedScreen').classList.remove('hidden');
  input.keys.clear();
  input.mouseDown = false;
  input.rightDown = false;
  audio.setSiren(false);
}

function respawn() {
  if (state.mode !== 'dead') return;
  $('wastedScreen').classList.add('hidden');
  state.mode = 'playing';
  state.health = 100;
  state.armor = 30;
  state.lastDamage = 99;
  state.shake = 0;
  updateHealthUI();
  if (state.inVehicle) exitVehicle(true);
  clearPolice();
  state.wanted = 0;
  setWanted(0, { keepPolice: true, silent: true });
  if (!state.completed) {
    resetMission(false);
    toast('CHECKPOINT', 'Back to the beach. Try again.');
    state.stage = 0;
    updateMissionHUD();
    setObjective('Steal the neon Banshee', world.hero.position, 6);
  } else {
    player.visible = true;
    player.position.copy(WORLD.startPlayer);
    player.position.y = 0;
    updateHealthUI();
  }
  drawMiniMap();
  requestLock();
}

/* ————————————————————————————— ambient ————————————————————————————— */
function updateTraffic(dt) {
  for (const car of world.traffic) {
    if (car === state.inVehicle) continue;
    const tr = car.userData.traffic;
    if (!tr) continue;
    const speed = tr.speed;
    car.position.x += Math.sin(car.rotation.y) * speed * dt;
    car.position.z += Math.cos(car.rotation.y) * speed * dt;
    car.position.y = 0;
    if (tr.alongX) {
      if (car.position.x > 125) car.position.x = -176;
      if (car.position.x < -176) car.position.x = 125;
    } else {
      if (car.position.z > 176) car.position.z = -176;
      if (car.position.z < -176) car.position.z = 176;
    }
    for (const w of car.userData.wheels || []) w.rotation.x += speed * dt * 1.5;
  }
}

function updatePedestrians(dt) {
  for (const ped of world.pedestrians) {
    const mesh = ped.mesh;
    let speed = ped.speed;
    if (ped.panic > 0) {
      ped.panic -= dt;
      speed = 5.2;
      const d = mesh.position.distanceTo(player.position);
      if (d < 20) {
        const away = Math.atan2(mesh.position.x - player.position.x, mesh.position.z - player.position.z);
        ped.heading = angleLerp(ped.heading, away, dt * 2.5);
      }
    }
    mesh.position.x += Math.sin(ped.heading) * speed * dt;
    mesh.position.z += Math.cos(ped.heading) * speed * dt;
    if (mesh.position.x < -168 || mesh.position.x > 118) ped.heading += Math.PI;
    if (mesh.position.z < -168 || mesh.position.z > 168) ped.heading += Math.PI;
    mesh.position.x = clamp(mesh.position.x, -168, 118);
    mesh.position.z = clamp(mesh.position.z, -168, 168);
    mesh.rotation.y = ped.heading;
    animateCharacter(mesh, dt, speed, false);
    // pedestrians cross the road; not colliding keeps the city alive without jams
    if (Math.random() < dt * .04) ped.heading += (Math.random() - .5) * .7;
  }
}

function alertPedestrians() {
  for (const ped of world.pedestrians) {
    if (ped.mesh.position.distanceTo(player.position) < 30) ped.panic = 6;
  }
}

function updateGuards(dt) {
  for (const guard of guards) {
    const m = guard.mesh;
    if (!guard.alive) {
      guard.deathTime += dt;
      m.userData.body.rotation.z = damp(m.userData.body.rotation.z, Math.PI / 2, 7, dt);
      m.userData.body.position.y = damp(m.userData.body.position.y, .18, 4, dt);
      m.userData.legL.rotation.x = damp(m.userData.legL.rotation.x, 0, 4, dt);
      m.userData.legR.rotation.x = damp(m.userData.legR.rotation.x, 0, 4, dt);
      if (m.userData.healthBar) m.userData.healthBar.visible = false;
      continue;
    }
    const dx = player.position.x - m.position.x;
    const dz = player.position.z - m.position.z;
    const d = Math.hypot(dx, dz);
    const active = state.stage >= 2 && state.stage <= 4;
    if (d < 55) {
      m.rotation.y = angleLerp(m.rotation.y, Math.atan2(dx, dz), clamp(dt * 5, 0, 1));
      let moveSpeed = 0;
      if (d > 12 && d < 40) moveSpeed = 1.7;
      else if (d < 6) moveSpeed = -1.0;
      else {
        const strafe = Math.sin(elapsed * .9 + m.userData.index) * 1.1;
        m.position.x += Math.cos(m.rotation.y) * strafe * dt * d * .01;
        m.position.z -= Math.sin(m.rotation.y) * strafe * dt * d * .01;
      }
      if (moveSpeed !== 0) {
        m.position.x += Math.sin(m.rotation.y) * moveSpeed * dt;
        m.position.z += Math.cos(m.rotation.y) * moveSpeed * dt;
      }
      m.position.x = clamp(m.position.x, 165, 224);
      m.position.z = clamp(m.position.z, 119.5, 130.5);
      m.position.y = groundHeight(m.position.x, m.position.z);
      animateCharacter(m, dt, Math.abs(moveSpeed) + .6, active);
      if (active && d < 42) {
        guard.fireTimer -= dt;
        if (guard.fireTimer <= 0) {
          guard.fireTimer = 1.05 + Math.random() * .9;
          enemyShoot(guard);
        }
      }
    } else {
      animateCharacter(m, dt, 0, false);
    }
    if (m.userData.healthBar) {
      m.userData.healthBar.quaternion.copy(camera.quaternion);
      m.userData.healthBar.visible = guard.hp < 100;
      updateGuardHealthBar(guard);
    }
  }
}

function enemyShoot(guard) {
  const from = new THREE.Vector3();
  guard.mesh.userData.gun.getWorldPosition(from);
  const target = new THREE.Vector3(player.position.x, player.position.y + 1.15, player.position.z);
  if (losBlocked(guard.mesh.position.x, guard.mesh.position.z, player.position.x, player.position.z)) return;
  addTracer(from, target, 0xffb46f);
  if (Math.random() < .58) damagePlayer(6.5, guard.mesh.position);
  alertPedestrians();
}

function updateBriefcase() {
  if (!missionCase.visible) return;
  const ring = missionCase.userData.ring;
  ring.scale.setScalar(1 + Math.sin(elapsed * 2.5) * .12);
  ring.material.opacity = .35 + Math.sin(elapsed * 2.5) * .15;
  missionCase.rotation.y += .003;
}

function updateWaypoint() {
  if (!waypoint.visible) return;
  const r = waypoint.userData.ring;
  r.scale.setScalar(1 + (Math.sin(elapsed * 3) + 1) * .18);
  r.material.opacity = .4 + Math.sin(elapsed * 3) * .2;
  waypoint.userData.chev.position.y = 2.2 + Math.sin(elapsed * 2.2) * .16;
  waypoint.userData.chev.rotation.y += .025;
}

/* ————————————————————————————— collision ————————————————————————————— */
function resolveCollision(pos, radius) {
  let hit = false;
  for (const c of world.colliders) {
    const dx = pos.x - c.x;
    const dz = pos.z - c.z;
    const ox = c.hw + radius - Math.abs(dx);
    const oz = c.hd + radius - Math.abs(dz);
    if (ox > 0 && oz > 0) {
      hit = true;
      if (ox < oz) pos.x += Math.sign(dx || 1) * ox;
      else pos.z += Math.sign(dz || 1) * oz;
    }
  }
  return hit;
}

function pointInCollider(x, z, radius = 0) {
  for (const c of world.colliders) {
    if (Math.abs(x - c.x) < c.hw + radius && Math.abs(z - c.z) < c.hd + radius) return true;
  }
  return false;
}

function groundHeight(x, z) {
  if (x > 124 && z > 118.9 && z < 131.2) return .48;
  if (x > 120.5 && x < 155) return .02;
  return .02;
}

function onPier(x, z) {
  return x > 123 && x < 242 && z > 118.3 && z < 131.7;
}

function losBlocked(x1, z1, x2, z2) {
  for (const c of world.colliders) {
    if (segmentIntersectsRect(x1, z1, x2, z2, c.x - c.hw, c.z - c.hd, c.x + c.hw, c.z + c.hd)) return true;
  }
  return false;
}

function segmentIntersectsRect(x1, z1, x2, z2, minX, minZ, maxX, maxZ) {
  let t0 = 0, t1 = 1;
  const dx = x2 - x1, dz = z2 - z1;
  const p = [-dx, dx, -dz, dz];
  const q = [x1 - minX, maxX - x1, z1 - minZ, maxZ - z1];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-9) {
      if (q[i] < 0) return false;
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
      else { if (r < t0) return false; if (r < t1) t1 = r; }
    }
  }
  return true;
}

/* ————————————————————————————— flamingos ————————————————————————————— */
function checkFlamingos() {
  for (const f of pickups) {
    if (f.userData.collected) continue;
    if (dist2D(player.position, f.position) < 2.2 && !state.inVehicle) {
      f.userData.collected = true;
      f.visible = false;
      state.flamingos++;
      addCash(500);
      $('collectCount').textContent = state.flamingos;
      $('pauseFlamingos').textContent = `${state.flamingos} / 10`;
      audio.pickup();
      toast('NEON FLAMINGO', `${state.flamingos} / 10 · +$500`);
      addImpact(f.position.clone().setY(1.2), 0xff5a9b, 3);
      if (state.flamingos === 10) {
        addCash(5000);
        toast('PARADISE FOUND', 'All 10 flamingos · +$5,000', 5000);
        if (state.completed) setTimeout(finishParadise, 1500);
      }
      if (state.stage === 6) {
        const n = nearestFlamingo();
        if (n) setObjective('Find the neon flamingos', n.position, 100);
        else setObjective('The city is yours', null, 100);
      }
    }
  }
}

/* ————————————————————————————— main loop ————————————————————————————— */
function loop(now) {
  const dt = Math.min(.05, Math.max(.001, (now - lastTime) / 1000));
  lastTime = now;
  elapsed += dt;

  if (state.mode === 'title') {
    updateTitle(dt);
  } else if (state.mode === 'playing') {
    state.fireCooldown = Math.max(0, state.fireCooldown - dt);
    state.clock += dt * .055;
    if (state.reloading > 0) {
      state.reloading -= dt;
      if (state.reloading <= 0) {
        state.reloading = 0;
        state.ammo = state.mag;
        updateAmmoUI();
      }
    }
    state.aim = input.rightDown && !state.inVehicle;
    if (state.inVehicle) updateVehicle(dt);
    else updatePlayer(dt);
    updateCamera(dt);
    updateGuards(dt);
    updatePolice(dt);
    updateWanted(dt);
    updateMissionProgress();
    checkFlamingos();
    updateBriefcase();
    updateWaypoint();
    updateVehiclePrompt();
    updateObjectiveDistance();
    updateCompass();
    updateTraffic(dt);
    updatePedestrians(dt);
    updateHUDClock();
    if (performance.now() - (state.lastMap || 0) > 50) {
      state.lastMap = performance.now();
      drawMiniMap();
    }
  } else if (state.mode === 'paused') {
    updateCamera(dt);
  } else if (state.mode === 'result') {
    updateCamera(dt);
    updateBriefcase();
    updateWaypoint();
    updateTraffic(dt);
    updatePedestrians(dt);
  } else if (state.mode === 'dead') {
    updateCamera(dt);
    updateTraffic(dt);
    updatePedestrians(dt);
  }

  // always animate world and SFX
  world.animate(elapsed, dt);
  updateEffects(dt);
  world.traffic.forEach(car => {
    if (car.userData.driver === 'police' || car === state.inVehicle) return;
    if (!car.userData.traffic) return;
  });
  for (const p of police) {
    if (p.alive && p.car.userData.policeLights) {
      const lights = p.car.userData.policeLights;
      const t = Math.floor(elapsed * 7) % 2;
      lights[0].material.color.setHex(t ? 0xff1f4e : 0x220811);
      lights[1].material.color.setHex(t ? 0x111a5f : 0x3d8cff);
    }
  }
  // player shadow follows ground
  if (player?.visible) {
    player.userData.shadow.position.y = .012 + (groundHeight(player.position.x, player.position.z) - .02) - player.position.y + .02;
  }

  if (state.mode === 'playing') audio.setEngine(state.inVehicle ? state.vehicleSpeed : 0, state.inVehicle?.userData.preset?.speed || 38);
  else audio.setEngine(0, 38);

  composer.render();
  requestAnimationFrame(loop);
}

function updateMissionProgress() {
  if (state.mode !== 'playing') return;
  const pos = state.inVehicle ? state.inVehicle.position : player.position;
  if (state.stage === 1 && dist2D(pos, markers.marina) < 18) {
    setStage(2);
  } else if (state.stage === 5 && dist2D(pos, markers.club) < 9) {
    setStage(6);
  }
}

function updateWanted(dt) {
  if (state.mode !== 'playing' || state.wanted <= 0) {
    if (state.evadeShown) {
      state.evadeShown = false;
      $('evade').classList.remove('show');
    }
    return;
  }
  const target = state.inVehicle ? state.inVehicle.position : player.position;
  let nearest = Infinity;
  for (const cop of police) {
    if (!cop.alive) continue;
    nearest = Math.min(nearest, dist2D(cop.car.position, target));
  }
  if (nearest > 55 || police.length === 0) {
    state.evade += dt;
    state.evadeShown = true;
    $('evade').classList.add('show');
    $('evadeBar').style.width = `${clamp(state.evade / 7.5, 0, 1) * 100}%`;
    if (state.evade >= 7.5) {
      state.evade = 0;
      if (state.wanted > 0) {
        setWanted(state.wanted - 1, { silent: true });
        if (state.wanted > 0) toast('HEAT DROPPING', `${state.wanted} STAR${state.wanted > 1 ? 'S' : ''} LEFT`);
      }
    }
  } else {
    if (state.evade > 0) {
      state.evade = Math.max(0, state.evade - dt * 2);
      $('evadeBar').style.width = `${clamp(state.evade / 7.5, 0, 1) * 100}%`;
    }
  }
}

function updateTitle(dt) {
  titleClock += dt;
  titleAngle += dt * .028;
  const t = titleClock;
  const x = 248 + Math.sin(titleAngle) * 22;
  const z = -28 + Math.cos(titleAngle * .8) * 42;
  const y = 49 + Math.sin(t * .07) * 2.4;
  camera.position.set(x, y, z);
  const look = _v1.set(24 + Math.sin(titleAngle * .65) * 9, 16.5, 5 + Math.cos(titleAngle * .5) * 8);
  camera.lookAt(look);
  camera.fov = damp(camera.fov, 57, 2, dt);
  camera.updateProjectionMatrix();
  updateTraffic(dt);
  updatePedestrians(dt);
  $('clockText').textContent = formatClock();
}

function updateHUDClock() {
  const clock = formatClock();
  if ($('clockText').textContent !== clock) $('clockText').textContent = clock;
}

/* ————————————————————————————— start ————————————————————————————— */
buildMiniMapBase();
boot();
window.__GAME__ = {
  state, world: () => world, player: () => player, start: startGame,
  camera: () => camera, scene: () => scene, renderer: () => renderer,
  debug: {
    setStage: n => setStage(n), guards: () => guards, missionCase: () => missionCase,
    police: () => police, shoot,
  },
};
