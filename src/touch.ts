export function onPress(node: HTMLButtonElement, action: () => void) {
  node.onpointerdown = event => {
    if (event.button === 0) action();
  };
  node.onclick = event => {
    // Keyboard and assistive activation don't have a preceding pointer press.
    if (event.detail === 0) action();
  };
}

export function allowNearMisses(field: HTMLElement) {
  field.addEventListener('contextmenu', event => event.preventDefault());
  field.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || event.button !== 0 || field.inert) return;
    if (event.target instanceof Element && event.target.closest('button')) return;

    // Only expand into empty space, never steal a direct hit from another toy.
    let nearest: HTMLButtonElement | undefined;
    let distance = 40;
    for (const toy of field.querySelectorAll('button')) {
      const {left,right,top,bottom} = toy.getBoundingClientRect();
      const dx = Math.max(left-event.clientX,0,event.clientX-right);
      const dy = Math.max(top-event.clientY,0,event.clientY-bottom);
      const gap = Math.hypot(dx,dy);
      if (gap < distance) {
        nearest = toy;
        distance = gap;
      }
    }
    // Keep the original pointer ID so drags can capture and follow this finger.
    nearest?.onpointerdown?.(event);
  });
}
