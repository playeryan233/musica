/** Rank 2–9,T,J,Q,K,A followed by suit s,h,d,c. For example As or Td. */
export type Card = string;

export interface EquityRequest {
  hero: Card[];
  board: Card[];
  /** Basic mode has no table-size preset. Advanced mode is limited to 2–8 seats. */
  mode?: 'basic' | 'advanced';
  /** Total seated players, including the hero. */
  players?: number;
  /** Optional seat-by-seat constraints. When present, this replaces random opponents. */
  opponents?: OpponentSpec[];
}

export type OpponentStatus = 'active' | 'folded';
export type OpponentProfile = 'random' | 'tight' | 'standard' | 'aggressive';
export type OpponentMode = 'random' | 'profile' | 'wide' | 'narrow' | 'exact';
export type CardSuit = 's' | 'h' | 'd' | 'c';

export interface WideRangeSpec {
  /** Inclusive hand-class endpoints, such as AA and 27o. */
  from: string;
  to: string;
  /** Filter generated combinations by suit relationship. */
  suitMode?: 'any' | 'suited' | 'offsuit';
  /** Optional suit filters for the first and second rank in the class. */
  firstSuit?: CardSuit | 'random';
  secondSuit?: CardSuit | 'random';
}

export interface NarrowCardSpec {
  /** Concrete ranks, for example ['A', 'K', 'Q']. */
  ranks: string[];
  /** Omit for random suit, or provide one or more allowed suits. */
  suits?: CardSuit[];
}

export interface NarrowRangeSpec {
  first: NarrowCardSpec;
  second: NarrowCardSpec;
}

export interface OpponentSpec {
  /** Folded seats consume cards but are excluded from the showdown. */
  status?: OpponentStatus;
  /** One known two-card hand. Mutually exclusive with range. */
  exact?: [Card, Card];
  /** Common notation such as AA, AKs, AKo, TT+, or 22-99. */
  range?: string;
  /** A preset image. When combined with range, the two ranges are intersected. */
  profile?: OpponentProfile;
  /** Advanced table mode. The shape of the selected mode is supplied below. */
  mode?: OpponentMode;
  wide?: WideRangeSpec;
  narrow?: NarrowRangeSpec;
}

export type Method = 'exact' | 'monte-carlo';

export interface EquityResult {
  method: Method;
  trials: number;
  /** Probabilities from 0 to 1. A tie requires the hero to be among the winners. */
  win: number;
  tie: number;
  loss: number;
  /** Expected share of the pot, accounting for the number of co-winners. */
  equity: number;
}

export interface EquityProgress {
  type: 'progress';
  method: Method;
  completed: number;
  total: number;
}

export type EquityMessage =
  | EquityProgress
  | { type: 'result'; result: EquityResult }
  | { type: 'error'; message: string };

export { MONTE_CARLO_TRIALS } from './calculate';

/** Terminate this worker to immediately cancel an in-flight calculation. */
export function createEquityWorker(): Worker {
  return new Worker(new URL('./equity.worker.ts', import.meta.url), { type: 'module' });
}
