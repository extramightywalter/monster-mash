import {
  addObject,
  autoBtn,
  battleStart,
  burst,
  canvas,
  clamp,
  clearArena,
  clearBtn,
  colors,
  isGridStructure,
  moveMonstersOutOfBricks,
  pauseBtn,
  resetBattle,
  resize,
  showToast,
  snapStructurePosition,
  startBtn,
  state,
  toggleAutoPlay,
  updateUI
} from './state.js';
import { draw } from './renderer.js';
import { update } from './simulation.js';

  function loop(now) {
    const dt = Math.min((now - state.last) / 1000 || 0, .033);
    state.last = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const { camera } = state;
    return {
      x: (event.clientX - rect.left) / camera.zoom + camera.x,
      y: (event.clientY - rect.top) / camera.zoom + camera.y
    };
  }

  function hitObject(p) {
    return [...state.objects].reverse().find(o =>
      o.alive && !o.heldBy && p.x >= o.x - 7 && p.x <= o.x + o.w + 7 &&
      p.y >= o.y - 7 && p.y <= o.y + o.h + 7
    );
  }

  canvas.addEventListener('pointerdown', event => {
    if (state.phase !== 'build') return;
    const p = canvasPoint(event);
    const target = hitObject(p);
    if (event.button === 2 && target) {
      event.preventDefault();
      state.objects = state.objects.filter(o => o !== target);
      burst(p.x, p.y, target.team ? colors[target.team] : '#66813c', 6);
      updateUI();
      return;
    }
    if (target) {
      state.dragging = target;
      state.draggingOffset = { x: p.x - target.x, y: p.y - target.y };
      canvas.setPointerCapture(event.pointerId);
    } else {
      addObject(state.place, p.x, Math.min(p.y, state.ground - 8));
    }
  });

  canvas.addEventListener('pointermove', event => {
    if (!state.dragging || state.phase !== 'build') return;
    const p = canvasPoint(event);
    const x = p.x - state.draggingOffset.x;
    const y = p.y - state.draggingOffset.y;
    if (isGridStructure(state.dragging)) {
      snapStructurePosition(state.dragging, x, y);
    } else {
      state.dragging.x = clamp(x, 2, state.width - state.dragging.w - 2);
      state.dragging.y = clamp(y, 30, state.ground - state.dragging.h);
    }
  });

  canvas.addEventListener('pointerup', event => {
    if (state.dragging) {
      state.dragging = null;
      moveMonstersOutOfBricks();
      canvas.releasePointerCapture(event.pointerId);
    }
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  document.querySelectorAll('.inventory-card').forEach(button => {
    button.addEventListener('click', () => {
      state.place = button.dataset.place;
      document.querySelectorAll('.inventory-card').forEach(b => b.classList.toggle('active', b === button));
    });
  });

  document.querySelectorAll('.team-choice').forEach(button => {
    button.addEventListener('click', () => {
      state.team = Number(button.dataset.team);
      document.querySelectorAll('.team-choice').forEach(b => b.classList.toggle('selected', b === button));
    });
  });

  startBtn.addEventListener('click', () => {
    if (state.phase === 'build') battleStart();
    else resetBattle();
  });
  autoBtn.addEventListener('click', toggleAutoPlay);
  pauseBtn.addEventListener('click', togglePause);
  clearBtn.addEventListener('click', clearArena);

  function togglePause() {
    if (state.phase !== 'battle') return;
    state.paused = !state.paused;
    updateUI();
  }

  document.addEventListener('keydown', event => {
    if (event.target.matches('button')) return;
    if (['m', 'g', 'c', 'w', 'u', 'n', 'b', 's', 'p', 'l'].includes(event.key.toLowerCase())) {
      const place = { m: 'monster', g: 'grenade', c: 'club', w: 'sword', u: 'gun', n: 'nuke-plant', b: 'brick', s: 'spikes', p: 'spring', l: 'ladder' }[event.key.toLowerCase()];
      document.querySelector(`[data-place="${place}"]`).click();
    } else if (event.key === ' ') {
      event.preventDefault();
      if (state.phase === 'build') battleStart();
      else togglePause();
    } else if (event.key.toLowerCase() === 'r') {
      resetBattle();
      showToast('Battle reset');
    } else if (event.key.toLowerCase() === 'a') {
      toggleAutoPlay();
    }
  });

  const tips = [
    'Tip: Drop a grenade near a monster. It will pick it up.',
    'Tip: A monster with a club hits harder and sends rivals flying.',
    'Tip: Swords hit harder than clubs without the club’s heavy knockback.',
    'Tip: Guns deal sword damage at range, but need longer to recharge.',
    'Tip: Touch a nuke plant to unleash a huge electric blast.',
    'Tip: Monsters can climb ladders to reach enemies above them.',
    'Tip: Bricks stay put and block monsters; spikes hurt on contact.',
    'Tip: Spring pads bounce falling monsters and loose items toward the middle of the arena.',
    'Tip: Mix monster types to make the arena unpredictable.',
    'Tip: Right-click a placed object to remove it.',
    'Tip: Auto play mixes team sizes, weapons, and arenas until you stop it.',
    'Tip: Monsters wobble, bite, and throw on their own.'
  ];
  let tip = 0;
  setInterval(() => {
    tip = (tip + 1) % tips.length;
    document.getElementById('tipText').textContent = tips[tip];
  }, 7000);

  window.addEventListener('resize', resize);
  resize();
  updateUI();
  requestAnimationFrame(loop);
