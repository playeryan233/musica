import { describe, expect, it } from 'vitest';
import { calculateEquity, MONTE_CARLO_TRIALS } from '../../src/features/poker/calculate';
import type { EquityProgress } from '../../src/features/poker/equity';
import { cardId, rankSeven } from '../../src/features/poker/hand';

// Give simulations a reproducible stream instead of making a flaky assertion.
function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function strength(hand: string) {
  return rankSeven(hand.split(' ').map(cardId));
}

describe('best five cards out of seven', () => {
  it('orders categories and compares all tie breakers', () => {
    const ascending = [
      '2s 4h 6d 7c 9s Qd Ah', // high card
      '3h 4d 6s 8h 9c Qs As',
      '2s 2d 3h Jc Qd Kc 7d', // one pair
      '2s 2d 3h Jc Qd Kc Ac',
      '2s 2d 3h 3s 6c 7d 8s', // two pair
      '2s 2d 3h 3s 6c 7d Ac',
      '2s 2d 3h 3s 6c 6d 7h', // three pairs, highest two play
      '2s 2d 2h 3s 6c 7d Jh', // trips
      '2s 2d 2h 3s 9c 7d Jh',
      'Ah 2c 3s 4s 5d 7s Kd', // wheel
      'Ah 2c 3s 4s 5d 6s Kd',
      '8h 9c Ts Js Qd Ks Ad', // choose the highest straight
      '2h 5h 6h 7h 9h Js Ad', // flush
      '3h 5h 6h 7h 9h Js Ad',
      '2h 2d 2c 4s 4h 7c 9h', // full house
      '2h 2d 2c 4s 4h 7c 7h', // 3+2+2
      '2h 2d 2c 4s 4h 4c 9h', // 3+3
      '2h 2d 2c 2s 4h 4c 9h', // quads
      '2h 2d 2c 2s 4h 4c Ah',
      'Ah 2h 3h 4h 5h 6d 7c', // wheel straight flush
      'Ah 2h 3h 4h 5h 6h 7h',
      'Ah Kh Qh Jh Th 2d 3d',
    ].map(strength);
    for (let i = 1; i < ascending.length; i++) {
      expect(ascending[i], 'hand ' + i).toBeGreaterThan(ascending[i - 1]);
    }
  });

  it('ignores card order, suits and unused cards when comparing identical hands', () => {
    expect(strength('Kh Qh 9h 6h 5h 4h 3h')).toBe(strength('Ad 9s Ks Tc Qs 5s 6s'));
    expect(strength('2d 2h As Ad 4s 4d 7s')).toBe(strength('7c 3s 4h 4c Ah Ac 6d'));
    expect(strength('2d 2h As Ad 6s 6d 6c')).toBe(strength('6s 6h 6d Ah As Kh Ks'));
    expect(strength('2d 2s 2h 3h 3c 3s 4d')).toBe(strength('3d 3h 3c 2s 2d Ah Kd'));
  });

  it('distinguishes a simultaneous flush and straight from a straight flush', () => {
    expect(strength('2d 3d 4d 5d 6s 7h Ad')).toBeGreaterThan(strength('2d 3d 4d 5d 6s 7h Kd'));
    expect(strength('2d 3d 4d 5d 6s 7h Kd')).toBeLessThan(strength('2d 2c 2s 3s 3d 4d 5d'));
  });
});

describe('exact equity against random hands', () => {
  const quads = ['Th', 'Tc', 'Ts', 'Td'];

  it('counts wins, splits and losses separately on the river', () => {
    // With quads on board, 4 aces beat us and 3 kings tie us.
    const result = calculateEquity({ hero: ['Ks', '3d'], board: [...quads, '2s'], players: 2 });
    expect(result).toEqual({
      method: 'exact',
      trials: 990,
      win: 703 / 990, // C(38,2)
      tie: 117 / 990, // C(41,2) - C(38,2)
      loss: 170 / 990,
      equity: (703 + 117 / 2) / 990,
    });
  });

  it('treats the river and opponent cards as separate groups on the turn', () => {
    const result = calculateEquity({ hero: ['As', '3d'], board: quads, players: 2 });
    expect(result.method).toBe('exact');
    expect(result.trials).toBe(46 * 990);
    expect(result.win).toBe((43 * 861) / result.trials); // no ace on river or opponent's hand
    expect(result.loss).toBe(0);
  });

  it('exhausts all heads-up flop deals and reports monotone progress', () => {
    const progress: EquityProgress[] = [];
    const result = calculateEquity(
      { hero: ['As', 'Ks'], board: ['Qs', 'Js', 'Ts'], players: 2 },
      (step) => progress.push(step),
      () => { throw new Error('unexpected sampling'); },
    );
    expect(result).toEqual({
      method: 'exact', trials: 1_070_190, win: 1, tie: 0, loss: 0, equity: 1,
    });
    expect(progress[0]).toEqual({ type: 'progress', method: 'exact', completed: 0, total: result.trials });
    expect(progress.at(-1)?.completed).toBe(result.trials);
    expect(progress.every((step, i) => i === 0 || step.completed > progress[i - 1].completed)).toBe(true);
  });

  it('weights two-way and three-way ties by their actual pot shares', () => {
    const result = calculateEquity({ hero: ['As', '3d'], board: [...quads, '2s'], players: 3 });
    const total = 990 * 903; // C(45,2) · C(43,2)
    const win = 861 * 780; // neither opponent has any of the three aces
    const both = total - 2 * 861 * 903 + win; // each opponent has at least one
    const one = total - win - both;
    expect(result.method).toBe('exact');
    expect(result.trials).toBe(total);
    expect(result.win).toBe(win / total);
    expect(result.loss).toBe(0);
    expect(result.tie).toBe((one + both) / total);
    expect(result.equity).toBeCloseTo((win + one / 2 + both / 3) / total, 12);
  });
});

describe('Monte Carlo equity', () => {
  it('allows more than ten seats in basic mode while cards remain available', () => {
    const result = calculateEquity({
      mode: 'basic',
      hero: ['2c', '3h'],
      board: ['As', 'Ks', 'Qs', 'Js', 'Ts'],
      players: 11,
    }, undefined, seededRandom(12));
    expect(result.method).toBe('monte-carlo');
    expect(result.trials).toBe(MONTE_CARLO_TRIALS);
    expect(result.equity).toBeCloseTo(1 / 11, 12);
  });

  it('rejects a basic table that cannot leave cards for every opponent', () => {
    expect(() => calculateEquity({
      mode: 'basic',
      hero: ['2c', '3h'],
      board: ['As', 'Ks', 'Qs', 'Js', 'Ts'],
      players: 24,
    })).toThrow(/最多支持/);
  });

  it('simulates unknown board and opposing hand for pocket aces preflop', () => {
    const result = calculateEquity({ hero: ['As', 'Ad'], board: [], players: 2 }, undefined, seededRandom(1));
    expect(result.method).toBe('monte-carlo');
    expect(result.trials).toBe(MONTE_CARLO_TRIALS);
    expect(result.win).toBeGreaterThan(0.84);
    expect(result.win).toBeLessThan(0.86);
    expect(result.win + result.tie + result.loss).toBeCloseTo(1, 12);
    expect(result.equity).toBeCloseTo(result.win + result.tie / 2, 12);
  });

  it.each([['Qs'], ['Qs', 'Js']].map((board) => ({ board })))('rejects incomplete flops $board', ({ board }) => {
    expect(() => calculateEquity({ hero: ['As', 'Ks'], board, players: 2 })).toThrow(/公共牌/);
  });

  it('matches the analytic probability of dealing all 18 opponent cards without an ace', () => {
    const result = calculateEquity(
      { hero: ['As', '3d'], board: ['Th', 'Tc', 'Ts', 'Td', '2s'], players: 10 },
      undefined,
      seededRandom(3),
    );
    // All three remaining aces must be in the 27 undrawn cards.
    const probability = (27 * 26 * 25) / (45 * 44 * 43);
    expect(result.method).toBe('monte-carlo');
    expect(result.loss).toBe(0);
    expect(result.win).toBeCloseTo(probability, 2);
    expect(result.tie).toBeCloseTo(1 - probability, 2);
  });

  it('splits a royal flush on the board among all players', () => {
    const result = calculateEquity(
      { hero: ['2c', '3h'], board: ['As', 'Ks', 'Qs', 'Js', 'Ts'], players: 6 },
      undefined,
      seededRandom(4),
    );
    expect(result.win).toBe(0);
    expect(result.tie).toBe(1);
    expect(result.loss).toBe(0);
    expect(result.equity).toBeCloseTo(1 / 6, 12);
  });
});

describe('equity request validation', () => {
  const valid = { hero: ['As', 'Ks'], board: ['Qs', 'Js', 'Ts'], players: 2 };
  it.each([1, 0, 2.5, NaN])('rejects invalid player count %s', (players) => {
    expect(() => calculateEquity({ ...valid, players })).toThrow(/人数/);
  });
  it.each([
    { hero: [] }, { hero: ['As'] }, { hero: ['As', 'Ks', '2c'] },
    { board: ['As', 'Ks', 'Qs', 'Js', 'Ts', '2c'] },
    { hero: ['As', 'As'] }, { board: ['Ks'] }, { board: ['Qs', 'Js'] }, { board: ['2c', '2c'] },
    { hero: ['10s', 'Ks'] }, { board: ['1h'] }, { board: ['2x'] },
  ])('rejects invalid or reused cards %o', (overrides) => {
    expect(() => calculateEquity({ ...valid, ...overrides })).toThrow(/牌/);
  });
});
