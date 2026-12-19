import type { Card, OpponentProfile, OpponentSpec } from './equity';
import { cardId } from './hand';

const RANKS = '23456789TJQKA';
const SUITS = 'shdc';

export type CardPair = readonly [Card, Card];

const pairKey = (pair: CardPair) => [...pair].sort().join('');

function normalizeCard(value: string): Card {
  if (value.length !== 2) throw new Error(`范围中的牌无效：${value}`);
  const card = `${value[0].toUpperCase()}${value[1].toLowerCase()}`;
  cardId(card);
  return card;
}

function combinations(rankA: string, rankB: string, suited: 's' | 'o' | null): CardPair[] {
  const result: CardPair[] = [];
  if (rankA === rankB) {
    for (let i = 0; i < SUITS.length; i++) {
      for (let j = i + 1; j < SUITS.length; j++) {
        result.push([`${rankA}${SUITS[i]}`, `${rankB}${SUITS[j]}`]);
      }
    }
    return result;
  }
  for (const suitA of SUITS) {
    for (const suitB of SUITS) {
      if (suited === 's' && suitA !== suitB) continue;
      if (suited === 'o' && suitA === suitB) continue;
      result.push([`${rankA}${suitA}`, `${rankB}${suitB}`]);
    }
  }
  return result;
}

function expandClass(body: string, suited: 's' | 'o' | null): CardPair[] {
  if (!/^[2-9TJQKA]{2}$/.test(body)) throw new Error(`范围格式无效：${body}`);
  return combinations(body[0], body[1], suited);
}

function rankRange(start: string, end: string, suited: 's' | 'o' | null): CardPair[] {
  if (!/^[2-9TJQKA]{2}$/.test(start) || !/^[2-9TJQKA]{2}$/.test(end)) {
    throw new Error(`范围格式无效：${start}-${end}`);
  }
  if (start[0] === start[1] && end[0] === end[1]) {
    const fromPair = RANKS.indexOf(start[0]);
    const toPair = RANKS.indexOf(end[0]);
    if (fromPair < 0 || toPair < fromPair) throw new Error(`范围顺序无效：${start}-${end}`);
    return RANKS.slice(fromPair, toPair + 1).split('').flatMap((rank) => expandClass(`${rank}${rank}`, suited));
  }
  if (start[0] !== end[0] || start[1] === start[0] || end[1] === end[0]) {
    throw new Error(`暂不支持该范围写法：${start}-${end}`);
  }
  const from = RANKS.indexOf(start[1]);
  const to = RANKS.indexOf(end[1]);
  if (from < 0 || to < from) throw new Error(`范围顺序无效：${start}-${end}`);
  return Array.from({ length: to - from + 1 }, (_, index) =>
    expandClass(`${start[0]}${RANKS[from + index]}`, suited),
  ).flat();
}

function expandToken(token: string): CardPair[] {
  const normalized = token.replace(/[–—]/g, '-');
  if (/^(?:all|random|\*|AA-27o|27o-AA)$/i.test(normalized)) return allCombinations();
  // Exact two-card notation is useful for a known folded hand, for example AsKd.
  if (/^[2-9TJQKA][shdc][2-9TJQKA][shdc]$/i.test(normalized)) {
    const first = normalizeCard(normalized.slice(0, 2));
    const second = normalizeCard(normalized.slice(2));
    if (first === second) throw new Error(`范围中的牌不能重复：${token}`);
    return [[first, second]];
  }

  const plus = normalized.endsWith('+');
  const core = plus ? normalized.slice(0, -1) : normalized;
  const suffix = /[so]$/i.test(core) ? core.at(-1)!.toLowerCase() as 's' | 'o' : null;
  const body = suffix ? core.slice(0, -1).toUpperCase() : core.toUpperCase();

  if (body.includes('-')) {
    const [start, end] = body.split('-');
    if (!start || !end) throw new Error(`范围格式无效：${token}`);
    return rankRange(start, end, suffix);
  }
  if (!/^[2-9TJQKA]{2}$/.test(body)) throw new Error(`范围格式无效：${token}`);
  if (!plus) return expandClass(body, suffix);

  const first = body[0];
  const second = body[1];
  if (first === second) {
    return RANKS.slice(RANKS.indexOf(first)).split('').flatMap((rank) => expandClass(`${rank}${rank}`, suffix));
  }
  if (RANKS.indexOf(first) < 0 || RANKS.indexOf(second) < 0 || RANKS.indexOf(first) <= RANKS.indexOf(second)) {
    throw new Error(`加号范围顺序无效：${token}`);
  }
  return RANKS.slice(RANKS.indexOf(second), RANKS.indexOf(first))
    .split('')
    .map((rank) => expandClass(`${first}${rank}`, suffix))
    .flat();
}

/** Expand common poker range notation into concrete two-card combinations. */
export function parseRange(value: string): CardPair[] {
  if (typeof value !== 'string' || !value.trim()) throw new Error('请输入有效的对手范围');
  // Both compact `AsKd` and readable `As Kd` forms identify one exact hand.
  if (/^[2-9TJQKA][shdc]\s+[2-9TJQKA][shdc]$/i.test(value.trim())) {
    return expandToken(value.trim().replace(/\s+/g, ''));
  }
  const pairs = new Map<string, CardPair>();
  for (const token of value.trim().split(/[\s,]+/).filter(Boolean)) {
    for (const pair of expandToken(token)) pairs.set(pairKey(pair), pair);
  }
  if (!pairs.size) throw new Error('请输入有效的对手范围');
  return [...pairs.values()];
}

export const PROFILE_RANGES: Record<Exclude<OpponentProfile, 'random'>, string> = {
  tight: 'JJ+,AKs,AQo+',
  standard: '22+,A2s+,K9s+,Q9s+,J9s+,T9s,98s,87s,76s,ATo+,KTo+,QTo+,JTo',
  aggressive: '22+,A2s+,K9s+,Q9s+,J9s+,T9s,98s,87s,76s,65s,54s,ATo+,KJo+,QJo',
};

/** Resolve a range and an optional table image into concrete combinations. */
export function combinationsForOpponent(spec: OpponentSpec): CardPair[] {
  if (spec.exact && (spec.range || spec.profile)) {
    throw new Error('精确手牌不能与范围或形象同时设置');
  }
  if (spec.exact) {
    if (spec.exact.length !== 2) throw new Error('精确手牌必须包含两张牌');
    const first = normalizeCard(spec.exact[0]);
    const second = normalizeCard(spec.exact[1]);
    if (first === second) throw new Error('精确手牌不能重复');
    return [[first, second]];
  }
  const explicit = spec.range ? parseRange(spec.range) : null;
  if (spec.profile === 'random' || !spec.profile) return explicit ?? allCombinations();
  const profile = parseRange(PROFILE_RANGES[spec.profile]);
  if (!explicit) return profile;
  const allowed = new Set(profile.map(pairKey));
  return explicit.filter((pair) => allowed.has(pairKey(pair)));
}

export function allCombinations(): CardPair[] {
  const result: CardPair[] = [];
  for (let i = 0; i < 52; i++) {
    for (let j = i + 1; j < 52; j++) {
      const first = `${RANKS[i % 13]}${SUITS[Math.floor(i / 13)]}`;
      const second = `${RANKS[j % 13]}${SUITS[Math.floor(j / 13)]}`;
      result.push([first, second]);
    }
  }
  return result;
}

export function pairKeyForCards(pair: CardPair): string {
  return pairKey(pair);
}
