// Astraea Drift — every tuning number and colour in one place.
// The star system is a fixed 3600x2400 logical world; the camera follows the
// ship and the renderer scales the 1280x720 view to the window, so no rule
// below depends on the screen size.
export const WORLD = { width: 3600, height: 2400, sunX: 1800, sunY: 1200, sunR: 150 };
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const BEST_KEY = 'astraea-drift.best';

export const SHIP = {
  radius: 16, turn: 3.4, thrust: 340, drag: 0.35, maxSpeed: 420,
  fuelMax: 100, fuelBurn: 2.6, fuelIdle: 0.12, hullMax: 100,
  scanRange: 260, scanRangeUpgraded: 420, cargoMax: 24,
};
export const EXPEDITION = { seconds: 480, startFuel: 100, startCredits: 40 };
export const COSTS = { fuelUnit: 1, fuelRefill: 100, repairUnit: 2, scanner: 150 };
export const SCAN = { seconds: 2.2, harvestSeconds: 3.0, range: 260 };
export const SCORE = { perDiscovery: 120, perCredit: 1, perAnomaly: 200, chartBonus: 500 };

export const RESOURCES = {
  helium: { name: 'Helium-3', short: 'He-3', color: '#7fe7ff', value: 18 },
  titanium: { name: 'Titanium', short: 'Ti', color: '#c8d2dc', value: 22 },
  xeno: { name: 'Xenocrystals', short: 'Xe', color: '#c07fff', value: 55 },
  bio: { name: 'Bio-samples', short: 'Bio', color: '#7dff9e', value: 40 },
  relic: { name: 'Ancient Relic', short: 'Relic', color: '#ffc95e', value: 120 },
};

export const PLANET_TYPES = {
  ocean: { color: '#2e86c1', land: '#2ecc71', label: 'Ocean world' },
  desert: { color: '#d4a017', land: '#b9770e', label: 'Desert world' },
  ice: { color: '#aed6f1', land: '#d6eaf8', label: 'Ice world' },
  volcanic: { color: '#c0392b', land: '#e67e22', label: 'Volcanic world' },
  gas: { color: '#d8a05a', land: '#b07a3a', label: 'Gas giant' },
  ringed: { color: '#8e6fb8', land: '#6c4f9e', label: 'Ringed world' },
  toxic: { color: '#7cb342', land: '#558b2f', label: 'Toxic world' },
};

export const PALETTE = {
  space: '#05070f', panel: 'rgba(10,16,30,0.86)', panelBorder: '#2a3a5c',
  text: '#eaf0fa', muted: '#93a3bd', accent: '#7fe7ff', warn: '#ffb454',
  danger: '#ff5d5d', good: '#7dff9e', gold: '#ffc95e',
};
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
