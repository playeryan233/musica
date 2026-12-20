import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  Calculator, ChartPie, CircleAlert, Club, Diamond, LoaderCircle, Minus, Plus,
  RotateCcw, Spade, Heart, X, ChevronRight, SlidersHorizontal,
} from 'lucide-react';
import {
  createEquityWorker,
  type Card,
  type CardSuit,
  type EquityMessage,
  type EquityRequest,
  type EquityResult,
  type OpponentMode,
  type OpponentProfile,
  type OpponentSpec,
} from '../features/poker/equity';
import './poker.css';
import './pokerAdvanced.css';

const SUITS = [
  { id: 's', name: '黑桃', Icon: Spade },
  { id: 'h', name: '红桃', Icon: Heart },
  { id: 'c', name: '梅花', Icon: Club },
  { id: 'd', name: '方块', Icon: Diamond },
] as const;
const RANKS = [...'AKQJT98765432'];
const EMPTY: (Card | null)[] = Array(7).fill(null);
const MODES: { value: OpponentMode; label: string }[] = [
  { value: 'random', label: '随机范围' },
  { value: 'profile', label: '松紧形象' },
  { value: 'wide', label: '宽范围' },
  { value: 'narrow', label: '窄范围' },
];
const MODE_DESCRIPTIONS: Record<OpponentMode, string> = {
  random: '不设限制',
  profile: '按常见形象',
  wide: '牌力区间',
  narrow: '逐张限定',
  exact: '已知手牌',
};
const PROFILES: { value: OpponentProfile; label: string }[] = [
  { value: 'tight', label: '紧手' },
  { value: 'standard', label: '标准' },
  { value: 'aggressive', label: '松手' },
];
const SUIT_OPTIONS = [
  { value: 'random', label: '随机花色' },
  { value: 's', label: '黑桃' },
  { value: 'h', label: '红桃' },
  { value: 'c', label: '梅花' },
  { value: 'd', label: '方块' },
] as const;
const EMPTY_OPPONENT: OpponentSpec = { status: 'active', mode: 'random', profile: 'random' };
const percent = (value: number) => `${(value * 100).toFixed(2)}%`;

// A deterministic preflop ordering gives the wide-range sliders useful labels.
const WIDE_CLASSES = (() => {
  const result: string[] = [];
  for (const high of RANKS) {
    for (const low of RANKS) {
      if (high === low) result.push(`${high}${low}`);
      else if (RANKS.indexOf(high) < RANKS.indexOf(low)) result.push(`${high}${low}s`, `${high}${low}o`);
    }
  }
  const rankValue = (rank: string) => RANKS.length - RANKS.indexOf(rank);
  return result.sort((a, b) => {
    const parse = (hand: string) => {
      const base = rankValue(hand[0]) * 2 + rankValue(hand[1]);
      return base + (hand[0] === hand[1] ? 30 : hand.endsWith('s') ? 0.25 : 0);
    };
    return parse(b) - parse(a);
  });
})();

const DEFAULT_WIDE: NonNullable<OpponentSpec['wide']> = {
  from: WIDE_CLASSES[0],
  to: WIDE_CLASSES.at(-1)!,
  suitMode: 'any',
  firstSuit: 'random',
  secondSuit: 'random',
};
const DEFAULT_NARROW: NonNullable<OpponentSpec['narrow']> = {
  first: { ranks: ['A'] },
  second: { ranks: ['K'] },
};

function rankBounds(values: string[]): [number, number] {
  const indices = values.map((rank) => RANKS.indexOf(rank)).filter((index) => index >= 0);
  if (!indices.length) return [0, 0];
  return [Math.min(...indices), Math.max(...indices)];
}

function DualRangeSlider({ labels, from, to, ariaLabel, onChange }: {
  labels: string[];
  from: number;
  to: number;
  ariaLabel: string;
  onChange: (from: number, to: number) => void;
}) {
  const max = Math.max(1, labels.length - 1);
  const safeFrom = Math.max(0, Math.min(from, max));
  const safeTo = Math.max(safeFrom, Math.min(to, max));
  return <div className={`advanced-range-slider${safeFrom === safeTo ? ' is-collapsed' : ''}`}>
    <div className="advanced-range-track"><span style={{ left: `${safeFrom / max * 100}%`, width: `${(safeTo - safeFrom) / max * 100}%` }} /></div>
    <input className="advanced-range-from" type="range" min={0} max={max} value={safeFrom} aria-label={`${ariaLabel}起点`} onChange={(event) => onChange(Math.min(Number(event.target.value), safeTo), safeTo)} />
    <input className="advanced-range-to" type="range" min={0} max={max} value={safeTo} aria-label={`${ariaLabel}终点`} onChange={(event) => onChange(safeFrom, Math.max(Number(event.target.value), safeFrom))} />
  </div>;
}

function ChoiceGroup({ label, value, options, onChange, className = '' }: {
  label: string;
  value: string;
  options: readonly { value: string; label: string; description?: string }[];
  onChange: (value: string) => void;
  className?: string;
}) {
  return <fieldset className={`advanced-choice-group ${className}`} aria-label={label}>
    <legend>{label}</legend>
    <div className="advanced-choice-options">
      {options.map((option) => <button key={option.value} type="button" className="advanced-choice-button" aria-pressed={value === option.value} onClick={() => onChange(option.value)}>
        <span>{option.label}</span>{option.description && <small>{option.description}</small>}
      </button>)}
    </div>
  </fieldset>;
}

function useAdvancedCalculator() {
  const [state, setState] = useState<EquityMessage | { type: 'starting' } | null>(null);
  const worker = useRef<Worker | null>(null);
  useEffect(() => () => worker.current?.terminate(), []);
  const clear = () => { worker.current?.terminate(); worker.current = null; setState(null); };
  const calculate = (request: EquityRequest) => {
    clear();
    setState({ type: 'starting' });
    try {
      const job = createEquityWorker();
      worker.current = job;
      const receive = (message: EquityMessage) => {
        if (worker.current !== job) return;
        if (message.type !== 'progress') { job.terminate(); worker.current = null; }
        setState(message);
      };
      job.onmessage = ({ data }: MessageEvent<EquityMessage>) => receive(data);
      job.onerror = job.onmessageerror = () => receive({ type: 'error', message: '计算未完成，请检查范围后重试。' });
      job.postMessage(request);
    } catch {
      setState({ type: 'error', message: '计算未完成，请重试。' });
    }
  };
  return { state, clear, calculate };
}

function cardLabel(card: Card | null, index: number) {
  if (!card) return index < 2 ? `我的手牌 ${index + 1}，未选择` : `公共牌 ${index - 1}，未选择`;
  const suit = SUITS.find((item) => item.id === card[1]);
  return `${index < 2 ? '我的手牌' : '公共牌'} ${index < 2 ? index + 1 : index - 1}，${suit?.name ?? ''}${card[0] === 'T' ? '10' : card[0]}，点击移除`;
}

function CardFace({ card, index, disabled, onClick }: { card: Card | null; index: number; disabled?: boolean; onClick: () => void }) {
  const suit = SUITS.find((item) => item.id === card?.[1]);
  const rank = card ? (card[0] === 'T' ? '10' : card[0]) : null;
  return (
    <button className={`advanced-card${card ? ' is-filled' : ''}`} data-suit={suit?.id}
      aria-label={cardLabel(card, index)} disabled={disabled} onClick={onClick}>
      {card && suit ? <><b>{rank}</b><suit.Icon size={22} fill="currentColor" /><b>{rank}</b><X size={11} /></> : <Plus size={17} />}
    </button>
  );
}

function CardPicker({ cards, active, onPick, onSuit }: {
  cards: (Card | null)[]; active: number; onPick: (card: Card) => void; onSuit: (suit: CardSuit) => void;
}) {
  const [suit, setSuit] = useState<CardSuit>('s');
  return (
    <section className="advanced-picker" aria-label="高级场选牌区">
      <div className="advanced-picker-head"><strong>{active < 0 ? '牌面已填满' : active < 2 ? `选择我的手牌 ${active + 1}` : `选择公共牌 ${active - 1}`}</strong><span>公共牌按翻牌、转牌、河牌填写</span></div>
      <div className="advanced-suits">
        {SUITS.map(({ id, name, Icon }) => <button key={id} aria-pressed={suit === id} onClick={() => { setSuit(id); onSuit(id); }}><Icon size={14} fill="currentColor" />{name}</button>)}
      </div>
      <div className="advanced-ranks">
        {RANKS.map((rank) => {
          const card = `${rank}${suit}` as Card;
          const selected = cards.includes(card);
          return <button key={card} aria-label={`${SUITS.find((item) => item.id === suit)?.name}${rank === 'T' ? '10' : rank}`} disabled={selected || active < 0} onClick={() => onPick(card)}>{rank === 'T' ? '10' : rank}<span>{SUITS.find((item) => item.id === suit)?.Icon && (() => { const Icon = SUITS.find((item) => item.id === suit)!.Icon; return <Icon size={13} fill="currentColor" />; })()}</span></button>;
        })}
      </div>
    </section>
  );
}

function WideControls({ value, onChange }: { value?: OpponentSpec['wide']; onChange: (wide: NonNullable<OpponentSpec['wide']>) => void }) {
  const wide = value ?? DEFAULT_WIDE;
  const from = Math.max(0, WIDE_CLASSES.indexOf(wide.from));
  const to = Math.max(from, WIDE_CLASSES.indexOf(wide.to));
  return <div className="advanced-mode-controls">
    <label className="advanced-range-field"><span>牌力范围</span><output>{WIDE_CLASSES[from]} – {WIDE_CLASSES[to]}</output><DualRangeSlider labels={WIDE_CLASSES} from={from} to={to} ariaLabel="牌力范围" onChange={(nextFrom, nextTo) => onChange({ ...wide, from: WIDE_CLASSES[nextFrom], to: WIDE_CLASSES[nextTo] })} /></label>
    <ChoiceGroup label="花色关系" value={wide.suitMode ?? 'any'} className="advanced-choice-compact" options={[{ value: 'any', label: '随机' }, { value: 'suited', label: '同花' }, { value: 'offsuit', label: '不同花' }]} onChange={(value) => onChange({ ...wide, suitMode: value as NonNullable<typeof wide.suitMode> })} />
    <ChoiceGroup label="第一张花色" value={wide.firstSuit ?? 'random'} className="advanced-choice-compact" options={SUIT_OPTIONS} onChange={(value) => onChange({ ...wide, firstSuit: value as NonNullable<typeof wide.firstSuit> })} />
    <ChoiceGroup label="第二张花色" value={wide.secondSuit ?? 'random'} className="advanced-choice-compact" options={SUIT_OPTIONS} onChange={(value) => onChange({ ...wide, secondSuit: value as NonNullable<typeof wide.secondSuit> })} />
  </div>;
}

function NarrowControls({ value, onChange }: { value?: OpponentSpec['narrow']; onChange: (narrow: NonNullable<OpponentSpec['narrow']>) => void }) {
  const narrow = value ?? DEFAULT_NARROW;
  const cardControl = (which: 'first' | 'second') => {
    const card = narrow[which];
    const [from, to] = rankBounds(card.ranks);
    const label = `第${which === 'first' ? '一' : '二'}张点数`;
    return <div className="advanced-narrow-card"><div className="advanced-narrow-head"><strong>{label}</strong><output>{RANKS[from]} – {RANKS[to]}</output></div><DualRangeSlider labels={RANKS} from={from} to={to} ariaLabel={label} onChange={(nextFrom, nextTo) => onChange({ ...narrow, [which]: { ...card, ranks: RANKS.slice(nextFrom, nextTo + 1) } })} /><ChoiceGroup label={`${label}花色`} value={card.suits?.[0] ?? 'random'} className="advanced-choice-compact" options={SUIT_OPTIONS} onChange={(value) => onChange({ ...narrow, [which]: { ...card, suits: value === 'random' ? undefined : [value as CardSuit] } })} /></div>;
  };
  return <div className="advanced-mode-controls narrow-controls">{cardControl('first')}{cardControl('second')}</div>;
}

function modeLabel(mode: OpponentMode) {
  return MODES.find((item) => item.value === mode)?.label ?? '随机范围';
}

function seatPosition(index: number, total: number): CSSProperties {
  const angle = -Math.PI / 2 + (index / Math.max(1, total)) * Math.PI * 2;
  return {
    left: `${50 + Math.cos(angle) * 40}%`,
    top: `${50 + Math.sin(angle) * 38}%`,
    transform: 'translate(-50%, -50%)',
  };
}

function Seat({ index, spec, onOpen, style }: { index: number; spec: OpponentSpec; onOpen: () => void; style: CSSProperties }) {
  const mode = spec.mode ?? 'random';
  return <article className={`advanced-seat${spec.status === 'folded' ? ' is-folded' : ''}`} style={style}>
    <button type="button" className="advanced-seat-trigger" onClick={onOpen} aria-label={`编辑对手 ${index + 1}`}>
      <span className="advanced-seat-head"><strong>对手 {index + 1}</strong><span>{spec.status === 'folded' ? '已离场' : '在场'}</span></span>
      <span className="advanced-seat-summary"><span><SlidersHorizontal size={13} />{modeLabel(mode)}</span><ChevronRight size={16} /></span>
    </button>
  </article>;
}

function SeatEditor({ index, spec, onChange, onClose }: {
  index: number;
  spec: OpponentSpec;
  onChange: (next: OpponentSpec) => void;
  onClose: () => void;
}) {
  const mode = spec.mode ?? 'random';
  function changeMode(nextMode: OpponentMode) {
    onChange({
      ...spec,
      mode: nextMode,
      range: undefined,
      exact: undefined,
      profile: nextMode === 'profile' ? (spec.profile && spec.profile !== 'random' ? spec.profile : 'standard') : spec.profile,
      wide: nextMode === 'wide' ? (spec.wide ?? DEFAULT_WIDE) : spec.wide,
      narrow: nextMode === 'narrow' ? (spec.narrow ?? DEFAULT_NARROW) : spec.narrow,
    });
  }
  return <div className="advanced-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="advanced-seat-dialog" role="dialog" aria-modal="true" aria-labelledby="advanced-seat-dialog-title">
      <header className="advanced-dialog-head">
        <div><span className="advanced-dialog-kicker">RANGE SETUP</span><h2 id="advanced-seat-dialog-title">对手 {index + 1} 的范围</h2></div>
        <button type="button" className="advanced-dialog-close" aria-label="关闭选手设置" onClick={onClose}><X size={18} /></button>
      </header>
      <p className="advanced-dialog-help">设置这名选手的在场状态和起手牌范围，计算时会自动扣除已知牌。</p>
      <div className="advanced-dialog-basics">
        <ChoiceGroup label="状态" value={spec.status ?? 'active'} className="advanced-choice-compact" options={[{ value: 'active', label: '在场' }, { value: 'folded', label: '离场', description: '仍占用牌' }]} onChange={(value) => onChange({ ...spec, status: value as OpponentSpec['status'] })} />
        <ChoiceGroup label="范围类型" value={mode} className="advanced-mode-options" options={MODES.map((item) => ({ ...item, description: MODE_DESCRIPTIONS[item.value] }))} onChange={(value) => changeMode(value as OpponentMode)} />
      </div>
      {mode === 'profile' && <ChoiceGroup label="选手形象" value={spec.profile ?? 'standard'} className="advanced-profile-options" options={PROFILES.map((item) => ({ ...item, description: item.value === 'tight' ? '强牌为主' : item.value === 'aggressive' ? '主动参与' : '常见范围' }))} onChange={(value) => onChange({ ...spec, profile: value as OpponentProfile })} />}
      {mode === 'wide' && <WideControls value={spec.wide} onChange={(wide) => onChange({ ...spec, mode: 'wide', wide })} />}
      {mode === 'narrow' && <NarrowControls value={spec.narrow} onChange={(narrow) => onChange({ ...spec, mode: 'narrow', narrow })} />}
      <div className="advanced-dialog-footer"><button type="button" className="advanced-dialog-done" onClick={onClose}>完成设置</button></div>
    </section>
  </div>;
}

function Results({ result }: { result: EquityResult }) {
  const chart = `conic-gradient(var(--gold) ${result.win * 100}%, #8ebffa 0 ${(result.win + result.tie) * 100}%, #68758c 0)`;
  return <div className="advanced-results poker-results" role="status"><div className="poker-chart" style={{ background: chart }}><div>胜率<strong>{percent(result.win)}</strong></div></div><dl><div><dt>平局率</dt><dd>{percent(result.tie)}</dd></div><div><dt>负率</dt><dd>{percent(result.loss)}</dd></div><div><dt>底池权益</dt><dd>{percent(result.equity)}</dd></div></dl><p className="poker-method">{result.method === 'exact' ? '精确枚举' : '蒙特卡洛模拟'} · {result.trials.toLocaleString('zh-CN')} 次</p></div>;
}

export function PokerAdvancedPage() {
  const [cards, setCards] = useState<(Card | null)[]>(EMPTY);
  const [active, setActive] = useState(0);
  const [players, setPlayers] = useState(2);
  const [opponents, setOpponents] = useState<OpponentSpec[]>([{ ...EMPTY_OPPONENT }]);
  const [editingSeat, setEditingSeat] = useState<number | null>(null);
  const { state, clear, calculate } = useAdvancedCalculator();
  const hero = cards.slice(0, 2).filter((card): card is Card => !!card);
  const board = cards.slice(2).filter((card): card is Card => !!card);
  const ready = hero.length === 2 && [0, 3, 4, 5].includes(board.length);
  const busy = state?.type === 'starting' || state?.type === 'progress';
  const activeCount = opponents.filter((seat) => seat.status !== 'folded').length + 1;
  const seats = useMemo(() => Array.from({ length: players - 1 }, (_, index) => opponents[index] ?? { ...EMPTY_OPPONENT }), [opponents, players]);
  useEffect(() => {
    if (editingSeat === null) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setEditingSeat(null); };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [editingSeat]);
  function reset() { clear(); setEditingSeat(null); setCards(EMPTY); setActive(0); setPlayers(2); setOpponents([{ ...EMPTY_OPPONENT }]); }
  function pick(card: Card) { if (active < 0 || cards.includes(card)) return; clear(); const next = [...cards]; next[active] = card; setCards(next); setActive(next.indexOf(null)); }
  function select(index: number) {
    const isBoard = index >= 2;
    const expectedBoardIndex = board.length === 0 ? 2 : 2 + board.length;
    if (!cards[index] && isBoard && index !== expectedBoardIndex) return;
    if (cards[index]) {
      clear();
      const next = [...cards];
      if (isBoard && (board.length <= 3 || index < 5)) {
        next.fill(null, 2);
        setActive(2);
      } else if (isBoard) {
        next.fill(null, index);
        setActive(index);
      } else {
        next[index] = null;
        setActive(index);
      }
      setCards(next);
    } else setActive(index);
  }
  function changePlayers(next: number) { if (next < 2 || next > 8) return; clear(); setPlayers(next); setOpponents((current) => Array.from({ length: next - 1 }, (_, index) => current[index] ?? { ...EMPTY_OPPONENT })); }
  function updateSeat(index: number, next: OpponentSpec) { clear(); setOpponents((current) => current.map((seat, seatIndex) => seatIndex === index ? next : seat)); }
  function submit() { if (busy) return clear(); calculate({ mode: 'advanced', hero, board, players, opponents: seats }); }
  return <main className="poker-page advanced-poker-page"><div className="poker-shell advanced-shell">
    <div className="poker-intro"><div><div className="poker-city"><Spade size={15} fill="currentColor" /> LAS VEGAS · ADVANCED</div><h1>高级牌桌</h1></div><button className="poker-reset" onClick={reset}><RotateCcw size={15} />重置</button></div>
    <div className="advanced-layout">
      <section className="advanced-board-panel" aria-label="高级牌桌">
        <div className="advanced-table-head"><span>高级场 · {players} 人局</span><span>{activeCount} 人在场</span></div>
        <div className="advanced-felt">
          <div className="advanced-seats">{seats.map((spec, index) => <Seat key={index} index={index} spec={spec} style={seatPosition(index, seats.length)} onOpen={() => setEditingSeat(index)} />)}</div>
          <div className="advanced-center"><div className="advanced-board-title">公共牌</div><div className="advanced-board-cards">{cards.slice(2).map((card, index) => { const slot = index + 2; const expected = board.length === 0 ? 2 : 2 + board.length; return <CardFace key={index} card={card} index={slot} disabled={!card && slot !== expected} onClick={() => select(slot)} />; })}</div><div className="advanced-hero-label">我的手牌</div><div className="advanced-hero-cards">{cards.slice(0, 2).map((card, index) => <CardFace key={index} card={card} index={index} onClick={() => select(index)} />)}</div></div>
        </div>
        <CardPicker cards={cards} active={active} onPick={pick} onSuit={(suit) => { const next = cards.findIndex((card) => !card); if (next >= 0) setActive(next); void suit; }} />
      </section>
      <aside className="advanced-panel" aria-label="高级场计算">
        <div className="advanced-player-count"><strong>玩家人数</strong><div><button aria-label="减少人数" disabled={players === 2} onClick={() => changePlayers(players - 1)}><Minus size={15} /></button><output aria-label="玩家人数">{players}</output><button aria-label="增加人数" disabled={players === 8} onClick={() => changePlayers(players + 1)}><Plus size={15} /></button></div></div>
        <p>高级场限制 2 至 8 人。离场玩家仍会占用两张牌。</p>
        <button className="poker-calculate" disabled={!ready} onClick={submit}>{busy ? <><X size={18} />取消计算</> : <><Calculator size={18} />计算高级场胜率</>}</button>
        <h2><ChartPie size={18} />胜率分析</h2>
        {busy && <div role="status" className="poker-progress"><LoaderCircle size={30} />{state.type === 'progress' ? `${state.method === 'exact' ? '精确枚举' : '蒙特卡洛模拟'} · ${Math.floor(state.completed / state.total * 100)}%` : '计算中…'}</div>}
        {state?.type === 'error' && <div role="alert" className="poker-progress"><CircleAlert size={26} />{state.message}</div>}
        {state?.type === 'result' && <Results result={state.result} />}
        {!state && <div className="advanced-empty">{ready ? '牌面已就绪' : '先设置我的手牌'}<small>公共牌需要 0、3、4 或 5 张</small></div>}
      </aside>
    </div>
    {editingSeat !== null && <SeatEditor index={editingSeat} spec={seats[editingSeat]} onChange={(next) => updateSeat(editingSeat, next)} onClose={() => setEditingSeat(null)} />}
  </div></main>;
}
