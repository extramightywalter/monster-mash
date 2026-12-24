const canvas = document.getElementById('arena');
  const wrap = document.getElementById('arenaWrap');
  const ctx = canvas.getContext('2d');
  const startBtn = document.getElementById('startBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const clearBtn = document.getElementById('clearBtn');
  const phaseStatus = document.getElementById('phaseStatus');
  const emptyState = document.getElementById('emptyState');
  const announcement = document.getElementById('announcement');
  const toast = document.getElementById('toast');
  const monsterArt = new Image();
  const grenadeArt = new Image();
  const clubArt = new Image();
  const nukePlantArt = new Image();
  monsterArt.src = 'imageas/monster.png';
  grenadeArt.src = 'imageas/grenade.png';
  clubArt.src = 'imageas/club.png';
  nukePlantArt.src = 'imageas/nuke plant.png';

  const state = {
    phase: 'build',
    paused: false,
    place: 'monster',
    team: 1,
    objects: [],
    particles: [],
    effects: [],
    shake: 0,
    time: 0,
    last: 0,
    dragging: null,
    id: 0,
    width: 0,
    height: 0,
    ground: 0,
    winner: null,
    battleLayout: null
  };

  const colors = { 1: '#8e5bff', 2: '#ff8057' };
  const GRID_SIZE = 34;
  const rand = (min, max) => Math.random() * (max - min) + min;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  function isGridStructure(object) {
    return ['brick', 'spikes', 'ladder', 'nuke-plant'].includes(object.type);
  }

  function snapStructurePosition(structure, x, y) {
    const minX = Math.ceil(2 / GRID_SIZE) * GRID_SIZE;
    const maxX = Math.floor((state.width - structure.w - 2) / GRID_SIZE) * GRID_SIZE;
    structure.x = clamp(Math.round(x / GRID_SIZE) * GRID_SIZE, minX, maxX);

    const maxRow = Math.max(0, Math.floor((state.ground - structure.h - 30) / GRID_SIZE));
    const row = clamp(Math.round((state.ground - y - structure.h) / GRID_SIZE), 0, maxRow);
    structure.y = state.ground - structure.h - row * GRID_SIZE;
  }

  function resize() {
    const rect = wrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = rect.width;
    state.height = rect.height;
    state.ground = rect.height - 58;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    state.objects.forEach(o => {
      if (isGridStructure(o)) {
        snapStructurePosition(o, o.x, o.y);
      } else {
        o.x = clamp(o.x, 25, state.width - 25);
        o.y = Math.min(o.y, state.ground - o.h);
      }
    });
  }

  function createMonster(x, y, team) {
    return {
      id: ++state.id, type: 'monster', team, x, y,
      w: 45, h: 61, vx: rand(-15, 15), vy: 0, angle: 0,
      health: 100, maxHealth: 100, grounded: false, alive: true,
      action: 'fall', actionTime: 0, cooldown: rand(.3, .9),
      think: rand(.1, .6), target: null, holding: false,
      stun: 0, walk: rand(0, 6), hit: 0
    };
  }

  function createGrenade(x, y) {
    return {
      id: ++state.id, type: 'grenade', x, y, w: 22, h: 22,
      vx: rand(-10, 10), vy: 0, angle: rand(-.2, .2), av: rand(-2, 2),
      timer: 0, armed: false, owner: null, heldBy: null, alive: true
    };
  }

  function createClub(x, y) {
    return {
      id: ++state.id, type: 'club', x, y, w: 30, h: 38,
      vx: rand(-8, 8), vy: 0, angle: rand(-.15, .15), av: 0,
      heldBy: null, alive: true
    };
  }

  function createNukePlant(x, y) {
    return {
      id: ++state.id, type: 'nuke-plant', x, y, w: GRID_SIZE * 5, h: GRID_SIZE * 3,
      vx: 0, vy: 0, angle: 0, av: 0, alive: true, fixed: true
    };
  }

  function createBrick(x, y) {
    return {
      id: ++state.id, type: 'brick', x, y, w: GRID_SIZE * 2, h: GRID_SIZE,
      vx: 0, vy: 0, alive: true, fixed: true
    };
  }

  function createSpikes(x, y) {
    return {
      id: ++state.id, type: 'spikes', x, y, w: GRID_SIZE * 2, h: GRID_SIZE,
      vx: 0, vy: 0, alive: true, fixed: true
    };
  }

  function createLadder(x, y) {
    return {
      id: ++state.id, type: 'ladder', x, y, w: GRID_SIZE, h: GRID_SIZE * 3,
      vx: 0, vy: 0, alive: true, fixed: true
    };
  }

  function addObject(type, x, y) {
    let o;
    if (type === 'monster') o = createMonster(x, y - 30, state.team);
    else if (type === 'grenade') o = createGrenade(x - 11, y - 11);
    else if (type === 'club') o = createClub(x - 15, y - 19);
    else if (type === 'nuke-plant') o = createNukePlant(x - GRID_SIZE * 2.5, y - GRID_SIZE * 1.5);
    else if (type === 'brick') o = createBrick(x - 34, y - 17);
    else if (type === 'spikes') o = createSpikes(x - 34, y - 17);
    else o = createLadder(x - 17, y - 51);
    if (isGridStructure(o)) {
      snapStructurePosition(o, o.x, o.y);
    } else {
      o.x = clamp(o.x, 2, state.width - o.w - 2);
      o.y = clamp(o.y, 30, state.ground - o.h);
    }
    state.objects.push(o);
    updateUI();
    const color = type === 'monster' ? colors[state.team] : type === 'grenade' ? '#6f8b37' : type === 'club' ? '#8b5a34' : type === 'nuke-plant' ? '#43c7ff' : type === 'spikes' ? '#cc5547' : '#8b5a34';
    burst(x, y, color, 7);
  }

  function updateUI() {
    const monsters = state.objects.filter(o => o.type === 'monster' && o.alive);
    document.getElementById('team1Count').textContent = monsters.filter(o => o.team === 1).length;
    document.getElementById('team2Count').textContent = monsters.filter(o => o.team === 2).length;
    document.getElementById('grenadeCount').textContent = state.objects.filter(o => o.type === 'grenade' && o.alive).length;
    document.getElementById('clubCount').textContent = state.objects.filter(o => o.type === 'club' && o.alive).length;
    document.getElementById('nukePlantCount').textContent = state.objects.filter(o => o.type === 'nuke-plant' && o.alive).length;
    emptyState.classList.toggle('hidden', state.objects.length > 0);
    const started = state.phase === 'battle';
    pauseBtn.disabled = !started;
    pauseBtn.textContent = state.paused ? '▶' : 'Ⅱ';
    startBtn.disabled = state.phase === 'build' && !monsters.length;
    startBtn.innerHTML = started ? `<span>End battle</span><b>■</b>` : `<span>Start battle</span><b>→</b>`;
    startBtn.dataset.action = started ? 'reset' : 'start';
    clearBtn.disabled = !state.objects.length;
    wrap.classList.toggle('playing', started);
    phaseStatus.textContent = started ? (state.paused ? 'Battle paused' : 'Battle live') : 'Build mode';
    document.getElementById('statusLight').style.background = started ? (state.paused ? '#aaa' : '#ff8057') : '#d8ee35';
    document.getElementById('arenaMode').textContent = started ? (state.paused ? 'Paused arena' : 'Live arena') : 'Placement arena';
  }

  function showAnnouncement(text) {
    announcement.textContent = text;
    announcement.classList.remove('show');
    void announcement.offsetWidth;
    announcement.classList.add('show');
  }

  function showToast(text) {
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 1600);
  }

  function battleStart() {
    const monsters = state.objects.filter(o => o.type === 'monster');
    const teams = new Set(monsters.map(o => o.team));
    if (teams.size < 2) {
      showToast('Add at least one monster from each team');
      return;
    }
    state.battleLayout = state.objects.map(o => ({
      ...o,
      target: null,
      holding: false,
      heldBy: null
    }));
    state.phase = 'battle';
    state.paused = false;
    state.winner = null;
    state.objects.forEach(o => {
      o.vy = o.fixed ? 0 : rand(-280, -180);
      o.vx = o.fixed || o.type === 'nuke-plant' ? 0 : rand(-65, 65);
      if (o.type === 'monster') {
        o.health = 100;
        o.action = 'fall';
        o.alive = true;
        o.cooldown = rand(.1, .7);
        o.spikeCooldown = 0;
      }
    });
    showAnnouncement('Fight!');
    updateUI();
  }

  function resetBattle() {
    state.phase = 'build';
    state.paused = false;
    state.dragging = null;
    state.particles = [];
    state.effects = [];
    state.shake = 0;
    state.winner = null;
    const savedObjects = new Map((state.battleLayout || []).map(o => [o.id, o]));
    state.objects.forEach(o => {
      const saved = savedObjects.get(o.id);
      if (saved) {
        Object.assign(o, saved);
        o.target = null;
        o.holding = false;
        o.heldBy = null;
      }
      o.alive = true;
      o.vx = 0;
      o.vy = 0;
      if (o.type === 'monster') {
        o.health = 100;
        o.action = 'idle';
        o.actionTime = 0;
        o.grounded = false;
        o.holding = false;
        o.target = null;
        o.stun = 0;
        o.hit = 0;
      } else {
        o.armed = false;
        o.timer = 0;
        o.owner = null;
        o.heldBy = null;
        o.av = 0;
      }
    });
    updateUI();
  }

  function clearArena() {
    state.objects = [];
    state.particles = [];
    state.effects = [];
    state.phase = 'build';
    state.paused = false;
    state.dragging = null;
    state.battleLayout = null;
    state.shake = 0;
    state.winner = null;
    updateUI();
    showToast('Arena cleared');
  }

  function nearest(o, list) {
    let best = null;
    let distance = Infinity;
    for (const candidate of list) {
      if (!candidate.alive || candidate.heldBy) continue;
      const d = Math.abs(candidate.x - o.x);
      if (d < distance) { distance = d; best = candidate; }
    }
    return best;
  }

  function burst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      state.particles.push({
        x, y, vx: rand(-190, 190), vy: rand(-250, 80),
        life: rand(.25, .65), max: .65, color, size: rand(3, 7), square: true
      });
    }
  }

export {
  GRID_SIZE,
  addObject,
  announcement,
  battleStart,
  burst,
  canvas,
  clearArena,
  clearBtn,
  clamp,
  clubArt,
  colors,
  ctx,
  emptyState,
  grenadeArt,
  isGridStructure,
  monsterArt,
  nearest,
  nukePlantArt,
  pauseBtn,
  phaseStatus,
  rand,
  resetBattle,
  resize,
  showAnnouncement,
  showToast,
  snapStructurePosition,
  startBtn,
  state,
  toast,
  updateUI,
  wrap
};

