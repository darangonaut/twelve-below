import { useEffect, useRef } from 'react';
import { MapRenderer, type MapScene } from '@/rendering/MapRenderer';
import { tileX, tileY, type World } from '@/engine';
import { onFrame } from './game';

interface Props {
  world: World;
  getScene: () => MapScene;
  selected: number | null;
  onSelect?: (tile: number) => void;
  /** Enter nad vybraným políčkom. */
  onConfirm?: (tile: number) => void;
  /** Kam sa vystredí tlačidlo „Výprava“. */
  focus?: () => number;
  label: string;
}

/** Plátno s mapou: ťahanie, koliesko, dva prsty aj klávesnica. */
export function MapView({ world, getScene, selected, onSelect, onConfirm, focus, label }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<MapRenderer | null>(null);
  const sceneRef = useRef(getScene);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);

  const draw = () => rendererRef.current?.draw(sceneRef.current());

  useEffect(() => {
    sceneRef.current = getScene;
    draw();
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const renderer = new MapRenderer(canvas);
    rendererRef.current = renderer;
    let first = true;
    const observer = new ResizeObserver(() => {
      renderer.resize();
      if (first) renderer.fit();
      first = false;
      draw();
    });
    observer.observe(canvas);
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      renderer.zoom(Math.exp(-event.deltaY * 0.0016), event.offsetX, event.offsetY);
      draw();
    };
    canvas.addEventListener('wheel', wheel, { passive: false });
    const unsubscribe = onFrame(draw);
    // Písmo na plátne: po dočítaní fontov treba mapu prekresliť.
    void document.fonts.ready.then(draw);
    return () => {
      observer.disconnect();
      canvas.removeEventListener('wheel', wheel);
      unsubscribe();
    };
  }, []);

  const local = (event: React.PointerEvent) => {
    const box = canvasRef.current!.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  const pointerMove = (event: React.PointerEvent) => {
    const before = pointers.current.get(event.pointerId);
    const renderer = rendererRef.current;
    if (!before || !renderer) return;
    const now = local(event);
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      const distance = (p: { x: number; y: number }) => Math.hypot(p.x - other.x, p.y - other.y);
      renderer.zoom(
        distance(now) / Math.max(1, distance(before)),
        (now.x + other.x) / 2,
        (now.y + other.y) / 2,
      );
      moved.current += 100;
    } else {
      moved.current += Math.abs(now.x - before.x) + Math.abs(now.y - before.y);
      if (moved.current > 6) renderer.pan(now.x - before.x, now.y - before.y);
    }
    pointers.current.set(event.pointerId, now);
    draw();
  };

  const pointerUp = (event: React.PointerEvent) => {
    const known = pointers.current.delete(event.pointerId);
    if (!known || moved.current > 6 || event.type === 'pointercancel') return;
    const { x, y } = local(event);
    const tile = rendererRef.current?.tileAt(x, y, world);
    if (tile !== null && tile !== undefined) onSelect?.(tile);
  };

  const zoomBy = (factor: number) => {
    rendererRef.current?.zoom(factor);
    draw();
  };

  const keyDown = (event: React.KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
      event.key
    ];
    if (event.key === '+' || event.key === '-') zoomBy(event.key === '+' ? 1.4 : 1 / 1.4);
    else if (event.key === 'Enter' && selected !== null) onConfirm?.(selected);
    else if (step && onSelect) {
      const from = selected ?? focus?.() ?? world.pole;
      const x = Math.max(0, Math.min(world.width - 1, tileX(world, from) + step[0]!));
      const y = Math.max(0, Math.min(world.height - 1, tileY(world, from) + step[1]!));
      onSelect(y * world.width + x);
      rendererRef.current?.centreOn(x, y);
    } else return;
    event.preventDefault();
  };

  return (
    <div className="map">
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="application"
        aria-label={label}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          if (pointers.current.size === 0) moved.current = 0;
          pointers.current.set(event.pointerId, local(event));
        }}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={pointerUp}
        onKeyDown={keyDown}
      />
      <div className="map-tools">
        <button type="button" aria-label="Priblížiť mapu" onClick={() => zoomBy(1.5)}>
          +
        </button>
        <button type="button" aria-label="Oddialiť mapu" onClick={() => zoomBy(1 / 1.5)}>
          −
        </button>
        {focus && (
          <button
            type="button"
            className="wide"
            onClick={() => {
              const tile = focus();
              const renderer = rendererRef.current!;
              if (renderer.scale < 18) renderer.scale = 18;
              renderer.centreOn(tileX(world, tile) + 0.5, tileY(world, tile) + 0.5);
              draw();
            }}
          >
            Nájsť výpravu
          </button>
        )}
      </div>
    </div>
  );
}
