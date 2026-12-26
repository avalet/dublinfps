// Option 3 — NIGHT OPS HELMET: 2.5D Parallax Loader + Live-3D Diegetic NVG Menu
const SLIDES = [
  {
    bg: './assets/menu/bg_spire_rain.jpg',
    caption: "SECTOR 01 // O'CONNELL STREET & THE SPIRE",
    sub: 'HEAVY RAIN • EXTRACTION ZONE ACTIVE',
    kb: 'nvg-kb-zl',
  },
  {
    bg: './assets/menu/bg_beckett_fog.jpg',
    caption: 'SECTOR 02 // SAMUEL BECKETT BRIDGE',
    sub: 'RIVER LIFFEY CROSSING • 14 DUBLIN DISTRICTS',
    kb: 'nvg-kb-pr',
  },
  {
    bg: './assets/menu/bg_grand_canal_night.jpg',
    caption: 'SECTOR 03 // GRAND CANAL DOCK & BARROW ST',
    sub: 'INSERTION POINT • GOOGLE HQ PERIMETER',
    kb: 'nvg-kb-zr',
  },
];

export const OPERATORS = [
  { id: 'assault', name: 'ASSAULT', weapon: 'm4a4', role: 'M4A4 CARBINE • MED SYRINGE', img: './assets/menu/op_assault.png' },
  { id: 'recon', name: 'RECON', weapon: 'awp', role: 'AWP SNIPER • THERMAL OPTIC', img: './assets/menu/op_recon.png' },
  { id: 'engineer', name: 'ENGINEER', weapon: 'ak47', role: 'AK-47 BREACHER • AMMO PACK', img: './assets/menu/op_engineer.png' },
];

const TIME_LABELS = ['NIGHT OPS', 'MISTY DAWN', 'GOLDEN DUSK', 'OVERCAST'];

class NvgAudio {
  constructor() {
    this.ctx = null;
    this.musicOn = false;
    this.drone = null;
  }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  tick(freq = 640, dur = 0.032, vol = 0.05) {
    this.ensure();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }
  confirm() {
    this.tick(520, 0.05, 0.07);
    setTimeout(() => this.tick(880, 0.09, 0.08), 50);
  }
  toggleMusic() {
    this.ensure();
    this.musicOn = !this.musicOn;
    if (this.musicOn && this.ctx) {
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      o1.type = 'sawtooth';
      o1.frequency.value = 55;
      o2.type = 'sine';
      o2.frequency.value = 82.41;
      flt.type = 'lowpass';
      flt.frequency.value = 185;
      g.gain.value = 0.04;
      o1.connect(flt);
      o2.connect(flt);
      flt.connect(g).connect(this.ctx.destination);
      o1.start();
      o2.start();
      this.drone = { o1, o2 };
    } else if (this.drone) {
      try { this.drone.o1.stop(); this.drone.o2.stop(); } catch (_) {}
      this.drone = null;
    }
    return this.musicOn;
  }
}

export function initNightOpsMenu({ onDeploy, onTimeChange }) {
  const nvgAudio = new NvgAudio();
  const state = {
    focusIdx: 0,
    opIdx: 0,
    sectorIdx: 0,
    timeIdx: 0,
    drawerOpen: false,
    slideIdx: 0,
    sectors: [{ name: 'Google HQ (Barrow St)', dist: '0m • Start', pos: null }],
  };

  const slideImg = document.getElementById('load-slide-img');
  const slideCap = document.getElementById('load-caption');
  const slideSub = document.getElementById('load-sub');
  const slidePips = document.getElementById('load-pips');
  const titleScreen = document.getElementById('title-screen');
  const heroImg = document.getElementById('nvg-hero-img');
  const heroRole = document.getElementById('nvg-hero-role');
  const drawer = document.getElementById('sector-drawer');
  const drawerList = document.getElementById('drawer-list');
  const rows = Array.from(document.querySelectorAll('[data-nvg-row]'));

  function showSlide(idx) {
    state.slideIdx = idx % SLIDES.length;
    const s = SLIDES[state.slideIdx];
    if (slideImg) {
      slideImg.className = 'nvg-slide-img';
      void slideImg.offsetWidth;
      slideImg.src = s.bg;
      slideImg.classList.add(s.kb);
    }
    if (slideCap) slideCap.textContent = s.caption;
    if (slideSub) slideSub.textContent = s.sub;
    if (slidePips) {
      slidePips.innerHTML = SLIDES.map(
        (_, i) => `<span class="nvg-pip ${i === state.slideIdx ? 'active' : ''}"></span>`
      ).join('');
    }
  }
  showSlide(0);
  const slideTimer = setInterval(() => {
    const ls = document.getElementById('loading-screen');
    if (ls && ls.classList.contains('hidden')) {
      clearInterval(slideTimer);
      return;
    }
    showSlide(state.slideIdx + 1);
  }, 2400);

  function renderDrawer() {
    if (!drawerList) return;
    drawerList.innerHTML = state.sectors
      .map(
        (s, i) => `<button class="nvg-drawer-item ${i === state.sectorIdx ? 'selected' : ''}" data-sec="${i}">
          <span>${s.name}</span><span class="nvg-di-dist">${s.dist}</span>
        </button>`
      )
      .join('');
  }

  function updateUI() {
    const op = OPERATORS[state.opIdx];
    const sec = state.sectors[state.sectorIdx] || state.sectors[0];
    if (heroImg && heroImg.dataset.op !== op.id) {
      heroImg.dataset.op = op.id;
      heroImg.classList.remove('nvg-hero-enter');
      void heroImg.offsetWidth;
      heroImg.src = op.img;
      heroImg.classList.add('nvg-hero-enter');
    }
    if (heroRole) heroRole.textContent = op.role;
    const vals = {
      class: op.name,
      sector: sec.name,
      time: TIME_LABELS[state.timeIdx % TIME_LABELS.length],
      audio: nvgAudio.musicOn ? 'SYNTH ON [M]' : 'SYNTH OFF [M]',
    };
    Object.entries(vals).forEach(([k, v]) => {
      const el = document.querySelector(`[data-nvg-val="${k}"]`);
      if (el) el.textContent = v;
    });
    rows.forEach((r, i) => r.classList.toggle('active', i === state.focusIdx));
    if (drawerList) {
      drawerList.querySelectorAll('.nvg-drawer-item').forEach((el, i) => {
        el.classList.toggle('selected', i === state.sectorIdx);
      });
    }
  }

  function setDrawer(open) {
    state.drawerOpen = open;
    if (drawer) drawer.classList.toggle('open', open);
    nvgAudio.tick(open ? 820 : 480);
  }

  function cycleRow(row, dir) {
    const key = row.dataset.key;
    nvgAudio.tick(dir > 0 ? 740 : 560);
    if (key === 'class') state.opIdx = (state.opIdx + dir + OPERATORS.length) % OPERATORS.length;
    else if (key === 'sector') state.sectorIdx = (state.sectorIdx + dir + state.sectors.length) % state.sectors.length;
    else if (key === 'time') {
      state.timeIdx = (state.timeIdx + dir + TIME_LABELS.length) % TIME_LABELS.length;
      if (onTimeChange) onTimeChange(state.timeIdx);
    } else if (key === 'audio') {
      nvgAudio.toggleMusic();
    }
    updateUI();
  }

  function activateRow(row) {
    const key = row.dataset.key;
    if (key === 'deploy') {
      nvgAudio.confirm();
      setDrawer(false);
      const op = OPERATORS[state.opIdx];
      const sec = state.sectors[state.sectorIdx] || state.sectors[0];
      if (onDeploy) onDeploy({ weaponId: op.weapon, spawnPos: sec.pos });
    } else if (key === 'audio') {
      nvgAudio.toggleMusic();
      nvgAudio.tick(680);
      updateUI();
    } else {
      cycleRow(row, 1);
    }
  }

  rows.forEach((row, idx) => {
    row.addEventListener('mouseenter', () => {
      if (state.focusIdx !== idx) {
        state.focusIdx = idx;
        nvgAudio.tick(520, 0.02, 0.03);
        updateUI();
      }
    });
    row.addEventListener('click', (e) => {
      state.focusIdx = idx;
      if (e.target.closest('[data-prev]')) return cycleRow(row, -1);
      if (e.target.closest('[data-next]')) return cycleRow(row, 1);
      if (e.target.closest('[data-list]')) return setDrawer(!state.drawerOpen);
      activateRow(row);
    });
  });

  if (drawerList) {
    drawerList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sec]');
      if (!btn) return;
      state.sectorIdx = Number(btn.dataset.sec);
      nvgAudio.confirm();
      updateUI();
      setDrawer(false);
    });
  }
  document.getElementById('btn-close-drawer')?.addEventListener('click', () => setDrawer(false));

  window.addEventListener('keydown', (e) => {
    if (!titleScreen || titleScreen.classList.contains('hidden')) return;
    if (e.key === 'Escape' && state.drawerOpen) return setDrawer(false);
    if (e.key.toLowerCase() === 'l') return setDrawer(!state.drawerOpen);
    if (e.key.toLowerCase() === 'm') {
      nvgAudio.toggleMusic();
      updateUI();
      return;
    }
    if (state.drawerOpen) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      state.focusIdx = (state.focusIdx + 1) % rows.length;
      nvgAudio.tick(560, 0.02, 0.035);
      updateUI();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      state.focusIdx = (state.focusIdx - 1 + rows.length) % rows.length;
      nvgAudio.tick(520, 0.02, 0.035);
      updateUI();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      activateRow(rows[state.focusIdx]);
    }
  });

  updateUI();

  return {
    setLandmarks(landmarks, ctSpawnPos) {
      const list = [{ name: 'Google HQ (Barrow St)', dist: '0m • Start', pos: null }];
      for (const lm of (landmarks || []).slice(0, 18)) {
        const dx = lm.pos[0] - ctSpawnPos[0];
        const dz = lm.pos[1] - ctSpawnPos[2];
        const d = Math.round(Math.hypot(dx, dz));
        list.push({ name: lm.title, dist: `${d}m`, pos: [lm.pos[0], lm.pos[1]] });
      }
      state.sectors = list;
      renderDrawer();
      updateUI();
    },
    getSelection() {
      const op = OPERATORS[state.opIdx];
      const sec = state.sectors[state.sectorIdx] || state.sectors[0];
      return { weaponId: op.weapon, spawnPos: sec.pos };
    },
  };
}
