import { useEffect, useRef, useState } from "react";
import {
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchRef,
} from "react-zoom-pan-pinch";
import mapImage from "@/assets/empty_grass_map.png.asset.json";
import { browseMapScale, centerMapOn } from "@/game/map-view";

const WORLD = { width: 1331, height: 1182 };
const OPENING_POINT = { x: WORLD.width * 0.4, y: WORLD.height * 0.5 };

/** The home scenery: one fixed-size map that can be dragged in every direction. */
export function HomeMapBackground() {
  const viewRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<ReactZoomPanPinchRef>(null);
  const [browse, setBrowse] = useState(1);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    const resize = () => {
      const size = { width: view.clientWidth, height: view.clientHeight };
      const scale = browseMapScale(size, WORLD);
      setBrowse(scale);
      const position = centerMapOn(size, WORLD, scale, OPENING_POINT);
      void zoomRef.current?.setTransform(position.x, position.y, scale, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(view);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={viewRef}
      data-testid="home-map-background"
      aria-label="Mining and racetrack map. Drag to look around."
      className="absolute inset-0 cursor-grab touch-none overflow-hidden bg-background select-none active:cursor-grabbing"
    >
      <TransformWrapper
        ref={zoomRef}
        initialScale={1}
        minScale={browse}
        maxScale={browse}
        centerZoomedOut
        disablePadding
        limitToBounds
        wheel={{ disabled: true }}
        pinch={{ disabled: true }}
        doubleClick={{ disabled: true }}
        panning={{ excluded: ["button", "a"] }}
      >
        <TransformComponent
          wrapperClass="map-zoom-viewport"
          contentClass="map-zoom-content"
        >
          <div
            data-testid="home-map-world"
            className="relative shrink-0"
            style={{ width: WORLD.width, height: WORLD.height }}
          >
            <img
              src={mapImage.url}
              alt="Open green grass field"
              draggable={false}
              fetchPriority="high"
              width={WORLD.width}
              height={WORLD.height}
              className="pointer-events-none block"
            />
          </div>
        </TransformComponent>
      </TransformWrapper>
    </div>
  );
}
