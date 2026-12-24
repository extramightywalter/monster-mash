import {
  GRID_SIZE,
  clamp,
  clubArt,
  colors,
  ctx,
  grenadeArt,
  gunArt,
  monsterArt,
  nukePlantArt,
  rand,
  state,
  swordArt
} from './state.js';

  function drawGrid() {
    const { width, height, ground } = state;
    ctx.fillStyle = '#e5e2d7';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(80,78,66,.075)';
    ctx.lineWidth = 1;
    const spacing = GRID_SIZE;
    for (let x = 0; x < width; x += spacing) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ground); ctx.stroke();
    }
    for (let y = ground; y >= 0; y -= spacing) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }
    ctx.fillStyle = '#d5d1c3';
    ctx.fillRect(0, ground, width, height - ground);
    ctx.strokeStyle = '#b2aea0';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, ground); ctx.lineTo(width, ground); ctx.stroke();
    ctx.fillStyle = 'rgba(40,40,34,.08)';
    for (let i = 0; i < width; i += 19) {
      ctx.fillRect(i, ground + 5 + (i % 37), 4, 3);
    }
    if (state.arena?.type === 'reactor-catwalk') {
      const { pitLeft, pitRight } = state.arena;
      ctx.fillStyle = '#25261f';
      ctx.fillRect(pitLeft, ground, pitRight - pitLeft, height - ground);
      ctx.fillStyle = 'rgba(142, 91, 255, .2)';
      ctx.fillRect(pitLeft, ground, pitRight - pitLeft, 4);
      ctx.fillStyle = '#6f685e';
      for (let y = ground + 12; y < height; y += 18) {
        ctx.fillRect(pitLeft + 5, y, pitRight - pitLeft - 10, 2);
      }
    }
  }

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawMonster(m) {
    if (!m.alive) return;
    const centerX = m.x + m.w / 2;
    const shadow = clamp(1 - (state.ground - (m.y + m.h)) / 180, .15, .7);
    ctx.fillStyle = `rgba(37,38,31,${shadow * .2})`;
    ctx.beginPath();
    ctx.ellipse(centerX, state.ground + 3, 25 * shadow, 5 * shadow, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(centerX, m.y + 31);
    ctx.rotate(m.angle + (m.action === 'hurt' ? Math.sin(state.time * 25) * .07 : 0));
    const wobble = Math.sin(state.time * (m.action === 'run' ? 18 : 5) + m.id) * (m.action === 'run' ? .05 : .035);
    ctx.rotate(wobble);
    const direction = m.target && m.target.x < m.x ? -1 : 1;
    ctx.scale(direction, 1);
    const running = m.action === 'run';
    const bite = m.action === 'bite';
    const bounce = running ? Math.abs(Math.sin(m.walk)) * 2.4 : Math.sin(state.time * 4 + m.id) * .8;
    ctx.translate(0, -bounce);
    const squashX = bite ? 1.08 : 1;
    const squashY = bite ? .9 : 1;
    ctx.scale(squashX, squashY);
    if (monsterArt.complete && monsterArt.naturalWidth) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(monsterArt, -25, -34, 50, 65);
    }
    if (m.holding) {
      ctx.save();
      ctx.translate(26, 7);
      if (m.holding.type === 'grenade') {
        ctx.rotate(.3);
        if (grenadeArt.complete && grenadeArt.naturalWidth) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(grenadeArt, -10, -12, 20, 20);
        }
      } else if (m.holding.type === 'sword' && swordArt.complete && swordArt.naturalWidth) {
        const swing = m.action === 'bite' ? -1.1 * Math.sin(m.actionTime / .24 * Math.PI) : -.25;
        ctx.rotate(swing);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(swordArt, -5, -42, 30, 44);
      } else if (m.holding.type === 'gun' && gunArt.complete && gunArt.naturalWidth) {
        const recoil = m.action === 'bite' ? Math.sin(m.actionTime / .24 * Math.PI) * 4 : 0;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(gunArt, -7 - recoil, -9, 46, 18);
      } else if (m.holding.type === 'club' && clubArt.complete && clubArt.naturalWidth) {
        const swing = m.action === 'bite' ? -1.1 * Math.sin(m.actionTime / .24 * Math.PI) : -.25;
        ctx.rotate(swing);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(clubArt, -4, -36, 28, 38);
      }
      ctx.restore();
    }
    ctx.restore();

    const healthWidth = 38;
    ctx.fillStyle = 'rgba(37,38,31,.28)';
    ctx.fillRect(centerX - healthWidth / 2, m.y - 9, healthWidth, 3);
    ctx.fillStyle = colors[m.team];
    ctx.fillRect(centerX - healthWidth / 2, m.y - 9, healthWidth * clamp(m.health / m.maxHealth, 0, 1), 3);
  }

  function drawGrenade(g) {
    if (!g.alive || g.heldBy) return;
    ctx.save();
    ctx.translate(g.x + 11, g.y + 11);
    ctx.rotate(g.angle);
    if (g.armed && Math.floor(g.timer * 10) % 2 === 0) {
      ctx.shadowColor = '#ffbf32';
      ctx.shadowBlur = 14;
    }
    if (grenadeArt.complete && grenadeArt.naturalWidth) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(grenadeArt, -14, -14, 28, 28);
    }
    ctx.restore();
  }

  function drawClub(club) {
    if (!club.alive || club.heldBy) return;
    ctx.save();
    ctx.translate(club.x + club.w / 2, club.y + club.h / 2);
    ctx.rotate(club.angle);
    if (clubArt.complete && clubArt.naturalWidth) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(clubArt, -club.w / 2, -club.h / 2, club.w, club.h);
    }
    ctx.restore();
  }

  function drawSword(sword) {
    if (!sword.alive || sword.heldBy) return;
    ctx.save();
    ctx.translate(sword.x + sword.w / 2, sword.y + sword.h / 2);
    ctx.rotate(sword.angle);
    if (swordArt.complete && swordArt.naturalWidth) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(swordArt, -sword.w / 2, -sword.h / 2, sword.w, sword.h);
    }
    ctx.restore();
  }

  function drawGun(gun) {
    if (!gun.alive || gun.heldBy) return;
    ctx.save();
    ctx.translate(gun.x + gun.w / 2, gun.y + gun.h / 2);
    ctx.rotate(gun.angle);
    if (gunArt.complete && gunArt.naturalWidth) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(gunArt, -gun.w / 2, -gun.h / 2, gun.w, gun.h);
    }
    ctx.restore();
  }

  function drawNukePlant(plant) {
    if (!plant.alive) return;
    ctx.save();
    ctx.translate(plant.x + plant.w / 2, plant.y + plant.h / 2);
    ctx.shadowColor = '#43c7ff';
    ctx.shadowBlur = 8 + Math.sin(state.time * 6) * 3;
    if (nukePlantArt.complete && nukePlantArt.naturalWidth) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(nukePlantArt, -plant.w / 2, -plant.h / 2, plant.w, plant.h);
    } else {
      ctx.fillStyle = '#2675a8';
      ctx.fillRect(-plant.w / 2, -plant.h / 2, plant.w, plant.h);
    }
    ctx.restore();
  }

  function drawBrick(brick) {
    ctx.fillStyle = '#a85d43';
    ctx.fillRect(brick.x, brick.y, brick.w, brick.h);
    ctx.strokeStyle = '#713b2e';
    ctx.lineWidth = 3;
    ctx.strokeRect(brick.x + 1.5, brick.y + 1.5, brick.w - 3, brick.h - 3);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(brick.x, brick.y + brick.h / 2);
    ctx.lineTo(brick.x + brick.w, brick.y + brick.h / 2);
    ctx.moveTo(brick.x + brick.w / 2, brick.y);
    ctx.lineTo(brick.x + brick.w / 2, brick.y + brick.h / 2);
    ctx.moveTo(brick.x + brick.w / 4, brick.y + brick.h / 2);
    ctx.lineTo(brick.x + brick.w / 4, brick.y + brick.h);
    ctx.moveTo(brick.x + brick.w * .75, brick.y + brick.h / 2);
    ctx.lineTo(brick.x + brick.w * .75, brick.y + brick.h);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.13)';
    ctx.fillRect(brick.x + 4, brick.y + 4, brick.w - 8, 3);
  }

  function drawSpikes(spikes) {
    ctx.fillStyle = '#8a2f2b';
    ctx.fillRect(spikes.x, spikes.y + spikes.h - 6, spikes.w, 6);
    for (let x = 0; x < spikes.w; x += 14) {
      const width = Math.min(14, spikes.w - x);
      ctx.beginPath();
      ctx.moveTo(spikes.x + x, spikes.y + spikes.h - 6);
      ctx.lineTo(spikes.x + x + width / 2, spikes.y);
      ctx.lineTo(spikes.x + x + width, spikes.y + spikes.h - 6);
      ctx.closePath();
      ctx.fillStyle = '#d9d7ce';
      ctx.fill();
      ctx.strokeStyle = '#77756b';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function drawSpring(spring) {
    const compression = spring.compression || 0;
    const deckY = spring.y + 5 + compression * 8;
    ctx.fillStyle = '#25261f';
    ctx.fillRect(spring.x, spring.y + spring.h - 8, spring.w, 8);
    ctx.strokeStyle = '#6e7b28';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(spring.x + 7, spring.y + spring.h - 8);
    for (let x = 0, segment = 0; x <= spring.w - 14; x += 8, segment++) {
      ctx.lineTo(spring.x + 7 + x, deckY + (segment % 2 ? 14 : 7));
    }
    ctx.lineTo(spring.x + spring.w - 7, spring.y + spring.h - 8);
    ctx.stroke();
    ctx.fillStyle = '#d8ee35';
    ctx.fillRect(spring.x + 3, deckY, spring.w - 6, 8);
    ctx.fillStyle = '#8e9d22';
    ctx.fillRect(spring.x + 8, deckY + 8, spring.w - 16, 3);
    ctx.fillStyle = '#25261f';
    ctx.fillRect(spring.x + spring.w / 2 - 8, deckY + 2, 16, 2);
  }

  function drawLadder(ladder) {
    const railWidth = 5;
    ctx.fillStyle = '#8b5a34';
    ctx.fillRect(ladder.x + 2, ladder.y, railWidth, ladder.h);
    ctx.fillRect(ladder.x + ladder.w - railWidth - 2, ladder.y, railWidth, ladder.h);
    for (let y = 7; y < ladder.h; y += 17) {
      ctx.fillRect(ladder.x + 5, ladder.y + y, ladder.w - 10, 4);
    }
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.fillRect(ladder.x + 3, ladder.y + 2, 2, ladder.h - 4);
  }

  function drawElectricBlast(effect) {
    const progress = 1 - effect.life / effect.max;
    const radius = effect.radius * clamp(progress * 1.8, 0, 1);
    const alpha = 1 - progress;
    ctx.save();
    ctx.globalAlpha = alpha * .55;
    ctx.strokeStyle = '#a9f2ff';
    ctx.lineWidth = 15 * alpha;
    ctx.shadowColor = '#168dff';
    ctx.shadowBlur = 28;
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = alpha;
    ctx.lineWidth = 3;
    ctx.shadowColor = '#d9f7ff';
    ctx.shadowBlur = 18;
    for (let ray = 0; ray < 18; ray++) {
      const angle = ray / 18 * Math.PI * 2 + progress * .7;
      const length = radius * (0.68 + (ray % 3) * .1);
      let x = effect.x;
      let y = effect.y;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let segment = 1; segment <= 7; segment++) {
        const along = length * segment / 7;
        const jitter = Math.sin(ray * 19 + segment * 11 + effect.life * 30) * 15;
        x = effect.x + Math.cos(angle) * along - Math.sin(angle) * jitter;
        y = effect.y + Math.sin(angle) * along + Math.cos(angle) * jitter;
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = ray % 3 ? '#36baff' : '#efffff';
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGunshot(effect) {
    const alpha = clamp(effect.life / effect.max, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#fff4a8';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#ffbf32';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(effect.x1, effect.y1);
    ctx.lineTo(effect.x2, effect.y2);
    ctx.stroke();
    ctx.fillStyle = '#fff8cf';
    ctx.beginPath();
    ctx.arc(effect.x1, effect.y1, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawParticles() {
    for (const p of state.particles) {
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    ctx.save();
    const { camera } = state;
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);
    if (state.shake > .2) ctx.translate(rand(-state.shake, state.shake), rand(-state.shake, state.shake));
    drawGrid();
    state.objects.filter(o => o.type === 'ladder').forEach(drawLadder);
    state.objects.filter(o => o.type === 'brick').forEach(drawBrick);
    state.objects.filter(o => o.type === 'spikes').forEach(drawSpikes);
    state.objects.filter(o => o.type === 'spring').forEach(drawSpring);
    state.objects.filter(o => o.type === 'grenade').forEach(drawGrenade);
    state.objects.filter(o => o.type === 'club').forEach(drawClub);
    state.objects.filter(o => o.type === 'sword').forEach(drawSword);
    state.objects.filter(o => o.type === 'gun').forEach(drawGun);
    state.objects.filter(o => o.type === 'nuke-plant').forEach(drawNukePlant);
    state.objects.filter(o => o.type === 'monster').forEach(drawMonster);
    state.effects.forEach(effect => {
      if (effect.type === 'gunshot') drawGunshot(effect);
      else drawElectricBlast(effect);
    });
    drawParticles();
    if (state.dragging?.type) {
      const o = state.dragging;
      ctx.strokeStyle = colors[o.team] || '#66813c';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(o.x - 4, o.y - 4, o.w + 8, o.h + 8);
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

export { draw };

