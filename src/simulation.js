import {
  burst,
  colors,
  nearest,
  rand,
  clamp,
  showAnnouncement,
  state,
  updateUI
} from './state.js';

  function explode(g) {
    if (!g.alive) return;
    g.alive = false;
    state.shake = 14;
    burst(g.x + 11, g.y + 11, '#ffbf32', 25);
    burst(g.x + 11, g.y + 11, '#25261f', 14);
    for (const m of state.objects.filter(o => o.type === 'monster' && o.alive)) {
      const dx = (m.x + m.w / 2) - (g.x + 11);
      const dy = (m.y + m.h / 2) - (g.y + 11);
      const distance = Math.hypot(dx, dy);
      if (distance < 145) {
        const force = 760 * (1 - distance / 145);
        m.vx += dx / (distance || 1) * force;
        m.vy += dy / (distance || 1) * force - 170;
        m.health -= Math.round(force / 7);
        m.stun = .35;
        m.action = 'hurt';
        m.angle = Math.sign(dx) * rand(.2, .6);
        m.hit = .25;
      }
    }
    updateUI();
  }

  function explodeNukePlant(plant) {
    if (!plant.alive) return;
    plant.alive = false;
    const x = plant.x + plant.w / 2;
    const y = plant.y + plant.h / 2;
    const radius = 840;
    state.shake = 32;
    state.effects.push({ type: 'electric-blast', x, y, radius, life: 1.25, max: 1.25 });
    burst(x, y, '#d9f7ff', 70);
    burst(x, y, '#43c7ff', 100);
    burst(x, y, '#075dff', 55);

    for (const m of state.objects.filter(o => o.type === 'monster' && o.alive)) {
      const dx = (m.x + m.w / 2) - x;
      const dy = (m.y + m.h / 2) - y;
      const distance = Math.hypot(dx, dy);
      if (distance >= radius) continue;
      const strength = 1 - distance / radius;
      const force = 1250 * strength;
      m.vx += dx / (distance || 1) * force;
      m.vy += dy / (distance || 1) * force - 480 * strength;
      m.health -= Math.round(70 + 170 * strength);
      m.stun = 1.1;
      m.action = 'hurt';
      m.angle = Math.sign(dx) * rand(.5, 1.1);
      m.hit = .55;
    }
    showAnnouncement('Nuclear!');
    updateUI();
  }

  function damage(attacker, defender) {
    const direction = Math.sign(defender.x - attacker.x) || 1;
    const clubbed = attacker.holding?.type === 'club';
    defender.health -= clubbed ? rand(18, 28) : rand(8, 16);
    defender.vx = direction * rand(220, 390) * (clubbed ? 2.25 : 1);
    defender.vy = -rand(170, 330) * (clubbed ? 1.85 : 1);
    defender.angle = direction * rand(.2, .65);
    defender.stun = rand(.28, .55);
    defender.action = 'hurt';
    defender.hit = .25;
    attacker.action = 'bite';
    attacker.actionTime = .24;
    attacker.cooldown = rand(.25, .58);
    state.shake = Math.max(state.shake, clubbed ? 8 : 4);
    burst(defender.x + defender.w / 2, defender.y + 26, clubbed ? '#d9ad68' : '#f2e8d5', clubbed ? 13 : 7);
  }

  function throwGrenade(m, g) {
    if (!g || !m.target) return;
    m.holding = false;
    g.heldBy = null;
    g.owner = m.team;
    g.armed = true;
    g.timer = 1.9;
    g.x = m.x + m.w / 2;
    g.y = m.y + 8;
    const dx = m.target.x - m.x;
    g.vx = dx * .85;
    g.vy = -rand(310, 420);
    m.action = 'throw';
    m.actionTime = .32;
    m.cooldown = .7;
    m.holding = false;
  }

  function monsterAI(m, dt) {
    m.stun = Math.max(0, m.stun - dt);
    m.spikeCooldown = Math.max(0, (m.spikeCooldown || 0) - dt);
    m.cooldown = Math.max(0, m.cooldown - dt);
    m.hit = Math.max(0, m.hit - dt);
    m.actionTime = Math.max(0, m.actionTime - dt);
    if (m.stun > 0) {
      m.action = 'hurt';
      return;
    }
    m.think -= dt;
    if (m.think <= 0 || !m.target?.alive) {
      const enemies = state.objects.filter(o => o.type === 'monster' && o.team !== m.team && o.alive);
      m.target = nearest(m, enemies);
      m.think = rand(.3, .65);
    }
    if (!m.target) return;
    const targetCenter = m.target.x + m.target.w / 2;
    let distance = targetCenter - (m.x + m.w / 2);
    m.climbing = false;

    if (!m.holding) {
      const club = nearest(m, state.objects.filter(o => o.type === 'club'));
      if (club && Math.abs(club.x - m.x) < 115 && Math.abs(club.y - m.y) < 90) {
        m.target = club;
        if (Math.abs(club.x - m.x) < 28) {
          club.heldBy = m;
          m.holding = club;
          const enemies = state.objects.filter(o => o.type === 'monster' && o.team !== m.team && o.alive);
          m.target = nearest(m, enemies);
          burst(club.x, club.y, '#d9ad68', 6);
        }
      }
    }

    if (!m.holding) {
      const g = nearest(m, state.objects.filter(o => o.type === 'grenade' && !o.armed));
      if (g && Math.abs(g.x - m.x) < 115 && Math.abs(g.y - m.y) < 90 && Math.abs(distance) > 115) {
        m.target = g;
        if (Math.abs(g.x - m.x) < 28) {
          g.heldBy = m;
          m.holding = g;
          const enemies = state.objects.filter(o => o.type === 'monster' && o.team !== m.team && o.alive);
          m.target = nearest(m, enemies);
          burst(g.x, g.y, '#d8ee35', 4);
        }
      }
    }

    if (!m.target) return;
    distance = (m.target.x + m.target.w / 2) - (m.x + m.w / 2);
    const targetIsAbove = m.target.type === 'monster' && m.target.y + m.target.h < m.y + 8;
    const direction = Math.sign(distance) || 1;
    const brickBlocksPath = m.target.type === 'monster' && state.objects.some(brick => {
      if (brick.type !== 'brick' || !brick.alive) return false;
      const ahead = direction > 0
        ? brick.x + brick.w > m.x && brick.x < m.target.x + m.target.w
        : brick.x < m.x + m.w && brick.x + brick.w > m.target.x;
      return ahead && brick.y < m.y + m.h && brick.y + brick.h > m.y;
    });
    const needsLadder = targetIsAbove || brickBlocksPath;
    const ladder = state.objects
      .filter(l => l.type === 'ladder' && l.alive && l.y < m.y + m.h - 8)
      .sort((a, b) =>
        Math.abs((a.x + a.w / 2) - (m.x + m.w / 2)) -
        Math.abs((b.x + b.w / 2) - (m.x + m.w / 2))
      )[0];
    const onLadder = ladder && m.x + m.w > ladder.x - 4 && m.x < ladder.x + ladder.w + 4 &&
      m.y + m.h > ladder.y && m.y < ladder.y + ladder.h;
    m.climbing = Boolean(needsLadder && onLadder);
    if (needsLadder && ladder && !onLadder) {
      distance = (ladder.x + ladder.w / 2) - (m.x + m.w / 2);
    }
    if (m.holding?.type === 'grenade' && m.target && Math.abs(distance) < 400 && Math.abs(distance) > 80 && m.cooldown <= 0) {
      throwGrenade(m, m.holding);
    }

    if (m.target.type === 'monster' && Math.abs(distance) < 38 && Math.abs(m.target.y - m.y) < 65) {
      m.vx *= .82;
      if (m.cooldown <= 0 && m.grounded) damage(m, m.target);
    } else if (m.target) {
      m.vx += Math.sign(distance) * 620 * dt;
      m.vx = clamp(m.vx, -115, 115);
      if (m.actionTime <= 0) m.action = m.grounded ? 'run' : 'fall';
      m.walk += dt * 12;
    }
  }

  function updateMonster(m, dt) {
    if (!m.alive) return;
    monsterAI(m, dt);
    m.vy += (m.climbing ? 120 : 900) * dt;
    if (m.climbing) {
      m.vy = -145;
      m.vx *= .8;
      m.action = 'run';
    }
    const previousX = m.x;
    const previousY = m.y;
    if (m.grounded && m.stun <= 0) m.vx *= Math.pow(.055, dt);
    m.grounded = false;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    resolveBrickCollision(m, previousX, previousY);
    if (m.y + m.h >= state.ground) {
      m.y = state.ground - m.h;
      m.vy = -m.vy * .22;
      if (Math.abs(m.vy) < 30) m.vy = 0;
      m.grounded = true;
    }
    if (m.x < 10) { m.x = 10; m.vx = Math.abs(m.vx) * .7; }
    if (m.x + m.w > state.width - 10) { m.x = state.width - 10 - m.w; m.vx = -Math.abs(m.vx) * .7; }
    hitSpikes(m);
    if (m.health <= 0) {
      m.alive = false;
      if (m.holding) {
        m.holding.heldBy = null;
        m.holding.x = m.x + m.w / 2 - m.holding.w / 2;
        m.holding.y = state.ground - m.holding.h;
        m.holding.vx = rand(-80, 80);
        m.holding.vy = -120;
      }
      m.holding = false;
      burst(m.x + m.w / 2, m.y + m.h / 2, colors[m.team], 18);
      state.shake = 9;
    }
    m.angle *= Math.pow(.08, dt);
  }

  function updateGrenade(g, dt) {
    if (!g.alive) return;
    if (g.heldBy) {
      g.x = g.heldBy.x + g.heldBy.w / 2 - 5;
      g.y = g.heldBy.y + 8;
      g.angle += dt * 2;
      return;
    }
    g.vy += 830 * dt;
    const previousX = g.x;
    const previousY = g.y;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    resolveBrickCollision(g, previousX, previousY);
    g.angle += g.av * dt;
    if (g.y + g.h > state.ground) {
      g.y = state.ground - g.h;
      g.vy = -Math.abs(g.vy) * .5;
      g.vx *= .84;
      g.av = g.vx * .02;
      if (Math.abs(g.vy) < 28) g.vy = 0;
    }
    if (g.x < 4) { g.x = 4; g.vx = Math.abs(g.vx) * .65; }
    if (g.x + g.w > state.width - 4) { g.x = state.width - g.w - 4; g.vx = -Math.abs(g.vx) * .65; }
    if (g.armed) {
      g.timer -= dt;
      if (g.timer <= 0) explode(g);
    }
  }

  function updateClub(club, dt) {
    if (!club.alive || club.heldBy) return;
    club.vy += 830 * dt;
    const previousX = club.x;
    const previousY = club.y;
    club.x += club.vx * dt;
    club.y += club.vy * dt;
    resolveBrickCollision(club, previousX, previousY);
    club.angle += club.av * dt;
    if (club.y + club.h > state.ground) {
      club.y = state.ground - club.h;
      club.vy = -Math.abs(club.vy) * .25;
      club.vx *= .82;
      club.av = club.vx * .015;
      if (Math.abs(club.vy) < 24) club.vy = 0;
    }
    if (club.x < 4) { club.x = 4; club.vx = Math.abs(club.vx) * .6; }
    if (club.x + club.w > state.width - 4) {
      club.x = state.width - club.w - 4;
      club.vx = -Math.abs(club.vx) * .6;
    }
  }

  function updateNukePlant(plant, dt) {
    if (!plant.alive) return;
    if (!plant.fixed) {
      plant.vx = 0;
      plant.vy += 830 * dt;

      const previousX = plant.x;
      const previousY = plant.y;
      plant.x += plant.vx * dt;
      plant.y += plant.vy * dt;
      resolveBrickCollision(plant, previousX, previousY);
      if (plant.y + plant.h > state.ground) {
        plant.y = state.ground - plant.h;
        plant.vy = 0;
      }
    }
    if (plant.x < 4) plant.x = 4;
    if (plant.x + plant.w > state.width - 4) plant.x = state.width - plant.w - 4;

    const touched = state.objects.some(o => {
      if (o.type !== 'monster' || !o.alive) return false;
      const touchPadding = 45;
      return o.x < plant.x + plant.w + touchPadding &&
        o.x + o.w > plant.x - touchPadding &&
        o.y < plant.y + plant.h + touchPadding &&
        o.y + o.h > plant.y - touchPadding;
    });
    if (touched) explodeNukePlant(plant);
  }

  function overlaps(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function resolveBrickCollision(o, previousX, previousY) {
    for (const brick of state.objects.filter(item => item.type === 'brick' && item.alive)) {
      if (!overlaps(o, brick)) continue;
      if (o.climbing) continue;
      const wasAbove = previousY + o.h <= brick.y + 2;
      const wasBelow = previousY >= brick.y + brick.h - 2;
      const wasLeft = previousX + o.w <= brick.x + 2;
      const wasRight = previousX >= brick.x + brick.w - 2;
      if (wasAbove) {
        o.y = brick.y - o.h;
        if (o.vy > 0) o.vy = 0;
        o.grounded = true;
      } else if (wasBelow) {
        o.y = brick.y + brick.h;
        if (o.vy < 0) o.vy = 0;
      } else if (wasLeft) {
        o.x = brick.x - o.w;
        o.vx = -Math.abs(o.vx) * .2;
      } else if (wasRight) {
        o.x = brick.x + brick.w;
        o.vx = Math.abs(o.vx) * .2;
      } else {
        const left = o.x + o.w - brick.x;
        const right = brick.x + brick.w - o.x;
        if (left < right) {
          o.x -= left;
          o.vx = -Math.abs(o.vx) * .2;
        } else {
          o.x += right;
          o.vx = Math.abs(o.vx) * .2;
        }
      }
    }
  }

  function hitSpikes(monster) {
    if (!monster.alive || monster.spikeCooldown > 0) return;
    const spike = state.objects.find(o => o.type === 'spikes' && o.alive && overlaps(monster, o));
    if (!spike) return;
    const direction = Math.sign((monster.x + monster.w / 2) - (spike.x + spike.w / 2)) || (monster.vx >= 0 ? 1 : -1);
    monster.health -= rand(14, 22);
    monster.vx = direction * rand(300, 430);
    monster.vy = -rand(320, 430);
    monster.stun = .35;
    monster.spikeCooldown = .65;
    monster.action = 'hurt';
    monster.angle = direction * rand(.25, .6);
    monster.hit = .3;
    state.shake = Math.max(state.shake, 6);
    burst(monster.x + monster.w / 2, monster.y + monster.h / 2, '#cc5547', 11);
  }

  function solveCollisions() {
    const monsters = state.objects.filter(o => o.type === 'monster' && o.alive);
    for (let i = 0; i < monsters.length; i++) {
      for (let j = i + 1; j < monsters.length; j++) {
        const a = monsters[i], b = monsters[j];
        const dx = (b.x + b.w / 2) - (a.x + a.w / 2);
        const dy = (b.y + b.h / 2) - (a.y + a.h / 2);
        if (Math.abs(dx) < 34 && Math.abs(dy) < 50) {
          const push = Math.sign(dx) || (i % 2 ? 1 : -1);
          a.x -= push * 1.2;
          b.x += push * 1.2;
          if (a.team !== b.team && a.cooldown <= 0 && Math.abs(a.vx) > 50) damage(a, b);
        }
      }
    }
  }

  function checkWinner() {
    if (state.phase !== 'battle') return;
    const aliveTeams = [...new Set(state.objects.filter(o => o.type === 'monster' && o.alive).map(o => o.team))];
    if (aliveTeams.length < 2 && state.winner === null) {
      state.winner = aliveTeams[0] || 0;
      const label = state.winner ? `Team ${state.winner === 1 ? 'One' : 'Two'} wins!` : 'Draw!';
      setTimeout(() => {
        if (state.phase === 'battle') showAnnouncement(label);
      }, 250);
      setTimeout(() => { if (state.phase === 'battle') updateUI(); }, 1100);
    }
  }

  function update(dt) {
    state.time += dt;
    if (state.phase === 'battle' && !state.paused) {
      for (const o of state.objects) {
        if (o.type === 'monster') updateMonster(o, dt);
        else if (o.type === 'grenade') updateGrenade(o, dt);
        else if (o.type === 'club') updateClub(o, dt);
        else if (o.type === 'nuke-plant') updateNukePlant(o, dt);
      }
      solveCollisions();
      checkWinner();
    }
    state.particles.forEach(p => {
      p.life -= dt;
      p.vy += 620 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    });
    state.particles = state.particles.filter(p => p.life > 0);
    state.effects.forEach(effect => effect.life -= dt);
    state.effects = state.effects.filter(effect => effect.life > 0);
    state.shake *= Math.pow(.01, dt);
  }

export { update };

