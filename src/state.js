const canvas = document.getElementById('arena');
  const wrap = document.getElementById('arenaWrap');
  const ctx = canvas.getContext('2d');
  const startBtn = document.getElementById('startBtn');
  const autoBtn = document.getElementById('autoBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const clearBtn = document.getElementById('clearBtn');
  const phaseStatus = document.getElementById('phaseStatus');
  const emptyState = document.getElementById('emptyState');
  const announcement = document.getElementById('announcement');
  const toast = document.getElementById('toast');
  const monsterArt = new Image();
  const grenadeArt = new Image();
  const clubArt = new Image();
  const swordArt = new Image();
  const gunArt = new Image();
  const nukePlantArt = new Image();
  monsterArt.src = 'imageas/monster.png';
  grenadeArt.src = 'imageas/grenade.png';
  clubArt.src = 'imageas/club.png';
  swordArt.src = 'imageas/sword.png';
  gunArt.src = 'imageas/gun.png';
  nukePlantArt.src = 'imageas/nuke plant.png';

  const state = {
    phase: 'build',
    paused: false,
    autoPlay: false,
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
    camera: { x: 0, y: 0, zoom: 1 },
    winner: null,
    battleLayout: null,
    battleId: 0,
    battleTime: 0,
    autoOvertime: false,
    lastAutoScenario: null,
    autoRule: null,
    lastAutoRule: null,
    autoEventAt: Infinity,
    arena: null
  };

  const colors = { 1: '#8e5bff', 2: '#ff8057' };
  const GRID_SIZE = 34;
  const rand = (min, max) => Math.random() * (max - min) + min;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  function isGridStructure(object) {
    return ['brick', 'spikes', 'spring', 'ladder', 'nuke-plant'].includes(object.type);
  }

  function snapStructurePosition(structure, x, y) {
    const originalX = structure.x;
    const originalY = structure.y;
    const minX = Math.ceil(2 / GRID_SIZE) * GRID_SIZE;
    const maxX = Math.floor((state.width - structure.w - 2) / GRID_SIZE) * GRID_SIZE;
    const maxRow = Math.max(0, Math.floor((state.ground - structure.h - 30) / GRID_SIZE));
    const preferredX = clamp(Math.round(x / GRID_SIZE) * GRID_SIZE, minX, maxX);
    const preferredRow = clamp(Math.round((state.ground - y - structure.h) / GRID_SIZE), 0, maxRow);
    const incompatibleType = structure.type === 'spring' ? 'brick'
      : structure.type === 'brick' ? 'spring'
        : null;

    const blockers = incompatibleType
      ? state.objects.filter(object =>
        object !== structure && object.alive && object.type === incompatibleType
      )
      : [];
    const overlaps = (candidateX, candidateY) => blockers.some(object =>
      candidateX < object.x + object.w &&
      candidateX + structure.w > object.x &&
      candidateY < object.y + object.h &&
      candidateY + structure.h > object.y
    );

    structure.x = preferredX;
    structure.y = state.ground - structure.h - preferredRow * GRID_SIZE;
    if (!overlaps(structure.x, structure.y)) return true;

    const candidates = [];
    for (let row = 0; row <= maxRow; row++) {
      for (let candidateX = minX; candidateX <= maxX; candidateX += GRID_SIZE) {
        const candidateY = state.ground - structure.h - row * GRID_SIZE;
        if (overlaps(candidateX, candidateY)) continue;
        candidates.push({
          x: candidateX,
          y: candidateY,
          distance: Math.abs(candidateX - preferredX) + Math.abs(row - preferredRow) * GRID_SIZE
        });
      }
    }

    candidates.sort((a, b) => a.distance - b.distance);
    if (!candidates.length) {
      structure.x = originalX;
      structure.y = originalY;
      return false;
    }
    structure.x = candidates[0].x;
    structure.y = candidates[0].y;
    return true;
  }

  function moveMonstersOutOfBricks() {
    const bricks = state.objects.filter(object => object.type === 'brick' && object.alive);
    const monsters = state.objects.filter(object => object.type === 'monster' && object.alive);
    const overlaps = (object, brick) =>
      object.x < brick.x + brick.w &&
      object.x + object.w > brick.x &&
      object.y < brick.y + brick.h &&
      object.y + object.h > brick.y;

    for (const monster of monsters) {
      for (let pass = 0; pass < bricks.length * 2 + 1; pass++) {
        const blockingBricks = bricks.filter(brick => overlaps(monster, brick));
        if (!blockingBricks.length) break;

        const candidates = blockingBricks.flatMap(brick => [
          { x: brick.x - monster.w, y: monster.y },
          { x: brick.x + brick.w, y: monster.y },
          { x: monster.x, y: brick.y - monster.h },
          { x: monster.x, y: brick.y + brick.h }
        ]).map(candidate => ({
          x: clamp(candidate.x, 2, state.width - monster.w - 2),
          y: clamp(candidate.y, 30, state.ground - monster.h),
          w: monster.w,
          h: monster.h
        })).sort((a, b) =>
          (Math.abs(a.x - monster.x) + Math.abs(a.y - monster.y)) -
          (Math.abs(b.x - monster.x) + Math.abs(b.y - monster.y))
        );

        const next = candidates.find(candidate =>
          blockingBricks.every(brick => !overlaps(candidate, brick))
        ) || candidates[0];
        monster.x = next.x;
        monster.y = next.y;
      }
    }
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
    moveMonstersOutOfBricks();
  }

  function createMonster(x, y, team) {
    return {
      id: ++state.id, type: 'monster', team, x, y,
      w: 45, h: 61, vx: rand(-15, 15), vy: 0, angle: 0,
      health: 100, maxHealth: 100, grounded: false, alive: true,
      action: 'fall', actionTime: 0, cooldown: rand(.3, .9),
      think: rand(.1, .6), target: null, holding: false,
      stun: 0, walk: rand(0, 6), hit: 0, climbing: false,
      springCooldown: 0,
      routeLadderId: null, pendingWallCrossing: null,
      crossingWall: null, ladderExit: null
    };
  }

  function createGrenade(x, y) {
    return {
      id: ++state.id, type: 'grenade', x, y, w: 22, h: 22,
      vx: rand(-10, 10), vy: 0, angle: rand(-.2, .2), av: rand(-2, 2),
      timer: 0, armed: false, owner: null, heldBy: null, alive: true,
      springCooldown: 0
    };
  }

  function createClub(x, y) {
    return {
      id: ++state.id, type: 'club', x, y, w: 30, h: 38,
      vx: rand(-8, 8), vy: 0, angle: rand(-.15, .15), av: 0,
      heldBy: null, alive: true, springCooldown: 0
    };
  }

  function createSword(x, y) {
    return {
      id: ++state.id, type: 'sword', x, y, w: 30, h: 44,
      vx: rand(-8, 8), vy: 0, angle: rand(-.15, .15), av: 0,
      heldBy: null, alive: true, springCooldown: 0
    };
  }

  function createGun(x, y) {
    return {
      id: ++state.id, type: 'gun', x, y, w: 46, h: 22,
      vx: rand(-8, 8), vy: 0, angle: rand(-.1, .1), av: 0,
      heldBy: null, alive: true, springCooldown: 0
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

  function createSpring(x, y) {
    return {
      id: ++state.id, type: 'spring', x, y, w: GRID_SIZE * 2, h: GRID_SIZE,
      vx: 0, vy: 0, alive: true, fixed: true, compression: 0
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
    else if (type === 'sword') o = createSword(x - 15, y - 22);
    else if (type === 'gun') o = createGun(x - 23, y - 11);
    else if (type === 'nuke-plant') o = createNukePlant(x - GRID_SIZE * 2.5, y - GRID_SIZE * 1.5);
    else if (type === 'brick') o = createBrick(x - 34, y - 17);
    else if (type === 'spikes') o = createSpikes(x - 34, y - 17);
    else if (type === 'spring') o = createSpring(x - 34, y - 17);
    else o = createLadder(x - 17, y - 51);
    if (isGridStructure(o)) {
      if (!snapStructurePosition(o, o.x, o.y)) {
        showToast('No open space for that structure');
        return null;
      }
    } else {
      o.x = clamp(o.x, 2, state.width - o.w - 2);
      o.y = clamp(o.y, 30, state.ground - o.h);
    }
    state.objects.push(o);
    moveMonstersOutOfBricks();
    updateUI();
    const color = type === 'monster' ? colors[state.team] : type === 'grenade' ? '#6f8b37' : type === 'club' ? '#8b5a34' : type === 'sword' ? '#8da0ad' : type === 'gun' ? '#5d625d' : type === 'nuke-plant' ? '#43c7ff' : type === 'spikes' ? '#cc5547' : type === 'spring' ? '#d8ee35' : '#8b5a34';
    burst(x, y, color, 7);
  }

  function updateUI() {
    const monsters = state.objects.filter(o => o.type === 'monster' && o.alive);
    document.getElementById('team1Count').textContent = monsters.filter(o => o.team === 1).length;
    document.getElementById('team2Count').textContent = monsters.filter(o => o.team === 2).length;
    document.getElementById('grenadeCount').textContent = state.objects.filter(o => o.type === 'grenade' && o.alive).length;
    document.getElementById('clubCount').textContent = state.objects.filter(o => o.type === 'club' && o.alive).length;
    document.getElementById('swordCount').textContent = state.objects.filter(o => o.type === 'sword' && o.alive).length;
    document.getElementById('gunCount').textContent = state.objects.filter(o => o.type === 'gun' && o.alive).length;
    document.getElementById('nukePlantCount').textContent = state.objects.filter(o => o.type === 'nuke-plant' && o.alive).length;
    emptyState.classList.toggle('hidden', state.objects.length > 0);
    const started = state.phase === 'battle';
    pauseBtn.disabled = !started;
    pauseBtn.textContent = state.paused ? '▶' : 'Ⅱ';
    startBtn.disabled = state.phase === 'build' && !monsters.length;
    startBtn.innerHTML = started ? `<span>End battle</span><b>■</b>` : `<span>Start battle</span><b>→</b>`;
    startBtn.dataset.action = started ? 'reset' : 'start';
    autoBtn.classList.toggle('running', state.autoPlay);
    autoBtn.innerHTML = state.autoPlay
      ? `<span class="auto-icon" aria-hidden="true">■</span><span>Stop auto</span>`
      : `<span class="auto-icon" aria-hidden="true">✦</span><span>Auto play</span>`;
    autoBtn.setAttribute('aria-pressed', String(state.autoPlay));
    autoBtn.setAttribute('aria-label', state.autoPlay ? 'Stop auto play loop' : 'Start auto play loop');
    autoBtn.title = state.autoPlay ? 'Stop auto play loop (A)' : 'Random matchup loop (A)';
    clearBtn.disabled = !state.objects.length;
    wrap.classList.toggle('playing', started);
    phaseStatus.textContent = started ? (state.paused ? 'Battle paused' : 'Battle live') : 'Build mode';
    document.getElementById('statusLight').style.background = started ? (state.paused ? '#aaa' : '#ff8057') : '#d8ee35';
    const ruleLabels = {
      'moon-gravity': 'Moon gravity',
      'double-damage': 'Heavy hitters',
      regeneration: 'Regeneration',
      earthquake: 'Earthquake',
      'spring-party': 'Spring party'
    };
    const ruleLabel = ruleLabels[state.autoRule];
    document.getElementById('arenaMode').textContent = started
      ? (state.paused ? 'Paused arena' : ruleLabel ? `${ruleLabel} arena` : 'Live arena')
      : 'Placement arena';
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
    moveMonstersOutOfBricks();
    state.battleLayout = state.objects.map(o => ({
      ...o,
      target: null,
      holding: false,
      heldBy: null
    }));
    state.phase = 'battle';
    state.paused = false;
    state.winner = null;
    state.battleId++;
    state.battleTime = 0;
    state.autoOvertime = false;
    state.objects.forEach(o => {
      o.vy = o.fixed ? 0 : rand(-280, -180);
      o.vx = o.fixed || o.type === 'nuke-plant' ? 0 : rand(-65, 65);
      if (o.type === 'monster') {
        o.health = o.maxHealth;
        o.action = 'fall';
        o.alive = true;
        o.cooldown = rand(.1, .7);
        o.think = 0;
        o.spikeCooldown = 0;
        o.springCooldown = 0;
        o.target = null;
        o.climbing = false;
        o.routeLadderId = null;
        o.pendingWallCrossing = null;
        o.crossingWall = null;
        o.ladderExit = null;
      } else if (o.type === 'spring') {
        o.compression = 0;
      }
    });
    showAnnouncement('Fight!');
    updateUI();
  }

  function resetBattle() {
    state.phase = 'build';
    state.paused = false;
    state.autoPlay = false;
    state.dragging = null;
    state.particles = [];
    state.effects = [];
    state.shake = 0;
    state.camera.x = 0;
    state.camera.y = 0;
    state.camera.zoom = 1;
    state.winner = null;
    state.autoOvertime = false;
    state.autoRule = null;
    state.autoEventAt = Infinity;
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
        o.health = o.maxHealth;
        o.action = 'idle';
        o.actionTime = 0;
        o.grounded = false;
        o.holding = false;
        o.target = null;
        o.stun = 0;
        o.hit = 0;
        o.springCooldown = 0;
        o.climbing = false;
        o.routeLadderId = null;
        o.pendingWallCrossing = null;
        o.crossingWall = null;
        o.ladderExit = null;
      } else if (o.type === 'spring') {
        o.compression = 0;
      } else {
        o.armed = false;
        o.timer = 0;
        o.owner = null;
        o.heldBy = null;
        o.av = 0;
        o.springCooldown = 0;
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
    state.autoPlay = false;
    state.dragging = null;
    state.battleLayout = null;
    state.shake = 0;
    state.camera.x = 0;
    state.camera.y = 0;
    state.camera.zoom = 1;
    state.winner = null;
    state.autoOvertime = false;
    state.autoRule = null;
    state.autoEventAt = Infinity;
    state.arena = null;
    updateUI();
    showToast('Arena cleared');
  }

  function generateRandomBattle() {
    const selectedTeam = state.team;
    const keepAutoPlay = state.autoPlay;
    clearArena();
    state.autoPlay = keepAutoPlay;
    const autoRules = [
      { id: 'moon-gravity', label: 'Moon gravity' },
      { id: 'double-damage', label: 'Heavy hitters' },
      { id: 'regeneration', label: 'Regeneration' },
      { id: 'earthquake', label: 'Earthquake zone' },
      { id: 'spring-party', label: 'Spring party' }
    ];
    const availableRules = autoRules.filter(rule => rule.id !== state.lastAutoRule);
    const autoRule = availableRules[Math.floor(Math.random() * availableRules.length)];
    state.lastAutoRule = autoRule.id;
    state.autoRule = autoRule.id;
    state.autoEventAt = autoRule.id === 'earthquake' ? 4 : Infinity;

    const scenarios = [
      {
        name: 'One blade, many fists',
        teams: [
          [{ weapon: 'sword', health: 135 }],
          [{ health: 80 }, { health: 80 }, { health: 80 }]
        ]
      },
      {
        name: 'Club vs the pack',
        teams: [
          [{ weapon: 'club', health: 145 }],
          [{ health: 75 }, { health: 75 }, { health: 75 }]
        ]
      },
      {
        name: 'Sharpshooter showdown',
        teams: [
          [{ weapon: 'gun', health: 120 }, { health: 100 }],
          [{ weapon: 'sword', health: 110 }, { health: 100 }]
        ]
      },
      {
        name: 'Armed duo vs crowd',
        teams: [
          [{ weapon: 'sword', health: 120 }, { weapon: 'club', health: 125 }],
          [{ health: 70 }, { health: 70 }, { health: 70 }, { health: 70 }]
        ]
      },
      {
        name: 'Sword squad vs swarm',
        teams: [
          [{ weapon: 'sword', health: 110 }, { weapon: 'sword', health: 110 }],
          [{ health: 65 }, { health: 65 }, { health: 65 }, { health: 65 }, { health: 65 }]
        ]
      },
      {
        name: 'Bruisers vs sprinters',
        teams: [
          [{ weapon: 'club', health: 115 }, { weapon: 'club', health: 115 }],
          [{ health: 85 }, { health: 85 }, { health: 85 }, { health: 85 }]
        ]
      },
      {
        name: 'Three guards, five challengers',
        teams: [
          [{ weapon: 'sword', health: 105 }, { weapon: 'club', health: 105 }, { health: 105 }],
          [{ health: 70 }, { health: 70 }, { health: 70 }, { health: 70 }, { health: 70 }]
        ]
      },
      {
        name: 'Grenadier rush',
        teams: [
          [{ weapon: 'grenade', health: 110 }, { health: 85 }, { health: 85 }],
          [{ weapon: 'grenade', health: 110 }, { health: 85 }, { health: 85 }]
        ]
      },
      {
        name: 'Old west standoff',
        teams: [
          [{ weapon: 'gun', health: 95 }, { health: 105 }],
          [{ weapon: 'gun', health: 95 }, { health: 105 }]
        ]
      },
      {
        name: 'Steel and smoke',
        teams: [
          [{ weapon: 'sword', health: 105 }, { weapon: 'club', health: 105 }],
          [{ weapon: 'gun', health: 95 }, { weapon: 'grenade', health: 115 }]
        ]
      },
      {
        name: 'Armory scramble',
        teams: [
          [{ weapon: 'club', health: 100 }, { weapon: 'gun', health: 85 }],
          [{ weapon: 'sword', health: 100 }, { weapon: 'grenade', health: 85 }]
        ]
      },
      {
        name: 'Royal rumble',
        teams: [
          [{ weapon: 'sword', health: 110 }, { health: 75 }, { health: 75 }, { health: 75 }],
          [{ weapon: 'club', health: 110 }, { health: 75 }, { health: 75 }, { health: 75 }]
        ]
      },
      {
        name: 'Fair melee',
        teams: [
          [{ health: 100 }, { health: 100 }, { health: 100 }],
          [{ health: 100 }, { health: 100 }, { health: 100 }]
        ]
      }
    ];
    const availableScenarios = scenarios.filter(scenario => scenario.name !== state.lastAutoScenario);
    const scenario = availableScenarios[Math.floor(Math.random() * availableScenarios.length)];
    state.lastAutoScenario = scenario.name;

    const heroStartsLeft = Math.random() < 0.5;
    const teamLoadouts = scenario.teams.length === 2 && heroStartsLeft
      ? scenario.teams
      : [...scenario.teams].reverse();
    const teamSlots = [0.08, 0.15, 0.22, 0.29, 0.36];
    const mirroredX = x => state.width * (1 - x);
    const add = (type, x, y, team) => {
      if (team !== undefined) state.team = team;
      addObject(type, x, y);
      return state.objects[state.objects.length - 1];
    };
    const shuffledSlots = teamSlots
      .map(slot => ({ slot, order: Math.random() }))
      .sort((a, b) => a.order - b.order)
      .map(({ slot }) => slot);

    for (let team = 1; team <= 2; team++) {
      const loadouts = teamLoadouts[team - 1];
      for (let i = 0; i < loadouts.length; i++) {
        const slot = shuffledSlots[i];
        const x = team === 1 ? state.width * slot : mirroredX(slot);
        const monster = add('monster', x, state.ground, team);
        const loadout = loadouts[i];
        monster.maxHealth = loadout.health;
        monster.health = loadout.health;

        if (loadout.weapon) {
          const weapon = add(loadout.weapon, x, state.ground - 48, team);
          weapon.heldBy = monster;
          monster.holding = weapon;
        }
      }
    }

    const addBrick = (x, row) => add('brick', x, state.ground - row * GRID_SIZE - 17);
    const structures = [
      {
        name: 'Open field',
        build() {}
      },
      {
        name: 'Low cover',
        build() {
          for (const anchor of [.34, .66]) {
            addBrick(state.width * anchor, 0);
            const wallX = state.width * anchor;
            const towardCenter = anchor < .5 ? 1 : -1;
            add('ladder', wallX - towardCenter * (GRID_SIZE + 16), state.ground);
          }
        }
      },
      {
        name: 'Shallow forts',
        build() {
          for (const anchor of [.32, .68]) {
            const direction = anchor < .5 ? 1 : -1;
            const x = state.width * anchor;
            addBrick(x, 0);
            addBrick(x + direction * GRID_SIZE * 2, 0);
            add('ladder', x - direction * (GRID_SIZE + 16), state.ground);
          }
        }
      },
      {
        name: 'Spike alley',
        build() {
          for (const anchor of [.25, .75]) {
            const direction = anchor < .5 ? 1 : -1;
            const x = state.width * anchor;
            addBrick(x, 0);
            addBrick(x + direction * GRID_SIZE * 2, 0);
            add('ladder', x - direction * (GRID_SIZE + 16), state.ground);
          }
          add('spikes', state.width * .5, state.ground);
        }
      },
      {
        name: 'Spring garden',
        build() {
          for (const center of [.2, .5, .8]) {
            add('spring', state.width * center, state.ground);
          }
          addBrick(state.width * .35, 1);
          addBrick(state.width * .65, 1);
          add('ladder', state.width * .35 - GRID_SIZE * 1.5, state.ground);
          add('ladder', state.width * .65 + GRID_SIZE * 1.5, state.ground);
        }
      },
      {
        name: 'Twin forts',
        build() {
          for (const anchor of [.23, .77]) {
            const x = state.width * anchor;
            for (let row = 0; row < 3; row++) {
              addBrick(x, row);
              addBrick(x + (anchor < .5 ? 1 : -1) * GRID_SIZE * 2, row);
            }
            add('ladder', x + (anchor < .5 ? -1 : 1) * (GRID_SIZE + 16), state.ground);
          }
        }
      },
      {
        name: 'Reactor catwalk',
        build() {
          const pitLeft = Math.floor(state.width * .46 / GRID_SIZE) * GRID_SIZE;
          const pitRight = pitLeft + GRID_SIZE * 2;
          state.arena = { type: 'reactor-catwalk', pitLeft, pitRight };

          for (let brickLeft = 0; brickLeft < state.width; brickLeft += GRID_SIZE * 2) {
            if (brickLeft < pitRight && brickLeft + GRID_SIZE * 2 > pitLeft) continue;
            addBrick(brickLeft + GRID_SIZE, 1);
          }

          const platformY = state.ground - GRID_SIZE * 2;
          for (const monster of state.objects.filter(object => object.type === 'monster')) {
            monster.y = platformY - monster.h;
            monster.grounded = true;
          }

          const spikes = add('spikes', pitLeft + GRID_SIZE, state.ground);
          spikes.y = state.ground + 5;

          const reactorCenters = [
            Math.max(GRID_SIZE * 3, state.width * .1),
            Math.min(state.width - GRID_SIZE * 3, state.width * .9)
          ];
          for (const center of reactorCenters) {
            for (const offset of [-GRID_SIZE, GRID_SIZE]) {
              for (let row = 0; row < 5; row++) {
                addBrick(center + offset, row);
              }
            }
            const plant = add('nuke-plant', center, state.ground);
            plant.y = state.ground - GRID_SIZE * 8;
            plant.activationDelay = 2.5;
          }

          for (const monster of state.objects.filter(object => object.type === 'monster')) {
            const nearestTower = monster.x < state.width / 2 ? reactorCenters[0] : reactorCenters[1];
            if (Math.abs(monster.x - nearestTower) < GRID_SIZE * 4) {
              monster.x = nearestTower + (monster.x < nearestTower ? -1 : 1) * GRID_SIZE * 4;
            }
          }
          add('ladder', pitLeft - GRID_SIZE * 2, state.ground);
          add('ladder', pitRight + GRID_SIZE * 2, state.ground);
        }
      }
    ];
    const layout = structures[Math.floor(Math.random() * structures.length)];
    layout.build();

    const ladderClearance = 18;
    const monsters = state.objects.filter(object => object.type === 'monster');
    const ladders = state.objects.filter(object => object.type === 'ladder');
    for (const monster of monsters) {
      for (const ladder of ladders) {
        if (
          monster.x + monster.w <= ladder.x - ladderClearance ||
          monster.x >= ladder.x + ladder.w + ladderClearance
        ) {
          continue;
        }

        const leftX = ladder.x - ladderClearance - monster.w;
        const rightX = ladder.x + ladder.w + ladderClearance;
        const nextX = Math.abs(monster.x - leftX) <= Math.abs(monster.x - rightX)
          ? leftX
          : rightX;
        monster.x = clamp(nextX, 2, state.width - monster.w - 2);
      }
    }

    const isReactorCatwalk = layout.name === 'Reactor catwalk';
    const hasBuiltInHazard = ['Spike alley', 'Spring garden'].includes(layout.name);
    const hazardRoll = Math.random();
    const hasNukePlant = isReactorCatwalk || hazardRoll < .15;
    if (!isReactorCatwalk && hasNukePlant) {
      const nukePlant = add('nuke-plant', state.width * .5, state.ground);
      nukePlant.activationDelay = 1.2;
    } else if (!isReactorCatwalk && !hasBuiltInHazard && hazardRoll < .4) {
      add('spikes', state.width * .5, state.ground);
    } else if (!isReactorCatwalk && !hasBuiltInHazard && hazardRoll < .65) {
      add('spring', state.width * .5, state.ground);
      add('spring', state.width * .35, state.ground);
      add('spring', state.width * .65, state.ground);
    }

    const grenadeRoll = Math.random();
    const grenadeCount = grenadeRoll < .55 ? 0
      : grenadeRoll < .85 ? Math.floor(rand(1, 4))
        : grenadeRoll < .97 ? Math.floor(rand(4, 8))
          : Math.floor(rand(9, 15));
    const grenadePositions = Array.from({ length: grenadeCount }, (_, index) => (
      state.width * (.12 + ((index + Math.random()) / grenadeCount) * .76)
    ));
    for (const x of grenadePositions) {
      add('grenade', x, state.ground);
    }

    if (state.autoRule === 'spring-party') {
      for (const center of [.2, .5, .8]) {
        add('spring', state.width * center, state.ground);
      }
    } else if (state.autoRule === 'double-damage') {
      for (const monster of state.objects.filter(object => object.type === 'monster' && !object.holding)) {
        const weaponType = ['club', 'sword', 'gun'][Math.floor(Math.random() * 3)];
        const weapon = add(weaponType, monster.x + monster.w / 2, state.ground - 44);
        weapon.heldBy = monster;
        monster.holding = weapon;
      }
    }

    state.team = selectedTeam;
    const matchup = teamLoadouts.map(team => team.length).join(' vs ');
    const grenadeSummary = grenadeCount >= 9 ? ` · ${grenadeCount} grenades!`
      : grenadeCount ? ` · ${grenadeCount} grenade${grenadeCount === 1 ? '' : 's'}` : '';
    const nukeSummary = hasNukePlant ? ` · ${isReactorCatwalk ? 'Twin reactors!' : 'Nuke plant!'}` : '';
    showToast(`${autoRule.label} · ${scenario.name} · ${matchup} · ${layout.name}${grenadeSummary}${nukeSummary}`);
    battleStart();
  }

  function toggleAutoPlay() {
    if (state.autoPlay) {
      state.autoPlay = false;
      updateUI();
      showToast('Auto play stopped');
      return;
    }
    state.autoPlay = true;
    generateRandomBattle();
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
  autoBtn,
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
  generateRandomBattle,
  grenadeArt,
  gunArt,
  isGridStructure,
  monsterArt,
  moveMonstersOutOfBricks,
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
  swordArt,
  toast,
  toggleAutoPlay,
  updateUI,
  wrap
};

