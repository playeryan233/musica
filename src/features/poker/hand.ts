import type { Card } from './equity';

const RANKS = '23456789TJQKA';
const SUITS = 'shdc';

/** Four groups of 13 cards, ordered from deuce to ace within each suit. */
export function cardId(card: Card): number {
  if (typeof card === 'string' && card.length === 2) {
    const rank = RANKS.indexOf(card[0]);
    const suit = SUITS.indexOf(card[1]);
    if (rank >= 0 && suit >= 0) return suit * 13 + rank;
  }
  throw new Error('牌面无效，请重新选牌');
}

// A rank set is a 13-bit mask. For equally sized sets, unsigned numeric
// comparison is exactly the lexicographic comparison of the highest cards.
const size = new Uint8Array(1 << 13);
for (let i = 1; i < size.length; i++) size[i] = size[i >> 1] + (i & 1);

function highest(mask: number): number {
  return 1 << (31 - Math.clz32(mask));
}

function best(mask: number, count: number): number {
  while (size[mask] > count) mask &= mask - 1; // Drop the lowest rank.
  return mask;
}

function straightHigh(mask: number): number {
  const ends = mask & (mask << 1) & (mask << 2) & (mask << 3) & (mask << 4);
  if (ends) return highest(ends);
  // A-2-3-4-5 is a five-high straight.
  return (mask & 0x100f) === 0x100f ? 1 << 3 : 0;
}

function score(category: number, primary: number, kickers = 0): number {
  return (category << 26) | (primary << 13) | kickers;
}

/** Rank the best five of seven distinct validated card IDs. Higher wins. */
export function rankSeven(cards: readonly number[]): number {
  let ranks = 0;
  let pairs = 0;
  let trips = 0;
  let quads = 0;
  const suits = [0, 0, 0, 0];
  for (let i = 0; i < 7; i++) {
    const card = cards[i];
    const bit = 1 << (card % 13);
    suits[Math.floor(card / 13)] |= bit;
    // Each set contains all ranks with *at least* that many occurrences.
    quads |= trips & bit;
    trips |= pairs & bit;
    pairs |= ranks & bit;
    ranks |= bit;
  }

  for (const suit of suits) {
    if (size[suit] >= 5) {
      // Seven cards cannot contain both a flush and quads or a full house.
      const straight = straightHigh(suit);
      return straight ? score(8, straight) : score(5, best(suit, 5));
    }
  }
  if (quads) return score(7, quads, highest(ranks ^ quads));

  const trip = trips && highest(trips);
  const otherPairs = pairs ^ trip;
  if (trip && otherPairs) return score(6, trip, highest(otherPairs));

  const straight = straightHigh(ranks);
  if (straight) return score(4, straight);
  if (trip) return score(3, trip, best(ranks ^ trip, 2));
  if (size[pairs] >= 2) {
    const topTwo = best(pairs, 2);
    return score(2, topTwo, highest(ranks ^ topTwo));
  }
  if (pairs) return score(1, pairs, best(ranks ^ pairs, 3));
  return score(0, best(ranks, 5));
}
