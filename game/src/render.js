// ALL canvas drawing: starfield, sun, planets, ship, particles, HUD, minimap,
// log panel, and the title / pause / expedition-report screens.
import { PALETTE, PLANET_TYPES, RESOURCES, SHIP, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg || 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
}
function text(ctx, s, x, y, size, color, align, weight) {
  ctx.font = `${weight || 400} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color || PALETTE.text;
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'top';
  ctx.fillText(s, x, y);
}
function circle(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = VIEW.width * dpr; canvas.height = VIEW.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function camera(state) {
    const s = state.ship;
    let cx = s.x - VIEW.width / 2; let cy = s.y - VIEW.height / 2;
    cx = Math.max(0, Math.min(WORLD.width - VIEW.width, cx));
    cy = Math.max(0, Math.min(WORLD.height - VIEW.height, cy));
    if (state.shake > 0) { cx += (Math.random() - 0.5) * state.shake * 18; cy += (Math.random() - 0.5) * state.shake * 18; }
    return { x: cx, y: cy, scale: canvas.clientWidth / VIEW.width || 1 };
  }
  function drawPlanet(ctx2, p, cam) {
    const x = p.x - cam.x; const y = p.y - cam.y;
    if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) return;
    const t = PLANET_TYPES[p.type];
    const g = ctx2.createRadialGradient(x - p.radius * 0.3, y - p.radius * 0.3, p.radius * 0.1, x, y, p.radius);
    g.addColorStop(0, t.color); g.addColorStop(1, '#0a0f1e');
    circle(ctx2, x, y, p.radius, g);
    ctx2.fillStyle = t.land;
    ctx2.beginPath(); ctx2.arc(x - p.radius * 0.25, y - p.radius * 0.1, p.radius * 0.28, 0, Math.PI * 2); ctx2.fill();
    ctx2.beginPath(); ctx2.arc(x + p.radius * 0.3, y + p.radius * 0.25, p.radius * 0.18, 0, Math.PI * 2); ctx2.fill();
    if (p.type === 'ringed') {
      ctx2.strokeStyle = 'rgba(200,180,255,0.7)'; ctx2.lineWidth = 4;
      ctx2.beginPath(); ctx2.ellipse(x, y, p.radius * 1.7, p.radius * 0.45, -0.4, 0, Math.PI * 2); ctx2.stroke();
    }
    if (p.type === 'gas') {
      ctx2.strokeStyle = 'rgba(255,255,255,0.25)'; ctx2.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) { ctx2.beginPath(); ctx2.ellipse(x, y + i * p.radius * 0.4, p.radius * 0.95, p.radius * 0.12, 0, 0, Math.PI * 2); ctx2.stroke(); }
    }
    if (!p.discovered) {
      ctx2.strokeStyle = 'rgba(127,231,255,0.55)'; ctx2.setLineDash([6, 6]); ctx2.lineWidth = 1.5;
      ctx2.beginPath(); ctx2.arc(x, y, p.radius + 10, 0, Math.PI * 2); ctx2.stroke(); ctx2.setLineDash([]);
    }
    text(ctx2, p.name, x, y + p.radius + 8, 13, p.discovered ? PALETTE.text : PALETTE.accent, 'center', 600);
    if (p.discovered) text(ctx2, PLANET_TYPES[p.type].label, x, y + p.radius + 26, 11, PALETTE.muted, 'center');
  }
  function drawShip(ctx2, ship, cam) {
    const x = ship.x - cam.x; const y = ship.y - cam.y;
    ctx2.save(); ctx2.translate(x, y); ctx2.rotate(ship.angle);
    if (ship.thrusting) {
      ctx2.fillStyle = '#ffb454';
      ctx2.beginPath(); ctx2.moveTo(-16, -6); ctx2.lineTo(-30 - Math.random() * 10, 0); ctx2.lineTo(-16, 6); ctx2.closePath(); ctx2.fill();
    }
    ctx2.fillStyle = ship.invulnerable > 0 && Math.floor(performance.now() / 120) % 2 === 0 ? '#8fb8d8' : '#dfe9f5';
    ctx2.beginPath(); ctx2.moveTo(22, 0); ctx2.lineTo(-12, -10); ctx2.lineTo(-6, 0); ctx2.lineTo(-12, 10); ctx2.closePath(); ctx2.fill();
    ctx2.fillStyle = '#7fe7ff'; ctx2.fillRect(-14, -16, 10, 4); ctx2.fillRect(-14, 12, 10, 4);
    ctx2.fillStyle = '#123'; ctx2.beginPath(); ctx2.arc(8, 0, 4, 0, Math.PI * 2); ctx2.fill();
    ctx2.restore();
    if (ship.scanPulse > 0) {
      const r = (3 - ship.scanPulse) * 160;
      ctx2.strokeStyle = `rgba(127,231,255,${Math.max(0, ship.scanPulse / 3)})`;
      ctx2.lineWidth = 2; ctx2.beginPath(); ctx2.arc(x, y, r, 0, Math.PI * 2); ctx2.stroke();
    }
  }
  function drawMinimap(state) {
    const mw = 210; const mh = 140; const x0 = VIEW.width - mw - 16; const y0 = 16;
    ctx.fillStyle = PALETTE.panel; ctx.fillRect(x0, y0, mw, mh);
    ctx.strokeStyle = PALETTE.panelBorder; ctx.strokeRect(x0, y0, mw, mh);
    const sx = mw / WORLD.width; const sy = mh / WORLD.height;
    circle(ctx, x0 + WORLD.sunX * sx, y0 + WORLD.sunY * sy, 6, '#ffb454');
    for (const p of state.system.planets) {
      circle(ctx, x0 + p.x * sx, y0 + p.y * sy, 3.5, p.discovered ? PLANET_TYPES[p.type].color : '#7fe7ff');
    }
    for (const a of state.system.anomalies) if (a.discovered) circle(ctx, x0 + a.x * sx, y0 + a.y * sy, 3, '#c07fff');
    circle(ctx, x0 + state.system.station.x * sx, y0 + state.system.station.y * sy, 3, PALETTE.good);
    circle(ctx, x0 + state.system.gate.x * sx, y0 + state.system.gate.y * sy, 3, '#ff9de2');
    circle(ctx, x0 + state.ship.x * sx, y0 + state.ship.y * sy, 4, '#ffffff');
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    const cam = camera(state);
    ctx.strokeRect(x0 + cam.x * sx, y0 + cam.y * sy, VIEW.width * sx, VIEW.height * sy);
    text(ctx, 'STAR MAP', x0 + 6, y0 + mh + 6, 10, PALETTE.muted);
  }
  function drawHud(state, screen) {
    const s = state.ship;
    ctx.fillStyle = PALETTE.panel; ctx.fillRect(0, 0, VIEW.width, 64);
    ctx.strokeStyle = PALETTE.panelBorder; ctx.beginPath(); ctx.moveTo(0, 64); ctx.lineTo(VIEW.width, 64); ctx.stroke();
    text(ctx, 'ASTRAEA DRIFT', 16, 10, 17, PALETTE.text, 'left', 700);
    text(ctx, `SOL ${Math.max(0, Math.ceil(state.timeLeft))}s left`, 16, 34, 12, state.timeLeft < 60 ? PALETTE.danger : PALETTE.muted);
    text(ctx, 'FUEL', 240, 12, 11, PALETTE.muted); bar(ctx, 240, 28, 130, 10, s.fuel / SHIP.fuelMax, s.fuel < 25 ? PALETTE.danger : PALETTE.accent);
    text(ctx, `${Math.round(s.fuel)}`, 376, 26, 12, PALETTE.text);
    text(ctx, 'HULL', 420, 12, 11, PALETTE.muted); bar(ctx, 420, 28, 130, 10, s.hull / SHIP.hullMax, s.hull < 30 ? PALETTE.danger : PALETTE.good);
    text(ctx, `${Math.round(s.hull)}`, 556, 26, 12, PALETTE.text);
    text(ctx, `CREDITS ${state.credits} CR`, 620, 12, 13, PALETTE.gold, 'left', 700);
    const cargo = Object.entries(s.cargo).map(([k, n]) => `${RESOURCES[k].short} x${n}`).join('  ') || 'empty';
    text(ctx, `CARGO ${s.cargoCount}/${SHIP.cargoMax} — ${cargo}`, 620, 34, 12, PALETTE.muted);
    text(ctx, `CHART ${state.discoveries}/7  ANOMALIES ${state.anomaliesFound}/3`, 980, 12, 12, PALETTE.accent, 'left', 600);
    text(ctx, `SCORE ${state.score}`, 980, 34, 12, PALETTE.text);
    // Log panel, bottom-left.
    ctx.fillStyle = PALETTE.panel; ctx.fillRect(16, VIEW.height - 128, 430, 112);
    ctx.strokeStyle = PALETTE.panelBorder; ctx.strokeRect(16, VIEW.height - 128, 430, 112);
    text(ctx, 'SHIP LOG', 28, VIEW.height - 120, 11, PALETTE.accent, 'left', 700);
    state.log.slice(0, 4).forEach((line, i) => text(ctx, line, 28, VIEW.height - 98 + i * 20, 12, i === 0 ? PALETTE.text : PALETTE.muted));
    // Scan / harvest prompt.
    if (screen === SCREEN_PLAY && state.scanTarget) {
      const t = state.scanTarget;
      const label = t.discovered === false ? 'Hold E — SCAN' : 'Hold E — rescan   Hold F — HARVEST';
      ctx.fillStyle = 'rgba(127,231,255,0.14)'; ctx.fillRect(VIEW.width / 2 - 190, VIEW.height - 190, 380, 34);
      ctx.strokeStyle = PALETTE.accent; ctx.strokeRect(VIEW.width / 2 - 190, VIEW.height - 190, 380, 34);
      text(ctx, `${t.name} in range — ${label}`, VIEW.width / 2, VIEW.height - 180, 13, PALETTE.text, 'center', 600);
      if (state.scanT > 0) bar(ctx, VIEW.width / 2 - 120, VIEW.height - 156, 240, 5, state.scanT / 2.2, PALETTE.accent);
      else if (state.harvestT > 0) bar(ctx, VIEW.width / 2 - 120, VIEW.height - 156, 240, 5, state.harvestT / 3.0, PALETTE.gold);
    }
    if (state.bannerT > 0) {
      ctx.fillStyle = 'rgba(5,10,20,0.8)';
      const w = ctx.measureText(state.banner).width + 40;
      ctx.fillRect(VIEW.width / 2 - w / 2, 84, w, 36);
      ctx.strokeStyle = PALETTE.accent; ctx.strokeRect(VIEW.width / 2 - w / 2, 84, w, 36);
      text(ctx, state.banner, VIEW.width / 2, 94, 14, PALETTE.accent, 'center', 700);
    }
  }
  function drawWorld(state) {
    const cam = camera(state);
    ctx.fillStyle = PALETTE.space; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const st of state.system.stars) {
      const x = st.x - cam.x * (0.3 + st.layer * 0.25); const y = st.y - cam.y * (0.3 + st.layer * 0.25);
      const wx = ((x % VIEW.width) + VIEW.width) % VIEW.width; const wy = ((y % VIEW.height) + VIEW.height) % VIEW.height;
      ctx.globalAlpha = 0.4 + 0.3 * Math.sin(performance.now() / 600 + st.tw);
      circle(ctx, wx, wy, st.size, '#ffffff');
    }
    ctx.globalAlpha = 1;
    // Sun with glow.
    const sunX = WORLD.sunX - cam.x; const sunY = WORLD.sunY - cam.y;
    const glow = ctx.createRadialGradient(sunX, sunY, WORLD.sunR * 0.4, sunX, sunY, WORLD.sunR * 2.2);
    glow.addColorStop(0, 'rgba(255,180,84,0.5)'); glow.addColorStop(1, 'rgba(255,180,84,0)');
    ctx.fillStyle = glow; ctx.fillRect(sunX - WORLD.sunR * 2.2, sunY - WORLD.sunR * 2.2, WORLD.sunR * 4.4, WORLD.sunR * 4.4);
    circle(ctx, sunX, sunY, WORLD.sunR, '#ffb454');
    circle(ctx, sunX, sunY, WORLD.sunR * 0.82, '#ffcf7d');
    // Orbits.
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    for (const p of state.system.planets) { ctx.beginPath(); ctx.ellipse(WORLD.sunX - cam.x, WORLD.sunY - cam.y, p.orbit, p.orbit * 0.72, 0, 0, Math.PI * 2); ctx.stroke(); }
    for (const p of state.system.planets) drawPlanet(ctx, p, cam);
    for (const a of state.system.anomalies) {
      const x = a.x - cam.x; const y = a.y - cam.y;
      ctx.strokeStyle = a.discovered ? '#c07fff' : 'rgba(192,127,255,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, a.radius + Math.sin(performance.now() / 400) * 4, 0, Math.PI * 2); ctx.stroke();
      text(ctx, a.discovered ? a.name : '?', x, y - 8, 13, '#c07fff', 'center', 700);
    }
    for (const c of state.system.fuelCaches) {
      if (c.taken) continue;
      const x = c.x - cam.x; const y = c.y - cam.y;
      ctx.fillStyle = '#7fe7ff'; ctx.fillRect(x - 9, y - 9, 18, 18);
      text(ctx, 'FUEL', x, y + 14, 10, PALETTE.accent, 'center', 700);
    }
    // Station.
    const stX = state.system.station.x - cam.x; const stY = state.system.station.y - cam.y;
    ctx.strokeStyle = PALETTE.good; ctx.lineWidth = 2; ctx.strokeRect(stX - 26, stY - 14, 52, 28);
    ctx.fillStyle = PALETTE.good; ctx.fillRect(stX - 6, stY - 24, 12, 10);
    text(ctx, 'ASTRAEA STATION — dock: B bank, 1 fuel, 2 repair, 3 scanner', stX, stY + 22, 11, PALETTE.good, 'center');
    // Warp gate.
    const gX = state.system.gate.x - cam.x; const gY = state.system.gate.y - cam.y;
    ctx.strokeStyle = '#ff9de2'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(gX, gY, state.system.gate.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,157,226,0.25)'; ctx.beginPath(); ctx.arc(gX, gY, state.system.gate.radius - 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'WARP GATE — press G', gX, gY + state.system.gate.radius + 8, 11, '#ff9de2', 'center', 700);
    // Asteroids.
    ctx.fillStyle = '#8a7f72';
    for (const a of state.system.asteroids) {
      const x = a.x - cam.x; const y = a.y - cam.y;
      if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a.angle);
      ctx.beginPath(); ctx.moveTo(-a.radius, -a.radius * 0.4); ctx.lineTo(-a.radius * 0.3, -a.radius); ctx.lineTo(a.radius, -a.radius * 0.5); ctx.lineTo(a.radius * 0.7, a.radius * 0.7); ctx.lineTo(-a.radius * 0.6, a.radius * 0.8); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // Particles.
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      circle(ctx, pt.x - cam.x, pt.y - cam.y, pt.size, '#ffb454');
    }
    ctx.globalAlpha = 1;
    drawShip(ctx, state.ship, cam);
    return cam;
  }
  function overlay(title, lines, foot) {
    ctx.fillStyle = 'rgba(3,6,14,0.72)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, title, VIEW.width / 2, 150, 44, PALETTE.text, 'center', 800);
    lines.forEach((l, i) => text(ctx, l, VIEW.width / 2, 230 + i * 28, 16, i === 0 ? PALETTE.accent : PALETTE.muted, 'center'));
    text(ctx, foot, VIEW.width / 2, 560, 15, PALETTE.text, 'center', 600);
  }
  function draw(state, screen, best) {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    if (screen === SCREEN_TITLE) {
      drawWorld(state); drawHud(state, screen);
      overlay('ASTRAEA DRIFT', [
        'Chart a procedurally generated star system before the clock runs out.',
        'W / ↑ thrust · A D steer · S brake · mouse steers while held',
        'E scan a world · F harvest · B bank at the station · G warp gate',
        '1 buy fuel · 2 repair hull · 3 upgrade scanner · P pause · M mute',
      ], `Press SPACE or click to launch — best score ${best}`);
      return;
    }
    drawWorld(state); drawHud(state, screen);
    if (screen === SCREEN_PAUSED) overlay('PAUSED', ['The expedition waits. Fuel and time are frozen.'], 'Press P or SPACE to resume');
    if (screen === SCREEN_OVER) {
      const s = state;
      overlay('EXPEDITION REPORT', [
        s.overReason,
        `Score ${s.score}   Credits banked ${s.credits}   Discoveries ${s.discoveries}/7   Anomalies ${s.anomaliesFound}/3`,
        s.chartDone ? 'STAR CHART COMPLETE — every world found.' : 'The chart is unfinished. Some worlds are still out there.',
        `Best score ${Math.max(best, s.score)}`,
      ], 'Press R or SPACE to fly again');
    }
  }
  return { draw, camera };
}
