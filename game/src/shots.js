// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot (thrust
// toward the nearest undiscovered planet, scan and harvest when in range),
// so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { EVENT_OVER, EVENT_SCAN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { SHIP } from './config.js';

function autopilot(world) {
  const s = world.state.ship;
  const target = world.nearestPlanet(99999);
  if (!target) return { thrust: false, left: false, right: false, brake: false, scan: false, harvest: false, bank: false, buyFuel: false, buyRepair: false, buyScanner: false, warp: false };
  const d = Math.hypot(target.x - s.x, target.y - s.y);
  const want = Math.atan2(target.y - s.y, target.x - s.x);
  let diff = want - s.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const inRange = d < (world.scanRange() + target.radius);
  return {
    thrust: !inRange && Math.abs(diff) < 0.9,
    left: diff < -0.08, right: diff > 0.08,
    brake: inRange && Math.hypot(s.vx, s.vy) > 60,
    scan: inRange && !target.discovered,
    harvest: inRange && target.discovered,
    bank: false, buyFuel: false, buyRepair: false, buyScanner: false, warp: false,
  };
}

/** Set `world` to the named scene and return the screen to draw and best. */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // Title: let the system drift for a few seconds so the map is alive.
    for (let i = 0; i < 5 * 60; i += 1) world.step(1 / 60, null, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? 480 : 34;
  for (let i = 0; i < limit * 60; i += 1) {
    const ev = world.step(1 / 60, autopilot(world));
    if (ev & EVENT_OVER) break;
    // In the play scene, stop shortly after the first discovery so the log
    // and the scan prompt are both visible.
    if (name === 'play' && world.state.discoveries >= 1 && world.state.ship.cargoCount >= 2) break;
  }
  if (name === 'end') {
    // Force the report screen with real stats if the autopilot survived.
    if (!world.state.over) {
      world.state.timeLeft = 0;
      world.step(1 / 60, { thrust: false, left: false, right: false, brake: false, scan: false, harvest: false, bank: false, buyFuel: false, buyRepair: false, buyScanner: false, warp: false });
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  return { screen: SCREEN_PLAY, best: world.state.score };
}
export { SHIP, EVENT_SCAN };
