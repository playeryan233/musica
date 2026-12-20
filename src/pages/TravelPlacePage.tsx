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
          {place.attractions && place.attractions.length > 0 && (
            <section className="travel-guide-section">
              <h2>必打卡景点</h2>
              <div className="travel-guide-grid">
                {place.attractions.map((attraction) => (
                  <article className="travel-guide-card" key={attraction.name}>
                    <div><strong>{attraction.name}</strong><span>{attraction.category}</span></div>
                    <p>{attraction.reason}</p>
                    {attraction.seasonNote && <small>{attraction.seasonNote}</small>}
                  </article>
                ))}
              </div>
            </section>
          )}
          {place.foods && place.foods.length > 0 && (
            <section className="travel-guide-section">
              <h2>当地美食</h2>
              <div className="travel-guide-grid">
                {place.foods.map((food) => (
                  <article className="travel-guide-card" key={food.name}>
                    <div><strong>{food.name}</strong><span>{food.taste ?? food.representativeFor ?? '地方代表'}</span></div>
                    {food.area && <p>推荐区域 · {food.area}</p>}
                    {food.note && <small>{food.note}</small>}
                  </article>
                ))}
              </div>
            </section>
          )}
          {place.practical && (
            <section className="travel-guide-section travel-practical-section">
              <h2>实用说明</h2>
              <dl className="travel-practical-list">
                {place.practical.transport && <div><dt>交通</dt><dd>{place.practical.transport}</dd></div>}
                {place.practical.culturalNotes && <div><dt>文化提示</dt><dd>{place.practical.culturalNotes}</dd></div>}
                {place.practical.dataLimitations && <div><dt>数据说明</dt><dd>{place.practical.dataLimitations}</dd></div>}
                {place.practical.confidence && <div><dt>置信度</dt><dd>{place.practical.confidence}</dd></div>}
              </dl>
            </section>
          )}
          <footer className="travel-detail-source">内容来源：{place.source} · 更新于 {place.updatedAt}</footer>
        </article>
      )}
    </main>
  );
}
