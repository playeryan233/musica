import { describe, expect, it } from 'vitest';
import { paletteAt, palettes } from '../../src/features/ambience/palette';

const local = (hour: number, minute = 0) => new Date(2026, 5, 20, hour, minute);

describe('music room palette', () => {
  it('uses device time for each phase, including the midnight boundary', () => {
    expect(paletteAt(local(6, 30), 'auto')).toEqual({ phase: 'dawn', ...palettes.dawn });
    expect(paletteAt(local(12), 'auto')).toEqual({ phase: 'day', ...palettes.day });
    expect(paletteAt(local(18, 30), 'auto')).toEqual({ phase: 'dusk', ...palettes.dusk });
    expect(paletteAt(local(23, 59), 'auto')).toEqual({ phase: 'night', ...palettes.night });
    expect(paletteAt(local(0), 'auto')).toEqual(paletteAt(local(23, 59), 'auto'));
  });

  it('changes colours continuously even when the phase label switches', () => {
    const before = paletteAt(local(16, 44), 'auto');
    const after = paletteAt(local(16, 45), 'auto');
    expect(before.phase).toBe('day');
    expect(after.phase).toBe('dusk');
    expect(after.accent).not.toBe(palettes.dusk.accent);
    for (const key of ['accent', 'sky', 'glow', 'glint'] as const) {
      for (const i of [1, 3, 5]) {
        const a = parseInt(before[key].slice(i, i + 2), 16);
        const b = parseInt(after[key].slice(i, i + 2), 16);
        expect(Math.abs(a - b)).toBeLessThanOrEqual(2);
      }
    }
  });

  it('keeps the chosen palette until auto is restored', () => {
    expect(paletteAt(local(0), 'day')).toEqual(paletteAt(local(12), 'auto'));
  });
});
