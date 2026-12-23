import { describe, expect, it } from 'vitest';
import { OVERVIEW_TILT, overviewMapView, boundMapView, browseMapScale, centerMapOn, fitMapScale, followMapPlayer } from './map-view';

import { MAP_ART, WORLD as world } from './map-size';
import { PX_PER_METRE } from '@/components/MapWidthRuler';

describe('map size', () => {
  it('is 70 metres from left to right and fully covered by the background picture', () => {
    expect(world.width / PX_PER_METRE).toBe(70);
    // The background picture covers the whole world, so no strip is left bare.
    expect(world).toEqual(MAP_ART);
  });
});

describe('map zoom and following', () => {
  it.each([{ width: 507, height: 790 }, { width: 1280, height: 1800 }])('fits the whole expanded map inside $width × $height', view => {
    const scale = fitMapScale(view, world);
    const position = boundMapView({ x: 0, y: 0, scale }, view, world);
    expect(position.x).toBeGreaterThanOrEqual(0);
    expect(position.y).toBeGreaterThanOrEqual(0);
    expect(position.x + world.width * scale).toBeLessThanOrEqual(view.width + .001);
    expect(position.y + world.height * scale).toBeLessThanOrEqual(view.height + .001);
  });

  it('follows the player in scaled screen coordinates without changing zoom', () => {
    const next = followMapPlayer({ x: 0, y: 0, scale: 2 }, { width: 507, height: 790 }, world, { x: 260, y: 560 });
    expect(next).toEqual({ x: -133, y: -490, scale: 2 });
  });

  it('keeps the full-map view stationary when the player walks', () => {
    const view = { width: 507, height: 790 };
    const position = boundMapView({ x: 0, y: 0, scale: fitMapScale(view, world) }, view, world);
    expect(followMapPlayer(position, view, world, { x: 285, y: 541 })).toEqual(position);
  });
});

describe('browsing the map by hand', () => {
  it.each([{ width: 507, height: 847 }, { width: 1280, height: 800 }])('shows the map a little larger than the screen at $width × $height', view => {
    const scale = browseMapScale(view, world);
    expect(scale).toBeGreaterThan(fitMapScale(view, world));
    // Bigger than the screen in both directions, so dragging reaches every corner.
    expect(world.width * scale).toBeGreaterThan(view.width);
    expect(world.height * scale).toBeGreaterThan(view.height);
  });

  it('never grows past a little more than the screen', () => {
    const view = { width: 507, height: 847 };
    expect(browseMapScale(view, world)).toBeLessThanOrEqual(fitMapScale(view, world) * 2.2 + 1e-9);
  });

  it('opens on the spot the player stands on', () => {
    const view = { width: 507, height: 847 };
    const scale = browseMapScale(view, world);
    const position = centerMapOn(view, world, scale, { x: 616, y: 640 });
    expect(position.x + 616 * scale).toBeCloseTo(view.width / 2, 6);
    expect(position.y + 640 * scale).toBeCloseTo(view.height / 2, 6);
  });

  it('keeps the marked spot on screen when the map cannot centre on it', () => {
    const view = { width: 507, height: 847 };
    const scale = browseMapScale(view, world);
    const position = centerMapOn(view, world, scale, { x: 503, y: 1077 });
    expect(position.x + 503 * scale).toBeCloseTo(view.width / 2, 6);
    const screenY = position.y + 1077 * scale;
    expect(screenY).toBeGreaterThan(0);
    expect(screenY).toBeLessThan(view.height);
    expect(position.y).toBeGreaterThanOrEqual(view.height - world.height * scale - 1e-9);
  });

  it('keeps the camera inside the map when the player stands at an edge', () => {
    const view = { width: 507, height: 847 };
    const scale = browseMapScale(view, world);
    expect(centerMapOn(view, world, scale, { x: 0, y: 0 })).toEqual({ x: 0, y: 0, scale });
  });
});
import { fitMapRegion } from './map-view';
import { RACE_BOUNDS } from './sim/race';

const raceWorld = { width: 1400, height: 1281 };
const bars = { top: 90, bottom: 96 };

describe('race track view', () => {
  it.each([[507, 790], [390, 700], [360, 780], [1280, 800]])('keeps the track on a %i×%i screen', (width, height) => {
    const v = fitMapRegion({ width, height }, RACE_BOUNDS, bars, raceWorld);
    // A phone narrower than the region crops its sides: the map fills the screen top to bottom instead.
    if (width >= 507) {
      expect(RACE_BOUNDS.left * v.scale + v.x).toBeGreaterThanOrEqual(-.01);
      expect(RACE_BOUNDS.right * v.scale + v.x).toBeLessThanOrEqual(width + .01);
    }
    if (height > width) {
      expect(RACE_BOUNDS.top * v.scale + v.y).toBeGreaterThanOrEqual(0);
      expect(RACE_BOUNDS.bottom * v.scale + v.y).toBeLessThanOrEqual(height);
    }
  });

  it.each([[507, 790], [600, 800], [760, 900]])('shows nothing outside the map on a %i×%i screen', (width, height) => {
    const v = fitMapRegion({ width, height }, RACE_BOUNDS, bars, raceWorld);
    expect(v.x).toBeLessThanOrEqual(.01);
    expect(v.y).toBeLessThanOrEqual(.01);
    expect(v.x + raceWorld.width * v.scale).toBeGreaterThanOrEqual(width - .01);
    expect(v.y + raceWorld.height * v.scale).toBeGreaterThanOrEqual(height - .01);
  });
});

describe('no empty area past the map', () => {
  const screens = [{ width: 507, height: 847 }, { width: 390, height: 844 }, { width: 360, height: 640 }, { width: 1280, height: 800 }, { width: 1920, height: 1080 }];
  const covers = (v: { x: number; y: number; scale: number }, view: { width: number; height: number }) => {
    expect(v.x).toBeLessThanOrEqual(1e-6);
    expect(v.y).toBeLessThanOrEqual(1e-6);
    expect(v.x + world.width * v.scale).toBeGreaterThanOrEqual(view.width - 1e-6);
    expect(v.y + world.height * v.scale).toBeGreaterThanOrEqual(view.height - 1e-6);
  };

  it.each(screens)('fills the screen opened from the Entry spot at $width × $height', view => {
    covers(fitMapRegion(view, RACE_BOUNDS, { top: 0, bottom: 0 }, world), view);
  });

  it.each(screens)('fills the home screen at $width × $height', view => {
    covers(centerMapOn(view, world, browseMapScale(view, world), { x: 616, y: 640 }), view);
  });
});

describe('seeing the whole map from above', () => {
  it.each([{ width: 507, height: 847 }, { width: 1280, height: 800 }, { width: 1400, height: 1281 }])('keeps every edge of the leaning map on a $width × $height screen', view => {
    const bars = { top: 60, bottom: 90 };
    const v = overviewMapView(view, world, bars);
    const t = OVERVIEW_TILT.degrees * Math.PI / 180, P = OVERVIEW_TILT.perspective;
    // Project the four corners the way the lean draws them, around the map's centre.
    for (const cx of [-1, 1]) for (const cy of [-1, 1]) {
      const y = cy * world.height / 2, k = P / (P + y * -Math.sin(t));
      const sx = v.x + (world.width / 2 + cx * world.width / 2 * k) * v.scale;
      const sy = v.y + (world.height / 2 + y * Math.cos(t) * k) * v.scale;
      expect(sx).toBeGreaterThanOrEqual(-.001);
      expect(sx).toBeLessThanOrEqual(view.width + .001);
      expect(sy).toBeGreaterThanOrEqual(bars.top - .001);
      expect(sy).toBeLessThanOrEqual(view.height - bars.bottom + .001);
    }
  });
});
