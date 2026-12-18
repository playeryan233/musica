import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { Focus, Minus, Plus } from 'lucide-react';
import { destinations } from '../../app/destinations';
import { initialView, project, wrapLongitude, type Point } from './geometry';
import { loadTextures, renderer } from './render';

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

const compact = matchMedia('(max-width: 760px), (max-width: 960px) and (orientation: portrait)');
const maxRatio = () => compact.matches ? 1.2 : 1.65;

interface GlobeProps {
  sun: Point;
  active: string;
  onActive: (id: string) => void;
}

export function Globe({ sun, active, onActive }: GlobeProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState(initialView);
  const [ratio, setRatio] = useState(1);
  const [moving, setMoving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [revision, refresh] = useState(0);
  const drag = useRef<{ x: number; y: number; view: Point; id: number } | null>(null);
  const engine = useRef<ReturnType<typeof renderer> | null>(null);
  const frame = useRef(0);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const node = canvas.current!;
    let disposed = false;
    const retry = () => refresh(x => x + 1);
    const lost = (event: Event) => {
      event.preventDefault();
      setReady(false);
    };
    node.addEventListener('webglcontextlost', lost);
    node.addEventListener('webglcontextrestored', retry);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(node);
    setFailed(false);
    loadTextures().then(images => {
      if (disposed) return;
      engine.current = renderer(node, images);
      setReady(true);
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame.current);
      node.removeEventListener('webglcontextlost', lost);
      node.removeEventListener('webglcontextrestored', retry);
      observer.disconnect();
      engine.current?.dispose();
      engine.current = null;
    };
  }, [revision]);

  useLayoutEffect(() => {
    if (ready && width) engine.current?.draw(view, sun, width, moving);
  }, [ready, width, view, sun, moving]);

  function rotate(from: Point, dx: number, dy: number) {
    setView({ lon: wrapLongitude(from.lon - dx), lat: clamp(from.lat + dy, -89, 89) });
  }

  function pointerMove(e: PointerEvent<HTMLCanvasElement>) {
    const start = drag.current;
    if (!start || start.id !== e.pointerId) return;
    const speed = 150 / width;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      rotate(start.view, (e.clientX - start.x) * speed, (e.clientY - start.y) * speed);
    });
  }

  function reset() {
    cancelAnimationFrame(frame.current);
    setRatio(1);
    setView(initialView);
  }

  function zoom(scale: number) {
    setRatio(n => clamp(n * scale, .72, maxRatio()));
  }

  useEffect(() => {
    const node = canvas.current!;
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey || compact.matches) return;
      event.preventDefault();
      zoom(Math.exp(-clamp(event.deltaY, -100, 100) * .0015));
    };
    function resize() { setRatio(value => Math.min(value, maxRatio())); }
    compact.addEventListener('change', resize);
    node.addEventListener('wheel', wheel, { passive: false });
    return () => {
      node.removeEventListener('wheel', wheel);
      compact.removeEventListener('change', resize);
    };
  }, []);

  return (
    <div className="atlas-stage">
      <div className="atlas-sphere" style={{ width: ratio * 100 + '%' }}>
        <canvas
          ref={canvas}
          className={'atlas-earth' + (ready ? ' ready' : '')}
          aria-label="三维地球，可拖动或使用方向键旋转，按 Home 复位"
          tabIndex={0}
          onKeyDown={e => {
            const delta: Record<string, [number, number]> = {
              ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, -15], ArrowDown: [0, 15],
            };
            if (delta[e.key]) rotate(view, ...delta[e.key]);
            else if (e.key === 'Home') reset();
            else if (e.key === '+' || e.key === '=') zoom(1.16);
            else if (e.key === '-') zoom(1 / 1.16);
            else return;
            e.preventDefault();
          }}
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, view };
            setMoving(true);
          }}
          onPointerMove={pointerMove}
          onLostPointerCapture={() => { drag.current = null; setMoving(false); }}
        />
        {failed && <button className="atlas-retry" onClick={() => refresh(x => x + 1)}>重新加载地球</button>}
        {destinations.map(city => {
          const { x, y, z } = project(city, view);
          if (z < .025) return null;
          // Keep the text on-screen near the limb, with its stem on the true location.
          const offset = x * width / (2 * 1.16);
          const limit = window.innerWidth / 2 - 62;
          const shift = clamp(offset, -limit, limit) - offset;
          return (
            <Link key={city.id} to={city.path} aria-label={city.name + ' · ' + city.title}
              className={'atlas-pin' + (active === city.id ? ' active' : '') + (y > .73 ? ' below' : '')}
              style={{ left: (1 + x) * 50 + '%', top: (1 - y) * 50 + '%', '--tint': city.accent, '--shift': shift + 'px' } as CSSProperties}
              onMouseEnter={() => onActive(city.id)} onMouseLeave={() => onActive('')}>
              <span className="pin-beacon" />
              <span className="pin-label"><city.icon size={16} fill="currentColor" />{city.name}</span>
            </Link>
          );
        })}
      </div>
      <div className="atlas-tools" aria-label="地球视图控制">
        <button aria-label="放大地球" title="放大地球" onClick={() => zoom(1.16)} disabled={ratio >= maxRatio()}><Plus /></button>
        <button aria-label="缩小地球" title="缩小地球" onClick={() => zoom(1 / 1.16)} disabled={ratio <= .72}><Minus /></button>
        <button aria-label="复位地球" title="复位地球" onClick={reset}><Focus /></button>
      </div>
    </div>
  );
}
