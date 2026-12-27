import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MapCollider } from './collision.js';
import { CSAudio } from './audio.js';
import { TacticalPropsManager } from './props.js';
import { WeaponSystem, WEAPON_DEFS, WEAPON_DIR_MAP } from './weapons.js';
import { BotManager } from './bots.js';
import { PickupManager } from './pickups.js';
import { CityStreamingManager } from './streaming.js';
import { initNightOpsMenu } from './menu.js';
import { enhanceCityMaterial } from './materials.js';
import { BreakableTreeManager } from './trees.js';
import { DublinCityDetails } from './details.js';

// ---------------------------------------------------------------------------
// DOM References
// ---------------------------------------------------------------------------
const canvas = document.getElementById('game-canvas');
const loadingScreen = document.getElementById('loading-screen');
const loadBar = document.getElementById('load-bar');
const loadStatus = document.getElementById('load-status');
const titleScreen = document.getElementById('title-screen');
const btnDeploy = document.getElementById('btn-deploy');
const resultScreen = document.getElementById('result-screen');
const resultCard = document.getElementById('result-card');
const resultKicker = document.getElementById('result-kicker');
const resultTitle = document.getElementById('result-title');
const statTime = document.getElementById('stat-time');
const statScore = document.getElementById('stat-score');
const statFactor = document.getElementById('stat-factor');
const statKills = document.getElementById('stat-kills');
const statHs = document.getElementById('stat-hs');
const statHp = document.getElementById('stat-hp');
const statAmmo = document.getElementById('stat-ammo');
const statDist = document.getElementById('stat-dist');
const btnRetry = document.getElementById('btn-retry');

const hud = document.getElementById('hud');
const scopeOverlay = document.getElementById('scope-overlay');
const damageFlash = document.getElementById('damage-flash');
const healFlash = document.getElementById('heal-flash');
const damageArc = document.getElementById('damage-arc');

const radarWrap = document.getElementById('radar-wrap');
const radarCanvas = document.getElementById('radar');
const radarCtx = radarCanvas.getContext('2d');
const radarTag = document.getElementById('radar-tag');

const compassArrow = document.getElementById('compass-arrow');
const spireDistEl = document.getElementById('spire-dist');
const districtLabel = document.getElementById('district-label');
const killsChip = document.getElementById('kills-chip');
const missionTimerEl = document.getElementById('mission-timer');
const streamChip = document.getElementById('stream-chip');
const pickupToast = document.getElementById('pickup-toast');

const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnTime = document.getElementById('btn-time');
const btnMute = document.getElementById('btn-mute');
const btnRestart = document.getElementById('btn-restart');
const killFeedEl = document.getElementById('kill-feed');

const crosshair = document.getElementById('crosshair');
const hitmarker = document.getElementById('hitmarker');
const reloadBarWrap = document.getElementById('reload-bar-wrap');
const reloadBarFill = document.getElementById('reload-bar-fill');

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
const btnFireLeft = document.getElementById('btn-fire-left');
const btnFireRight = document.getElementById('btn-fire-right');
const fireBtns = [btnFireLeft, btnFireRight].filter(Boolean);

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
// Time-of-Day Presets (upgraded from dublin-web with glowing lights & night sky!)
// ---------------------------------------------------------------------------
const TIME_PRESETS = [
  {
    id: 'night', icon: '🌙',
    sky: 0x0b1526, fog: 0x0f1e33, fogDensity: 0.00072,
    sunColor: 0x8bb6f2, sunIntensity: 0.92, sunPos: [-120, 160, 110],
    hemiSky: 0x456590, hemiGround: 0x262120, hemiIntensity: 0.92,
    exposure: 1.32, emissiveBoost: 3.4, windowGlow: 1.65, stalkBoost: 3.8, waterColor: 0x06101a,
    nightSky: true,
  },
  {
    id: 'morning', icon: '☀',
    sky: 0x7ab2e8, fog: 0xaacae8, fogDensity: 0.00062,
    sunColor: 0xfff3de, sunIntensity: 2.85, sunPos: [190, 175, -130],
    hemiSky: 0xa2d0ff, hemiGround: 0x5c574d, hemiIntensity: 1.08,
    exposure: 1.08, emissiveBoost: 0.75, windowGlow: 0.12, stalkBoost: 1.0, waterColor: 0x0c3040,
    nightSky: false,
  },
  {
    id: 'golden', icon: '🌇',
    sky: 0xe39b66, fog: 0xdca178, fogDensity: 0.00078,
    sunColor: 0xffb36c, sunIntensity: 3.1, sunPos: [-240, 82, 130],
    hemiSky: 0xffc69c, hemiGround: 0x45352d, hemiIntensity: 0.90,
    exposure: 1.05, emissiveBoost: 1.6, windowGlow: 0.85, stalkBoost: 2.4, waterColor: 0x162e36,
    nightSky: false,
  },
  {
    id: 'overcast', icon: '☁',
    sky: 0xb0bcc6, fog: 0xb7c2cb, fogDensity: 0.00095,
    sunColor: 0xe6edf5, sunIntensity: 1.25, sunPos: [110, 210, 90],
    hemiSky: 0xd6dfe8, hemiGround: 0x626669, hemiIntensity: 1.6,
    exposure: 1.02, emissiveBoost: 1.0, windowGlow: 0.25, stalkBoost: 1.3, waterColor: 0x1e2f36,
    nightSky: false,
  },
];

// ---------------------------------------------------------------------------
// Three.js Renderer, Scene, PMREM Reflections & Water Shimmer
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

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.15, 2500);
camera.rotation.order = 'YXZ';

const hemiLight = new THREE.HemisphereLight(0x456590, 0x262120, 0.92);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0x8bb6f2, 0.92);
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

// Warm local street bounce light following player
const localCityLight = new THREE.PointLight(0xffb866, 0, 95, 1.4);
scene.add(localCityLight);

// Sky Dome + Night Starfield + Moon
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    topColor: { value: new THREE.Color(0x060c18) },
    horizonColor: { value: new THREE.Color(0x0f1e33) },
    bottomColor: { value: new THREE.Color(0x080f1a) },
  },
  vertexShader: `varying vec3 vWP; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: `uniform vec3 topColor, horizonColor, bottomColor; varying vec3 vWP; void main(){ float h = normalize(vWP).y; vec3 c = h >= 0.0 ? mix(horizonColor, topColor, pow(h, 0.55)) : mix(horizonColor, bottomColor, pow(-h, 0.6)); gl_FragColor = vec4(c, 1.0); }`,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2100, 24, 16), skyMat);
scene.add(skyDome);

const skyNightGroup = new THREE.Group();
const starPos = new Float32Array(550 * 3);
for (let i = 0; i < 550; i++) {
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(0.12 + Math.random() * 0.88);
  const r = 1900;
  starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
  starPos[i * 3 + 1] = r * Math.cos(phi);
  starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
skyNightGroup.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
  color: 0xeaf2ff, size: 5.5, transparent: true, opacity: 0.9, depthWrite: false, fog: false,
})));
const moonDisc = new THREE.Mesh(
  new THREE.CircleGeometry(42, 24),
  new THREE.MeshBasicMaterial({ color: 0xfff3cf, transparent: true, opacity: 0.96, depthWrite: false, fog: false })
);
moonDisc.position.set(-700, 920, 820);
moonDisc.lookAt(0, 0, 0);
skyNightGroup.add(moonDisc);
skyDome.add(skyNightGroup);

// Procedural PMREM environment reflections
const pmremGenerator = new THREE.PMREMGenerator(renderer);
const envCache = new Map();
function getEnvForPreset(p) {
  if (envCache.has(p.id)) return envCache.get(p.id);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(
    new THREE.SphereGeometry(90, 16, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        topColor: { value: new THREE.Color(p.sky).multiplyScalar(p.nightSky ? 0.5 : 0.85) },
        horizonColor: { value: new THREE.Color(p.fog) },
        bottomColor: { value: new THREE.Color(p.hemiGround) },
      },
      vertexShader: `varying vec3 vWP; void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vWP=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `uniform vec3 topColor,horizonColor,bottomColor; varying vec3 vWP; void main(){ float h=normalize(vWP).y; vec3 c=h>=0.0?mix(horizonColor,topColor,pow(h,0.55)):mix(horizonColor,bottomColor,pow(-h,0.55)); gl_FragColor=vec4(c,1.0); }`,
    })
  ));
  const rt = pmremGenerator.fromScene(envScene, 0.04);
  envCache.set(p.id, rt.texture);
  return rt.texture;
}

// Tileable 128x128 water ripple normal map
function createWaterNormalTexture() {
  const sz = 128;
  const c = document.createElement('canvas'); c.width = sz; c.height = sz;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(sz, sz); const d = img.data;
  const hFn = (x, y) => {
    const u = (x / sz) * Math.PI * 2, v = (y / sz) * Math.PI * 2;
    return Math.sin(u * 2 + v) * 0.45 + Math.sin(u * 3 - v * 4) * 0.28 + Math.cos(u * 5 + v * 2) * 0.18;
  };
  for (let y = 0; y < sz; y++) for (let x = 0; x < sz; x++) {
    const dx = (hFn((x + 1) % sz, y) - hFn((x - 1 + sz) % sz, y)) * 1.4;
    const dy = (hFn(x, (y + 1) % sz) - hFn(x, (y - 1 + sz) % sz)) * 1.4;
    const inv = 1 / Math.hypot(dx, dy, 1.0);
    const i = (y * sz + x) * 4;
    d[i] = Math.round(((-dx * inv) * 0.5 + 0.5) * 255);
    d[i + 1] = Math.round(((-dy * inv) * 0.5 + 0.5) * 255);
    d[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(28, 28);
  return tex;
}
const waterNormalTex = createWaterNormalTexture();

// ---------------------------------------------------------------------------
// Game State
// ---------------------------------------------------------------------------
const audio = new CSAudio();
let mapData = null;
let collider = null;
let propsMgr = null;
let weapons = null;
let botMgr = null;
let pickups = null;
let streaming = null;
let treeMgr = null;
let cityDetails = null;

let loadedEmissives = [];
let facadeEmissives = [];
let floodlitEmissives = [];
let stalkEmissives = [];
let waterMaterials = [];
let minimapImgSat = null;
let minimapImgOsm = null;
let radarMode = 'sat';

let state = 'loading'; // 'loading' | 'title' | 'playing' | 'ended'
let timeIdx = 0; // Night by default so Dublin lights & Spire beam pop!
let elapsed = 0;
let titleAngle = 0.4;

// Player Physics & Stances (tuned for 1.9 km Dublin Spire run!)
const STANCES = {
  stand: { label: 'STAND', eyeH: 1.70, speedMult: 1.0, spreadMult: 1.0, quietMult: 1.0 },
  crouch: { label: 'CROUCH', eyeH: 1.15, speedMult: 0.60, spreadMult: 0.65, quietMult: 0.55 },
  kneel: { label: 'KNEEL', eyeH: 0.78, speedMult: 0.42, spreadMult: 0.48, quietMult: 0.32 },
};
const WALK_SPEED = 4.4;
const RUN_SPEED = 8.8;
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
const playerVel = new THREE.Vector3();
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
let healFlashAlpha = 0;
let damageArcAlpha = 0;
let damageArcAngle = 0;
let currentFov = 72;
let toastTimer = null;

// Mission Stats
let missionTime = 0;
let killsCount = 0;
let hsCount = 0;
let syringesUsed = 0;
let ammoBoxesUsed = 0;
const HEALTH_PICKUPS = 120;
const AMMO_PICKUPS = 46;

// Input State
const keys = {};
let touchMode = window.matchMedia('(pointer: coarse)').matches;

const activeLookTouches = new Map();
let primaryLookId = null;
let lastTapTime = 0;
let lastTapX = 0;
let lastTapY = 0;

let mouseDown = false;
let mouseMoved = 0;
let mouseStartT = 0;
let mouseLastX = 0;
let mouseLastY = 0;

let moveJoyId = null;
let moveJoyMouse = false;
let moveVec = { x: 0, y: 0, mag: 0 };
let prevJoyRunning = false;

let stanceJoyId = null;
let stanceJoyMouse = false;
let stanceJoyOpen = false;
let stanceJoyOriginY = 0;
let stanceSelectedDir = null;

let weaponJoyId = null;
let weaponJoyMouse = false;
let weaponJoyOpen = false;
let weaponJoyOrigin = { x: 0, y: 0 };
let weaponSelectedDir = null;

// ---------------------------------------------------------------------------
// Time-of-Day
// ---------------------------------------------------------------------------
// Shared uniforms for Dublin 3D v29 Photoscanned PBR Material Enhancer
const cityShaderUniforms = {
  uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.3).normalize() },
  uSunColor: { value: new THREE.Color(0xdbe3ee) },
  uSkyTop: { value: new THREE.Color(0x9aa8b8) },
  uSkyHorizon: { value: new THREE.Color(0xcbd3dc) },
  uFogColor: { value: new THREE.Color(0xbac3ce) },
  uFogDensity: { value: 0.00055 },
  uHeightFogDensity: { value: 0.00025 },
  uHeightFogFalloff: { value: 0.045 },
  uWetness: { value: 0.52 },
  uNightFactor: { value: 0.0 },
  uGoldenFactor: { value: 0.0 },
  uTime: { value: 0.0 },
};

function applyTimePreset(idx) {
  timeIdx = (idx + TIME_PRESETS.length) % TIME_PRESETS.length;
  const p = TIME_PRESETS[timeIdx];
  btnTime.textContent = p.icon;
  scene.background.setHex(p.sky);
  scene.fog.color.setHex(p.fog);
  scene.fog.density = p.fogDensity;
  scene.environment = getEnvForPreset(p);
  if (weapons && weapons.vmScene) weapons.vmScene.environment = scene.environment;
  sunLight.color.setHex(p.sunColor);
  sunLight.intensity = p.sunIntensity;
  hemiLight.color.setHex(p.hemiSky);
  hemiLight.groundColor.setHex(p.hemiGround);
  hemiLight.intensity = p.hemiIntensity;
  localCityLight.intensity = p.nightSky ? 1.8 : 0.0;
  renderer.toneMappingExposure = p.exposure;
  skyMat.uniforms.horizonColor.value.setHex(p.fog);
  skyMat.uniforms.topColor.value.setHex(p.sky).multiplyScalar(p.nightSky ? 0.55 : 0.72);
  skyMat.uniforms.bottomColor.value.setHex(p.fog).multiplyScalar(p.nightSky ? 0.45 : 0.5);
  skyNightGroup.visible = p.nightSky;

  // Sync Dublin 3D v29 PBR shader uniforms
  cityShaderUniforms.uSunDir.value.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]).normalize();
  cityShaderUniforms.uSunColor.value.setHex(p.sunColor);
  cityShaderUniforms.uSkyTop.value.setHex(p.sky);
  cityShaderUniforms.uSkyHorizon.value.setHex(p.fog);
  cityShaderUniforms.uFogColor.value.setHex(p.fog);
  cityShaderUniforms.uFogDensity.value = p.fogDensity;
  cityShaderUniforms.uWetness.value = p.id === 'overcast' ? 0.52 : (p.id === 'night' ? 0.45 : 0.22);
  cityShaderUniforms.uNightFactor.value = p.id === 'night' ? 1.0 : 0.0;
  cityShaderUniforms.uGoldenFactor.value = p.id === 'golden' ? 1.0 : 0.0;
  if (cityDetails) cityDetails.setTimeOfDay(p.id);

  for (const m of loadedEmissives) m.emissiveIntensity = p.emissiveBoost;
  for (const m of facadeEmissives) m.emissiveIntensity = p.windowGlow;
  for (const m of stalkEmissives) m.emissiveIntensity = p.stalkBoost;
  for (const m of floodlitEmissives) m.emissiveIntensity = p.id === 'night' ? 0.48 : (p.id === 'golden' ? 0.24 : 0.03);
  for (const wm of waterMaterials) wm.color.setHex(p.waterColor);
}

// ---------------------------------------------------------------------------
// Toasts, Kill Feed & Mission Flow
// ---------------------------------------------------------------------------
function showPickupToast(text, kind = 'health') {
  pickupToast.textContent = text;
  pickupToast.classList.toggle('ammo', kind === 'ammo');
  pickupToast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => pickupToast.classList.add('hidden'), 1800);
}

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

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

let selectedWeaponId = 'm4a4';
let selectedSpawnPos = null;

function startMission() {
  const sp = mapData.ct_spawn;
  stance = 'stand';
  currentEyeHeight = STANCES.stand.eyeH;
  jumpY = 0; jumpVelY = 0; grounded = true;
  updateStanceUI();

  const sx = selectedSpawnPos ? selectedSpawnPos[0] : sp.pos[0];
  const sz = selectedSpawnPos ? selectedSpawnPos[1] : sp.pos[2];
  playerPos.set(sx, mapData.ground_y + STANCES.stand.eyeH, sz);
  yaw = sp.yaw;
  pitch = 0.0;
  playerHp = 100;
  playerArmor = 100;
  recoilPitchKick = 0;
  camShake = 0;
  damageFlashAlpha = 0;
  healFlashAlpha = 0;
  damageArcAlpha = 0;
  missionTime = 0;
  killsCount = 0;
  hsCount = 0;
  syringesUsed = 0;
  ammoBoxesUsed = 0;
  killFeedEl.innerHTML = '';
  resultScreen.classList.add('hidden');
  scopeOverlay.classList.add('hidden');
  btnAim.classList.remove('active');
  state = 'playing';

  weapons.resetAmmo();
  weapons.equip(selectedWeaponId || 'm4a4', true);
  botMgr.startMission(9);
  pickups.spawnRandom(HEALTH_PICKUPS, AMMO_PICKUPS);
  updateHUD();
}

function endMission(won, reason = '') {
  if (state !== 'playing') return;
  state = 'ended';
  weapons.setAim(false);
  scopeOverlay.classList.add('hidden');
  btnAim.classList.remove('active');
  audio.playRoundBanner(won);

  const spire = mapData.spire_goal.pos;
  const distLeft = won ? 0 : Math.round(Math.hypot(spire[0] - playerPos.x, spire[2] - playerPos.z));
  const baseScore = (won ? 2000 : Math.max(0, 1910 - distLeft)) + killsCount * 150 + hsCount * 100;
  const syringeFactor = 1 / (1 + syringesUsed * 0.15);
  const finalScore = Math.round(baseScore * syringeFactor);

  resultCard.classList.toggle('kia', !won);
  resultKicker.textContent = won ? 'MISSION ACCOMPLISHED' : 'KILLED IN ACTION';
  resultTitle.textContent = won ? 'REACHED THE SPIRE!' : (reason || 'ELIMINATED');
  if (statScore) statScore.textContent = finalScore.toLocaleString();
  if (statFactor) statFactor.textContent = `×${syringeFactor.toFixed(2)}`;
  statTime.textContent = fmtTime(missionTime);
  statKills.textContent = String(killsCount);
  statHs.textContent = String(hsCount);
  statHp.textContent = String(syringesUsed);
  statAmmo.textContent = String(ammoBoxesUsed);
  statDist.textContent = `${distLeft}m`;
  resultScreen.classList.remove('hidden');
}

// ---------------------------------------------------------------------------
// Shooting & Hitscan (exact Headshot detection!)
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
  if (!def.noAmmo) botMgr.alertAt(playerPos, def.id === 'awp' ? 78 : 48);

  const baseSpr = def.id === 'awp' ? (weapons.scoped ? def.baseSpread : def.hipSpread) : def.baseSpread;
  const stMult = STANCES[stance].spreadMult;
  const aimMult = weapons.aiming ? (def.aimSpreadMult || 0.52) : 1.0;
  const spread = (isRunning ? def.runSpread : baseSpr * (playerSpeed > 0.5 ? 1.35 : 1.0)) * stMult * aimMult;

  const dirVec = new THREE.Vector3(
    (Math.random() - 0.5) * spread * 2,
    (Math.random() - 0.5) * spread * 2,
    -1
  ).normalize().applyQuaternion(camera.quaternion);

  const origin = { x: camera.position.x, y: camera.position.y, z: camera.position.z };
  const dir = { x: dirVec.x, y: dirVec.y, z: dirVec.z };

  const worldHit = collider.raycastWorld(origin, dir, def.range);
  const botHit = collider.raycastBots(origin, dir, worldHit ? worldHit.dist : def.range, botMgr.bots);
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

    if (!def.noAmmo) weapons.spawnTracer(muzzlePos, botHit.point, isHead ? 0xfbbf24 : 0xffe484, 0.09);
    weapons.spawnImpact(botHit.point, { x: -dir.x, y: 0.4, z: -dir.z }, isHead ? 'head' : 'blood');

    if (res.killed) {
      killsCount += 1;
      if (res.headshot) hsCount += 1;
      pushKillFeed('YOU', def.name, botHit.bot.name, res.headshot, true);
    }
  } else if (worldHit) {
    if (!def.noAmmo) weapons.spawnTracer(muzzlePos, worldHit.point, 0xffe484, 0.085);
    weapons.spawnImpact(worldHit.point, worldHit.normal, worldHit.material);
  } else if (!def.noAmmo) {
    weapons.spawnTracer(muzzlePos, {
      x: origin.x + dir.x * Math.min(110, def.range),
      y: origin.y + dir.y * Math.min(110, def.range),
      z: origin.z + dir.z * Math.min(110, def.range),
    }, 0xffe484, 0.08);
  }
  updateHUD();
}

function fireWeapon() {
  if (state !== 'playing' || !weapons) return;
  audio.unlock();
  const res = weapons.tryTrigger();
  if (res.empty) {
    audio.playEmptyClick();
    updateHUD();
    return;
  }
  if (res.fired) executeShot();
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

    const toBotAngle = Math.atan2(-(bot.pos.x - playerPos.x), -(bot.pos.z - playerPos.z));
    let rel = yaw - toBotAngle;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    damageArcAngle = rel;
    damageArcAlpha = 1.0;

    if (playerHp <= 0) {
      pushKillFeed(bot.name, 'AK-47', 'YOU', false, false);
      endMission(false, `ELIMINATED BY ${bot.name}`);
    }
  }
}

// ---------------------------------------------------------------------------
// HUD Updates & Full-Dublin Rotating Radar
// ---------------------------------------------------------------------------
function updateHUD() {
  if (!weapons || !mapData) return;
  const def = weapons.def;
  const st = weapons.ammoState;

  hpVal.textContent = String(Math.ceil(playerHp));
  hpVal.parentElement.classList.toggle('low', playerHp <= 30);
  armorVal.textContent = String(Math.ceil(playerArmor));
  weaponHudName.textContent = def.name;
  weaponKnobLbl.textContent = def.name;
  ammoVal.innerHTML = def.noAmmo ? '∞' : `${st.ammo}<small>/${st.reserve}</small>`;

  // Contextual Reload Button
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

  // Update Left & Right Fire/Reload buttons
  const outOfAmmo = !def.noAmmo && st.ammo === 0;
  for (const fb of fireBtns) {
    fb.classList.toggle('reload-mode', outOfAmmo || weapons.isReloading);
    const lbl = fb.querySelector('.fire-btn-lbl');
    if (lbl) {
      if (weapons.isReloading) {
        lbl.innerHTML = `${Math.round(weapons.reloadProgress * 100)}%<small>RLD</small>`;
      } else if (outOfAmmo) {
        lbl.innerHTML = '↻<small>RELOAD</small>';
      } else {
        lbl.innerHTML = '◎<small>FIRE</small>';
      }
    }
  }

  // Contextual Aim Button (all guns)
  btnAim.classList.toggle('hidden', !def.canAim);
  btnAim.classList.toggle('active', weapons.aiming);
  scopeOverlay.classList.toggle('hidden', !weapons.scoped);
  for (const el of wOpts) el.classList.toggle('current', el.dataset.weapon === def.id);

  // Crosshair
  const hideCh = weapons.scoped;
  crosshair.classList.toggle('hidden', hideCh || state !== 'playing');
  crosshair.classList.toggle('aiming', weapons.aiming && !weapons.scoped);
  if (!hideCh) {
    const moveSpread = isRunning ? 11 : playerSpeed > 0.4 ? 3 : 0;
    const stanceTighten = stance === 'kneel' ? -2 : stance === 'crouch' ? -1 : 0;
    const aimTighten = weapons.aiming ? -3 : 0;
    const gap = Math.max(2, Math.round(5 + moveSpread + stanceTighten + aimTighten + recoilPitchKick * 90 + (def.id === 'awp' ? 8 : 0)));
    crosshair.style.setProperty('--gap', `${gap}px`);
  }

  // Spire Compass & Distance
  const spire = mapData.spire_goal.pos;
  const distS = Math.hypot(spire[0] - playerPos.x, spire[2] - playerPos.z);
  const worldBearing = Math.atan2(-(spire[0] - playerPos.x), -(spire[2] - playerPos.z));
  const relDeg = ((yaw - worldBearing) * 180) / Math.PI;
  compassArrow.style.transform = `rotate(${relDeg.toFixed(1)}deg)`;
  spireDistEl.textContent = `SPIRE • ${Math.round(distS).toLocaleString()}m`;
  killsChip.textContent = `☠ ${killsCount}`;
  missionTimerEl.textContent = fmtTime(missionTime);

  // Nearest district name
  let bestLm = null, bestD = Infinity;
  for (const lm of mapData.landmarks || []) {
    const d = Math.hypot(playerPos.x - lm.pos[0], playerPos.z - lm.pos[1]);
    if (d < bestD) { bestD = d; bestLm = lm; }
  }
  districtLabel.textContent = (bestLm ? bestLm.title.split('&')[0].trim() : 'DUBLIN').toUpperCase();
}

function drawRadar() {
  if (!mapData) return;
  const ctx = radarCtx;
  const w = radarCanvas.width, h = radarCanvas.height, r = w / 2;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.beginPath(); ctx.arc(r, r, r - 1, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#0f1c26'; ctx.fillRect(0, 0, w, h);

  const img = radarMode === 'sat' ? minimapImgSat : minimapImgOsm;
  const b = mapData.bounds;
  const pxPerMeter = 0.42;

  ctx.translate(r, r);
  ctx.rotate(yaw);

  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(
      img,
      (b.x_min - playerPos.x) * pxPerMeter,
      (b.z_min - playerPos.z) * pxPerMeter,
      (b.x_max - b.x_min) * pxPerMeter,
      (b.z_max - b.z_min) * pxPerMeter
    );
  }

  // Pickups (green + syringes, amber square ammo crates)
  if (pickups) {
    for (const it of pickups.items) {
      if (it.collected) continue;
      const ix = (it.x - playerPos.x) * pxPerMeter;
      const iy = (it.z - playerPos.z) * pxPerMeter;
      if (ix * ix + iy * iy > (r - 6) * (r - 6)) continue;
      if (it.type === 'health') {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(ix - 3, iy - 1, 6, 2);
        ctx.fillRect(ix - 1, iy - 3, 2, 6);
      } else {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(ix - 2.5, iy - 2.5, 5, 5);
      }
    }
  }

  // Spotted bots (red dots)
  if (botMgr) {
    for (const bot of botMgr.bots) {
      if (!bot.alive || bot.spottedTimer <= 0) continue;
      const bx = (bot.pos.x - playerPos.x) * pxPerMeter;
      const by = (bot.pos.z - playerPos.z) * pxPerMeter;
      if (bx * bx + by * by > (r - 5) * (r - 5)) continue;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(bx, by, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
    }
  }

  // Golden ★ SPIRE marker (clamped to radar perimeter if far away!)
  const spire = mapData.spire_goal.pos;
  let sx = (spire[0] - playerPos.x) * pxPerMeter;
  let sy = (spire[2] - playerPos.z) * pxPerMeter;
  const sDist = Math.hypot(sx, sy);
  const clampR = r - 10;
  if (sDist > clampR) { sx = (sx / sDist) * clampR; sy = (sy / sDist) * clampR; }
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath(); ctx.arc(sx, sy, 6.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#0b131c'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#0b131c'; ctx.font = 'bold 9px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★', sx, sy + 0.5);

  ctx.restore();

  // Player center cone
  ctx.save(); ctx.translate(r, r);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 22, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52); ctx.closePath();
  ctx.fillStyle = 'rgba(88, 166, 255, 0.30)'; ctx.fill();
  ctx.fillStyle = '#58a6ff'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Input Handlers (All Mobile Controls Preserved!)
// ---------------------------------------------------------------------------
function getLookSens() {
  if (!weapons) return 0.0046;
  if (weapons.scoped) return 0.0018;
  if (weapons.aiming) return 0.0028;
  return 0.0046;
}

canvas.addEventListener('touchstart', (e) => {
  if (state !== 'playing') return;
  audio.unlock();
  for (const t of e.changedTouches) {
    activeLookTouches.set(t.identifier, {
      startX: t.clientX, startY: t.clientY, lastX: t.clientX, lastY: t.clientY, startT: performance.now(), moved: 0,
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
    const dx = t.clientX - info.lastX, dy = t.clientY - info.lastY;
    info.moved += Math.hypot(dx, dy);
    info.lastX = t.clientX; info.lastY = t.clientY;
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
      if (state === 'playing' && info.moved < 16 && now - info.startT < 260) {
        const tapDist = Math.hypot(info.lastX - lastTapX, info.lastY - lastTapY);
        if (now - lastTapTime <= 350 && tapDist < 95) {
          lastTapTime = 0;
          fireWeapon();
        } else {
          lastTapTime = now; lastTapX = info.lastX; lastTapY = info.lastY;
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

canvas.addEventListener('mousedown', (e) => {
  if (state !== 'playing') return;
  audio.unlock();
  if (e.button === 2) { if (weapons.def.canAim) { weapons.toggleAim(); updateHUD(); } return; }
  if (e.button !== 0) return;
  mouseDown = true; mouseMoved = 0; mouseStartT = performance.now(); mouseLastX = e.clientX; mouseLastY = e.clientY;
});
window.addEventListener('mousemove', (e) => {
  if (state !== 'playing' || !mouseDown) return;
  const dx = e.clientX - mouseLastX, dy = e.clientY - mouseLastY;
  mouseMoved += Math.hypot(dx, dy); mouseLastX = e.clientX; mouseLastY = e.clientY;
  const sens = getLookSens() * 0.9;
  yaw -= dx * sens; pitch = THREE.MathUtils.clamp(pitch - dy * sens, -1.28, 1.28);
});
window.addEventListener('mouseup', (e) => {
  if (!mouseDown) return; mouseDown = false;
  if (state === 'playing' && e.button === 0 && mouseMoved < 10 && performance.now() - mouseStartT < 280) fireWeapon();
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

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

// Left Dual-Ring Movement Joystick
function updateMoveJoy(clientX, clientY) {
  const rect = moveJoy.getBoundingClientRect();
  let dx = clientX - (rect.left + rect.width / 2), dy = clientY - (rect.top + rect.height / 2);
  const maxR = rect.width * 0.44, dist = Math.hypot(dx, dy);
  if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
  moveKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  const mag = Math.min(1, dist / maxR);
  moveVec.x = dist > 4 ? dx / maxR : 0; moveVec.y = dist > 4 ? dy / maxR : 0; moveVec.mag = mag;
  const runningNow = mag > 0.56, walkingNow = mag > 0.10 && !runningNow;
  moveJoy.classList.toggle('is-running', runningNow);
  moveJoy.classList.toggle('is-walking', walkingNow);
  moveStateBadge.textContent = runningNow ? 'RUN' : walkingNow ? 'WALK' : 'IDLE';
  if (runningNow !== prevJoyRunning && (runningNow || walkingNow) && navigator.vibrate) navigator.vibrate(8);
  prevJoyRunning = runningNow;
}
function resetMoveJoy() {
  moveJoyId = null; moveVec.x = 0; moveVec.y = 0; moveVec.mag = 0; prevJoyRunning = false;
  moveKnob.style.transform = 'translate(-50%, -50%)';
  moveJoy.classList.remove('is-running', 'is-walking'); moveStateBadge.textContent = 'IDLE';
}
moveJoy.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); audio.unlock(); if (moveJoyId === null) { const t = e.changedTouches[0]; moveJoyId = t.identifier; updateMoveJoy(t.clientX, t.clientY); } }, { passive: false });
moveJoy.addEventListener('touchmove', (e) => { e.preventDefault(); e.stopPropagation(); for (const t of e.changedTouches) if (t.identifier === moveJoyId) updateMoveJoy(t.clientX, t.clientY); }, { passive: false });
moveJoy.addEventListener('touchend', (e) => { e.stopPropagation(); for (const t of e.changedTouches) if (t.identifier === moveJoyId) resetMoveJoy(); });
moveJoy.addEventListener('touchcancel', (e) => { e.stopPropagation(); for (const t of e.changedTouches) if (t.identifier === moveJoyId) resetMoveJoy(); });
moveJoy.addEventListener('mousedown', (e) => { e.stopPropagation(); e.preventDefault(); audio.unlock(); moveJoyMouse = true; updateMoveJoy(e.clientX, e.clientY); });
window.addEventListener('mousemove', (e) => { if (moveJoyMouse) updateMoveJoy(e.clientX, e.clientY); });
window.addEventListener('mouseup', () => { if (moveJoyMouse) { moveJoyMouse = false; resetMoveJoy(); } });

// Stance & Jump Vertical Joystick
function updateStanceUI() {
  stanceLbl.textContent = STANCES[stance].label;
  stanceDots.dataset.stance = stance;
  if (stance === 'stand') { stUpLbl.textContent = 'JUMP'; stDownLbl.textContent = 'CROUCH'; stDownOpt.classList.remove('disabled'); }
  else if (stance === 'crouch') { stUpLbl.textContent = 'STAND'; stDownLbl.textContent = 'KNEEL'; stDownOpt.classList.remove('disabled'); }
  else { stUpLbl.textContent = 'CROUCH'; stDownLbl.textContent = 'LOW'; stDownOpt.classList.add('disabled'); }
}
function doJump() { if (!grounded) return; grounded = false; jumpVelY = JUMP_VEL; audio.playFootstep(true, 0.75); }
function stepStanceUpOrJump() {
  if (stance === 'stand') doJump();
  else if (stance === 'crouch') { stance = 'stand'; audio.playFootstep(false, 0.6); }
  else { stance = 'crouch'; audio.playFootstep(false, 0.5); }
  updateStanceUI(); updateHUD();
}
function stepStanceDown() {
  if (stance === 'stand') { stance = 'crouch'; audio.playFootstep(false, 0.5); }
  else if (stance === 'crouch') { stance = 'kneel'; audio.playFootstep(false, 0.4); }
  updateStanceUI(); updateHUD();
}
function openStanceJoy(y) {
  const rect = stanceJoy.getBoundingClientRect();
  stanceJoyOriginY = rect.top + rect.height / 2; stanceJoyOpen = true; stanceSelectedDir = null;
  updateStanceUI(); stanceJoy.classList.add('open'); updateStanceJoy(y);
}
function updateStanceJoy(y) {
  if (!stanceJoyOpen) return;
  const dy = y - stanceJoyOriginY;
  stanceKnob.style.transform = `translate(0, ${Math.max(-26, Math.min(26, dy))}px)`;
  const dir = Math.abs(dy) >= 16 ? (dy < 0 ? 'up' : 'down') : null;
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
  stanceJoyOpen = false; stanceJoyId = null; stanceJoyMouse = false; stanceSelectedDir = null;
  stanceJoy.classList.remove('open'); stanceKnob.style.transform = 'translate(0, 0)';
  stUpOpt.classList.remove('selected'); stDownOpt.classList.remove('selected');
}
stanceJoy.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); audio.unlock(); if (stanceJoyId === null) { const t = e.changedTouches[0]; stanceJoyId = t.identifier; openStanceJoy(t.clientY); } }, { passive: false });
stanceJoy.addEventListener('touchmove', (e) => { e.preventDefault(); e.stopPropagation(); for (const t of e.changedTouches) if (t.identifier === stanceJoyId) updateStanceJoy(t.clientY); }, { passive: false });
stanceJoy.addEventListener('touchend', (e) => { e.stopPropagation(); for (const t of e.changedTouches) if (t.identifier === stanceJoyId) closeStanceJoy(); });
stanceJoy.addEventListener('touchcancel', (e) => { e.stopPropagation(); for (const t of e.changedTouches) if (t.identifier === stanceJoyId) closeStanceJoy(); });
stanceJoy.addEventListener('mousedown', (e) => { e.stopPropagation(); e.preventDefault(); audio.unlock(); stanceJoyMouse = true; openStanceJoy(e.clientY); });
window.addEventListener('mousemove', (e) => { if (stanceJoyMouse) updateStanceJoy(e.clientY); });
window.addEventListener('mouseup', () => { if (stanceJoyMouse) closeStanceJoy(); });

// Right 4-Way Radial Weapon Joystick
function selectWeapon(id) {
  if (!weapons || !WEAPON_DEFS[id]) return;
  if (weapons.equip(id)) audio.playEquip();
  scopeOverlay.classList.add('hidden');
  updateHUD();
}
function openWeaponJoy(x, y) {
  const rect = weaponJoy.getBoundingClientRect();
  weaponJoyOrigin.x = rect.left + rect.width / 2; weaponJoyOrigin.y = rect.top + rect.height / 2;
  weaponJoyOpen = true; weaponSelectedDir = null; weaponJoy.classList.add('open'); updateWeaponJoy(x, y);
}
function updateWeaponJoy(x, y) {
  if (!weaponJoyOpen) return;
  const dx = x - weaponJoyOrigin.x, dy = y - weaponJoyOrigin.y, d = Math.hypot(dx, dy);
  const maxR = 34;
  weaponKnob.style.transform = `translate(${d > maxR ? (dx / d) * maxR : dx}px, ${d > maxR ? (dy / d) * maxR : dy}px)`;
  const dir = d >= 18 ? (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down')) : null;
  if (dir !== weaponSelectedDir) {
    weaponSelectedDir = dir;
    if (dir && navigator.vibrate) navigator.vibrate(6);
    for (const el of wOpts) el.classList.toggle('selected', el.dataset.dir === dir);
  }
}
function closeWeaponJoy() {
  if (!weaponJoyOpen) return;
  if (weaponSelectedDir && WEAPON_DIR_MAP[weaponSelectedDir]) selectWeapon(WEAPON_DIR_MAP[weaponSelectedDir]);
  weaponJoyOpen = false; weaponJoyId = null; weaponJoyMouse = false; weaponSelectedDir = null;
  weaponJoy.classList.remove('open'); weaponKnob.style.transform = 'translate(0, 0)';
  for (const el of wOpts) el.classList.remove('selected');
}
weaponJoy.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); audio.unlock(); if (weaponJoyId === null) { const t = e.changedTouches[0]; weaponJoyId = t.identifier; openWeaponJoy(t.clientX, t.clientY); } }, { passive: false });
weaponJoy.addEventListener('touchmove', (e) => { e.preventDefault(); e.stopPropagation(); for (const t of e.changedTouches) if (t.identifier === weaponJoyId) updateWeaponJoy(t.clientX, t.clientY); }, { passive: false });
weaponJoy.addEventListener('touchend', (e) => { e.stopPropagation(); for (const t of e.changedTouches) if (t.identifier === weaponJoyId) closeWeaponJoy(); });
weaponJoy.addEventListener('touchcancel', (e) => { e.stopPropagation(); for (const t of e.changedTouches) if (t.identifier === weaponJoyId) closeWeaponJoy(); });
weaponJoy.addEventListener('mousedown', (e) => { e.stopPropagation(); e.preventDefault(); audio.unlock(); weaponJoyMouse = true; openWeaponJoy(e.clientX, e.clientY); });
window.addEventListener('mousemove', (e) => { if (weaponJoyMouse) updateWeaponJoy(e.clientX, e.clientY); });
window.addEventListener('mouseup', () => { if (weaponJoyMouse) closeWeaponJoy(); });

// Reload, Aim & Utility buttons
const triggerReload = (e) => { e.preventDefault(); e.stopPropagation(); audio.unlock(); weapons.startReload(audio); updateHUD(); };
btnReload.addEventListener('touchstart', triggerReload, { passive: false });
btnReload.addEventListener('click', triggerReload);

const triggerAim = (e) => { e.preventDefault(); e.stopPropagation(); audio.unlock(); if (weapons && weapons.def.canAim) { weapons.toggleAim(); updateHUD(); } };
btnAim.addEventListener('touchstart', triggerAim, { passive: false });
btnAim.addEventListener('click', triggerAim);

// Left & Right Hold-to-Fire Buttons (Pointer Events: hold to keep firing, stops immediately on release; switches to Reload when out of ammo)
const activeFirePointers = new Map();
function pressFireBtn(btn, e) {
  e.preventDefault();
  e.stopPropagation();
  audio.unlock();
  if (state !== 'playing' || !weapons) return;
  const def = weapons.def;
  const st = weapons.ammoState;
  if (!def.noAmmo && st.ammo === 0) {
    weapons.startReload(audio);
    updateHUD();
    return;
  }
  if (btn.setPointerCapture) {
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
  }
  activeFirePointers.set(e.pointerId, btn);
  btn.classList.add('firing');
  fireWeapon();
}
function releaseFireBtn(e) {
  if (e && e.stopPropagation) e.stopPropagation();
  if (e && activeFirePointers.has(e.pointerId)) {
    const btn = activeFirePointers.get(e.pointerId);
    activeFirePointers.delete(e.pointerId);
    if (btn) btn.classList.remove('firing');
  }
}
for (const fb of fireBtns) {
  fb.addEventListener('pointerdown', (e) => pressFireBtn(fb, e));
  fb.addEventListener('pointerup', releaseFireBtn);
  fb.addEventListener('pointercancel', releaseFireBtn);
  fb.addEventListener('lostpointercapture', releaseFireBtn);
}
window.addEventListener('blur', () => {
  activeFirePointers.clear();
  for (const fb of fireBtns) fb.classList.remove('firing');
});

function toggleMute() { audio.setMuted(!audio.muted); btnMute.textContent = audio.muted ? '🔇' : '🔊'; }
btnMute.addEventListener('click', toggleMute);
btnTime.addEventListener('click', () => applyTimePreset(timeIdx + 1));
btnRestart.addEventListener('click', () => startMission());
btnRetry.addEventListener('click', () => { audio.unlock(); startMission(); });
radarWrap.addEventListener('click', () => { radarMode = radarMode === 'sat' ? 'osm' : 'sat'; radarTag.textContent = radarMode === 'sat' ? 'SAT' : 'MAP'; });

function setTouchMode(on) {
  touchMode = !!on;
  touchUi.classList.toggle('hidden', !touchMode);
  btnTouchToggle.classList.toggle('active', touchMode);
}
btnTouchToggle.addEventListener('click', () => setTouchMode(!touchMode));
const nightOpsMenu = initNightOpsMenu({
  onDeploy({ weaponId, spawnPos }) {
    selectedWeaponId = weaponId || 'm4a4';
    selectedSpawnPos = spawnPos || null;
    enterGame();
  },
  onTimeChange(idx) {
    applyTimePreset(idx);
  },
});

window.addEventListener('resize', () => {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect; camera.updateProjectionMatrix();
  if (weapons) weapons.onResize(aspect);
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function enterGame() {
  audio.unlock();
  titleScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  setTouchMode(touchMode);
  startMission();
}

// ---------------------------------------------------------------------------
// Load Core Tile Immediately + Stream Remaining 5 Dublin Tiles!
// ---------------------------------------------------------------------------
async function init() {
  try {
    const resp = await fetch('./data/fps_map_data.json');
    if (!resp.ok) throw new Error(`fps_map_data.json HTTP ${resp.status}`);
    mapData = await resp.json();
    nightOpsMenu.setLandmarks(mapData.landmarks, mapData.ct_spawn.pos);

    collider = new MapCollider(mapData);
    minimapImgSat = new Image(); minimapImgSat.src = './assets/maps/minimap_sat.jpg';
    minimapImgOsm = new Image(); minimapImgOsm.src = './assets/maps/minimap_osm.jpg';

    const loader = new GLTFLoader();
    const tiles = mapData.tiles || [];
    const primaryTiles = tiles.filter((t) => (t.priority || 1) === 1);
    const seenMatUuids = new Set();

    function setupCityMaterial(m) {
      if (!m || seenMatUuids.has(m.uuid)) return;
      seenMatUuids.add(m.uuid);
      const p = TIME_PRESETS[timeIdx];
      const mn = (m.name || '').toLowerCase();
      if (mn.includes('water') && !mn.includes('waterways')) {
        m.metalness = 0.35; m.roughness = 0.06; m.envMapIntensity = 1.65;
        m.normalMap = waterNormalTex; m.normalScale = new THREE.Vector2(0.18, 0.18);
        m.color.setHex(p.waterColor);
        waterMaterials.push(m);
      } else if (mn.includes('mat_facade_') && m.emissiveMap) {
        m.emissive.setHex(0xffffff); m.emissiveIntensity = p.windowGlow;
        facadeEmissives.push(m);
      } else if (
        mn.includes('red_light_stalk') || mn.includes('stalk_amber') ||
        mn.includes('bolands_sign_gold') || mn.includes('bolands_mural') ||
        mn.includes('chq_sign') || mn.includes('theatre_crimson') ||
        mn.includes('templebar_sign') || mn.includes('grafton_nollaig') ||
        mn.includes('bewleys_sign') || mn.includes('shelbourne_sign')
      ) {
        m.emissiveIntensity = p.stalkBoost;
        stalkEmissives.push(m);
      } else if (mn.includes('portland_floodlit') || mn.includes('dart_gcd_sign') || mn.includes('dart_tara_sign')) {
        m.emissiveIntensity = p.id === 'night' ? 0.48 : (p.id === 'golden' ? 0.24 : 0.03);
        floodlitEmissives.push(m);
      } else if (
        mn.includes('skybridge_yellowglow') || mn.includes('lamp_bulb') ||
        mn.includes('warm_window_glow') || mn.includes('festive_bulb') ||
        mn.includes('boardwalk_led') || mn.includes('theatre_green_led') ||
        mn.includes('theatre_white_rim') || mn.includes('bolands_cafe_indigo') ||
        mn.includes('ccd_cyan_glow') || mn.includes('ccd_magenta_glow') ||
        mn.includes('spire_tip') ||
        mn.includes('signal_red') || mn.includes('signal_amber') || mn.includes('signal_green') ||
        mn.includes('xmas_')
      ) {
        m.emissiveIntensity = p.emissiveBoost;
        loadedEmissives.push(m);
      } else if (mn.includes('red_carpet')) {
        m.emissiveIntensity = 0.65;
      } else if (mn.includes('skybridge_tealglass') || mn.includes('chq_blueglass')) {
        m.transparent = true; m.opacity = mn.includes('chq_blueglass') ? 0.72 : 0.62; m.depthWrite = false;
      } else if (mn.includes('cycle')) {
        // Realistic weathered brick-red Dublin cycle lane tarmac
        m.color.setHex(0x8a524e);
        m.roughness = 0.78;
      }
      // Dublin 3D v29 photoscanned-grade PBR micro-bump, wet road reflections & interior parallax!
      enhanceCityMaterial(m, cityShaderUniforms, mn);
    }

    streaming = new CityStreamingManager(scene, loader, tiles, setupCityMaterial, (doneCount, totalCount, activeTile) => {
      if (doneCount >= totalCount) {
        streamChip.classList.add('hidden');
      } else {
        streamChip.classList.remove('hidden');
        const nm = activeTile ? activeTile.name.split(',')[0].toUpperCase() : 'DUBLIN';
        streamChip.textContent = `STREAMING ${nm} (${doneCount}/${totalCount})`;
      }
    });

    // Load core Google HQ tile first for fast mobile startup
    await Promise.all(primaryTiles.map((tile) => new Promise((resolve, reject) => {
      loader.load(
        tile.url,
        (gltf) => { streaming.mountTile(gltf, tile, true); resolve(gltf); },
        (xhr) => {
          if (xhr.lengthComputable && xhr.total > 0) {
            const pct = Math.min(99, Math.round((xhr.loaded / xhr.total) * 100));
            loadBar.style.width = `${pct}%`;
            loadStatus.textContent = `Loading Google HQ Dublin… ${pct}% (${(xhr.loaded / 1048576).toFixed(1)} MB)`;
          }
        },
        reject
      );
    })));

    propsMgr = new TacticalPropsManager(scene, mapData);
    weapons = new WeaponSystem(scene, camera);
    botMgr = new BotManager(scene, mapData, collider);
    pickups = new PickupManager(scene, mapData);
    applyTimePreset(3); // Default to photorealistic overcast Dublin daylight!

    // Load Dublin 3D realistic trees, city details, SSOT roads, void-fill buildings & military-clothed male human models!
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
    const loadOverlayGlb = (url) => new Promise((resolve) => {
      loader.load(url, (gltf) => {
        gltf.scene.traverse((c) => {
          if (c.isMesh) {
            c.receiveShadow = true;
            c.castShadow = !url.includes('roads');
            if (Array.isArray(c.material)) c.material.forEach(setupCityMaterial);
            else setupCityMaterial(c.material);
          }
        });
        scene.add(gltf.scene);
        resolve(gltf);
      }, undefined, () => resolve(null));
    });

    const walkDataPromise = fetch('./data/walk_data.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [, , , walkData] = await Promise.all([
      botMgr.loadHumanModels(loader),
      loadOverlayGlb('./assets/models/dublin_roads_ssot.glb'),
      loadOverlayGlb('./assets/models/dublin_void_fill.glb'),
      walkDataPromise,
    ]);

    if (walkData) {
      try {
        treeMgr = new BreakableTreeManager(scene, walkData.trees || [], mapData.ground_y || 4.68);
        await treeMgr.loadSpecies(loader, maxAniso, cityShaderUniforms);
        cityDetails = new DublinCityDetails(scene, walkData, null, maxAniso);
        cityDetails.setTimeOfDay(TIME_PRESETS[timeIdx].id);
        const startP = new THREE.Vector3(mapData.ct_spawn.pos[0], mapData.ground_y, mapData.ct_spawn.pos[2]);
        treeMgr.update(0.016, startP, startP.y + 1.7, false);
        cityDetails.update(0.016, startP, startP.y + 1.7, false);
      } catch (e) {
        console.warn('Dublin3D details/trees init warning:', e);
      }
    }

    loadBar.style.width = '100%';
    loadStatus.textContent = 'Ready — Stream starts on launch!';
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
  localCityLight.position.set(tx, (mapData ? mapData.ground_y : 4.68) + 8.5, tz);
}

function updatePlaying(dt) {
  missionTime += dt;
  cityShaderUniforms.uTime.value = clock.elapsedTime;

  // Gentle water shimmer animation
  waterNormalTex.offset.x += dt * 0.018;
  waterNormalTex.offset.y += dt * 0.012;

  let inR = 0, inF = 0, wantRun = false;
  if (moveJoyId !== null || moveJoyMouse) {
    if (moveVec.mag > 0.10) { inR = moveVec.x; inF = -moveVec.y; wantRun = moveVec.mag > 0.56; }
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
  const aimSlow = weapons.scoped ? 0.55 : weapons.aiming ? 0.78 : 1.0;
  const maxSpeed = (wantRun ? RUN_SPEED : WALK_SPEED) * weapons.def.moveMult * stDef.speedMult * aimSlow;
  isRunning = wantRun && moveLen > 0.25 && stance === 'stand' && !weapons.aiming;
  playerSpeed = moveLen * maxSpeed;

  playerVel.set(0, 0, 0);
  if (moveLen > 0.05) {
    // True right vector = forward × up = (cos(yaw), 0, -sin(yaw))
    const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
    const nf = inF / moveLen, nr = inR / moveLen;
    const mx = fwdX * nf + rightX * nr;
    const mz = fwdZ * nf + rightZ * nr;
    const speedMag = wantRun ? maxSpeed : Math.min(maxSpeed, maxSpeed * Math.min(1, moveLen / 0.45));

    const resolved = collider.resolveCircleMove(
      playerPos.x, playerPos.z,
      playerPos.x + mx * speedMag * dt,
      playerPos.z + mz * speedMag * dt,
      PLAYER_RADIUS
    );
    playerVel.set((resolved.x - playerPos.x) / Math.max(dt, 1e-4), 0, (resolved.z - playerPos.z) / Math.max(dt, 1e-4));
    playerPos.x = resolved.x;
    playerPos.z = resolved.z;

    if (grounded) {
      stepAccum += speedMag * dt;
      if (stepAccum >= (isRunning ? 2.25 : 1.65)) {
        stepAccum = 0;
        audio.playFootstep(isRunning, stDef.quietMult);
      }
    }
  } else {
    stepAccum = 0;
  }

  // Jump physics & stance height smoothing
  if (!grounded) {
    jumpVelY -= GRAVITY * dt;
    jumpY += jumpVelY * dt;
    if (jumpY <= 0) { jumpY = 0; jumpVelY = 0; grounded = true; audio.playLand(); }
  }
  currentEyeHeight += (stDef.eyeH - currentEyeHeight) * Math.min(1, dt * 12);

  recoilPitchKick = Math.max(0, recoilPitchKick - dt * 0.28);
  camShake = Math.max(0, camShake - dt * 2.2);
  const shX = (Math.random() - 0.5) * camShake * 0.14;
  const shY = (Math.random() - 0.5) * camShake * 0.14;

  const targetFov = weapons.aiming ? weapons.def.aimFov : 72;
  if (Math.abs(currentFov - targetFov) > 0.1) {
    currentFov += (targetFov - currentFov) * Math.min(1, dt * 16);
    camera.fov = currentFov; camera.updateProjectionMatrix();
  }

  const bobOffset = grounded && playerSpeed > 0.3 && !weapons.aiming
    ? Math.sin(elapsed * (isRunning ? 12.5 : 7.5)) * (isRunning ? 0.045 : 0.018) : 0;
  playerPos.y = mapData.ground_y + currentEyeHeight + jumpY;
  camera.position.set(playerPos.x, playerPos.y + bobOffset, playerPos.z);
  camera.rotation.set(THREE.MathUtils.clamp(pitch + recoilPitchKick + shY, -1.32, 1.32), yaw + shX, 0, 'YXZ');

  // Continuous hold-to-fire from left/right fire buttons (stops immediately when released or mag hits 0)
  if (activeFirePointers.size > 0 && weapons) {
    const st = weapons.ammoState;
    if (!weapons.def.noAmmo && st.ammo === 0) {
      activeFirePointers.clear();
      for (const fb of fireBtns) fb.classList.remove('firing');
    } else {
      fireWeapon();
    }
  }

  // Stream Dublin tiles ahead of player velocity!
  if (streaming) streaming.update(dt, playerPos, playerVel, RUN_SPEED * 1.4, camera.position.y, renderer);
  if (treeMgr) treeMgr.update(dt, playerPos, camera.position.y, false);
  if (cityDetails) cityDetails.update(dt, playerPos, camera.position.y, false);

  // Pickups (Health Syringes & Ammo Boxes)
  if (pickups) {
    const canHealth = playerHp < 100 || playerArmor < 100;
    const canAmmo = weapons.needsAnyAmmo;
    pickups.update(dt, elapsed, playerPos, canHealth, canAmmo, (it) => {
      if (it.type === 'health') {
        playerHp = Math.min(100, playerHp + 40);
        playerArmor = Math.min(100, playerArmor + 20);
        syringesUsed += 1;
        healFlashAlpha = 0.58;
        audio.playHeal();
        showPickupToast('+40 HP & +20 AR SYRINGE', 'health');
      } else {
        weapons.addAmmo(30, 12, 5);
        ammoBoxesUsed += 1;
        audio.playAmmoPickup();
        showPickupToast('+AMMO RESUPPLY (M4/DEAGLE/AWP)', 'ammo');
      }
      updateHUD();
    });
  }

  // Check Spire Victory!
  const spire = mapData.spire_goal;
  if (Math.hypot(playerPos.x - spire.pos[0], playerPos.z - spire.pos[2]) <= spire.radius) {
    endMission(true, 'REACHED THE SPIRE!');
    return;
  }

  weapons.update(dt, playerSpeed, isRunning, audio, () => executeShot());
  botMgr.update(dt, playerPos, playerSpeed, isRunning, handleBotShot);

  if (hitmarkerTimer > 0) { hitmarkerTimer -= dt; if (hitmarkerTimer <= 0) hitmarker.style.opacity = '0'; }
  damageFlashAlpha = Math.max(0, damageFlashAlpha - dt * 2.2);
  damageFlash.style.opacity = String(damageFlashAlpha);
  healFlashAlpha = Math.max(0, healFlashAlpha - dt * 1.8);
  healFlash.style.opacity = String(healFlashAlpha);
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
    waterNormalTex.offset.x += dt * 0.015;
    if (streaming) streaming.update(dt, camera.position, playerVel, 12.0, camera.position.y, renderer);
    renderer.clear(); renderer.render(scene, camera);
    return;
  }

  if (state === 'playing' && mapData) {
    updatePlaying(dt);
    renderer.clear(); renderer.render(scene, camera);
    if (weapons) weapons.renderOverlay(renderer);
    return;
  }

  renderer.clear(); renderer.render(scene, camera);
  if (weapons && state === 'ended') weapons.renderOverlay(renderer);
}

init();
animate();
