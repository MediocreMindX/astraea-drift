// The star system: one sun, seven original planets on orbits, asteroid belts,
// a home station, a warp gate to a richer far sector, derelict stations and
// anomalies. Pure data — no drawing, no DOM — so Node can import it for tests.
import { WORLD, RESOURCES } from './config.js';
import { pick, range, shuffle } from './random.js';

const PLANET_DEFS = [
  { name: 'Thessa', type: 'ocean', blurb: 'Shallow seas hide bio-luminescent reefs.', resources: ['bio', 'helium'] },
  { name: 'Kargul', type: 'desert', blurb: 'Dune seas of titanium-rich sand.', resources: ['titanium', 'helium'] },
  { name: 'Mirelle', type: 'ice', blurb: 'Frozen oceans; helium trapped in the ice.', resources: ['helium', 'bio'] },
  { name: 'Orrin', type: 'volcanic', blurb: 'Lava flows crack open xenocrystal veins.', resources: ['xeno', 'titanium'] },
  { name: 'Sable', type: 'ringed', blurb: 'Its rings are a graveyard of old freighters.', resources: ['relic', 'titanium'] },
  { name: 'Pyrrha', type: 'gas', blurb: 'Storm bands thick with harvestable helium.', resources: ['helium', 'xeno'] },
  { name: 'Nereid', type: 'toxic', blurb: 'Acid clouds, but the spores are priceless.', resources: ['bio', 'xeno'] },
];
const ANOMALIES = [
  { name: 'The Whisper', blurb: 'A signal that repeats your own callsign.' },
  { name: 'Hollow Star', blurb: 'A beacon with no power source, still lit.' },
  { name: 'Choir Reef', blurb: 'Crystals hum in harmony when scanned.' },
];

export function createSystem(random) {
  const planets = PLANET_DEFS.map((def, i) => {
    const angle = range(random, 0, Math.PI * 2);
    const orbit = 430 + i * 135 + range(random, -30, 30);
    const x = WORLD.sunX + Math.cos(angle) * orbit;
    const y = WORLD.sunY + Math.sin(angle) * orbit * 0.72;
    return {
      id: i, name: def.name, type: def.type, blurb: def.blurb,
      resources: def.resources.slice(), x, y, orbit, angle,
      radius: def.type === 'gas' ? 62 : 34 + random() * 18,
      orbitSpeed: (0.02 + random() * 0.03) * (i % 2 === 0 ? 1 : -1),
      discovered: false, harvested: false, harvestLeft: 2 + Math.floor(random() * 2),
    };
  });
  const far = shuffle(random, [0, 1, 2, 3, 4, 5, 6]).slice(0, 3);
  const anomalies = ANOMALIES.map((def, i) => ({
    id: i, name: def.name, blurb: def.blurb,
    x: range(random, 300, WORLD.width - 300), y: range(random, 300, WORLD.height - 300),
    radius: 26, discovered: false, far: far.includes(i),
  }));
  const asteroids = [];
  for (let i = 0; i < 90; i += 1) {
    const belt = pick(random, [0, 1]);
    const a = range(random, 0, Math.PI * 2);
    const r = belt === 0 ? range(random, 560, 640) : range(random, 980, 1080);
    asteroids.push({
      x: WORLD.sunX + Math.cos(a) * r, y: WORLD.sunY + Math.sin(a) * r * 0.72,
      radius: range(random, 8, 22), vx: range(random, -14, 14), vy: range(random, -14, 14),
      spin: range(random, -0.6, 0.6), angle: range(random, 0, Math.PI * 2),
    });
  }
  const stars = [];
  for (let i = 0; i < 340; i += 1) {
    stars.push({ x: range(random, 0, WORLD.width), y: range(random, 0, WORLD.height), layer: i % 3, size: range(random, 0.6, 2.2), tw: range(random, 0, Math.PI * 2) });
  }
  return {
    planets, anomalies, asteroids, stars,
    station: { x: WORLD.sunX + 260, y: WORLD.sunY - 180, radius: 34, name: 'Astraea Station' },
    gate: { x: WORLD.width - 220, y: 260, radius: 44, name: 'Warp Gate' },
    farZone: { x: WORLD.width - 700, y: 700, radius: 420 },
    fuelCaches: [
      { x: 700, y: 1900, radius: 20, taken: false },
      { x: 2900, y: 500, radius: 20, taken: false },
      { x: 1800, y: 300, radius: 20, taken: false },
    ],
    resourceValue: (key) => RESOURCES[key].value,
  };
}
export function planetResourceList(planet) {
  return planet.resources.map((k) => RESOURCES[k].name).join(', ');
}
