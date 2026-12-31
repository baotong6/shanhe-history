import {placeTitle} from '../search/index.js';
import {isLiterary} from '../utils/date.js';

// One geographically anchored bitmap moves and scales with Leaflet during gestures.
export function createOverviewDots(L, map, onChoose) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const pane = map.createPane('overview-dots');
  pane.style.zIndex = '590';
  pane.style.pointerEvents = 'none';
  canvas.tabIndex = 0;
  const instructions = '地图地点，使用左右方向键浏览，回车打开';
  canvas.setAttribute('aria-label', instructions);
  const tooltip = L.tooltip({direction:'right', offset:[8,0], className:'history-label'});
  const style = getComputedStyle(map.getContainer());
  const colors = Object.fromEntries(['scene','local','place','literature','history'].map(type =>
    [type, style.getPropertyValue('--marker-'+type).trim()]));
  let overlay, groups = [], highlighted;

  function highlight(group) {
    if (group === highlighted) return;
    highlighted = group;
    if (!group) {
      tooltip.remove();
      canvas.setAttribute('aria-label', instructions);
      return;
    }
    const {place} = group[0];
    const name = placeTitle(place);
    canvas.setAttribute('aria-label', name+'，'+instructions);
    const label = document.createElement('span');
    label.textContent = name;
    tooltip.setLatLng([place.anchor.lat, place.anchor.lon]).setContent(label).addTo(map);
  }

  function nearest(point, radius) {
    let closest, best = radius * radius;
    for (const group of groups) {
      const {x,y} = group[0];
      const distance = (x-point.x)**2 + (y-point.y)**2;
      if (distance <= best) { best = distance; closest = group; }
    }
    return closest;
  }

  map.on('mousemove', event => {
    if (groups.length && document.activeElement !== canvas)
      highlight(nearest(event.layerPoint, 7));
  });
  map.on('mouseout movestart', () => highlight(undefined));
  canvas.onfocus = () => highlight(groups[0]);
  canvas.onblur = () => highlight(undefined);
  canvas.onkeydown = event => {
    const index = groups.indexOf(highlighted);
    if (!groups.length) return;
    if (event.key === 'Enter' || event.key === ' ') onChoose(highlighted ?? groups[0]);
    else if (event.key === 'ArrowRight') highlight(groups[(index+1) % groups.length]);
    else if (event.key === 'ArrowLeft') highlight(groups[(index-1+groups.length) % groups.length]);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  function clear() {
    highlight(undefined);
    overlay?.remove();
    groups = [];
  }

  function draw(items) {
    highlight(undefined);
    groups = items;
    const size = map.getSize();
    const pad = size.multiplyBy(.12).ceil();
    const origin = map.containerPointToLayerPoint(pad.multiplyBy(-1));
    const extent = size.add(pad.multiplyBy(2));
    const bounds = L.latLngBounds(map.layerPointToLatLng(origin), map.layerPointToLatLng(origin.add(extent)));
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.ceil(extent.x*scale), height = Math.ceil(extent.y*scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,extent.x,extent.y);
    for (const [item] of groups) {
      const {place,events} = item;
      let type = 'history';
      if (place.parentPlaceId) type = 'scene';
      else if (!events.length) type = place.localPlace ? 'local' : 'place';
      else if (place.groupName || events.every(isLiterary)) type = 'literature';
      else if (place.localPlace) type = 'local';
      ctx.beginPath();
      ctx.arc(item.x-origin.x, item.y-origin.y, 3.5, 0, Math.PI*2);
      ctx.strokeStyle = '#ffffff88';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = colors[type];
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#26382e';
      ctx.stroke();
    }
    // Leaflet's element overlay handles the CSS zoom transform for the canvas.
    if (!overlay) overlay = L.svgOverlay(canvas,bounds,{pane:'overview-dots'});
    else overlay.setBounds(bounds);
    if (!map.hasLayer(overlay)) overlay.addTo(map);
    if (document.activeElement === canvas) highlight(groups[0]);
  }
  return {draw, clear, nearest, get groups() { return groups; }};
}
