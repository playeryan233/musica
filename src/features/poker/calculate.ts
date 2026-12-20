import type { EquityProgress, EquityRequest, EquityResult } from './equity';
import { cardId, rankSeven } from './hand';
import { combinationsForOpponent, type CardPair } from './range';
import type { OpponentSpec } from './equity';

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

interface CandidateHand {
  pair: CardPair;
  ids: [number, number];
}

const ALL_CARD_IDS = Array.from({ length: 52 }, (_, id) => id);

function combinationsForSeats(specs: OpponentSpec[], blocked: Set<number>): CandidateHand[][] {
  return specs.map((spec) => combinationsForOpponent(spec).map((pair) => {
    const ids: [number, number] = [cardId(pair[0]), cardId(pair[1])];
    return { pair, ids };
  }).filter(({ ids }) => !blocked.has(ids[0]) && !blocked.has(ids[1])));
}

/**
 * Simulates constrained seats. A folded seat is dealt first-class cards and
 * then omitted from the showdown, so its unknown range still blocks the deck.
 */
function calculateConstrained(
  request: EquityRequest,
  onProgress: ((message: EquityProgress) => void) | undefined,
  random: () => number,
): EquityResult {
  const { hero, board, opponents } = request;
  const players = opponents?.length ? opponents.length + 1 : 0;
  if (!opponents?.length || players < 2 || players > 8) {
    throw new Error('高级场需要 2 至 8 位玩家');
  }
  const seats = opponents!;
  if (request.players !== undefined && request.players !== players) {
    throw new Error('玩家人数与对手座位数不一致');
  }
  if (!Array.isArray(hero) || hero.length !== 2) throw new Error('请选择两张手牌');
  if (!Array.isArray(board) || ![0, 3, 4, 5].includes(board.length)) {
    throw new Error('公共牌必须是 0、3、4 或 5 张');
  }

  const known = [...hero, ...board].map(cardId);
  const knownSet = new Set(known);
  if (knownSet.size !== known.length) throw new Error('手牌与公共牌不能重复');
  const blocked = new Set(known);
  const candidates = combinationsForSeats(seats, blocked);
  if (candidates.some((hands) => hands.length === 0)) {
    throw new Error('对手范围与已知牌没有可用组合');
  }

  const missing = 5 - board.length;
  const deck = ALL_CARD_IDS.filter((id) => !blocked.has(id));
  if (missing + 2 * opponents.length > deck.length) {
    throw new Error('当前牌面无法容纳这么多玩家');
  }
  const active = seats
    .map((spec, index) => ({ spec, index }))
    .filter(({ spec }) => spec.status !== 'folded');
  // Index zero means a loss. A tie against N active opponents uses index N+1.
  const counts = new Uint32Array(active.length + 2);
  const total = MONTE_CARLO_TRIALS;
  const byConstraint = candidates.map((hands, index) => ({ hands, index }))
    .sort((left, right) => left.hands.length - right.hands.length);
  let trials = 0;

  function report() {
    onProgress?.({ type: 'progress', method: 'monte-carlo', completed: trials, total });
  }

  function dealHands(boardCards: number[]): CandidateHand[] | null {
    const used = new Set(boardCards);
    const assigned: CandidateHand[] = [];
    // Backtracking gives a useful error for impossible exact/range overlaps.
    for (let attempt = 0; attempt < 64; attempt++) {
      used.clear();
      boardCards.forEach((id) => used.add(id));
      assigned.length = 0;
      let failed = false;
      for (const { hands, index } of byConstraint) {
        const spec = seats[index];
        const unconstrained = !spec.exact && !spec.range?.trim() &&
          (!spec.mode || spec.mode === 'random') && (!spec.profile || spec.profile === 'random');
        if (unconstrained) {
          const availableIds = deck.filter((id) => !used.has(id));
          if (availableIds.length < 2) {
            failed = true;
            break;
          }
          const first = availableIds[Math.floor(random() * availableIds.length)];
          const secondPool = availableIds.filter((id) => id !== first);
          const second = secondPool[Math.floor(random() * secondPool.length)];
          const hand: CandidateHand = { pair: ['', ''], ids: [first, second] };
          assigned.push(hand);
          used.add(first);
          used.add(second);
          continue;
        }
        const available: CandidateHand[] = [];
        for (const hand of hands) {
          if (!used.has(hand.ids[0]) && !used.has(hand.ids[1])) available.push(hand);
        }
        if (!available.length) {
          failed = true;
          break;
        }
        const hand = available[Math.floor(random() * available.length)];
        assigned.push(hand);
        used.add(hand.ids[0]);
        used.add(hand.ids[1]);
      }
      if (!failed) return assigned;
    }
    return null;
  }

  function showdown(boardCards: number[], hands: CandidateHand[]) {
    const heroScore = rankSeven([...known.slice(0, 2), ...boardCards]);
    let winners = 1;
    for (const { index } of active) {
      const dealt = hands[byConstraint.findIndex((item) => item.index === index)];
      // `dealt` is guaranteed by dealHands, and this guard keeps malformed data safe.
      if (!dealt) throw new Error('无法分配对手手牌');
      const score = rankSeven([...dealt.ids, ...boardCards]);
      if (score > heroScore) {
        winners = 0;
        break;
      }
      if (score === heroScore) winners++;
    }
    counts[winners]++;
    trials++;
  }

  report();
  while (trials < total) {
    // Deal constrained seats first. This keeps a range uniformly sampled from
    // its combinations and lets the future board be drawn from the remaining
    // deck, which is the usual equity calculation conditional on the current
    // known board.
    const hands = dealHands([]);
    if (!hands) throw new Error('对手范围之间没有可行的牌面组合');
    const dealt = new Set(hands.flatMap(({ ids }) => ids));
    const boardDeck = deck.filter((id) => !dealt.has(id));
    for (let i = 0; i < missing; i++) {
      const j = i + Math.floor(random() * (boardDeck.length - i));
      [boardDeck[i], boardDeck[j]] = [boardDeck[j], boardDeck[i]];
    }
    const boardCards = [...known.slice(2), ...boardDeck.slice(0, missing)];
    showdown(boardCards, hands);
    if (trials % 16_384 === 0) report();
  }
  report();

  let shares = counts[1];
  for (let i = 2; i <= active.length + 1; i++) shares += counts[i] / i;
  return {
    method: 'monte-carlo',
    trials,
    win: counts[1] / trials,
    tie: (trials - counts[0] - counts[1]) / trials,
    loss: counts[0] / trials,
    equity: shares / trials,
  };
}

export function calculateEquity(
  request: EquityRequest,
  onProgress?: (message: EquityProgress) => void,
  random: () => number = Math.random,
): EquityResult {
  if (request.mode === 'advanced' && !request.opponents) {
    throw new Error('高级场需要逐个设置对手座位');
  }
  if (request.mode === 'advanced' && request.opponents) {
    const advancedPlayers = request.opponents.length + 1;
    if (advancedPlayers < 2 || advancedPlayers > 8) throw new Error('高级场需要 2 至 8 位玩家');
    if (request.players !== undefined && request.players !== advancedPlayers) {
      throw new Error('玩家人数与对手座位数不一致');
    }
  }
  if (request.opponents) {
    const constrained = request.opponents.some((spec) =>
      spec.status === 'folded' || Boolean(spec.exact?.length) || Boolean(spec.range?.trim()) ||
      (spec.profile && spec.profile !== 'random') || spec.mode === 'profile' ||
      spec.mode === 'wide' || spec.mode === 'narrow' || spec.mode === 'exact',
    );
    // Keep the exact enumerator for the default table. This also preserves the
    // original result and avoids expanding 1,326 random combinations per seat.
    if (constrained) return calculateConstrained(request, onProgress, random);
    request = { ...request, players: request.opponents.length + 1, opponents: undefined };
  }
  const { hero, board, players } = request;
  if (typeof players !== 'number' || !Number.isInteger(players) || players < 2) {
    throw new Error('玩家人数必须至少为 2 人');
  }
  if (!Array.isArray(hero) || hero.length !== 2) throw new Error('请选择两张手牌');
  // Texas Hold'em deals community cards as a flop, then a turn and river.
  // A request with only one or two community cards is not a valid stage.
  if (!Array.isArray(board) || ![0, 3, 4, 5].includes(board.length)) {
    throw new Error('公共牌必须是 0、3、4 或 5 张');
  }

  const known = [...hero, ...board].map(cardId);
  const used = new Set(known);
  if (used.size !== known.length) throw new Error('手牌与公共牌不能重复');
  const deck = Array.from({ length: 52 }, (_, i) => i).filter((id) => !used.has(id));

  const missing = 5 - board.length;
  const maxPlayers = 1 + Math.floor((deck.length - missing) / 2);
  if (players > maxPlayers) {
    throw new Error(`当前牌面最多支持 ${maxPlayers} 位玩家`);
  }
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
