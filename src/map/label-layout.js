// Store occupied rectangles by screen cell so trying four sides stays local.
export function createLabelLayout(viewport) {
  const cells = new Map();
  const cellSize = 64;
  function visit(box, callback) {
    for (let x=Math.floor(box.x1/cellSize); x<=Math.floor(box.x2/cellSize); x++) {
      for (let y=Math.floor(box.y1/cellSize); y<=Math.floor(box.y2/cellSize); y++) {
        if (callback(x+','+y)) return true;
      }
    }
    return false;
  }
  function reserve(box) {
    visit(box, key => {
      if (!cells.has(key)) cells.set(key,[]);
      cells.get(key).push(box);
    });
  }
  function occupied(box) {
    return visit(box, key => cells.get(key)?.some(other =>
      other.x1 < box.x2 && box.x1 < other.x2 && other.y1 < box.y2 && box.y1 < other.y2));
  }
  function place({x,y}, width, height, selected) {
    if (x<0 || y<0 || x>viewport.x || y>viewport.y) return;
    const gap = 16, inset = 2;
    const middleX = Math.max(inset,Math.min(x-width/2,viewport.x-width-inset));
    const middleY = Math.max(inset,Math.min(y-height/2,viewport.y-height-inset));
    const candidates = [
      ['right',x+gap,middleY, gap,middleY-y+height/2],
      ['left',x-gap-width,middleY, -gap,middleY-y+height/2],
      ['top',middleX,y-gap-height, middleX-x+width/2,-gap],
      ['bottom',middleX,y+gap, middleX-x+width/2,gap],
    ];
    let fallback;
    for (const [direction,left,top,dx,dy] of candidates) {
      const box = {x1:left,y1:top,x2:left+width,y2:top+height};
      if (left<inset || top<inset || box.x2>viewport.x-inset || box.y2>viewport.y-inset) continue;
      const position = {direction,offset:[dx,dy],box};
      if (!occupied(box)) { reserve(box); return position; }
      fallback ??= position;
    }
    if (selected && fallback) { reserve(fallback.box); return fallback; }
  }
  return {reserve,place};
}

// The nearest feasible translation touches a viewport edge or a panel edge
// on each constrained axis. Check those offsets together for corner cases.
export function nearestVisibleOffset(target, viewport, panels) {
  const minX = viewport.left-target.left, maxX = viewport.right-target.right;
  const minY = viewport.top-target.top, maxY = viewport.bottom-target.bottom;
  if (minX>maxX || minY>maxY) return null;
  const xs = [Math.max(minX,Math.min(0,maxX))], ys = [Math.max(minY,Math.min(0,maxY))];
  for (const panel of panels) {
    xs.push(panel.left-target.right,panel.right-target.left);
    ys.push(panel.top-target.bottom,panel.bottom-target.top);
  }
  let best, distance = Infinity;
  for (const x of xs) for (const y of ys) {
    const squared = x*x+y*y;
    if (squared>=distance || x<minX || x>maxX || y<minY || y>maxY) continue;
    if (panels.some(p => target.left+x<p.right && target.right+x>p.left &&
      target.top+y<p.bottom && target.bottom+y>p.top)) continue;
    best = {x,y};
    distance = squared;
  }
  return best ?? null;
}
