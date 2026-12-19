import { useEffect, useRef, useState } from 'react';
import {
  Calculator,
  ChartPie,
  CircleAlert,
  Club,
  Diamond,
  Heart,
  LoaderCircle,
  Minus,
  Plus,
  RotateCcw,
  Spade,
  UsersRound,
  X,
} from 'lucide-react';
import {
  createEquityWorker,
  type Card,
  type EquityMessage,
  type EquityRequest,
  type EquityResult,
} from '../features/poker/equity';
import './poker.css';

const SUITS = [
  { id: 's', name: '黑桃', Icon: Spade },
  { id: 'h', name: '红桃', Icon: Heart },
  { id: 'c', name: '梅花', Icon: Club },
  { id: 'd', name: '方块', Icon: Diamond },
] as const;
const RANKS = [...'AKQJT98765432'];
const STAGES = ['翻牌前', '', '', '翻牌', '转牌', '河牌'];
const EMPTY_SLOTS: (Card | null)[] = Array(7).fill(null);
const formatRank = (rank: string) => (rank === 'T' ? '10' : rank);
const slotName = (index: number) => (index < 2 ? `手牌 ${index + 1}` : `公共牌 ${index - 1}`);
const percent = (value: number) => `${(value * 100).toFixed(2)}%`;

type Calculation = EquityMessage | { type: 'starting' } | null;

function useCalculator() {
  const [state, setState] = useState<Calculation>(null);
  const worker = useRef<Worker | null>(null);

  useEffect(() => () => worker.current?.terminate(), []);

  function clear() {
    worker.current?.terminate();
    worker.current = null;
    setState(null);
  }

  function calculate(request: EquityRequest) {
    clear();
    setState({ type: 'starting' });
    const unavailable: EquityMessage = { type: 'error', message: '计算未完成，请重试。' };
    try {
      const job = createEquityWorker();
      worker.current = job;
      function receive(message: EquityMessage) {
        if (worker.current !== job) return;
        if (message.type !== 'progress') {
          job.terminate();
          worker.current = null;
        }
        setState(message);
      }
      job.onmessage = ({ data }: MessageEvent<EquityMessage>) => receive(data);
      job.onerror = job.onmessageerror = () => receive(unavailable);
      job.postMessage(request);
    } catch {
      clear();
      setState(unavailable);
    }
  }

  return { state, calculate, clear };
}

function Slots({
  cards, active, onSelect,
}: {
  cards: (Card | null)[];
  active: number;
  onSelect: (index: number) => void;
}) {
  function renderSlot(card: Card | null, index: number) {
    const suit = SUITS.find((s) => s.id === card?.[1]);
    const rank = card && formatRank(card[0]);
    return (
      <button
        key={index}
        className="poker-slot"
        disabled={!card && index >= 2 && index - 2 !== known}
        data-suit={suit?.id}
        aria-label={`${slotName(index)}，${suit ? `${suit.name}${rank}，点击移除` : '未选择'}`}
        aria-pressed={active === index}
        onClick={() => onSelect(index)}
      >
        {suit ? (
          <>
            <span>{rank}</span>
            <suit.Icon fill="currentColor" size={28} />
            <span>{rank}</span>
            <X size={12} className="poker-remove" />
          </>
        ) : <Plus size={20} strokeWidth={1.6} />}
      </button>
    );
  }

  const known = cards.slice(2).filter(Boolean).length;
  const stage = STAGES[known] || '请选择完整翻牌';
  return (
    <div className="poker-slots">
      <div>
        <h2>我的手牌</h2>
        <div>{cards.slice(0, 2).map(renderSlot)}</div>
      </div>
      <div>
        <h2>公共牌 <span>{stage}</span></h2>
        <div>{cards.slice(2).map((card, i) => renderSlot(card, i + 2))}</div>
      </div>
    </div>
  );
}

function Deck({
  cards, active, onPick, suit, onSuit,
}: {
  cards: (Card | null)[];
  active: number;
  onPick: (card: Card) => void;
  suit: string;
  onSuit: (suit: string) => void;
}) {
  return (
    <section className="poker-picker" aria-label="选牌区">
      <div className="poker-picker-head">
        <h2 aria-live="polite">{active < 0 ? '已选满 7 张牌' : `选择${slotName(active)}`}</h2>
        <span>点击已选牌可移除</span>
      </div>
      <div className="poker-suits">
        {SUITS.map(({ id, name, Icon }) => (
          <button
            key={id}
            data-suit={id}
            aria-pressed={suit === id}
            onClick={() => onSuit(id)}
          >
            <Icon size={15} fill="currentColor" />{name}
          </button>
        ))}
      </div>
      {SUITS.map(({ id, name, Icon }) => (
        <div className="poker-ranks" data-active={suit === id} data-suit={id} key={id}>
          {RANKS.map((rank) => {
            const card = `${rank}${id}` as Card;
            const selected = cards.includes(card);
            return (
              <button
                key={card}
                aria-label={name + formatRank(rank)}
                aria-pressed={selected}
                disabled={selected || active < 0}
                onClick={() => onPick(card)}
              >
                {formatRank(rank)}
                <Icon size={16} fill="currentColor" strokeWidth={1.4} />
              </button>
            );
          })}
        </div>
      ))}
    </section>
  );
}

function EmptyAnalysis({ ready }: { ready: boolean }) {
  return (
    <div className="poker-empty">
      <svg width="184" height="135" viewBox="0 0 184 135" fill="none" aria-hidden="true">
        <defs>
          <pattern id="vegas-diamonds" width="8" height="12" patternUnits="userSpaceOnUse">
            <path d="M4 0 8 6 4 12 0 6Z" stroke="currentColor" strokeWidth=".65" opacity=".36" />
          </pattern>
        </defs>
        <g stroke="currentColor" strokeWidth="1.2">
          <g transform="rotate(-24 77 80)">
            <rect x="46" y="23" width="62" height="88" rx="6" fill="#1a2231" />
            <rect x="51" y="28" width="52" height="78" rx="3" fill="url(#vegas-diamonds)" />
          </g>
          <g transform="rotate(12 106 73)">
            <rect x="74" y="25" width="62" height="88" rx="6" fill="#171f2c" />
            <path d="M80 42V31h11M119 107h11V96" />
            <Spade x="87" y="51" width="36" height="36" strokeWidth="1.1" fill="currentColor" fillOpacity=".15" />
          </g>
          <path d="M27 33v10m-5-5h10m55-28v9m-4.5-4.5h9M157 67v14m-7-7h14M144 105h4m-2-2v4" />
        </g>
      </svg>
      <strong>{ready ? '手牌已就绪' : '请选择两张手牌'}</strong>
      <p>公共牌按翻牌、转牌、河牌填写，可输入 0、3、4 或 5 张</p>
    </div>
  );
}

function Results({ result }: { result: EquityResult }) {
  const { win, tie, loss, equity, method, trials } = result;
  const end = (win + tie) * 100;
  const chart = `conic-gradient(var(--gold) ${win * 100}%, #8ebffa 0 ${end}%, #68758c 0)`;
  return (
    <div className="poker-results" role="status">
      <div className="poker-chart" style={{ background: chart }}>
        <div>胜率<strong>{percent(win)}</strong></div>
      </div>
      <dl>
        <div><dt>平局率</dt><dd>{percent(tie)}</dd></div>
        <div><dt>负率</dt><dd>{percent(loss)}</dd></div>
        <div><dt>底池权益</dt><dd>{percent(equity)}</dd></div>
      </dl>
      <p>底池权益包含平局时分得的份额</p>
      <p className="poker-method">
        {method === 'exact' ? '精确枚举' : '蒙特卡洛模拟'} · {trials.toLocaleString('zh-CN')} 次
      </p>
    </div>
  );
}

export function PokerPage() {
  const [cards, setCards] = useState(EMPTY_SLOTS);
  const [active, setActive] = useState(0);
  const [players, setPlayers] = useState(2);
  const [suit, setSuit] = useState('s');
  const panel = useRef<HTMLElement>(null);
  const { state, clear, calculate } = useCalculator();
  const hero = cards.slice(0, 2).filter((card): card is Card => !!card);
  const board = cards.slice(2).filter((card): card is Card => !!card);
  const ready = hero.length === 2 && [0, 3, 4, 5].includes(board.length);
  const maxPlayers = Math.max(2, 1 + Math.floor((52 - hero.length - board.length) / 2));
  const busy = state?.type === 'starting' || state?.type === 'progress';

  useEffect(() => {
    setPlayers((current) => Math.min(current, maxPlayers));
  }, [maxPlayers]);

  useEffect(() => {
    if (state?.type === 'result' || state?.type === 'error') {
      panel.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [state?.type]);

  function reset() {
    clear();
    setCards(EMPTY_SLOTS);
    setActive(0);
    setSuit('s');
    setPlayers(2);
  }

  function selectSlot(index: number) {
    if (cards[index]) {
      clear();
      if (index >= 2) {
        const currentBoard = cards.slice(2).filter((card): card is Card => !!card);
        // A flop is one atomic stage. Removing one of its three cards clears
        // the stage instead of leaving an invalid one- or two-card board.
        const removeBoardIndex = index - 2;
        // The three flop cards form one stage. Removing any of them also
        // removes later streets so a turn card cannot become part of a new
        // flop by shifting left.
        const nextBoard = currentBoard.length <= 3 || removeBoardIndex < 3
          ? []
          : currentBoard.slice(0, removeBoardIndex);
        setCards([...cards.slice(0, 2), ...nextBoard, ...Array(5 - nextBoard.length).fill(null)]);
        setActive(2 + nextBoard.length);
      } else {
        setCards(cards.map((card, i) => (i === index ? null : card)));
        setActive(index);
      }
      return;
    }
    setActive(index);
  }

  function pickCard(card: Card) {
    if (active < 0 || cards.includes(card)) return;
    clear();
    const next = [...cards];
    next[active] = card;
    setCards(next);
    setActive(next.indexOf(null));
  }

  function changePlayers(delta: number) {
    clear();
    const nextPlayers = players + delta;
    setPlayers(nextPlayers);
  }

  function submit() {
    if (busy) return clear();
    calculate({ hero, board, players, mode: 'basic' });
  }

  return (
    <main className="poker-page">
      <div className="poker-shell">
        <div className="poker-intro">
          <div>
            <div className="poker-city"><Spade size={15} fill="currentColor" /> LAS VEGAS</div>
            <h1>德州扑克胜率计算器</h1>
          </div>
          <button className="poker-reset" onClick={reset}><RotateCcw size={15} />重置</button>
        </div>

        <div className="poker-desk">
          <section className="poker-table" aria-label="牌桌">
            <Slots cards={cards} active={active} onSelect={selectSlot} />
            <Deck cards={cards} active={active} onPick={pickCard} suit={suit} onSuit={setSuit} />
          </section>
          <section className="poker-panel" ref={panel} aria-label="计算胜率">
            <div className="poker-player-row">
              <h2><UsersRound size={18} />玩家人数</h2>
              <div className="poker-stepper">
                <button aria-label="减少人数" onClick={() => changePlayers(-1)} disabled={players === 2}><Minus size={16} /></button>
                <output aria-label="玩家人数">{players}</output>
                <button aria-label="增加人数" onClick={() => changePlayers(1)} disabled={players >= maxPlayers}><Plus size={16} /></button>
              </div>
            </div>
            <p>人数包含自己，其余玩家使用随机范围。当前牌面最多支持 {maxPlayers} 人。</p>
            <button className="poker-calculate" disabled={!ready} onClick={submit}>
              {busy ? <><X size={18} />取消计算</> : <><Calculator size={18} />计算胜率</>}
            </button>
            <h2><ChartPie size={18} />胜率分析</h2>
            {busy && (
              <div role="status" className="poker-progress">
                <LoaderCircle size={30} />
                {state.type === 'progress' && (
                  <progress max={state.total} value={state.completed} aria-label="计算进度" />
                )}
                {state.type === 'progress'
                  ? `${state.method === 'exact' ? '精确枚举' : '蒙特卡洛模拟'} · ${Math.floor(100 * state.completed / state.total)}%`
                  : '计算中…'}
              </div>
            )}
            {state?.type === 'error' && (
              <div role="alert" className="poker-progress"><CircleAlert size={26} />{state.message}</div>
            )}
            {state?.type === 'result' && <Results result={state.result} />}
            {!state && <EmptyAnalysis ready={ready} />}
          </section>
        </div>
      </div>
    </main>
  );
}
