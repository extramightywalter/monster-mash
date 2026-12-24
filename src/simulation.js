import {
  burst,
  colors,
  generateRandomBattle,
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
    const weapon = attacker.holding?.type;
    const clubbed = weapon === 'club';
    const damageRoll = weapon === 'sword' || weapon === 'gun'
      ? rand(28, 38)
      : clubbed ? rand(18, 28) : rand(8, 16);
    defender.health -= damageRoll * (state.autoRule === 'double-damage' ? 1.75 : 1);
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
    const hitColor = weapon === 'sword' ? '#8da0ad'
      : weapon === 'gun' ? '#d8c99e'
        : clubbed ? '#d9ad68' : '#f2e8d5';
    burst(defender.x + defender.w / 2, defender.y + 26, hitColor, clubbed ? 13 : 7);
  }

  function canMeleeHit(attacker, defender) {
    if (attacker.holding?.type === 'gun') return false;
    const reach = attacker.holding?.type === 'sword' ? 30
      : attacker.holding?.type === 'club' ? 18
        : 5;
    const horizontalGap = Math.max(
      attacker.x - (defender.x + defender.w),
      defender.x - (attacker.x + attacker.w)
    );
    const verticalOverlap = Math.min(
      attacker.y + attacker.h,
      defender.y + defender.h
    ) - Math.max(attacker.y, defender.y);

    return horizontalGap <= reach && verticalOverlap >= -8;
  }

  function canShoot(attacker, defender) {
    if (attacker.holding?.type !== 'gun') return false;
    const startX = attacker.x + attacker.w / 2;
    const startY = attacker.y + 25;
    const endX = defender.x + defender.w / 2;
    const endY = defender.y + 26;
    const distance = Math.abs(endX - startX);
    if (distance < 45 || distance > 420 || Math.abs(endY - startY) > 70) return false;

    const left = Math.min(startX, endX);
    const right = Math.max(startX, endX);
    return !state.objects.some(object =>
      object.type === 'brick' &&
      object.alive &&
      object.x < right &&
      object.x + object.w > left &&
      Math.min(startY, endY) < object.y + object.h &&
      Math.max(startY, endY) > object.y
    );
  }

  function shoot(attacker, defender) {
    const direction = Math.sign((defender.x + defender.w / 2) - (attacker.x + attacker.w / 2)) || 1;
    const muzzleX = attacker.x + attacker.w / 2 + direction * 38;
    const muzzleY = attacker.y + 24;
    const hitX = defender.x + defender.w / 2;
    const hitY = defender.y + 26;
    const damageRoll = rand(28, 38);

    defender.health -= damageRoll * (state.autoRule === 'double-damage' ? 1.75 : 1);
    defender.vx = direction * rand(220, 390);
    defender.vy = -rand(100, 190);
    defender.angle = direction * rand(.12, .4);
    defender.stun = rand(.2, .4);
    defender.action = 'hurt';
    defender.hit = .25;
    attacker.action = 'bite';
    attacker.actionTime = .24;
    attacker.cooldown = rand(.68, .86);
    attacker.vx *= .35;
    state.shake = Math.max(state.shake, 6);
    state.effects.push({
      type: 'gunshot',
      x1: muzzleX,
      y1: muzzleY,
      x2: hitX,
      y2: hitY,
      life: .12,
      max: .12
    });
    burst(hitX, hitY, '#d8c99e', 5);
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

  function supportLevels() {
    return [...new Set([
      state.ground,
      ...state.objects
        .filter(o => o.type === 'brick' && o.alive)
        .map(o => o.y)
    ])].sort((a, b) => b - a);
  }

  function nearestLevel(y, levels, tolerance = 18) {
    let closest = null;
    let distance = tolerance;
    for (const level of levels) {
      const nextDistance = Math.abs(level - y);
      if (nextDistance <= distance) {
        closest = level;
        distance = nextDistance;
      }
    }
    return closest;
  }

  function objectLevel(object, levels) {
    if (object.grounded) {
      const level = nearestLevel(object.y + object.h, levels, 10);
      if (level !== null) return level;
    }

    const feet = object.y + object.h;
    return nearestLevel(feet, levels) ?? state.ground;
  }

  function ladderHasSupportAtLevel(ladder, level) {
    const ladderCenter = ladder.x + ladder.w / 2;
    if (level === state.ground) {
      return state.arena?.type !== 'reactor-catwalk' ||
        ladderCenter <= state.arena.pitLeft ||
        ladderCenter >= state.arena.pitRight;
    }

    return state.objects.some(object =>
      object.type === 'brick' &&
      object.alive &&
      Math.abs(object.y - level) <= 2 &&
      object.x + object.w >= ladder.x - 45 &&
      object.x <= ladder.x + ladder.w + 45
    );
  }

  function ladderEndpoints(ladder, levels) {
    const bottom = nearestLevel(ladder.y + ladder.h, levels);
    if (bottom === null || !ladderHasSupportAtLevel(ladder, bottom)) return null;
    const reachableLevels = levels.filter(level =>
      level < bottom - 8 &&
      level >= ladder.y - 18 &&
      ladderHasSupportAtLevel(ladder, level)
    );
    const top = reachableLevels.length ? Math.min(...reachableLevels) : null;
    if (top === null || top >= bottom - 8) return null;
    return { bottom, top };
  }

  function ladderSpansLevel(ladder, endpoints, level) {
    return level <= endpoints.bottom + 10 &&
      level >= ladder.y - 18 &&
      ladderHasSupportAtLevel(ladder, level);
  }

  function settleOnLadderTop(monster, ladder, level) {
    const supports = state.objects
      .filter(object =>
        object.type === 'brick' &&
        object.alive &&
        Math.abs(object.y - level) <= 2 &&
        object.x + object.w >= ladder.x - monster.w &&
        object.x <= ladder.x + ladder.w + monster.w
      )
      .sort((a, b) =>
        Math.abs((a.x + a.w / 2) - (ladder.x + ladder.w / 2)) -
        Math.abs((b.x + b.w / 2) - (ladder.x + ladder.w / 2))
      );
    const support = supports[0];
    if (!support) return;

    const ladderCenter = ladder.x + ladder.w / 2;
    const supportCenter = support.x + support.w / 2;
    const entry = Math.min(14, monster.w / 3);
    let exitX;
    if (ladderCenter < supportCenter) {
      exitX = support.x - monster.w + entry;
    } else if (ladderCenter > supportCenter) {
      exitX = support.x + support.w - entry;
    } else {
      const direction = Math.sign((monster.target.x + monster.target.w / 2) -
        (monster.x + monster.w / 2)) || 1;
      exitX = direction > 0
        ? support.x - monster.w + entry
        : support.x + support.w - entry;
    }
    monster.y = support.y - monster.h;
    monster.vy = 0;
    monster.grounded = true;
    monster.ladderExit = {
      x: exitX,
      level
    };
  }

  function connectedWallBricks(start) {
    const bricks = state.objects.filter(object => object.type === 'brick' && object.alive);
    const wall = [start];
    const pending = [start];
    while (pending.length) {
      const current = pending.pop();
      for (const candidate of bricks) {
        if (wall.includes(candidate)) continue;
        const verticallyOverlaps = candidate.y < current.y + current.h + 2 &&
          candidate.y + candidate.h > current.y - 2;
        const horizontallyOverlaps = candidate.x < current.x + current.w + 2 &&
          candidate.x + candidate.w > current.x - 2;
        const sideBySide = verticallyOverlaps &&
          candidate.x <= current.x + current.w + 4 &&
          candidate.x + candidate.w >= current.x - 4;
        const stacked = horizontallyOverlaps &&
          candidate.y <= current.y + current.h + 4 &&
          candidate.y + candidate.h >= current.y - 4;
        if (!sideBySide && !stacked) continue;
        wall.push(candidate);
        pending.push(candidate);
      }
    }
    return wall;
  }

  function findClimbingRoute(monster, target, pathBlocked) {
    const levels = supportLevels();
    const start = objectLevel(monster, levels);
    const goal = objectLevel(target, levels);
    const targetDirection = Math.sign((target.x + target.w / 2) - (monster.x + monster.w / 2)) || 1;
    const blockingBricks = pathBlocked
      ? state.objects
        .filter(brick => {
          if (brick.type !== 'brick' || !brick.alive) return false;
          const ahead = targetDirection > 0
            ? brick.x + brick.w > monster.x && brick.x < target.x + target.w
            : brick.x < monster.x + monster.w && brick.x + brick.w > target.x;
          return ahead && brick.y < monster.y + monster.h && brick.y + brick.h > monster.y;
        })
        .sort((a, b) =>
          Math.abs((a.x + a.w / 2) - (monster.x + monster.w / 2)) -
          Math.abs((b.x + b.w / 2) - (monster.x + monster.w / 2))
        )
      : [];
    const nearestBlocker = blockingBricks[0];
    const wallBricks = nearestBlocker ? connectedWallBricks(nearestBlocker) : [];
    const wall = wallBricks.length ? {
      top: Math.min(...wallBricks.map(brick => brick.y)),
      left: Math.min(...wallBricks.map(brick => brick.x)),
      right: Math.max(...wallBricks.map(brick => brick.x + brick.w))
    } : null;
    const ladders = state.objects
      .filter(o => o.type === 'ladder' && o.alive)
      .map(ladder => ({ ladder, endpoints: ladderEndpoints(ladder, levels) }))
      .filter(route => route.endpoints);

    const visited = new Set([start]);
    const queue = [{ level: start, first: null, depth: 0 }];
    let wallRoute = null;
    while (queue.length) {
      const current = queue.shift();
      const routes = ladders
        .filter(route => ladderSpansLevel(route.ladder, route.endpoints, current.level))
        .sort((a, b) =>
          Math.abs((a.ladder.x + a.ladder.w / 2) - (monster.x + monster.w / 2)) -
          Math.abs((b.ladder.x + b.ladder.w / 2) - (monster.x + monster.w / 2))
        );

      for (const route of routes) {
        const next = route.endpoints.top;
        if (visited.has(next)) continue;
        const nextRoute = current.first || route.ladder;
        if (!pathBlocked && goal < start && Math.abs(next - goal) < 10) return nextRoute;
        if (wall && next <= wall.top + 10) {
          const approachesFromCorrectSide = targetDirection > 0
            ? nextRoute.x <= wall.left + 8
            : nextRoute.x + nextRoute.w >= wall.right - 8;
          if (approachesFromCorrectSide) {
            const ladderCenter = nextRoute.x + nextRoute.w / 2;
            const wallDistance = targetDirection > 0
              ? Math.abs(wall.left - ladderCenter)
              : Math.abs(wall.right - ladderCenter);
            if (!wallRoute || current.depth < wallRoute.depth ||
              (current.depth === wallRoute.depth && wallDistance < wallRoute.distance)) {
              wallRoute = {
                ladder: nextRoute,
                depth: current.depth,
                distance: wallDistance
              };
            }
          }
        }
        visited.add(next);
        queue.push({ level: next, first: nextRoute, depth: current.depth + 1 });
      }
    }

    if (wallRoute) {
      monster.pendingWallCrossing = {
        direction: targetDirection,
        endX: targetDirection > 0 ? wall.right + 4 : wall.left - 4,
        left: wall.left,
        right: wall.right,
        top: wall.top
      };
      return wallRoute.ladder;
    }
    return null;
  }

  function clearNavigation(monster) {
    monster.routeLadderId = null;
    monster.pendingWallCrossing = null;
    monster.crossingWall = null;
  }

  function monsterAI(m, dt) {
    m.stun = Math.max(0, m.stun - dt);
    m.spikeCooldown = Math.max(0, (m.spikeCooldown || 0) - dt);
    m.springCooldown = Math.max(0, (m.springCooldown || 0) - dt);
    m.cooldown = Math.max(0, m.cooldown - dt);
    m.hit = Math.max(0, m.hit - dt);
    m.actionTime = Math.max(0, m.actionTime - dt);
    if (m.stun > 0) {
      m.ladderExit = null;
      m.action = 'hurt';
      return;
    }
    m.think -= dt;
    if (m.think <= 0 || !m.target?.alive) {
      const enemies = state.objects.filter(o => o.type === 'monster' && o.team !== m.team && o.alive);
      const nextTarget = nearest(m, enemies);
      if (nextTarget !== m.target) clearNavigation(m);
      m.target = nextTarget;
      m.think = .15;
    }
    if (!m.target) return;
    const targetDistance = () => (m.target.x + m.target.w / 2) - (m.x + m.w / 2);
    let distance = targetDistance();
    const wasClimbing = m.climbing;
    m.climbing = false;

    if (!m.holding) {
      const weapon = nearest(m, state.objects.filter(o =>
        o.type === 'club' || o.type === 'sword' || o.type === 'gun'
      ));
      if (weapon && Math.abs(weapon.x - m.x) < 28 && Math.abs(weapon.y - m.y) < 65) {
        weapon.heldBy = m;
        m.holding = weapon;
        const color = weapon.type === 'sword' ? '#8da0ad'
          : weapon.type === 'gun' ? '#5d625d'
            : '#d9ad68';
        burst(weapon.x, weapon.y, color, 6);
      }
    }

    if (!m.holding) {
      const g = nearest(m, state.objects.filter(o => o.type === 'grenade' && !o.armed));
      if (g && Math.abs(g.x - m.x) < 28 && Math.abs(g.y - m.y) < 65) {
        g.heldBy = m;
        m.holding = g;
        burst(g.x, g.y, '#d8ee35', 4);
      }
    }

    if (!m.target) return;
    const enemyDistance = targetDistance();
    distance = enemyDistance;
    const levels = supportLevels();
    const monsterLevel = objectLevel(m, levels);
    const targetLevel = objectLevel(m.target, levels);
    const targetIsAbove = m.target.type === 'monster' && targetLevel < monsterLevel - 8;
    const direction = Math.sign(distance) || 1;
    if (m.crossingWall && ((m.crossingWall.direction > 0 && m.x >= m.crossingWall.endX) ||
      (m.crossingWall.direction < 0 && m.x + m.w <= m.crossingWall.endX))) {
      m.crossingWall = null;
    }
    if (m.crossingWall) {
      distance = m.crossingWall.direction > 0
        ? m.crossingWall.endX - m.x
        : m.crossingWall.endX - (m.x + m.w);
    }
    const brickBlocksPath = m.target.type === 'monster' && !m.crossingWall && state.objects.some(brick => {
      if (brick.type !== 'brick' || !brick.alive) return false;
      const ahead = direction > 0
        ? brick.x + brick.w > m.x && brick.x < m.target.x + m.target.w
        : brick.x < m.x + m.w && brick.x + brick.w > m.target.x;
      return ahead && brick.y < m.y + m.h && brick.y + brick.h > m.y;
    });
    const needsLadder = targetIsAbove || brickBlocksPath;

    let ladder = state.objects.find(object => object.id === m.routeLadderId && object.type === 'ladder' && object.alive);
    if (!ladder && needsLadder) {
      m.pendingWallCrossing = null;
      ladder = findClimbingRoute(m, m.target, brickBlocksPath);
      m.routeLadderId = ladder?.id || null;
    }
    if (ladder && !needsLadder && m.y + m.h >= ladder.y + ladder.h - 4) {
      clearNavigation(m);
      ladder = null;
    }

    if (ladder) {
      const ladderDistance = (ladder.x + ladder.w / 2) - (m.x + m.w / 2);
      const overlapsLadder = m.x + m.w > ladder.x - 4 && m.x < ladder.x + ladder.w + 4 &&
        m.y + m.h > ladder.y + 2 && m.y < ladder.y + ladder.h;
      const route = ladderEndpoints(ladder, levels);
      const canEnterLadder = wasClimbing || (route && m.y + m.h >= route.bottom - 18);
      const reachedTop = wasClimbing && route && m.y + m.h <= route.top + 2;
      if (!route) {
        clearNavigation(m);
        ladder = null;
      }
      if (ladder && reachedTop) {
        m.routeLadderId = null;
        settleOnLadderTop(m, ladder, route.top);
        m.vy = 0;
        if (m.pendingWallCrossing && m.y + m.h <= m.pendingWallCrossing.top + 8) {
          m.crossingWall = m.pendingWallCrossing;
          m.pendingWallCrossing = null;
        }
        ladder = null;
      } else if (ladder && overlapsLadder && canEnterLadder) {
        m.climbing = true;
        m.vx = clamp(ladderDistance * 9, -70, 70);
      } else if (ladder) {
        distance = ladderDistance;
      }
    }
    if (m.ladderExit) {
      const exitDistance = m.ladderExit.x - m.x;
      if (Math.abs(exitDistance) <= 2) {
        m.x = m.ladderExit.x;
        m.ladderExit = null;
      } else {
        distance = exitDistance;
        m.vx = clamp(exitDistance * 9, -130, 130);
      }
    }
    if (m.holding?.type === 'grenade' && m.target && Math.abs(enemyDistance) < 400 && Math.abs(enemyDistance) > 80 && m.cooldown <= 0) {
      throwGrenade(m, m.holding);
    }

    if (m.target.type === 'monster' && canShoot(m, m.target)) {
      m.vx *= Math.pow(.055, dt);
      if (m.cooldown <= 0) shoot(m, m.target);
    } else if (m.target.type === 'monster' && canMeleeHit(m, m.target)) {
      if (m.grounded && m.vx && Math.sign(m.vx) !== Math.sign(enemyDistance)) m.vx = 0;
      m.vx *= .82;
      if (m.cooldown <= 0 && m.grounded) damage(m, m.target);
    } else if (m.target) {
      const moveDirection = Math.sign(distance);
      if (m.grounded && m.vx && Math.sign(m.vx) !== moveDirection) m.vx = 0;
      const gunMovement = m.holding?.type === 'gun';
      m.vx += moveDirection * (gunMovement ? 500 : 900) * dt;
      m.vx = clamp(m.vx, gunMovement ? -110 : -180, gunMovement ? 110 : 180);
      if (m.actionTime <= 0) m.action = m.grounded ? 'run' : 'fall';
      m.walk += dt * 12;
    }
  }

  function updateMonster(m, dt) {
    if (!m.alive) return;
    monsterAI(m, dt);
    const gravityScale = state.autoRule === 'moon-gravity' ? .48 : 1;
    m.vy += (m.climbing || m.ladderExit ? 0 : 900 * gravityScale) * dt;
    if (m.climbing) {
      m.vy = -145;
      m.vx *= .8;
      m.action = 'run';
    } else if (m.ladderExit) {
      m.y = m.ladderExit.level - m.h;
      m.vy = 0;
      m.grounded = true;
      m.action = 'run';
    }
    const previousX = m.x;
    const previousY = m.y;
    if (m.grounded && m.stun <= 0) m.vx *= Math.pow(.055, dt);
    m.grounded = false;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    resolveBrickCollision(m, previousX, previousY);
    const inSpikePit = state.arena?.type === 'reactor-catwalk' &&
      m.x + m.w / 2 > state.arena.pitLeft &&
      m.x + m.w / 2 < state.arena.pitRight;
    if (!inSpikePit && m.y + m.h >= state.ground) {
      m.y = state.ground - m.h;
      m.vy = -m.vy * .22;
      if (Math.abs(m.vy) < 30) m.vy = 0;
      m.grounded = true;
    }
    if (inSpikePit && m.y > state.height + 80) {
      m.health = 0;
    }
    if (!m.grounded && m.action === 'run') m.action = 'fall';
    if (m.x < 10) { m.x = 10; m.vx = Math.abs(m.vx) * .7; }
    if (m.x + m.w > state.width - 10) { m.x = state.width - 10 - m.w; m.vx = -Math.abs(m.vx) * .7; }
    hitSpikes(m);
    hitSpring(m);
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
    g.springCooldown = Math.max(0, (g.springCooldown || 0) - dt);
    if (g.heldBy) {
      g.x = g.heldBy.x + g.heldBy.w / 2 - 5;
      g.y = g.heldBy.y + 8;
      g.angle += dt * 2;
      return;
    }
    g.vy += 830 * (state.autoRule === 'moon-gravity' ? .48 : 1) * dt;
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
    hitSpring(g);
    if (g.armed) {
      g.timer -= dt;
      if (g.timer <= 0) explode(g);
    }
  }

  function updateWeapon(weapon, dt) {
    if (!weapon.alive || weapon.heldBy) return;
    weapon.springCooldown = Math.max(0, (weapon.springCooldown || 0) - dt);
    weapon.vy += 830 * (state.autoRule === 'moon-gravity' ? .48 : 1) * dt;
    const previousX = weapon.x;
    const previousY = weapon.y;
    weapon.x += weapon.vx * dt;
    weapon.y += weapon.vy * dt;
    resolveBrickCollision(weapon, previousX, previousY);
    weapon.angle += weapon.av * dt;
    if (weapon.y + weapon.h > state.ground) {
      weapon.y = state.ground - weapon.h;
      weapon.vy = -Math.abs(weapon.vy) * .25;
      weapon.vx *= .82;
      weapon.av = weapon.vx * .015;
      if (Math.abs(weapon.vy) < 24) weapon.vy = 0;
    }
    if (weapon.x < 4) { weapon.x = 4; weapon.vx = Math.abs(weapon.vx) * .6; }
    if (weapon.x + weapon.w > state.width - 4) {
      weapon.x = state.width - weapon.w - 4;
      weapon.vx = -Math.abs(weapon.vx) * .6;
    }
    hitSpring(weapon);
  }

  function updateNukePlant(plant, dt) {
    if (!plant.alive) return;
    if (plant.activationDelay > 0) {
      plant.activationDelay = Math.max(0, plant.activationDelay - dt);
      return;
    }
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
    const bricks = state.objects.filter(item => item.type === 'brick' && item.alive);
    for (let pass = 0; pass < 3; pass++) {
      for (const brick of bricks) {
        if (!overlaps(o, brick)) continue;
        if (o.type === 'monster' && o.climbing) continue;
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

  function hitSpring(item) {
    if (!item.alive || item.vy < 0 || (item.springCooldown || 0) > 0 || item.heldBy) return;
    const spring = state.objects.find(object => {
      if (object.type !== 'spring' || !object.alive) return false;
      const feet = item.y + item.h;
      const horizontallyAligned = item.x + item.w > object.x + 5 &&
        item.x < object.x + object.w - 5;
      return horizontallyAligned && feet >= object.y + 3 && feet <= object.y + object.h + 10;
    });
    if (!spring) return;
    const center = state.width / 2;
    const itemCenter = item.x + item.w / 2;
    const inward = Math.sign(center - itemCenter) ||
      (itemCenter < spring.x + spring.w / 2 ? 1 : -1);
    const isMonster = item.type === 'monster';
    item.y = spring.y - item.h;
    item.vx += inward * rand(isMonster ? 210 : 90, isMonster ? 340 : 190);
    item.vy = -rand(isMonster ? 650 : 480, isMonster ? 780 : 600);
    item.springCooldown = .55;
    if (isMonster) {
      item.ladderExit = null;
      item.grounded = false;
      item.action = 'fall';
    } else if (item.type === 'grenade' || item.type === 'club' || item.type === 'sword' || item.type === 'gun') {
      item.av = item.vx * .02;
    }
    spring.compression = 1;
    state.shake = Math.max(state.shake, isMonster ? 5 : 2);
    burst(itemCenter, spring.y, '#d8ee35', isMonster ? 10 : 6);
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
      const battleId = state.battleId;
      const label = state.winner ? `Team ${state.winner === 1 ? 'One' : 'Two'} wins!` : 'Draw!';
      setTimeout(() => {
        if (state.phase === 'battle') showAnnouncement(label);
      }, 250);
      setTimeout(() => {
        if (state.phase !== 'battle' || state.battleId !== battleId) return;
        updateUI();
        if (state.autoPlay) generateRandomBattle();
      }, 1800);
    }
  }

  function updateAutoRule(dt) {
    if (!state.autoRule) return;
    const monsters = state.objects.filter(object => object.type === 'monster' && object.alive);
    if (state.autoRule === 'regeneration') {
      for (const monster of monsters) {
        monster.health = Math.min(monster.maxHealth, monster.health + monster.maxHealth * .035 * dt);
      }
    } else if (state.autoRule === 'earthquake' && state.battleTime >= state.autoEventAt) {
      for (const monster of monsters) {
        monster.vx += rand(-430, 430);
        monster.vy = -rand(180, 310);
        monster.stun = Math.max(monster.stun, .12);
        burst(monster.x + monster.w / 2, monster.y + monster.h, '#b38a5d', 5);
      }
      state.shake = 13;
      state.autoEventAt = state.battleTime + rand(4.5, 7);
      showAnnouncement('Quake!');
    }
  }

  function updateCamera(dt) {
    const { camera } = state;
    if (state.phase !== 'battle') {
      camera.x = 0;
      camera.y = 0;
      camera.zoom = 1;
      return;
    }

    const fighters = state.objects.filter(object =>
      object.type === 'monster' && object.alive
    );
    if (!fighters.length || !state.width || !state.height) return;

    const left = Math.min(...fighters.map(object => object.x));
    const right = Math.max(...fighters.map(object => object.x + object.w));
    const top = Math.min(...fighters.map(object => object.y));
    const bottom = Math.max(...fighters.map(object => object.y + object.h));
    const horizontalZoom = state.width / (right - left + 190);
    const verticalZoom = state.height / (bottom - top + 150);
    const targetZoom = clamp(Math.min(horizontalZoom, verticalZoom), 1, 1.55);
    const smoothing = 1 - Math.exp(-dt * 3.5);
    camera.zoom += (targetZoom - camera.zoom) * smoothing;

    const viewWidth = state.width / camera.zoom;
    const viewHeight = state.height / camera.zoom;
    const targetX = clamp((left + right) / 2 - viewWidth / 2, 0, state.width - viewWidth);
    const targetY = clamp((top + bottom) / 2 - viewHeight * .57, 0, state.height - viewHeight);
    camera.x += (targetX - camera.x) * smoothing;
    camera.y += (targetY - camera.y) * smoothing;
  }

  function update(dt) {
    state.time += dt;
    if (state.phase === 'battle' && !state.paused) {
      state.battleTime += dt;
      if (state.autoPlay && !state.autoOvertime && state.battleTime >= 20) {
        state.autoOvertime = true;
        showAnnouncement('Sudden death!');
      }
      for (const o of state.objects) {
        if (o.type === 'monster') {
          if (state.autoOvertime) o.health -= o.maxHealth * .08 * dt;
          updateMonster(o, dt);
        }
        else if (o.type === 'grenade') updateGrenade(o, dt);
        else if (o.type === 'club' || o.type === 'sword' || o.type === 'gun') updateWeapon(o, dt);
        else if (o.type === 'nuke-plant') updateNukePlant(o, dt);
      }
      updateAutoRule(dt);
      solveCollisions();
      for (const monster of state.objects.filter(o => o.type === 'monster' && o.alive)) {
        resolveBrickCollision(monster, monster.x, monster.y);
      }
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
    for (const spring of state.objects.filter(object => object.type === 'spring')) {
      spring.compression = Math.max(0, (spring.compression || 0) - dt * 4);
    }
    updateCamera(dt);
  }

export { update };

