import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ScoreView, SongMetadata } from '../songs/types';
import { buildTimeline } from '../practice/TimelineBuilder';
import { HighlightController } from '../practice/HighlightController';
import { ScrollController } from '../practice/ScrollController';
import type { PracticeTransport } from '../practice/PracticeTransport';
import type { PracticeTimeline, ScoreStatus } from '../practice/types';
import { AlphaTabAdapter } from './AlphaTabAdapter';
import type { Rect } from './types';

interface ScoreViewerProps {
  song: SongMetadata;
  view: ScoreView;
  zoom: number;
  autoFollow: boolean;
  transport: PracticeTransport;
  /** Engine-independent load state, shown as an overlay until the score is ready. */
  status: ScoreStatus;
  onTimeline: (timeline: PracticeTimeline) => void;
  onScoreStatus: (status: ScoreStatus, error?: string | null) => void;
  onManualScroll: () => void;
  onResumeFollow: () => void;
}

function addSparks(overlay: HTMLElement) {
  if (overlay.closest('[data-particles="off"]')) return;
  for (let i = 0; i < 6; i++) {
    const spark = document.createElement('span');
    spark.className = 'score-spark';
    spark.style.left = `${8 + 16 * i}%`;
    spark.style.top = '0';
    spark.style.setProperty('--dx', `${(Math.random() - 0.5) * 22}px`);
    spark.style.setProperty('--dy', `${-12 - Math.random() * 22}px`);
    spark.style.setProperty('--delay', `${Math.round(Math.random() * 60)}ms`);
    overlay.appendChild(spark);
  }
}

export function ScoreViewer({
  song,
  view,
  zoom,
  autoFollow,
  transport,
  status,
  onTimeline,
  onScoreStatus,
  onManualScroll,
  onResumeFollow,
}: ScoreViewerProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const alphaTabRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const adapterRef = useRef<AlphaTabAdapter | null>(null);
  const scrollRef = useRef<ScrollController | null>(null);
  const rectRef = useRef<Rect | null>(null);
  const loadedRef = useRef(false);
  const display = useRef({ view, zoom });
  const onManualScrollRef = useRef(onManualScroll);
  useLayoutEffect(() => {
    onManualScrollRef.current = onManualScroll;
  }, [onManualScroll]);

  useLayoutEffect(() => {
    display.current = { view, zoom };
    if (loadedRef.current) adapterRef.current?.setDisplay(view, zoom);
  }, [view, zoom]);

  useEffect(() => {
    const stage = stageRef.current!;
    const overlay = overlayRef.current!;
    const viewport = viewportRef.current!;
    const adapter = new AlphaTabAdapter(alphaTabRef.current!);
    const highlight = new HighlightController(overlay);
    const scroll = new ScrollController(viewport, {
      onManualScroll: () => onManualScrollRef.current(),
    });
    adapterRef.current = adapter;
    scrollRef.current = scroll;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let bar = 0;
    let movement: Animation | undefined;
    let reflow: Animation | undefined;
    let startScale = 1;
    let cleanup: number | undefined;
    const clearSparks = () => {
      window.clearTimeout(cleanup);
      overlay.replaceChildren();
    };

    // alphaTab renders directly into the stage's top-left corner. Read its
    // layout coordinates, never the on-screen box of an in-flight animation.
    const offLayout = adapter.onLayoutChanged(() => {
      const rect = adapter.getBarRect(bar);
      if (!rect) return;
      const previous = rectRef.current;
      rectRef.current = rect;
      movement?.cancel();
      // Continue from the visible scale if another zoom interrupted the easing.
      const progress = reflow?.effect?.getComputedTiming().progress ?? 1;
      const visibleScale = startScale + (1 - startScale) * progress;
      reflow?.cancel();
      highlight.show(rect);
      scroll.relayout(previous, rect);
      if (!previous || motion.matches || !stage.animate) return;

      // A very short scale from the previous engraving size keeps the current
      // measure stationary. A line wrap should never pan across other notes.
      startScale = Math.min(1.18, Math.max(0.82, visibleScale * previous.height / rect.height));
      if (Math.abs(startScale - 1) < 0.001) return;
      const origin = `${rect.x}px ${rect.y + rect.height / 2}px`;
      reflow = stage.animate(
        [
          { transformOrigin: origin, transform: `scale(${startScale})` },
          { transformOrigin: origin, transform: 'scale(1)' },
        ],
        { duration: 145, easing: 'ease-out' },
      );
    });

    const offBar = transport.barChange.on((index) => {
      bar = index;
      const previous = rectRef.current;
      const rect = adapter.getBarRect(index);
      if (!rect) return;
      rectRef.current = rect;
      movement?.cancel();
      clearSparks();
      highlight.show(rect);
      scroll.follow(rect);
      if (transport.currentStatus !== 'playing' || motion.matches || !overlay.animate) return;

      if (previous && previous.y === rect.y && previous.x !== rect.x) {
        movement = overlay.animate(
          [
            { transform: `translate(${previous.x}px, ${previous.y}px)`, width: `${previous.width}px` },
            { transform: overlay.style.transform, width: overlay.style.width },
          ],
          { duration: 130, easing: 'ease-out' },
        );
      } else {
        movement = overlay.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 120 });
      }
      addSparks(overlay);
      cleanup = window.setTimeout(clearSparks, 700);
    });
    const offStatus = transport.statusChange.on((next) => {
      if (next !== 'playing') {
        movement?.cancel();
        clearSparks();
      }
      if (next === 'stopped') scroll.reset();
    });

    // The alphaTab API observes container width and coalesces worker resizes.
    // Following the active bar after a height-only resize needs no new layout.
    const ro = new ResizeObserver(() => scroll.follow(rectRef.current));
    ro.observe(viewport);

    const ac = new AbortController();
    onScoreStatus('loading');
    adapter
      .load(song, display.current.view, display.current.zoom, ac.signal)
      .then(() => {
        if (ac.signal.aborted) return;
        adapter.setDisplay(display.current.view, display.current.zoom);
        const source = adapter.getTimelineSource();
        if (!source) {
          onScoreStatus('error', '无法解析音乐时间轴');
          return;
        }
        loadedRef.current = true;
        onTimeline(buildTimeline(source));
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) onScoreStatus('error', e instanceof Error ? e.message : '曲谱加载失败');
      });

    return () => {
      ac.abort();
      offLayout();
      offBar();
      offStatus();
      ro.disconnect();
      reflow?.cancel();
      movement?.cancel();
      clearSparks();
      scroll.dispose();
      highlight.clear();
      adapter.destroy();
      adapterRef.current = null;
      scrollRef.current = null;
      rectRef.current = null;
      loadedRef.current = false;
    };
  }, [song, transport, onTimeline, onScoreStatus]);

  useEffect(() => {
    scrollRef.current?.setAutoFollow(autoFollow);
    if (autoFollow) scrollRef.current?.follow(rectRef.current);
  }, [autoFollow]);

  return (
    <div className="score-viewport" ref={viewportRef}>
      <div className="score-stage" ref={stageRef}>
        <div className="score-canvas" ref={alphaTabRef} />
        <div className="score-highlight" ref={overlayRef} aria-hidden="true" />
      </div>
      {status !== 'ready' && (
        <div className="score-loading" role="status">
          <span className="score-loading-spinner" aria-hidden="true" />
          <span>正在加载曲谱…</span>
        </div>
      )}
      {!autoFollow && (
        <button type="button" className="resume-follow" onClick={onResumeFollow}>
          恢复跟随
        </button>
      )}
    </div>
  );
}
