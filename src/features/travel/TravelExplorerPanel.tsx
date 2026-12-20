import { ArrowUpRight, CalendarDays, CircleDollarSign, MapPinned, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { TravelPlace } from './types';

const BUDGET_LABELS: Record<TravelPlace['budget'], string> = {
  low: '预算友好',
  medium: '中等预算',
  high: '高预算',
};

interface TravelExplorerPanelProps {
  places: TravelPlace[];
  selected: TravelPlace | null;
  updatedAt: string | null;
  onSelect: (place: TravelPlace) => void;
  onClose: () => void;
}

export function TravelExplorerPanel({ places, selected, updatedAt, onSelect, onClose }: TravelExplorerPanelProps) {
  return (
    <aside className="travel-explorer-panel" aria-label="旅游导览">
      <header className="travel-panel-head">
        <div>
          <span className="travel-panel-kicker"><MapPinned size={14} /> TRAVEL GUIDE</span>
          <h2>{selected ? selected.name : '旅行导览'}</h2>
          <p>{selected ? `${selected.country} · ${selected.region}` : '选择一个城市，看看哪里值得去。'}</p>
        </div>
        <button type="button" aria-label="关闭旅游导览" onClick={onClose}><X size={18} /></button>
      </header>

      {selected && (
        <div className="travel-place-summary">
          <p className="travel-place-description">{selected.summary}</p>
          <dl className="travel-place-facts">
            <div><dt>最佳季节</dt><dd>{selected.bestSeason}</dd></div>
            <div><dt><CalendarDays size={13} />建议天数</dt><dd>{selected.recommendedDays[0]}–{selected.recommendedDays[1]} 天</dd></div>
            <div><dt><CircleDollarSign size={13} />预算</dt><dd>{BUDGET_LABELS[selected.budget]}</dd></div>
          </dl>
          <h3>值得去看</h3>
          <ul className="travel-highlights">
            {selected.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}
          </ul>
          <Link className="travel-detail-link" to={`/travel/${selected.id}`}>
            查看完整导览 <ArrowUpRight size={15} />
          </Link>
        </div>
      )}

      <div className="travel-city-list-head">
        <div>
          <h3>全部城市</h3>
          {updatedAt && <small className="travel-data-updated">数据更新于 {updatedAt}</small>}
        </div>
      </div>
      <div className="travel-city-list">
        {places.map((place) => (
          <button
            type="button"
            key={place.id}
            className={'travel-city-item' + (place.id === selected?.id ? ' is-selected' : '')}
            onClick={() => onSelect(place)}
          >
            <span className="travel-city-dot" style={{ background: place.accent, boxShadow: `0 0 14px ${place.accent}` }} />
            <span><strong>{place.name}</strong><small>{place.country} · {place.tags.slice(0, 2).join(' / ')}</small></span>
            <ArrowUpRight size={14} />
          </button>
        ))}
      </div>
    </aside>
  );
}
