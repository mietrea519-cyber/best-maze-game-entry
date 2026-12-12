// Emberdeep — keyboard and mouse. Held directions walk continuously;
// a click asks the game to pathfind there. Buttons in the sidebar are
// hit-tested by the game through the same click callback.

const KEY_DIRS = {
  ArrowUp: 'n', KeyW: 'n',
  ArrowRight: 'e', KeyD: 'e',
  ArrowDown: 's', KeyS: 's',
  ArrowLeft: 'w', KeyA: 'w',
};

export function createInput(canvas, handlers) {
  const held = []; // direction names, most recent last

  window.addEventListener('keydown', (event) => {
    const dir = KEY_DIRS[event.code];
    if (dir) {
      event.preventDefault();
      if (!held.includes(dir)) held.push(dir);
      handlers.onDirectionKey(dir);
      return;
    }
    if (event.code === 'Space' || event.code === 'KeyC') {
      event.preventDefault();
      handlers.onCompass();
    } else if (event.code === 'Enter') handlers.onConfirm();
    else if (event.code === 'KeyR') handlers.onRestart();
    else if (event.code === 'KeyM') handlers.onMute();
    else if (event.code === 'KeyP' || event.code === 'Escape') handlers.onPause();
    else if (/^Digit[1-8]$/.test(event.code)) handlers.onPickLevel(Number(event.code.slice(5)) - 1);
  });

  window.addEventListener('keyup', (event) => {
    const dir = KEY_DIRS[event.code];
    if (!dir) return;
    const i = held.indexOf(dir);
    if (i >= 0) held.splice(i, 1);
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    handlers.onClick(x, y);
  });

  return {
    /** The direction to walk right now, or null. Latest key wins. */
    heldDirection: () => (held.length ? held[held.length - 1] : null),
    clearHeld: () => { held.length = 0; },
  };
}
