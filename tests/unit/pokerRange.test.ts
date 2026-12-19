import { describe, expect, it } from 'vitest';
import { calculateEquity } from '../../src/features/poker/calculate';
import { combinationsForOpponent, parseRange } from '../../src/features/poker/range';

const keys = (value: string) => parseRange(value).map((pair) => [...pair].sort().join('')).sort();

describe('opponent hand ranges', () => {
  it('expands pairs, suited and offsuit classes', () => {
    expect(parseRange('AA')).toHaveLength(6);
    expect(parseRange('AKs')).toHaveLength(4);
    expect(parseRange('AKo')).toHaveLength(12);
    expect(parseRange('AK')).toHaveLength(16);
  });

  it('expands plus and pair intervals without duplicate combinations', () => {
    expect(keys('TT+')).toHaveLength(30);
    expect(keys('22-99')).toHaveLength(48);
    expect(keys('ATs+')).toHaveLength(16);
    expect(new Set(keys('AA,AA,AKs')).size).toBe(10);
    expect(parseRange('AA-27o')).toHaveLength(1326);
  });

  it('intersects a user range with a tight or aggressive image', () => {
    expect(combinationsForOpponent({ profile: 'tight' })).toHaveLength(52);
    expect(combinationsForOpponent({ profile: 'standard' }).length).toBeGreaterThan(200);
    expect(combinationsForOpponent({ profile: 'aggressive' }).length).toBeGreaterThan(250);
    const range = combinationsForOpponent({ profile: 'tight', range: 'AA,AKs,22' });
    expect(range).toHaveLength(6 + 4);
  });

  it('deals folded constrained seats but excludes them from showdown', () => {
    const result = calculateEquity({
      hero: ['As', 'Ks'],
      board: ['Qs', 'Js', 'Ts'],
      opponents: [
        { status: 'folded', exact: ['2c', '3d'] },
        { status: 'active', exact: ['4c', '5d'] },
      ],
    }, undefined, () => 0.123);
    expect(result.method).toBe('monte-carlo');
    expect(result.trials).toBe(200_000);
    expect(result.win).toBe(1);
    expect(result.equity).toBe(1);
  });

  it('uses a folded range as a blocker even when nobody remains in the showdown', () => {
    const result = calculateEquity({
      hero: ['As', 'Ks'],
      board: ['Qs', 'Js', 'Ts'],
      opponents: [{ status: 'folded', range: 'AA' }],
    }, undefined, () => 0.123);
    expect(result.win).toBe(1);
    expect(result.tie).toBe(0);
    expect(result.equity).toBe(1);
  });

  it('rejects incompatible exact and range constraints', () => {
    expect(() => combinationsForOpponent({ exact: ['As', 'Kd'], range: 'AA' })).toThrow(/不能/);
    expect(() => combinationsForOpponent({ exact: ['As', 'Kd'], profile: 'tight' })).toThrow(/不能/);
  });

  it('expands a wide range with suit filters', () => {
    const suitedAces = combinationsForOpponent({
      mode: 'wide',
      wide: { from: 'AA', to: 'AKs', suitMode: 'suited' },
    });
    // AA cannot be suited. Only the four suited AK combinations remain.
    expect(suitedAces).toHaveLength(4);
    expect(suitedAces.every(([first, second]) => first[1] === second[1])).toBe(true);
  });

  it('expands a narrow range with independent rank and suit filters', () => {
    const hands = combinationsForOpponent({
      mode: 'narrow',
      narrow: {
        first: { ranks: ['A'], suits: ['s'] },
        second: { ranks: ['K', 'Q'], suits: ['h', 'd'] },
      },
    });
    expect(hands).toHaveLength(4);
    expect(hands.every(([first, second]) => first === 'As' && ['Kh', 'Kd', 'Qh', 'Qd'].includes(second))).toBe(true);
  });

  it('keeps independent suits usable for a pocket pair', () => {
    const hands = combinationsForOpponent({
      mode: 'narrow',
      narrow: {
        first: { ranks: ['A'], suits: ['c'] },
        second: { ranks: ['A'], suits: ['d'] },
      },
    });
    expect(hands).toEqual([['Ac', 'Ad']]);
  });

  it('removes hero and board cards from constrained opponent ranges', () => {
    expect(() => calculateEquity({
      mode: 'advanced',
      hero: ['As', 'Ks'],
      board: ['Qh', 'Jh', 'Th'],
      players: 2,
      opponents: [{
        mode: 'narrow',
        narrow: {
          first: { ranks: ['A'], suits: ['s'] },
          second: { ranks: ['2'], suits: ['c'] },
        },
      }],
    })).toThrow(/范围/);
  });

  it('uses the selected mode when a seat still carries stale profile data', () => {
    expect(combinationsForOpponent({ mode: 'random', profile: 'tight' })).toHaveLength(1326);
    expect(combinationsForOpponent({ mode: 'profile', profile: 'tight' })).toHaveLength(52);
  });

  it('keeps advanced tables within the 2 to 8 seat limit', () => {
    expect(() => calculateEquity({
      mode: 'advanced',
      hero: ['As', 'Ks'],
      board: ['Qs', 'Js', 'Ts'],
      players: 9,
      opponents: Array.from({ length: 8 }, () => ({ mode: 'random' })),
    })).toThrow(/高级场/);
  });
});
