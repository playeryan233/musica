import { describe, expect, it, vi } from 'vitest';
import { ScrollController } from '../../src/features/practice/ScrollController';

function makeViewport(scrollTop: number, scrollHeight = 1800) {
  const viewport = document.createElement('div');
  Object.defineProperties(viewport, {
    clientHeight: { value: 400 },
    scrollHeight: { value: scrollHeight },
  });
  viewport.scrollTop = scrollTop;
  viewport.scrollTo = vi.fn((options?: ScrollToOptions | number, y?: number) => {
    viewport.scrollTop = (typeof options === 'number' ? y : options?.top) ?? 0;
  });
  return viewport;
}

function bar(y: number) {
  return { x: 20, y, width: 150, height: 75 };
}

describe('score relayout', () => {
  it('keeps an active measure at the same height when zoom changes the line breaks', () => {
    const viewport = makeViewport(220);
    const scroll = new ScrollController(viewport);
    scroll.relayout(bar(300), bar(710));
    expect(viewport.scrollTop).toBe(630);
    scroll.relayout(bar(710), bar(150));
    expect(viewport.scrollTop).toBe(70);
    scroll.dispose();
  });

  it('keeps the title in view on the first line and ignores a browser scroll clamp', () => {
    const viewport = makeViewport(0, 400);
    const onManualScroll = vi.fn();
    const scroll = new ScrollController(viewport, { onManualScroll });
    scroll.relayout(bar(620), bar(150));
    viewport.dispatchEvent(new Event('scroll'));
    expect(viewport.scrollTo).not.toHaveBeenCalled();
    expect(onManualScroll).not.toHaveBeenCalled();
    expect(scroll.isAutoFollow()).toBe(true);
    scroll.dispose();
  });

  it('respects manual browsing even during a resize and follows immediately when resumed', () => {
    const viewport = makeViewport(260);
    const scroll = new ScrollController(viewport);
    scroll.relayout(bar(315), bar(410));
    viewport.dispatchEvent(new Event('wheel'));
    expect(scroll.isAutoFollow()).toBe(false);
    scroll.relayout(bar(410), bar(1050));
    expect(viewport.scrollTop).toBe(355);
    scroll.setAutoFollow(true);
    scroll.follow(bar(1050));
    expect(viewport.scrollTop).toBe(1010);
    scroll.dispose();
  });
});
