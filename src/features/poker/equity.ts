/** Rank 2–9,T,J,Q,K,A followed by suit s,h,d,c. For example As or Td. */
export type Card = string;

export interface EquityRequest {
  hero: Card[];
  board: Card[];
  /** Total seated players, including the hero. */
  players: number;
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
