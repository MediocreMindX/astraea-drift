// The survey ship: position, thrust physics with inertia and drag, fuel and
// hull. Pure state — no drawing, no DOM.
import { SHIP, WORLD } from './config.js';

export function createShip() {
  return {
    x: WORLD.sunX + 260, y: WORLD.sunY - 260, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: 100, hull: 100, cargo: {}, cargoCount: 0,
    thrusting: false, invulnerable: 0, scanPulse: 0,
  };
}
export function cargoAdd(ship, key, amount) {
  if (ship.cargoCount + amount > SHIP.cargoMax) return false;
  ship.cargo[key] = (ship.cargo[key] ?? 0) + amount;
  ship.cargoCount += amount;
  return true;
}
export function cargoClear(ship) {
  const copy = { ...ship.cargo };
  ship.cargo = {}; ship.cargoCount = 0;
  return copy;
}
/** One fixed step of flight. `ctl` is {thrust, left, right, brake}. */
export function stepShip(ship, ctl, dt) {
  ship.thrusting = false;
  if (ctl.left) ship.angle -= SHIP.turn * dt;
  if (ctl.right) ship.angle += SHIP.turn * dt;
  if (ctl.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    ship.thrusting = true;
  } else {
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelIdle * dt * 0.2);
  }
  if (ctl.brake) { ship.vx *= 0.92; ship.vy *= 0.92; }
  const drag = Math.exp(-SHIP.drag * dt);
  ship.vx *= drag; ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / speed; ship.vy *= SHIP.maxSpeed / speed; }
  ship.x += ship.vx * dt; ship.y += ship.vy * dt;
  // Soft world edge: bounce back instead of leaving the map.
  if (ship.x < 60) { ship.x = 60; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - 60) { ship.x = WORLD.width - 60; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 60) { ship.y = 60; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - 60) { ship.y = WORLD.height - 60; ship.vy = -Math.abs(ship.vy) * 0.5; }
  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  if (ship.scanPulse > 0) ship.scanPulse -= dt;
}
export function damage(ship, amount) {
  if (ship.invulnerable > 0) return false;
  ship.hull = Math.max(0, ship.hull - amount);
  ship.invulnerable = 1.2;
  return true;
}
