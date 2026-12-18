import type { EquityProgress, EquityRequest, EquityResult } from './equity';
import { cardId, rankSeven } from './hand';

// Covers the heads-up flop (1,070,190 deals) and three-player river (893,970).
const EXACT_LIMIT = 1_100_000;
// At 200k independent trials the worst-case standard error of win% is 0.112 pp.
export const MONTE_CARLO_TRIALS = 200_000;

function exactDeals(available: number, missing: number, opponents: number): number | null {
  // C(available, missing) possible boards, then an unordered pair per seat.
  let total = 1;
  for (let i = 1; i <= missing; i++) total = (total * available--) / i;
  for (let i = 0; i < opponents; i++, available -= 2) {
    total *= (available * (available - 1)) / 2;
    if (total > EXACT_LIMIT) return null;
  }
  return total;
}

/** Unknown board cards and each opposing hand are sampled without replacement. */
export function calculateEquity(
  { hero, board, players }: EquityRequest,
  onProgress?: (message: EquityProgress) => void,
  random: () => number = Math.random,
): EquityResult {
  if (!Number.isInteger(players) || players < 2 || players > 10) {
    throw new Error('总人数应为 2 至 10 人');
  }
  if (!Array.isArray(hero) || hero.length !== 2) throw new Error('请选择两张手牌');
  if (!Array.isArray(board) || board.length > 5) throw new Error('公共牌最多五张');

  const known = [...hero, ...board].map(cardId);
  const used = new Set(known);
  if (used.size !== known.length) throw new Error('手牌与公共牌不能重复');
  const deck = Array.from({ length: 52 }, (_, i) => i).filter((id) => !used.has(id));

  const missing = 5 - board.length;
  const drawCount = missing + 2 * (players - 1);
  const exact = exactDeals(deck.length, missing, players - 1);
  const method = exact === null ? 'monte-carlo' : 'exact';
  const total = exact ?? MONTE_CARLO_TRIALS;
  const counts = new Uint32Array(players + 1);
  const hand = known.slice(2);
  let trials = 0;

  function report() {
    onProgress?.({ type: 'progress', method, completed: trials, total });
  }

  function showdown(draw: readonly number[]) {
    for (let i = 0; i < missing; i++) hand[board.length + i] = draw[i];
    hand[5] = known[0];
    hand[6] = known[1];
    const heroScore = rankSeven(hand);
    let winners = 1;
    for (let i = missing; i < drawCount; i += 2) {
      hand[5] = draw[i];
      hand[6] = draw[i + 1];
      const score = rankSeven(hand);
      if (score > heroScore) {
        winners = 0;
        break;
      }
      if (score === heroScore) winners++;
    }
    counts[winners]++;
    trials++;
    if (trials % 16_384 === 0) report();
  }

  report();
  if (exact !== null) {
    const selected = new Uint8Array(deck.length);
    const draw: number[] = [];
    // Enumerate each unordered group once. Restart at zero for the next
    // seat, keeping all previously dealt cards marked as unavailable.
    function enumerate(slot: number, start: number) {
      if (slot === drawCount) return showdown(draw);
      const nextGroup = slot + 1 >= missing && (slot + 1 - missing) % 2 === 0;
      for (let i = start; i < deck.length; i++) {
        if (selected[i]) continue;
        selected[i] = 1;
        draw[slot] = deck[i];
        enumerate(slot + 1, nextGroup ? 0 : i + 1);
        selected[i] = 0;
      }
    }
    enumerate(0, 0);
  } else {
    while (trials < total) {
      // Partial Fisher–Yates. Each prefix is uniform for any starting order,
      // so the shuffled deck can be reused directly on the next trial.
      for (let i = 0; i < drawCount; i++) {
        const j = i + Math.floor(random() * (deck.length - i));
        const tmp = deck[i];
        deck[i] = deck[j];
        deck[j] = tmp;
      }
      showdown(deck);
    }
  }
  report();

  let shares = counts[1];
  for (let i = 2; i <= players; i++) shares += counts[i] / i;
  return {
    method,
    trials,
    win: counts[1] / trials,
    tie: (trials - counts[0] - counts[1]) / trials,
    loss: counts[0] / trials,
    equity: shares / trials,
  };
}
