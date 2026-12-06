// Keyboard and mouse input. The world reads a plain control object every
// step; this module owns the browser listeners and the click buttons.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null; // {x, y} in canvas CSS pixels, consumed once
  let mouse = { x: 0, y: 0, down: false };

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.key.toLowerCase());
    if (e.key === ' ' || e.key === 'Enter') actions |= ACTION_CONFIRM;
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') actions |= ACTION_PAUSE;
    if (e.key === 'r' || e.key === 'R') actions |= ACTION_RESTART;
  }
  function onKeyUp(e) { keys.delete(e.key.toLowerCase()); }
  function onMouse(e) {
    const r = canvas.getBoundingClientRect();
    mouse = { x: e.clientX - r.left, y: e.clientY - r.top, down: e.buttons > 0 };
  }
  function onClick(e) {
    const r = canvas.getBoundingClientRect();
    click = { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouse);
  canvas.addEventListener('mousedown', onMouse);
  canvas.addEventListener('mouseup', onMouse);
  canvas.addEventListener('click', onClick);

  function control() {
    return {
      thrust: keys.has('w') || keys.has('arrowup') || mouse.down,
      left: keys.has('a') || keys.has('arrowleft'),
      right: keys.has('d') || keys.has('arrowright'),
      brake: keys.has('s') || keys.has('arrowdown'),
      scan: keys.has('e'),
      harvest: keys.has('f'),
      bank: keys.has('b'),
      buyFuel: keys.has('1'),
      buyRepair: keys.has('2'),
      buyScanner: keys.has('3'),
      warp: keys.has('g'),
      mouse,
    };
  }
  function takeActions() { const a = actions; actions = 0; return a; }
  function takeClick() { const c = click; click = null; return c; }
  // Mouse steer assist: point the ship toward the mouse while held.
  function steerToward(ship, viewScale, camX, camY) {
    if (!mouse.down) return;
    const wx = camX + mouse.x / viewScale;
    const wy = camY + mouse.y / viewScale;
    const want = Math.atan2(wy - ship.y, wx - ship.x);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += Math.max(-0.12, Math.min(0.12, diff));
  }
  return { control, takeActions, takeClick, steerToward };
}
