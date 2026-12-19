import { ArrowLeft, CalendarDays, CircleDollarSign, MapPinned } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BrandLogo } from '../shared/BrandLogo';
import { TravelRepository } from '../features/travel/travelRepository';
import type { TravelPlace } from '../features/travel/types';
import '../features/travel/travel.css';

const BUDGET_LABELS: Record<TravelPlace['budget'], string> = {
  low: '预算友好',
  medium: '中等预算',
  high: '高预算',
};

export function TravelPlacePage() {
  const { placeId } = useParams<{ placeId: string }>();
  const [place, setPlace] = useState<TravelPlace | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    TravelRepository.fetchManifest(controller.signal)
      .then((manifest) => {
        const next = placeId ? TravelRepository.findById(manifest, placeId) : null;
        if (!next || !next.published) setError('没有找到这个旅游地点');
        else setPlace(next);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : '旅游地点加载失败');
      });
    return () => controller.abort();
  }, [placeId]);

  useEffect(() => {
    if (place) document.title = `${place.name} · 旅行导览 · Orbit`;
  }, [place]);

  return (
    <main className="travel-detail-page">
      <header className="travel-detail-header">
        <BrandLogo />
        <Link to="/?travel=1" className="travel-back-link"><ArrowLeft size={16} />返回地球</Link>
      </header>
      {!place && !error && <p className="travel-detail-status" role="status">正在加载导览…</p>}
      {error && <div className="travel-detail-status" role="alert"><p>{error}</p><Link to="/?travel=1">返回旅游导览</Link></div>}
      {place && (
        <article className="travel-detail-content">
          <div className="travel-detail-kicker"><MapPinned size={16} />{place.country} · {place.region}</div>
          <h1>{place.name}</h1>
          <p className="travel-detail-english">{place.english}</p>
          <p className="travel-detail-summary">{place.summary}</p>
          <dl className="travel-detail-facts">
            <div><dt>最佳季节</dt><dd>{place.bestSeason}</dd></div>
            <div><dt><CalendarDays size={14} />建议天数</dt><dd>{place.recommendedDays[0]}–{place.recommendedDays[1]} 天</dd></div>
            <div><dt><CircleDollarSign size={14} />预算</dt><dd>{BUDGET_LABELS[place.budget]}</dd></div>
          </dl>
          <section><h2>值得去看</h2><ul className="travel-detail-highlights">{place.highlights.map((item) => <li key={item}>{item}</li>)}</ul></section>
          <footer className="travel-detail-source">内容来源：{place.source} · 更新于 {place.updatedAt}</footer>
        </article>
      )}
    </main>
  );
}
