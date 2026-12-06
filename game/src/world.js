// The game's rules and state, with no drawing and no browser in it: the ship,
// the star system, scanning, harvesting, banking, the shop, the mission clock
// and the discovery log. step() advances one fixed step and returns events as
// bit flags, so the caller can react (and play sounds) without the world
// knowing about screens or sound. Nothing here allocates after createWorld.
import { COSTS, EXPEDITION, RESOURCES, SCORE, SHIP, STEP, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createSystem, planetResourceList } from './system.js';
import { cargoAdd, cargoClear, createShip, damage, stepShip } from './ship.js';

export const EVENT_SCAN = 1;
export const EVENT_DISCOVER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_HIT = 8;
export const EVENT_BANK = 16;
export const EVENT_OVER = 32;
export const EVENT_WARP = 64;
export const EVENT_FUEL = 128;

export function createWorld(seed) {
  const random = createRandom(seed);
  let system = createSystem(random);
  const state = {
    seed, system, ship: createShip(), timeLeft: EXPEDITION.seconds,
    credits: EXPEDITION.startCredits, score: 0, discoveries: 0,
    anomaliesFound: 0, chartDone: false, over: false, overReason: '',
    log: [], banner: '', bannerT: 0, scanT: 0, scanTarget: null,
    harvestT: 0, harvestTarget: null, scannerUpgraded: false,
    particles: [], shake: 0, elapsed: 0, warped: false, best: 0,
  };
  function log(msg) {
    state.log.unshift(msg);
    if (state.log.length > 5) state.log.pop();
  }
  function banner(msg) { state.banner = msg; state.bannerT = 3.2; }
  function addScore(n) { state.score += n; }
  function nearestPlanet(range) {
    let best = null; let bd = range;
    for (const p of system.planets) {
      const d = Math.hypot(p.x - state.ship.x, p.y - state.ship.y) - p.radius;
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  function nearestAnomaly(range) {
    let best = null; let bd = range;
    for (const a of system.anomalies) {
      const d = Math.hypot(a.x - state.ship.x, a.y - state.ship.y) - a.radius;
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }
  function nearStation() {
    return Math.hypot(system.station.x - state.ship.x, system.station.y - state.ship.y) < system.station.radius + 90;
  }
  function nearGate() {
    return Math.hypot(system.gate.x - state.ship.x, system.gate.y - state.ship.y) < system.gate.radius + 60;
  }
  function scanRange() { return state.scannerUpgraded ? SHIP.scanRangeUpgraded : SHIP.scanRange; }

  function doScan() {
    const ship = state.ship;
    const p = nearestPlanet(scanRange());
    const a = p ? null : nearestAnomaly(scanRange());
    if (p && !p.discovered) {
      p.discovered = true; state.discoveries += 1; addScore(SCORE.perDiscovery);
      log(`Scanned ${p.name}: ${planetResourceList(p)}.`);
      banner(`DISCOVERED: ${p.name} — ${p.blurb}`);
      checkChart();
      return EVENT_DISCOVER;
    }
    if (a && !a.discovered) {
      a.discovered = true; state.anomaliesFound += 1; addScore(SCORE.perAnomaly);
      log(`Anomaly ${a.name}: ${a.blurb}`);
      banner(`ANOMALY: ${a.name} — ${a.blurb}`);
      checkChart();
      return EVENT_DISCOVER;
    }
    if (p) { log(`${p.name} already charted — ${planetResourceList(p)}.`); return EVENT_SCAN; }
    if (a) { log(`${a.name} already logged.`); return EVENT_SCAN; }
    return 0;
  }
  function doHarvest() {
    const p = nearestPlanet(scanRange());
    if (!p || !p.discovered) return 0;
    if (p.harvestLeft <= 0) { log(`${p.name} is depleted.`); return 0; }
    if (state.ship.cargoCount >= SHIP.cargoMax) { log('Cargo hold full — bank at Astraea Station.'); return 0; }
    const key = p.resources[(state.discoveries + p.harvestLeft) % p.resources.length];
    const amount = key === 'relic' ? 1 : 2;
    if (!cargoAdd(state.ship, key, amount)) return 0;
    p.harvestLeft -= 1;
    if (p.harvestLeft <= 0) p.harvested = true;
    log(`Harvested ${amount}x ${RESOURCES[key].name} from ${p.name}.`);
    return EVENT_HARVEST;
  }
  function doBank() {
    const cargo = cargoClear(state.ship);
    let earned = 0;
    for (const [k, n] of Object.entries(cargo)) earned += RESOURCES[k].value * n;
    if (earned === 0) { log('Cargo empty — nothing to bank.'); return 0; }
    state.credits += earned; addScore(earned * SCORE.perCredit);
    log(`Banked cargo for ${earned} credits at Astraea Station.`);
    banner(`BANKED +${earned} CR — cargo sold`);
    return EVENT_BANK;
  }
  function checkChart() {
    if (state.chartDone) return;
    if (state.discoveries >= 7 && state.anomaliesFound >= 3) {
      state.chartDone = true; addScore(SCORE.chartBonus);
      log('STAR CHART COMPLETE — every world and anomaly found!');
      banner('STAR CHART COMPLETE  +500');
    }
  }
  function end(reason) {
    if (state.over) return;
    state.over = true; state.overReason = reason;
    state.score += state.credits;
    log(reason);
  }

  function reset() {
    const fresh = createSystem(createRandom(state.seed));
    system = fresh;
    state.system = fresh;
    state.ship = createShip();
    state.timeLeft = EXPEDITION.seconds;
    state.credits = EXPEDITION.startCredits;
    state.score = 0; state.discoveries = 0; state.anomaliesFound = 0;
    state.chartDone = false; state.over = false; state.overReason = '';
    state.log = ['Expedition started. Chart all 7 planets and 3 anomalies.'];
    state.banner = 'ASTRAEA DRIFT — chart the system';
    state.bannerT = 3.5;
    state.scanT = 0; state.scanTarget = null; state.harvestT = 0; state.harvestTarget = null;
    state.scannerUpgraded = false; state.particles = []; state.shake = 0;
    state.elapsed = 0; state.warped = false; state.strandT = 0;
  }
  reset();

  function step(dt, ctl, attract) {
    // Attract mode (title screen): only the system drifts — no clock, no fuel.
    if (attract) {
      for (const p of system.planets) {
        p.angle += p.orbitSpeed * dt;
        p.x = WORLD.sunX + Math.cos(p.angle) * p.orbit;
        p.y = WORLD.sunY + Math.sin(p.angle) * p.orbit * 0.72;
      }
      return 0;
    }
    if (state.over) return 0;
    let events = 0;
    state.elapsed += dt;
    state.timeLeft -= dt;
    if (state.bannerT > 0) state.bannerT -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);
    // Planets drift slowly on their orbits.
    for (const p of system.planets) {
      p.angle += p.orbitSpeed * dt;
      p.x = WORLD.sunX + Math.cos(p.angle) * p.orbit;
      p.y = WORLD.sunY + Math.sin(p.angle) * p.orbit * 0.72;
    }
    for (const a of system.asteroids) {
      a.x += a.vx * dt; a.y += a.vy * dt; a.angle += a.spin * dt;
      if (a.x < 100 || a.x > WORLD.width - 100) a.vx *= -1;
      if (a.y < 100 || a.y > WORLD.height - 100) a.vy *= -1;
    }
    stepShip(state.ship, ctl, dt);
    // Engine particles.
    if (state.ship.thrusting) {
      state.particles.push({
        x: state.ship.x - Math.cos(state.ship.angle) * 20,
        y: state.ship.y - Math.sin(state.ship.angle) * 20,
        vx: -Math.cos(state.ship.angle) * 90 + (Math.random() - 0.5) * 40,
        vy: -Math.sin(state.ship.angle) * 90 + (Math.random() - 0.5) * 40,
        life: 0.5, max: 0.5, size: 3,
      });
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
    // Sun is hot: damage close in.
    const sunD = Math.hypot(state.ship.x - WORLD.sunX, state.ship.y - WORLD.sunY);
    if (sunD < WORLD.sunR + 70 && damage(state.ship, 12 * dt)) {
      log('WARNING: solar heat is burning the hull!');
      events |= EVENT_HIT; state.shake = 0.4;
    }
    // Asteroid hits.
    for (const a of system.asteroids) {
      const d = Math.hypot(a.x - state.ship.x, a.y - state.ship.y);
      if (d < a.radius + SHIP.radius) {
        if (damage(state.ship, 14)) {
          log('Hull strike — asteroid impact!');
          events |= EVENT_HIT; state.shake = 0.6;
          state.ship.vx += (state.ship.x - a.x) / (d || 1) * 160;
          state.ship.vy += (state.ship.y - a.y) / (d || 1) * 160;
        }
        break;
      }
    }
    // Fuel caches.
    for (const c of system.fuelCaches) {
      if (!c.taken && Math.hypot(c.x - state.ship.x, c.y - state.ship.y) < c.radius + SHIP.radius + 6) {
        c.taken = true; state.ship.fuel = Math.min(SHIP.fuelMax, state.ship.fuel + 45);
        log('Fuel cache found — +45 fuel.'); banner('FUEL CACHE  +45');
        events |= EVENT_FUEL;
      }
    }
    // Scan / harvest progress (hold E / F, or click buttons).
    const target = nearestPlanet(scanRange()) ?? nearestAnomaly(scanRange());
    state.scanTarget = target;
    if (ctl.scan && target) {
      state.scanT += dt;
      state.ship.scanPulse += dt;
      if (state.scanT >= 2.2) { state.scanT = 0; events |= doScan(); }
    } else state.scanT = 0;
    if (ctl.harvest && target && target.discovered) {
      state.harvestT += dt;
      if (state.harvestT >= 3.0) { state.harvestT = 0; events |= doHarvest(); }
    } else state.harvestT = 0;
    // Station: bank + shop. Gate: warp to the far sector.
    if (ctl.bank && nearStation()) events |= doBank();
    if (ctl.buyFuel && nearStation() && state.credits >= COSTS.fuelUnit * 10 && state.ship.fuel < SHIP.fuelMax) {
      state.credits -= 10; state.ship.fuel = Math.min(SHIP.fuelMax, state.ship.fuel + 25);
      log('Bought fuel — +25.'); events |= EVENT_FUEL;
    }
    if (ctl.buyRepair && nearStation() && state.credits >= COSTS.repairUnit * 10 && state.ship.hull < SHIP.hullMax) {
      state.credits -= 20; state.ship.hull = Math.min(SHIP.hullMax, state.ship.hull + 30);
      log('Hull repaired — +30.');
    }
    if (ctl.buyScanner && nearStation() && !state.scannerUpgraded && state.credits >= COSTS.scanner) {
      state.credits -= COSTS.scanner; state.scannerUpgraded = true;
      log('Scanner upgraded — range 420.'); banner('SCANNER UPGRADED');
    }
    if (ctl.warp && nearGate() && !state.warped) {
      state.warped = true;
      state.ship.x = WORLD.width - 900; state.ship.y = 700;
      state.ship.vx = 0; state.ship.vy = 0;
      log('Warped to the far sector — richer finds, longer way home.');
      banner('WARP COMPLETE — far sector');
      events |= EVENT_WARP;
    }
    if (state.ship.fuel <= 0 && Math.hypot(state.ship.vx, state.ship.vy) < 8 && !nearStation()) {
      // Drifting with no fuel and no speed: the expedition strands.
      state.strandT = (state.strandT ?? 0) + dt;
      if (state.strandT > 6) end('Stranded — out of fuel, adrift in the dark.');
    } else state.strandT = 0;
    if (state.ship.hull <= 0) end('Hull destroyed — the Astraea is lost.');
    else if (state.timeLeft <= 0) end(state.chartDone ? 'Expedition complete — chart finished, time up.' : 'Time up — the expedition window closed.');
    if (state.over) events |= EVENT_OVER;
    return events;
  }

  return {
    state, reset, step, log, banner,
    nearestPlanet, nearestAnomaly, nearStation, nearGate, scanRange,
    doScan, doHarvest, doBank,
  };
}
export { STEP };
