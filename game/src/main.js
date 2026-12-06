// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and expedition report.
// ?seed=N fixes the star system. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createWorld, EVENT_BANK, EVENT_DISCOVER, EVENT_FUEL, EVENT_HARVEST, EVENT_HIT, EVENT_OVER, EVENT_SCAN, EVENT_WARP } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private windows: best lasts this visit only */ }
}

const SHOT_FILES = { start: '1-start.jpg', play: '2-play.jpg', end: '3-end.jpg' };

/** Export the rendered frame as a 1280x720 JPEG download, so the maker can
 *  capture the shot in a real browser: the pixels are the browser's own
 *  render of the game canvas, downscaled to exactly 1280x720. */
function exportShot(name) {
  try {
    const out = document.createElement('canvas');
    out.width = 1280; out.height = 720;
    const octx = out.getContext('2d');
    octx.drawImage(canvas, 0, 0, 1280, 720);
    out.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = SHOT_FILES[name] || 'shot.jpg';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }, 'image/jpeg', 0.85);
  } catch { /* download unavailable: the frame is still on screen */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else { exportShot(name); window.__shotReady = true; }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }
  function startGame() {
    world.reset(); accumulator = 0; screen = SCREEN_PLAY;
    announce('Playing. Chart all 7 planets and 3 anomalies before the clock runs out.');
  }
  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) { best = world.state.score; saveBest(best); }
    announce(`Expedition over. ${world.state.overReason} Score ${world.state.score}.`);
  }
  function playEvent(ev) {
    if (ev & EVENT_DISCOVER) audio.discover();
    if (ev & EVENT_HARVEST) audio.harvest();
    if (ev & EVENT_BANK) audio.bank();
    if (ev & EVENT_HIT) audio.hit();
    if (ev & EVENT_WARP) audio.warp();
    if (ev & EVENT_FUEL) audio.fuel();
    if (ev & EVENT_SCAN) audio.scan();
  }
  function handleClick(click) {
    if (!click) return;
    const scale = canvas.clientWidth / 1280;
    // Clicking anywhere on title / report starts (or restarts) the game.
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) { audio.unlock(); startGame(); return; }
    if (screen !== SCREEN_PLAY) return;
    // Click near the station banks cargo; click on a planet in range scans it.
    const cam = renderer.camera(world.state);
    const wx = cam.x + click.x / scale; const wy = cam.y + click.y / scale;
    if (world.nearStation() && Math.hypot(wx - world.state.system.station.x, wy - world.state.system.station.y) < 120) {
      world.doBank();
    }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const click = input.takeClick();
    if (click) handleClick(click);
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) { audio.unlock(); startGame(); }
    else if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
    if (actions & ACTION_CONFIRM && screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        if (screen === SCREEN_TITLE) {
          world.step(STEP, null, true);
        } else {
          const ctl = input.control();
          input.steerToward(world.state.ship, renderer.camera(world.state).scale, renderer.camera(world.state).x, renderer.camera(world.state).y);
          const ev = world.step(STEP, ctl);
          playEvent(ev);
          audio.thrust(world.state.ship.thrusting);
          if (ev & EVENT_OVER) endGame();
        }
        accumulator -= STEP;
      }
    } else accumulator = 0;
    renderer.draw(world.state, screen, best);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'm' || e.key === 'M') audio.toggleMute(); });
  announce('Astraea Drift. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot); else runGame();
