import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MapCollider } from './collision.js';
import { CSAudio } from './audio.js';
import { TacticalPropsManager } from './props.js';
import { WeaponSystem, WEAPON_DEFS, WEAPON_DIR_MAP } from './weapons.js';
import { BotManager } from './bots.js';

// ---------------------------------------------------------------------------
// DOM References
// ---------------------------------------------------------------------------
const canvas = document.getElementById('game-canvas');
const loadingScreen = document.getElementById('loading-screen');
const loadBar = document.getElementById('load-bar');
const loadStatus = document.getElementById('load-status');
const titleScreen = document.getElementById('title-screen');
const btnDeploy = document.getElementById('btn-deploy');
const hud = document.getElementById('hud');

const scopeOverlay = document.getElementById('scope-overlay');
const damageFlash = document.getElementById('damage-flash');
const damageArc = document.getElementById('damage-arc');

const radarWrap = document.getElementById('radar-wrap');
const radarCanvas = document.getElementById('radar');
const radarCtx = radarCanvas.getContext('2d');
const radarTag = document.getElementById('radar-tag');

const scoreCtEl = document.getElementById('score-ct');
const scoreTEl = document.getElementById('score-t');
const roundTimerEl = document.getElementById('round-timer');
const hostilesChip = document.getElementById('hostiles-chip');
const killFeedEl = document.getElementById('kill-feed');

const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnTime = document.getElementById('btn-time');
const btnMute = document.getElementById('btn-mute');
const btnRestart = document.getElementById('btn-restart');

const crosshair = document.getElementById('crosshair');
const hitmarker = document.getElementById('hitmarker');
const reloadBarWrap = document.getElementById('reload-bar-wrap');
const reloadBarFill = document.getElementById('reload-bar-fill');

const roundBanner = document.getElementById('round-banner');
const bannerTitle = document.getElementById('banner-title');
const bannerSub = document.getElementById('banner-sub');

const hpVal = document.getElementById('hp-val');
const armorVal = document.getElementById('armor-val');
const weaponHudName = document.getElementById('weapon-hud-name');
const ammoVal = document.getElementById('ammo-val');

const touchUi = document.getElementById('touch-ui');
const moveJoy = document.getElementById('move-joy');
const moveKnob = document.getElementById('move-knob');
const moveStateBadge = document.getElementById('move-state-badge');

const btnReload = document.getElementById('btn-reload');
const reloadRingFg = document.getElementById('reload-ring-fg');
const reloadBtnTxt = document.getElementById('reload-btn-txt');
const btnAim = document.getElementById('btn-aim');

const stanceJoy = document.getElementById('stance-joy');
const stanceKnob = document.getElementById('stance-knob');
const stanceLbl = document.getElementById('stance-lbl');
const stanceDots = document.getElementById('stance-dots');
const stUpOpt = document.getElementById('st-up-opt');
const stDownOpt = document.getElementById('st-down-opt');
const stUpLbl = document.getElementById('st-up-lbl');
const stDownLbl = document.getElementById('st-down-lbl');

const weaponJoy = document.getElementById('weapon-joy');
const weaponKnob = document.getElementById('weapon-knob');
const weaponKnobLbl = document.getElementById('weapon-knob-lbl');
const wOpts = Array.from(document.querySelectorAll('.w-opt'));

// ---------------------------------------------------------------------------
// Time-of-Day Presets (matching Dublin 3D lighting)
// ---------------------------------------------------------------------------
const TIME_PRESETS = [
  {
    id: 'morning', icon: '☀',
    sky: 0x7ab2e8, fog: 0xaacae8, fogDensity: 0.00145,
    sunColor: 0xfff3de, sunIntensity: 2.85, sunPos: [190, 175, -130],
    hemiSky: 0xa2d0ff, hemiGround: 0x5c574d, hemiIntensity: 1.08,
    exposure: 1.08, emissiveBoost: 0.75, waterColor: 0x0c3040,
  },
  {
    id: 'golden', icon: '🌇',
    sky: 0xe39b66, fog: 0xdca178, fogDensity: 0.00175,
    sunColor: 0xffb36c, sunIntensity: 3.1, sunPos: [-240, 82, 130],
    hemiSky: 0xffc69c, hemiGround: 0x45352d, hemiIntensity: 0.90,
    exposure: 1.05, emissiveBoost: 1.25, waterColor: 0x162e36,
  },
  {
    id: 'overcast', icon: '☁',
    sky: 0xb0bcc6, fog: 0xb7c2cb, fogDensity: 0.0021,
    sunColor: 0xe6edf5, sunIntensity: 1.2, sunPos: [110, 210, 90],
    hemiSky: 0xd6dfe8, hemiGround: 0x626669, hemiIntensity: 1.6,
    exposure: 1.02, emissiveBoost: 0.95, waterColor: 0x1e2f36,
  },
  {
    id: 'night', icon: '🌙',
    sky: 0x0b1526, fog: 0x0f1c31, fogDensity: 0.0022,
    sunColor: 0x7ba8e8, sunIntensity: 0.72, sunPos: [-120, 160, 110],
    hemiSky: 0x3b5880, hemiGround: 0x201d1c, hemiIntensity: 0.65,
    exposure: 1.24, emissiveBoost: 3.8, waterColor: 0x050e17,
  },
];

// ---------------------------------------------------------------------------
// Three.js Renderer, Scene & Lighting
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = TIME_PRESETS[0].exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(TIME_PRESETS[0].sky);
scene.fog = new THREE.FogExp2(TIME_PRESETS[0].fog, TIME_PRESETS[0].fogDensity);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.15, 1600);
camera.rotation.order = 'YXZ';

const hemiLight = new THREE.HemisphereLight(0xa2d0ff, 0x5c574d, 1.08);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff3de, 2.85);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 480;
const sHalf = 115;
sunLight.shadow.camera.left = -sHalf;
sunLight.shadow.camera.right = sHalf;
sunLight.shadow.camera.top = sHalf;
sunLight.shadow.camera.bottom = -sHalf;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.05;
scene.add(sunLight);
scene.add(sunLight.target);

// Sky Dome
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    topColor: { value: new THREE.Color(0x2d6cb0) },
    horizonColor: { value: new THREE.Color(0xbad4ed) },
    bottomColor: { value: new THREE.Color(0x708496) },
  },
  vertexShader: `
    varying vec3 vWP;
    void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }
  `,
  fragmentShader: `
    uniform vec3 topColor, horizonColor, bottomColor;
    varying vec3 vWP;
    void main() {
      float h = normalize(vWP).y;
      vec3 c = h >= 0.0 ? mix(horizonColor, topColor, pow(h, 0.55)) : mix(horizonColor, bottomColor, pow(-h, 0.6));
      gl_FragColor = vec4(c, 1.0);
    }
  `,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1200, 24, 16), skyMat);
scene.add(skyDome);

// ---------------------------------------------------------------------------
// Game State
// ---------------------------------------------------------------------------
const audio = new CSAudio();
let mapData = null;
let collider = null;
let propsMgr = null;
let weapons = null;
let botMgr = null;

let loadedEmissives = [];
let waterMaterials = [];
let minimapImgSat = null;
let minimapImgOsm = null;
let radarMode = 'sat';

let state = 'loading'; // 'loading' | 'title' | 'playing' | 'intermission'
let timeIdx = 0;
let elapsed = 0;
let titleAngle = 0.4;

// Player Physics & Stances
const STANCES = {
  stand: { label: 'STAND', eyeH: 1.70, speedMult: 1.0, spreadMult: 1.0, quietMult: 1.0 },
  crouch: { label: 'CROUCH', eyeH: 1.15, speedMult: 0.60, spreadMult: 0.65, quietMult: 0.55 },
  kneel: { label: 'KNEEL', eyeH: 0.78, speedMult: 0.42, spreadMult: 0.48, quietMult: 0.32 },
};
const WALK_SPEED = 3.4;
const RUN_SPEED = 6.8;
const PLAYER_RADIUS = 0.45;
const RELOAD_RING_CIRC = 201.06;
const JUMP_VEL = 5.4;
const GRAVITY = 15.5;

let stance = 'stand';
let currentEyeHeight = STANCES.stand.eyeH;
let jumpY = 0;
let jumpVelY = 0;
let grounded = true;

let playerPos = new THREE.Vector3(-28.5, 4.68 + STANCES.stand.eyeH, 108.0);
let yaw = 0.14;
let pitch = 0.0;
let playerHp = 100;
let playerArmor = 100;
let playerSpeed = 0;
let isRunning = false;
let stepAccum = 0;
let camShake = 0;
let recoilPitchKick = 0;
let hitmarkerTimer = 0;
let damageFlashAlpha = 0;
let damageArcAlpha = 0;
let damageArcAngle = 0;
let currentFov = 72;

// Match State
let roundNum = 1;
let scoreCT = 0;
let scoreT = 0;
let roundTimeLeft = 105;
let intermissionTimer = 0;
const BOTS_PER_ROUND = 5;

// Input State
const keys = {};
let touchMode = window.matchMedia('(pointer: coarse)').matches;

// Multi-touch screen pan + double-tap-to-shoot
const activeLookTouches = new Map(); // id -> { startX, startY, lastX, lastY, startT, moved }
let primaryLookId = null;
let lastTapTime = 0;
let lastTapX = 0;
let lastTapY = 0;

// Stance / Jump vertical joystick
let stanceJoyId = null;
let stanceJoyMouse = false;
let stanceJoyOpen = false;
let stanceJoyOriginY = 0;
let stanceSelectedDir = null;

// Mouse desktop fallback
let mouseDown = false;
let mouseMoved = 0;
let mouseStartT = 0;
let mouseLastX = 0;
let mouseLastY = 0;

// Left Dual-Ring Movement Joystick
let moveJoyId = null;
let moveVec = { x: 0, y: 0, mag: 0 };
let prevJoyRunning = false;

// Right Radial 4-Way Weapon Joystick
let weaponJoyId = null;
let weaponJoyMouse = false;
let weaponJoyOpen = false;
let weaponJoyOrigin = { x: 0, y: 0 };
let weaponSelectedDir = null;

// ---------------------------------------------------------------------------
// Time-of-Day
// ---------------------------------------------------------------------------
function applyTimePreset(idx) {
  timeIdx = (idx + TIME_PRESETS.length) % TIME_PRESETS.length;
  const p = TIME_PRESETS[timeIdx];
  btnTime.textContent = p.icon;
  scene.background.setHex(p.sky);
  scene.fog.color.setHex(p.fog);
  scene.fog.density = p.fogDensity;
  sunLight.color.setHex(p.sunColor);
  sunLight.intensity = p.sunIntensity;
  hemiLight.color.setHex(p.hemiSky);
  hemiLight.groundColor.setHex(p.hemiGround);
  hemiLight.intensity = p.hemiIntensity;
  renderer.toneMappingExposure = p.exposure;
  skyMat.uniforms.horizonColor.value.setHex(p.fog);
  skyMat.uniforms.topColor.value.setHex(p.sky).multiplyScalar(p.id === 'night' ? 0.55 : 0.72);
  skyMat.uniforms.bottomColor.value.setHex(p.fog).multiplyScalar(p.id === 'night' ? 0.45 : 0.5);
  for (const m of loadedEmissives) m.emissiveIntensity = p.emissiveBoost;
  for (const wm of waterMaterials) wm.color.setHex(p.waterColor);
}

// ---------------------------------------------------------------------------
// Kill Feed & Round Flow
// ---------------------------------------------------------------------------
function pushKillFeed(killer, weaponName, victim, isHeadshot = false, killerIsCT = true) {
  const el = document.createElement('div');
  el.className = 'kill-item' + (isHeadshot ? ' hs' : '');
  const kCls = killerIsCT ? 'k-ct' : 'k-t';
  const vCls = killerIsCT ? 'k-t' : 'k-ct';
  const hsBadge = isHeadshot ? ' ⌖HS' : '';
  el.innerHTML = `<span class="${kCls}">${killer}</span><span class="k-w">[${weaponName}${hsBadge}]</span><span class="${vCls}">${victim}</span>`;
  killFeedEl.prepend(el);
  while (killFeedEl.children.length > 4) killFeedEl.removeChild(killFeedEl.lastChild);
  setTimeout(() => el.remove(), 5500);
}

function startRound(resetScores = false) {
  if (resetScores) {
    roundNum = 1;
    scoreCT = 0;
    scoreT = 0;
    scoreCtEl.textContent = '0';
    scoreTEl.textContent = '0';
    killFeedEl.innerHTML = '';
  }

  const sp = mapData.ct_spawn;
  stance = 'stand';
  currentEyeHeight = STANCES.stand.eyeH;
  jumpY = 0;
  jumpVelY = 0;
  grounded = true;
  updateStanceUI();

  playerPos.set(sp.pos[0], mapData.ground_y + STANCES.stand.eyeH, sp.pos[2]);
  yaw = sp.yaw;
  pitch = 0.0;
  playerHp = 100;
  playerArmor = 100;
  recoilPitchKick = 0;
  camShake = 0;
  damageFlashAlpha = 0;
  damageArcAlpha = 0;
  roundTimeLeft = 105;
  state = 'playing';

  weapons.resetAmmo();
  weapons.equip('m4a4', true);
  scopeOverlay.classList.add('hidden');
  btnAim.classList.remove('active');
  roundBanner.classList.add('hidden');
  botMgr.spawnRound(BOTS_PER_ROUND, roundNum);
  updateHUD(true);
}

function endRound(ctWin, reason) {
  if (state !== 'playing') return;
  state = 'intermission';
  intermissionTimer = 3.6;
  if (ctWin) scoreCT += 1;
  else scoreT += 1;
  scoreCtEl.textContent = String(scoreCT);
  scoreTEl.textContent = String(scoreT);

  weapons.setAim(false);
  scopeOverlay.classList.add('hidden');
  btnAim.classList.remove('active');

  roundBanner.classList.toggle('lose', !ctWin);
  bannerTitle.textContent = ctWin ? 'COUNTER-TERRORISTS WIN' : 'TERRORISTS WIN';
  bannerSub.textContent = `${reason} • Next round in 3s…`;
  roundBanner.classList.remove('hidden');
  audio.playRoundBanner(ctWin);
  roundNum += 1;
}

// ---------------------------------------------------------------------------
// Shooting & Hitscan (with exact Headshot detection!)
// ---------------------------------------------------------------------------
function executeShot() {
  if (state !== 'playing' || !weapons) return;
  const def = weapons.def;
  if (!weapons.consumeRound()) {
    audio.playEmptyClick();
    return;
  }

  audio.playShot(def.id, 1.0);
  weapons.triggerMuzzleFX();
  camShake = Math.max(camShake, def.id === 'awp' ? 0.45 : def.id === 'deagle' ? 0.22 : def.id === 'm4a4' ? 0.12 : 0.05);
  recoilPitchKick = Math.min(0.18, recoilPitchKick + def.recoilKick);

  // Gunfire alerts nearby Dublin bots
  if (!def.noAmmo) {
    botMgr.alertAt(playerPos, def.id === 'awp' ? 75 : 46);
  }

  // Compute exact shot direction + movement + stance + ADS spread
  const baseSpr = def.id === 'awp'
    ? (weapons.scoped ? def.baseSpread : def.hipSpread)
    : def.baseSpread;
  const stMult = STANCES[stance].spreadMult;
  const aimMult = weapons.aiming ? (def.aimSpreadMult || 0.52) : 1.0;
  const spread = (isRunning ? def.runSpread : baseSpr * (playerSpeed > 0.5 ? 1.35 : 1.0)) * stMult * aimMult;

  const dirVec = new THREE.Vector3(
    (Math.random() - 0.5) * spread * 2,
    (Math.random() - 0.5) * spread * 2,
    -1
  ).normalize();
  dirVec.applyQuaternion(camera.quaternion);

  const origin = { x: camera.position.x, y: camera.position.y, z: camera.position.z };
  const dir = { x: dirVec.x, y: dirVec.y, z: dirVec.z };

  const worldHit = collider.raycastWorld(origin, dir, def.range);
  const maxBotDist = worldHit ? worldHit.dist : def.range;
  const botHit = collider.raycastBots(origin, dir, maxBotDist, botMgr.bots);

  const muzzlePos = weapons.getMuzzleWorldPos(camera);

  if (botHit) {
    const isHead = botHit.part === 'head';
    const dmg = isHead ? def.dmgHead : def.dmgBody;
    const res = botMgr.damageBot(botHit.bot, dmg, botHit.part);

    audio.playHit(isHead);
    hitmarkerTimer = 0.18;
    hitmarker.classList.toggle('hs', isHead);
    hitmarker.style.opacity = '1';
    hitmarker.style.transform = isHead ? 'scale(1.22)' : 'scale(1.0)';

    if (!def.noAmmo) {
      weapons.spawnTracer(muzzlePos, botHit.point, isHead ? 0xfbbf24 : 0xffe484, 0.09);
    }
    weapons.spawnImpact(botHit.point, { x: -dir.x, y: 0.4, z: -dir.z }, isHead ? 'head' : 'blood');

    if (res.killed) {
      pushKillFeed('YOU', def.name, botHit.bot.name, res.headshot, true);
      if (botMgr.aliveCount === 0) {
        endRound(true, res.headshot ? 'Headshot elimination!' : 'All hostiles eliminated!');
      }
    }
  } else if (worldHit) {
    if (!def.noAmmo) {
      weapons.spawnTracer(muzzlePos, worldHit.point, 0xffe484, 0.085);
    }
    weapons.spawnImpact(worldHit.point, worldHit.normal, worldHit.material);
  } else if (!def.noAmmo) {
    const endPt = {
      x: origin.x + dir.x * Math.min(110, def.range),
      y: origin.y + dir.y * Math.min(110, def.range),
      z: origin.z + dir.z * Math.min(110, def.range),
    };
    weapons.spawnTracer(muzzlePos, endPt, 0xffe484, 0.08);
  }

  // Unscope briefly if AWP reload/chamber
  updateHUD(true);
}

function fireWeapon() {
  if (state !== 'playing' || !weapons) return;
  audio.unlock();
  const res = weapons.tryTrigger();
  if (res.empty) {
    audio.playEmptyClick();
    // Auto-highlight reload button urgently when empty!
    updateHUD(true);
    return;
  }
  if (res.fired) {
    executeShot();
  }
}

function handleBotShot(bot, start, end, hitsPlayer, dmg) {
  weapons.spawnTracer(start, end, 0xff9248, 0.11);
  const dist = Math.hypot(bot.pos.x - playerPos.x, bot.pos.z - playerPos.z);
  audio.playShot('m4a4', Math.max(0.18, Math.min(0.65, 1.0 - dist / 90)));

  if (hitsPlayer && state === 'playing') {
    let rem = dmg;
    if (playerArmor > 0) {
      const absorb = Math.min(playerArmor, Math.round(dmg * 0.45));
      playerArmor -= absorb;
      rem -= absorb;
    }
    playerHp = Math.max(0, playerHp - rem);
    audio.playPlayerHurt();
    damageFlashAlpha = 0.78;
    camShake = Math.max(camShake, 0.25);

    // Directional damage indicator pointing toward shooter
    const toBotAngle = Math.atan2(-(bot.pos.x - playerPos.x), -(bot.pos.z - playerPos.z));
    let rel = yaw - toBotAngle;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    damageArcAngle = rel;
    damageArcAlpha = 1.0;

    if (playerHp <= 0) {
      pushKillFeed(bot.name, 'AK-47', 'YOU', false, false);
      endRound(false, `Eliminated by ${bot.name}`);
    }
  }
}

// ---------------------------------------------------------------------------
// HUD Updates (Contextual Reload Button, Scope Button, Crosshair, Radar)
// ---------------------------------------------------------------------------
function updateHUD(force = false) {
  if (!weapons) return;
  const def = weapons.def;
  const st = weapons.ammoState;

  hpVal.textContent = String(Math.ceil(playerHp));
  hpVal.parentElement.classList.toggle('low', playerHp <= 30);
  armorVal.textContent = String(Math.ceil(playerArmor));
  weaponHudName.textContent = def.name;
  weaponKnobLbl.textContent = def.name;

  if (def.noAmmo) {
    ammoVal.innerHTML = '∞';
  } else {
    ammoVal.innerHTML = `${st.ammo}<small>/${st.reserve}</small>`;
  }

  // Contextual Reload Button: ONLY appears when reload is actually needed!
  const showReload = weapons.needsReload || weapons.isReloading;
  btnReload.classList.toggle('hidden', !showReload);
  if (showReload) {
    const urgent = !def.noAmmo && st.ammo <= Math.max(1, Math.floor(def.magSize * 0.25));
    btnReload.classList.toggle('urgent', urgent && !weapons.isReloading);
    if (weapons.isReloading) {
      const p = weapons.reloadProgress;
      reloadRingFg.style.strokeDashoffset = String(RELOAD_RING_CIRC * (1 - p));
      reloadBtnTxt.innerHTML = `${Math.round(p * 100)}%`;
      reloadBarWrap.classList.remove('hidden');
      reloadBarFill.style.width = `${Math.round(p * 100)}%`;
    } else {
      reloadRingFg.style.strokeDashoffset = String(RELOAD_RING_CIRC);
      reloadBtnTxt.innerHTML = st.ammo === 0 ? '!<small>RLD</small>' : '↻<small>RLD</small>';
      reloadBarWrap.classList.add('hidden');
    }
  } else {
    reloadBarWrap.classList.add('hidden');
  }

  // Contextual Aim / ADS Button: visible for M4A4, Deagle, AWP; hidden for Knife
  btnAim.classList.toggle('hidden', !def.canAim);
  btnAim.classList.toggle('active', weapons.aiming);
  scopeOverlay.classList.toggle('hidden', !weapons.scoped);

  // Mark currently equipped weapon in radial menu
  for (const el of wOpts) {
    el.classList.toggle('current', el.dataset.weapon === def.id);
  }

  // Dynamic crosshair gap (tight on walk/stand/crouch/aim, wider on run/recoil)
  const hideCh = weapons.scoped;
  crosshair.classList.toggle('hidden', hideCh || state !== 'playing');
  crosshair.classList.toggle('aiming', weapons.aiming && !weapons.scoped);
  if (!hideCh) {
    const moveSpread = isRunning ? 11 : playerSpeed > 0.4 ? 3 : 0;
    const stanceTighten = stance === 'kneel' ? -2 : stance === 'crouch' ? -1 : 0;
    const aimTighten = weapons.aiming ? -3 : 0;
    const recoilGap = recoilPitchKick * 90;
    const gap = Math.max(2, Math.round(5 + moveSpread + stanceTighten + aimTighten + recoilGap + (def.id === 'awp' ? 8 : 0)));
    crosshair.style.setProperty('--gap', `${gap}px`);
  }

  if (botMgr) {
    const alive = botMgr.aliveCount;
    hostilesChip.textContent = `${alive} HOSTILE${alive === 1 ? '' : 'S'}`;
  }

  const secs = Math.max(0, Math.ceil(roundTimeLeft));
  const mm = Math.floor(secs / 60);
  const ss = String(secs % 60).padStart(2, '0');
  roundTimerEl.textContent = `${mm}:${ss}`;
}

function drawRadar() {
  if (!mapData) return;
  const ctx = radarCtx;
  const w = radarCanvas.width;
  const h = radarCanvas.height;
  const r = w / 2;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.beginPath();
  ctx.arc(r, r, r - 1, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = '#0f1c26';
  ctx.fillRect(0, 0, w, h);

  const img = radarMode === 'sat' ? minimapImgSat : minimapImgOsm;
  const b = mapData.bounds;
  const worldW = b.x_max - b.x_min;
  const worldH = b.z_max - b.z_min;
  const pxPerMeter = 1.15;

  // Rotate map around player so UP = player facing direction!
  ctx.translate(r, r);
  ctx.rotate(yaw);

  if (img && img.complete && img.naturalWidth > 0) {
    const drawW = worldW * pxPerMeter;
    const drawH = worldH * pxPerMeter;
    const mapX = (b.x_min - playerPos.x) * pxPerMeter;
    const mapY = (b.z_min - playerPos.z) * pxPerMeter;
    ctx.drawImage(img, mapX, mapY, drawW, drawH);
  }

  // Sites A & B
  for (const s of mapData.sites || []) {
    const sx = (s.pos[0] - playerPos.x) * pxPerMeter;
    const sy = (s.pos[2] - playerPos.z) * pxPerMeter;
    ctx.fillStyle = s.id === 'A' ? '#f59e0b' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b131c';
    ctx.font = 'bold 8px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.id, sx, sy + 0.5);
  }

  // Spotted / firing Terrorist bots (red blips)
  if (botMgr) {
    for (const bot of botMgr.bots) {
      if (!bot.alive || bot.spottedTimer <= 0) continue;
      const bx = (bot.pos.x - playerPos.x) * pxPerMeter;
      const by = (bot.pos.z - playerPos.z) * pxPerMeter;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  ctx.restore();

  // Player center cone (always pointing UP)
  ctx.save();
  ctx.translate(r, r);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 26, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52);
  ctx.closePath();
  ctx.fillStyle = 'rgba(88, 166, 255, 0.30)';
  ctx.fill();
  ctx.fillStyle = '#58a6ff';
  ctx.beginPath();
  ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Input Handlers: Whole-Screen Pan + Tap-to-Shoot, Dual-Ring Stick, Radial Weapon Stick
// ---------------------------------------------------------------------------
function getLookSens() {
  if (!weapons) return 0.0046;
  if (weapons.scoped) return 0.0018;
  if (weapons.aiming) return 0.0028;
  return 0.0046;
}

// Whole-screen touch panning + multi-touch tap-to-shoot
canvas.addEventListener('touchstart', (e) => {
  if (state !== 'playing') return;
  audio.unlock();
  for (const t of e.changedTouches) {
    activeLookTouches.set(t.identifier, {
      startX: t.clientX,
      startY: t.clientY,
      lastX: t.clientX,
      lastY: t.clientY,
      startT: performance.now(),
      moved: 0,
    });
    if (primaryLookId === null) primaryLookId = t.identifier;
  }
}, { passive: true });

canvas.addEventListener('touchmove', (e) => {
  if (state !== 'playing') return;
  const sens = getLookSens();
  for (const t of e.changedTouches) {
    const info = activeLookTouches.get(t.identifier);
    if (!info) continue;
    const dx = t.clientX - info.lastX;
    const dy = t.clientY - info.lastY;
    info.moved += Math.hypot(dx, dy);
    info.lastX = t.clientX;
    info.lastY = t.clientY;
    if (t.identifier === primaryLookId) {
      yaw -= dx * sens;
      pitch = THREE.MathUtils.clamp(pitch - dy * sens, -1.28, 1.28);
    }
  }
}, { passive: true });

function handleCanvasTouchEnd(e) {
  for (const t of e.changedTouches) {
    const info = activeLookTouches.get(t.identifier);
    if (info) {
      const now = performance.now();
      const elapsedMs = now - info.startT;
      // Double-tap anywhere on screen shoots (prevents accidental shots while panning!)
      if (state === 'playing' && info.moved < 16 && elapsedMs < 260) {
        const tapDist = Math.hypot(info.lastX - lastTapX, info.lastY - lastTapY);
        if (now - lastTapTime <= 350 && tapDist < 95) {
          lastTapTime = 0;
          fireWeapon();
        } else {
          lastTapTime = now;
          lastTapX = info.lastX;
          lastTapY = info.lastY;
        }
      }
      activeLookTouches.delete(t.identifier);
    }
    if (t.identifier === primaryLookId) {
      primaryLookId = activeLookTouches.size > 0 ? activeLookTouches.keys().next().value : null;
    }
  }
}
canvas.addEventListener('touchend', handleCanvasTouchEnd, { passive: true });
canvas.addEventListener('touchcancel', handleCanvasTouchEnd, { passive: true });

// Mouse fallback (drag to pan, click to shoot, RMB aim/ADS)
canvas.addEventListener('mousedown', (e) => {
  if (state !== 'playing') return;
  audio.unlock();
  if (e.button === 2) {
    if (weapons.def.canAim) {
      weapons.toggleAim();
      updateHUD(true);
    }
    return;
  }
  if (e.button !== 0) return;
  mouseDown = true;
  mouseMoved = 0;
  mouseStartT = performance.now();
  mouseLastX = e.clientX;
  mouseLastY = e.clientY;
});
window.addEventListener('mousemove', (e) => {
  if (state !== 'playing' || !mouseDown) return;
  const dx = e.clientX - mouseLastX;
  const dy = e.clientY - mouseLastY;
  mouseMoved += Math.hypot(dx, dy);
  mouseLastX = e.clientX;
  mouseLastY = e.clientY;
  const sens = getLookSens() * 0.9;
  yaw -= dx * sens;
  pitch = THREE.MathUtils.clamp(pitch - dy * sens, -1.28, 1.28);
});
window.addEventListener('mouseup', (e) => {
  if (!mouseDown) return;
  mouseDown = false;
  if (state === 'playing' && e.button === 0 && mouseMoved < 10 && performance.now() - mouseStartT < 280) {
    fireWeapon();
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// Keyboard fallback
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (state !== 'playing') {
    if (state === 'title' && (e.code === 'Space' || e.code === 'Enter')) enterGame();
    return;
  }
  if (e.code === 'KeyR') weapons.startReload(audio);
  else if (e.code === 'Digit1') selectWeapon('m4a4');
  else if (e.code === 'Digit2') selectWeapon('deagle');
  else if (e.code === 'Digit3') selectWeapon('awp');
  else if (e.code === 'Digit4') selectWeapon('knife');
  else if (e.code === 'Space') { e.preventDefault(); stepStanceUpOrJump(); }
  else if (e.code === 'KeyX') stepStanceUpOrJump();
  else if (e.code === 'KeyC' || e.code === 'ControlLeft') stepStanceDown();
  else if (e.code === 'KeyT') applyTimePreset(timeIdx + 1);
  else if (e.code === 'KeyM') toggleMute();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

// ---------------------------------------------------------------------------
// 1. BIG Left Dual-Ring Movement Joystick (Inner = WALK, Outer = RUN)
// ---------------------------------------------------------------------------
function updateMoveJoy(clientX, clientY) {
  const rect = moveJoy.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const maxR = rect.width * 0.44;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  moveKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  const mag = Math.min(1, dist / maxR);
  moveVec.x = dist > 4 ? dx / maxR : 0;
  moveVec.y = dist > 4 ? dy / maxR : 0;
  moveVec.mag = mag;

  const runningNow = mag > 0.56;
  const walkingNow = mag > 0.10 && !runningNow;
  moveJoy.classList.toggle('is-running', runningNow);
  moveJoy.classList.toggle('is-walking', walkingNow);
  moveStateBadge.textContent = runningNow ? 'RUN' : walkingNow ? 'WALK' : 'IDLE';

  if (runningNow !== prevJoyRunning && (runningNow || walkingNow)) {
    if (navigator.vibrate) navigator.vibrate(8);
  }
  prevJoyRunning = runningNow;
}

function resetMoveJoy() {
  moveJoyId = null;
  moveVec.x = 0; moveVec.y = 0; moveVec.mag = 0;
  prevJoyRunning = false;
  moveKnob.style.transform = 'translate(-50%, -50%)';
  moveJoy.classList.remove('is-running', 'is-walking');
  moveStateBadge.textContent = 'IDLE';
}

moveJoy.addEventListener('touchstart', (e) => {
  e.preventDefault();
  e.stopPropagation();
  audio.unlock();
  if (moveJoyId !== null) return;
  const t = e.changedTouches[0];
  moveJoyId = t.identifier;
  updateMoveJoy(t.clientX, t.clientY);
}, { passive: false });
moveJoy.addEventListener('touchmove', (e) => {
  e.preventDefault();
  e.stopPropagation();
  for (const t of e.changedTouches) {
    if (t.identifier === moveJoyId) updateMoveJoy(t.clientX, t.clientY);
  }
}, { passive: false });
moveJoy.addEventListener('touchend', (e) => {
  e.stopPropagation();
  for (const t of e.changedTouches) if (t.identifier === moveJoyId) resetMoveJoy();
});
moveJoy.addEventListener('touchcancel', (e) => {
  e.stopPropagation();
  for (const t of e.changedTouches) if (t.identifier === moveJoyId) resetMoveJoy();
});

// Mouse drag support on left joystick (so users can test phone controls on PC!)
let moveJoyMouse = false;
moveJoy.addEventListener('mousedown', (e) => {
  e.stopPropagation();
  e.preventDefault();
  audio.unlock();
  moveJoyMouse = true;
  updateMoveJoy(e.clientX, e.clientY);
});
window.addEventListener('mousemove', (e) => {
  if (moveJoyMouse) updateMoveJoy(e.clientX, e.clientY);
});
window.addEventListener('mouseup', () => {
  if (moveJoyMouse) { moveJoyMouse = false; resetMoveJoy(); }
});

// ---------------------------------------------------------------------------
// 2. Right-Side 4-Way Radial Weapon Joystick (Press & Drag to choose!)
// ---------------------------------------------------------------------------
function selectWeapon(id) {
  if (!weapons || !WEAPON_DEFS[id]) return;
  const changed = weapons.equip(id);
  if (changed) audio.playEquip();
  scopeOverlay.classList.add('hidden');
  updateHUD(true);
}

function openWeaponJoy(clientX, clientY) {
  const rect = weaponJoy.getBoundingClientRect();
  weaponJoyOrigin.x = rect.left + rect.width / 2;
  weaponJoyOrigin.y = rect.top + rect.height / 2;
  weaponJoyOpen = true;
  weaponSelectedDir = null;
  weaponJoy.classList.add('open');
  updateWeaponJoy(clientX, clientY);
}

function updateWeaponJoy(clientX, clientY) {
  if (!weaponJoyOpen) return;
  const dx = clientX - weaponJoyOrigin.x;
  const dy = clientY - weaponJoyOrigin.y;
  const d = Math.hypot(dx, dy);
  const maxR = 34;
  const cx = d > maxR ? (dx / d) * maxR : dx;
  const cy = d > maxR ? (dy / d) * maxR : dy;
  weaponKnob.style.transform = `translate(${cx}px, ${cy}px)`;

  let dir = null;
  if (d >= 18) {
    if (Math.abs(dx) > Math.abs(dy)) dir = dx < 0 ? 'left' : 'right';
    else dir = dy < 0 ? 'up' : 'down';
  }
  if (dir !== weaponSelectedDir) {
    weaponSelectedDir = dir;
    if (dir && navigator.vibrate) navigator.vibrate(6);
    for (const el of wOpts) {
      el.classList.toggle('selected', el.dataset.dir === dir);
    }
  }
}

function closeWeaponJoy() {
  if (!weaponJoyOpen) return;
  if (weaponSelectedDir && WEAPON_DIR_MAP[weaponSelectedDir]) {
    selectWeapon(WEAPON_DIR_MAP[weaponSelectedDir]);
  }
  weaponJoyOpen = false;
  weaponJoyId = null;
  weaponJoyMouse = false;
  weaponSelectedDir = null;
  weaponJoy.classList.remove('open');
  weaponKnob.style.transform = 'translate(0, 0)';
  for (const el of wOpts) el.classList.remove('selected');
}

weaponJoy.addEventListener('touchstart', (e) => {
  e.preventDefault();
  e.stopPropagation();
  audio.unlock();
  if (weaponJoyId !== null) return;
  const t = e.changedTouches[0];
  weaponJoyId = t.identifier;
  openWeaponJoy(t.clientX, t.clientY);
}, { passive: false });
weaponJoy.addEventListener('touchmove', (e) => {
  e.preventDefault();
  e.stopPropagation();
  for (const t of e.changedTouches) {
    if (t.identifier === weaponJoyId) updateWeaponJoy(t.clientX, t.clientY);
  }
}, { passive: false });
weaponJoy.addEventListener('touchend', (e) => {
  e.stopPropagation();
  for (const t of e.changedTouches) if (t.identifier === weaponJoyId) closeWeaponJoy();
});
weaponJoy.addEventListener('touchcancel', (e) => {
  e.stopPropagation();
  for (const t of e.changedTouches) if (t.identifier === weaponJoyId) closeWeaponJoy();
});

// Mouse drag support on right weapon joystick for PC testing
weaponJoy.addEventListener('mousedown', (e) => {
  e.stopPropagation();
  e.preventDefault();
  audio.unlock();
  weaponJoyMouse = true;
  openWeaponJoy(e.clientX, e.clientY);
});
window.addEventListener('mousemove', (e) => {
  if (weaponJoyMouse) updateWeaponJoy(e.clientX, e.clientY);
});
window.addEventListener('mouseup', () => {
  if (weaponJoyMouse) closeWeaponJoy();
});

// ---------------------------------------------------------------------------
// 3. Contextual Reload & Aim/ADS Buttons + Vertical Stance/Jump Joystick
// ---------------------------------------------------------------------------
function updateStanceUI() {
  if (!stanceLbl) return;
  stanceLbl.textContent = STANCES[stance].label;
  stanceDots.dataset.stance = stance;
  if (stance === 'stand') {
    stUpLbl.textContent = 'JUMP';
    stDownLbl.textContent = 'CROUCH';
    stDownOpt.classList.remove('disabled');
  } else if (stance === 'crouch') {
    stUpLbl.textContent = 'STAND';
    stDownLbl.textContent = 'KNEEL';
    stDownOpt.classList.remove('disabled');
  } else {
    stUpLbl.textContent = 'CROUCH';
    stDownLbl.textContent = 'LOW';
    stDownOpt.classList.add('disabled');
  }
}

function doJump() {
  if (!grounded) return;
  grounded = false;
  jumpVelY = JUMP_VEL;
  audio.playFootstep(true, 0.75);
}

function stepStanceUpOrJump() {
  if (stance === 'stand') {
    doJump();
  } else if (stance === 'crouch') {
    stance = 'stand';
    audio.playFootstep(false, 0.6);
  } else {
    stance = 'crouch';
    audio.playFootstep(false, 0.5);
  }
  updateStanceUI();
  updateHUD(true);
}

function stepStanceDown() {
  if (stance === 'stand') {
    stance = 'crouch';
    audio.playFootstep(false, 0.5);
  } else if (stance === 'crouch') {
    stance = 'kneel';
    audio.playFootstep(false, 0.4);
  }
  updateStanceUI();
  updateHUD(true);
}

function openStanceJoy(clientY) {
  const rect = stanceJoy.getBoundingClientRect();
  stanceJoyOriginY = rect.top + rect.height / 2;
  stanceJoyOpen = true;
  stanceSelectedDir = null;
  updateStanceUI();
  stanceJoy.classList.add('open');
  updateStanceJoy(clientY);
}

function updateStanceJoy(clientY) {
  if (!stanceJoyOpen) return;
  const dy = clientY - stanceJoyOriginY;
  const maxR = 26;
  const cy = Math.max(-maxR, Math.min(maxR, dy));
  stanceKnob.style.transform = `translate(0, ${cy}px)`;

  let dir = null;
  if (Math.abs(dy) >= 16) {
    dir = dy < 0 ? 'up' : 'down';
  }
  if (dir !== stanceSelectedDir) {
    stanceSelectedDir = dir;
    if (dir && navigator.vibrate) navigator.vibrate(6);
    stUpOpt.classList.toggle('selected', dir === 'up');
    stDownOpt.classList.toggle('selected', dir === 'down' && stance !== 'kneel');
  }
}

function closeStanceJoy() {
  if (!stanceJoyOpen) return;
  if (stanceSelectedDir === 'up') stepStanceUpOrJump();
  else if (stanceSelectedDir === 'down') stepStanceDown();
  stanceJoyOpen = false;
  stanceJoyId = null;
  stanceJoyMouse = false;
  stanceSelectedDir = null;
  stanceJoy.classList.remove('open');
  stanceKnob.style.transform = 'translate(0, 0)';
  stUpOpt.classList.remove('selected');
  stDownOpt.classList.remove('selected');
}

stanceJoy.addEventListener('touchstart', (e) => {
  e.preventDefault();
  e.stopPropagation();
  audio.unlock();
  if (stanceJoyId !== null) return;
  const t = e.changedTouches[0];
  stanceJoyId = t.identifier;
  openStanceJoy(t.clientY);
}, { passive: false });
stanceJoy.addEventListener('touchmove', (e) => {
  e.preventDefault();
  e.stopPropagation();
  for (const t of e.changedTouches) {
    if (t.identifier === stanceJoyId) updateStanceJoy(t.clientY);
  }
}, { passive: false });
stanceJoy.addEventListener('touchend', (e) => {
  e.stopPropagation();
  for (const t of e.changedTouches) if (t.identifier === stanceJoyId) closeStanceJoy();
});
stanceJoy.addEventListener('touchcancel', (e) => {
  e.stopPropagation();
  for (const t of e.changedTouches) if (t.identifier === stanceJoyId) closeStanceJoy();
});

stanceJoy.addEventListener('mousedown', (e) => {
  e.stopPropagation();
  e.preventDefault();
  audio.unlock();
  stanceJoyMouse = true;
  openStanceJoy(e.clientY);
});
window.addEventListener('mousemove', (e) => {
  if (stanceJoyMouse) updateStanceJoy(e.clientY);
});
window.addEventListener('mouseup', () => {
  if (stanceJoyMouse) closeStanceJoy();
});

const triggerReload = (e) => {
  e.preventDefault();
  e.stopPropagation();
  audio.unlock();
  weapons.startReload(audio);
  updateHUD(true);
};
btnReload.addEventListener('touchstart', triggerReload, { passive: false });
btnReload.addEventListener('click', triggerReload);

const triggerAim = (e) => {
  e.preventDefault();
  e.stopPropagation();
  audio.unlock();
  if (weapons && weapons.def.canAim) {
    weapons.toggleAim();
    updateHUD(true);
  }
};
btnAim.addEventListener('touchstart', triggerAim, { passive: false });
btnAim.addEventListener('click', triggerAim);

function toggleMute() {
  audio.setMuted(!audio.muted);
  btnMute.textContent = audio.muted ? '🔇' : '🔊';
}
btnMute.addEventListener('click', toggleMute);
btnTime.addEventListener('click', () => applyTimePreset(timeIdx + 1));
btnRestart.addEventListener('click', () => startRound(true));
radarWrap.addEventListener('click', () => {
  radarMode = radarMode === 'sat' ? 'osm' : 'sat';
  radarTag.textContent = radarMode === 'sat' ? 'SAT' : 'MAP';
});

function setTouchMode(on) {
  touchMode = !!on;
  touchUi.classList.toggle('hidden', !touchMode);
  btnTouchToggle.classList.toggle('active', touchMode);
}
btnTouchToggle.addEventListener('click', () => setTouchMode(!touchMode));

btnDeploy.addEventListener('click', enterGame);

window.addEventListener('resize', () => {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  if (weapons) weapons.onResize(aspect);
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function enterGame() {
  audio.unlock();
  titleScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  setTouchMode(touchMode);
  startRound(true);
}

// ---------------------------------------------------------------------------
// Load Assets & Initialize
// ---------------------------------------------------------------------------
async function init() {
  try {
    const resp = await fetch('./data/fps_map_data.json');
    if (!resp.ok) throw new Error(`fps_map_data.json HTTP ${resp.status}`);
    mapData = await resp.json();

    collider = new MapCollider(mapData);
    minimapImgSat = new Image(); minimapImgSat.src = './assets/maps/minimap_sat.jpg';
    minimapImgOsm = new Image(); minimapImgOsm.src = './assets/maps/minimap_osm.jpg';

    const loader = new GLTFLoader();
    const gltf = await new Promise((resolve, reject) => {
      loader.load(
        mapData.tile_url,
        resolve,
        (xhr) => {
          if (xhr.lengthComputable && xhr.total > 0) {
            const pct = Math.min(99, Math.round((xhr.loaded / xhr.total) * 100));
            loadBar.style.width = `${pct}%`;
            loadStatus.textContent = `Loading Dublin 3D… ${pct}% (${(xhr.loaded / 1048576).toFixed(1)} / ${(xhr.total / 1048576).toFixed(1)} MB)`;
          }
        },
        reject
      );
    });

    const city = gltf.scene;
    city.traverse((child) => {
      if (!child.isMesh) return;
      const nm = (child.name || '').toLowerCase();
      child.castShadow =
        !nm.includes('terrain') &&
        !nm.includes('water') &&
        !nm.includes('road') &&
        !nm.includes('sidewalk') &&
        !nm.includes('marking') &&
        !nm.includes('yellow') &&
        !nm.includes('cycle');
      child.receiveShadow = true;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!m) continue;
        const mn = (m.name || '').toLowerCase();
        if (mn.includes('water') && !mn.includes('waterways')) {
          m.metalness = 0.28; m.roughness = 0.08; waterMaterials.push(m);
        } else if (mn.includes('skybridge_yellowglow') || mn.includes('lamp_bulb')) {
          m.emissiveIntensity = TIME_PRESETS[0].emissiveBoost; loadedEmissives.push(m);
        } else if (mn.includes('skybridge_tealglass')) {
          m.transparent = true; m.opacity = 0.62; m.depthWrite = false;
        }
      }
    });
    scene.add(city);

    propsMgr = new TacticalPropsManager(scene, mapData);
    weapons = new WeaponSystem(scene, camera);
    botMgr = new BotManager(scene, mapData, collider);
    applyTimePreset(0);

    loadBar.style.width = '100%';
    loadStatus.textContent = 'Ready!';
    setTimeout(() => {
      loadingScreen.classList.add('hidden');
      titleScreen.classList.remove('hidden');
      state = 'title';
    }, 180);
  } catch (err) {
    console.error(err);
    loadStatus.textContent = `Load error: ${err.message}`;
  }
}

// ---------------------------------------------------------------------------
// Main Loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();

function updateShadowFollow(tx, tz) {
  const p = TIME_PRESETS[timeIdx];
  sunLight.target.position.set(tx, mapData ? mapData.ground_y : 4.68, tz);
  sunLight.position.set(tx + p.sunPos[0] * 0.72, p.sunPos[1], tz + p.sunPos[2] * 0.72);
}

function updatePlaying(dt) {
  // Round timer
  roundTimeLeft = Math.max(0, roundTimeLeft - dt);
  if (roundTimeLeft <= 0) {
    endRound(false, 'Time expired!');
    return;
  }

  // Movement vector (Dual-ring left joystick OR WASD fallback)
  let inR = 0, inF = 0;
  let wantRun = false;

  if (moveJoyId !== null || moveJoyMouse) {
    if (moveVec.mag > 0.10) {
      inR = moveVec.x;
      inF = -moveVec.y;
      wantRun = moveVec.mag > 0.56;
    }
  } else {
    if (keys.KeyW || keys.ArrowUp) inF += 1;
    if (keys.KeyS || keys.ArrowDown) inF -= 1;
    if (keys.KeyD || keys.ArrowRight) inR += 1;
    if (keys.KeyA || keys.ArrowLeft) inR -= 1;
    const len = Math.hypot(inF, inR);
    if (len > 1) { inF /= len; inR /= len; }
    wantRun = len > 0.05 && !(keys.ShiftLeft || keys.ShiftRight);
  }

  const moveLen = Math.hypot(inF, inR);
  const stDef = STANCES[stance];
  const wMult = weapons.def.moveMult;
  const aimSlow = weapons.scoped ? 0.55 : weapons.aiming ? 0.78 : 1.0;
  const maxSpeed = (wantRun ? RUN_SPEED : WALK_SPEED) * wMult * stDef.speedMult * aimSlow;
  isRunning = wantRun && moveLen > 0.25 && stance === 'stand' && !weapons.aiming;
  playerSpeed = moveLen * maxSpeed;

  if (moveLen > 0.05) {
    // Camera forward projected onto XZ plane (right = forward × up)
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    // Normalized direction multiplied by actual target speed (so inner ring = exact steady WALK!)
    const dirLen = moveLen > 0.001 ? moveLen : 1;
    const nf = inF / dirLen;
    const nr = inR / dirLen;
    const mx = fwdX * nf + rightX * nr;
    const mz = fwdZ * nf + rightZ * nr;
    const speedMag = wantRun ? maxSpeed : Math.min(maxSpeed, maxSpeed * Math.min(1, moveLen / 0.45));

    const resolved = collider.resolveCircleMove(
      playerPos.x,
      playerPos.z,
      playerPos.x + mx * speedMag * dt,
      playerPos.z + mz * speedMag * dt,
      PLAYER_RADIUS
    );
    playerPos.x = resolved.x;
    playerPos.z = resolved.z;

    if (grounded) {
      stepAccum += speedMag * dt;
      const stride = isRunning ? 2.15 : 1.55;
      if (stepAccum >= stride) {
        stepAccum = 0;
        audio.playFootstep(isRunning, stDef.quietMult);
      }
    }
  } else {
    stepAccum = 0;
  }

  // Smooth jump arc & eye height transition (STAND 1.70 / CROUCH 1.15 / KNEEL 0.78)
  if (!grounded) {
    jumpVelY -= GRAVITY * dt;
    jumpY += jumpVelY * dt;
    if (jumpY <= 0) {
      jumpY = 0;
      jumpVelY = 0;
      grounded = true;
      audio.playLand();
    }
  }
  currentEyeHeight += (stDef.eyeH - currentEyeHeight) * Math.min(1, dt * 12);

  // Subtle recoil recovery & camera shake
  recoilPitchKick = Math.max(0, recoilPitchKick - dt * 0.28);
  camShake = Math.max(0, camShake - dt * 2.2);
  const shX = (Math.random() - 0.5) * camShake * 0.14;
  const shY = (Math.random() - 0.5) * camShake * 0.14;

  // Smooth ADS / AWP zoom FOV
  const targetFov = weapons.aiming ? weapons.def.aimFov : 72;
  if (Math.abs(currentFov - targetFov) > 0.1) {
    currentFov += (targetFov - currentFov) * Math.min(1, dt * 16);
    camera.fov = currentFov;
    camera.updateProjectionMatrix();
  }

  // Subtle eye bob while walking/running
  const bobOffset = grounded && playerSpeed > 0.3 && !weapons.aiming
    ? Math.sin(elapsed * (isRunning ? 12.5 : 7.5)) * (isRunning ? 0.045 : 0.018)
    : 0;
  playerPos.y = mapData.ground_y + currentEyeHeight + jumpY;
  camera.position.set(playerPos.x, playerPos.y + bobOffset, playerPos.z);
  camera.rotation.set(
    THREE.MathUtils.clamp(pitch + recoilPitchKick + shY, -1.32, 1.32),
    yaw + shX,
    0,
    'YXZ'
  );

  // Update weapons (including M4A4 burst shots & reload progress)
  weapons.update(dt, playerSpeed, isRunning, audio, () => executeShot());

  // Update Terrorist bots
  botMgr.update(dt, playerPos, playerSpeed, isRunning, handleBotShot);

  // Feedback fades
  if (hitmarkerTimer > 0) {
    hitmarkerTimer -= dt;
    if (hitmarkerTimer <= 0) hitmarker.style.opacity = '0';
  }
  damageFlashAlpha = Math.max(0, damageFlashAlpha - dt * 2.2);
  damageFlash.style.opacity = String(damageFlashAlpha);
  damageArcAlpha = Math.max(0, damageArcAlpha - dt * 1.6);
  damageArc.style.opacity = String(damageArcAlpha);
  damageArc.style.transform = `rotate(${(damageArcAngle * 180) / Math.PI}deg)`;

  skyDome.position.copy(camera.position);
  updateShadowFollow(playerPos.x, playerPos.z);
  updateHUD();
  drawRadar();
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  elapsed += dt;

  if (propsMgr) propsMgr.update(dt, elapsed);

  if (state === 'title' && mapData) {
    titleAngle += dt * 0.14;
    const fx = -23.5, fy = mapData.ground_y + 11.0, fz = 66.0;
    camera.position.set(fx + Math.cos(titleAngle) * 44, fy + 16, fz + Math.sin(titleAngle) * 44);
    camera.lookAt(fx, fy - 2, fz);
    skyDome.position.copy(camera.position);
    updateShadowFollow(fx, fz);
    renderer.clear();
    renderer.render(scene, camera);
    return;
  }

  if (state === 'playing' && mapData) {
    updatePlaying(dt);
    renderer.clear();
    renderer.render(scene, camera);
    if (weapons) weapons.renderOverlay(renderer);
    return;
  }

  if (state === 'intermission' && mapData) {
    intermissionTimer -= dt;
    bannerSub.textContent = `Next round in ${Math.max(1, Math.ceil(intermissionTimer))}s…`;
    if (weapons) weapons.update(dt, 0, false, audio, null);
    renderer.clear();
    renderer.render(scene, camera);
    if (weapons) weapons.renderOverlay(renderer);
    if (intermissionTimer <= 0) startRound(false);
    return;
  }

  renderer.clear();
  renderer.render(scene, camera);
}

init();
animate();
