export type MapView = { x: number; y: number; scale: number };
export type ViewSize = { width: number; height: number };

export function fitMapScale(view: ViewSize, world: ViewSize) {
  return Math.min(view.width / world.width, view.height / world.height);
}

/**
 * The one scale the home map is shown at: a little more than the map needs to fill the
 * screen, so the surroundings are visible and the whole map is reached by dragging.
 * There is no zoom path, so this stays clamped near the screen size.
 */
export function browseMapScale(view: ViewSize, world: ViewSize) {
  const fit = fitMapScale(view, world);
  const cover = Math.max(view.width / world.width, view.height / world.height);
  // Never below cover: a tall narrow phone must not show an empty strip above or below the map.
  return Math.max(cover, Math.min(Math.max(cover * 1.05, fit), fit * 2.2));
}

/** Camera offset that puts a world point in the middle of the screen, kept inside the map. */
export function centerMapOn(view: ViewSize, world: ViewSize, scale: number, point: { x: number; y: number }): MapView {
  return boundMapView({ x: view.width / 2 - point.x * scale, y: view.height / 2 - point.y * scale, scale }, view, world);
}

export function boundMapView(position: MapView, view: ViewSize, world: ViewSize): MapView {
  const bound = (offset: number, viewport: number, extent: number) =>
    extent <= viewport ? (viewport - extent) / 2 : Math.max(viewport - extent, Math.min(0, offset));
  return {
    ...position,
    x: bound(position.x, view.width, world.width * position.scale),
    y: bound(position.y, view.height, world.height * position.scale),
  };
}

export function followMapPlayer(position: MapView, view: ViewSize, world: ViewSize, player: { x: number; y: number }) {
  const marginX = Math.min(120, view.width / 3);
  const marginY = Math.min(160, view.height / 3);
  const screenX = player.x * position.scale + position.x;
  const screenY = player.y * position.scale + position.y;
  const shift = (screen: number, size: number, margin: number) =>
    screen < margin ? margin - screen : screen > size - margin ? size - margin - screen : 0;
  return boundMapView({
    ...position,
    x: position.x + shift(screenX, view.width, marginX),
    y: position.y + shift(screenY, view.height, marginY),
  }, view, world);
}

export type MapRegion = { left: number; top: number; right: number; bottom: number };

/**
 * The view that shows a whole map region, with a little of its surroundings, in the free
 * screen area between a top bar and a bottom bar (their heights in screen px). It zooms in
 * until the map covers the screen, so nothing outside the map shows, for as long as the
 * screen. The map always fills the whole screen, even when that cuts the region's edges.
 */
export function fitMapRegion(view: ViewSize, region: MapRegion, bars: { top: number; bottom: number }, world: ViewSize, margin = 28): MapView {
  const free = Math.max(1, view.height - bars.top - bars.bottom);
  const width = region.right - region.left, height = region.bottom - region.top;
  const roomy = Math.min(view.width / (width + margin * 2), free / (height + margin * 2));
  const cover = Math.max(view.width / world.width, view.height / world.height);
  // Never smaller than the screen in either direction: no empty strip beside the map.
  const scale = Math.max(roomy, cover);
  return boundMapView({
    scale,
    x: view.width / 2 - (region.left + region.right) / 2 * scale,
    y: bars.top + free / 2 - (region.top + region.bottom) / 2 * scale,
  }, view, world);
}

/** The home map is seen from above, leaning back by this much, as if from a low-flying camera. */
export const OVERVIEW_TILT = { degrees: 14, perspective: 2600 };

/**
 * The view that shows the whole map at once between a top bar and a bottom bar. The lean makes
 * the near (bottom) edge wider than the flat map, so the scale leaves room for that edge too.
 */
export function overviewMapView(view: ViewSize, world: ViewSize, bars: { top: number; bottom: number }, tilt = OVERVIEW_TILT): MapView {
  const free = Math.max(1, view.height - bars.top - bars.bottom);
  const angle = tilt.degrees * Math.PI / 180, half = world.height / 2;
  const depth = half * Math.sin(angle), flat = half * Math.cos(angle);
  // How far the far (top) and near (bottom) edges are drawn from the map's centre, and the near edge's widening.
  const spread = tilt.perspective / (tilt.perspective - depth);
  const top = flat * tilt.perspective / (tilt.perspective + depth), bottom = flat * spread;
  const scale = Math.min(view.width / (world.width * spread), free / (top + bottom));
  return { scale, x: (view.width - world.width * scale) / 2, y: bars.top + (free - (top + bottom) * scale) / 2 - (half - top) * scale };
}
