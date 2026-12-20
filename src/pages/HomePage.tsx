import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Clock3, Info, MapPinned, Maximize, Minimize, Moon, Mouse, Sun, X } from 'lucide-react';
import { destinations } from '../app/destinations';
import { Globe } from '../features/globe/Globe';
import { Skyline } from '../features/globe/Skyline';
import { initialView, project, subsolarPoint } from '../features/globe/geometry';
import { TravelExplorerPanel } from '../features/travel/TravelExplorerPanel';
import { TravelRepository } from '../features/travel/travelRepository';
import { sampleSpacedPlaces } from '../features/travel/travelSampling';
import type { TravelPlace } from '../features/travel/types';
import { BrandLogo } from '../shared/BrandLogo';
import { clockTime, useNow } from '../shared/time';
import './atlas.css';
import '../features/travel/travel.css';

const dateLabel = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'long' });
const weekday = new Intl.DateTimeFormat('zh-CN', { weekday: 'long' });

function localOffset(date: Date) {
  const offset = -date.getTimezoneOffset();
  const minutes = Math.abs(offset) % 60;
  return 'UTC' + (offset < 0 ? '−' : '+') + Math.floor(Math.abs(offset) / 60)
    + (minutes ? ':' + String(minutes).padStart(2, '0') : '');
}

function AtlasHeader() {
  const [full, setFull] = useState(!!document.fullscreenElement);
  const info = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const changed = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);

  return (
    <header className="atlas-header">
      <BrandLogo />
      <div className="atlas-actions">
        <span className="atlas-live"><i />实时昼夜</span>
        <button title="关于地球" aria-label="关于地球" onClick={() => info.current?.showModal()}><Info /></button>
        {document.fullscreenEnabled && (
          <button title={full ? '退出全屏' : '全屏'} aria-label={full ? '退出全屏' : '全屏'}
            onClick={() => (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => setFull(!!document.fullscreenElement))}>
            {full ? <Minimize /> : <Maximize />}
          </button>
        )}
      </div>
      <dialog className="atlas-about" aria-labelledby="about-title" ref={info}
        onClick={event => { if (event.target === event.currentTarget) info.current?.close(); }}>
        <article>
          <button aria-label="关闭" onClick={() => info.current?.close()}><X /></button>
          <h2 id="about-title">关于 Orbit</h2>
          <p>每座城市都是一个工具入口。点击城市开始使用，拖动地球探索其他地区，或用方向键旋转、Home 键复位。</p>
          <p>地球根据当前日期和时间估算日照，每分钟更新。城市时钟会随当地夏令时调整。地形、灯光和云层使用静态贴图。</p>
          <h3>图像来源</h3>
          <p>NASA Earth Observatory 的 <a href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/">Blue Marble</a> 与 <a href="https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/">Black Marble</a>。云层和银河来自 <a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a>，经实时着色，遵循 <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>。</p>
        </article>
      </dialog>
    </header>
  );
}

export function HomePage() {
  const now = useNow();
  const minute = Math.floor(now.getTime() / 60000);
  const sun = useMemo(() => subsolarPoint(new Date(minute * 60000)), [minute]);
  const [active, setActive] = useState('');
  const [travelPlaces, setTravelPlaces] = useState<TravelPlace[]>([]);
  const [travelUpdatedAt, setTravelUpdatedAt] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const travelMode = searchParams.get('travel') === '1';
  const selectedTravelId = searchParams.get('city');
  const selectedTravel = travelPlaces.find((place) => place.id === selectedTravelId) ?? null;
  const spotlightTravel = useMemo(() => {
    const frontPlaces = travelPlaces.filter((place) => project(place, initialView).z > .025);
    return sampleSpacedPlaces(frontPlaces.length >= 2 ? frontPlaces : travelPlaces, 4);
  }, [travelPlaces]);
  const clock = clockTime(now, undefined, true);

  useEffect(() => {
    let controller: AbortController | null = null;
    const loadManifest = () => {
      controller?.abort();
      const requestController = new AbortController();
      controller = requestController;
      TravelRepository.fetchManifest(requestController.signal)
        .then((manifest) => {
          setTravelPlaces(TravelRepository.publishedPlaces(manifest));
          setTravelUpdatedAt(manifest.generatedAt ?? null);
        })
        .catch(() => {
          if (!requestController.signal.aborted) {
            setTravelPlaces([]);
            setTravelUpdatedAt(null);
          }
        });
    };
    loadManifest();
    const refreshTimer = window.setInterval(loadManifest, 5 * 60 * 1000);
    return () => {
      controller?.abort();
      window.clearInterval(refreshTimer);
    };
  }, []);

  function openTravel(place?: TravelPlace) {
    const next = new URLSearchParams(searchParams);
    next.set('travel', '1');
    if (place) next.set('city', place.id);
    else next.delete('city');
    setSearchParams(next);
  }

  function closeTravel() {
    const next = new URLSearchParams(searchParams);
    next.delete('travel');
    next.delete('city');
    setSearchParams(next);
  }

  return (
    <main className="atlas">
      <AtlasHeader />
      <h1 className="sr-only">Orbit 个人空间</h1>
      <div className="atlas-content">
        <div className="atlas-time">
          <div className="local-label"><Clock3 size={15} />本地时间 <span>{localOffset(now)}</span></div>
          <time dateTime={now.toISOString()}>{clock.slice(0,5)}<small>{clock.slice(5)}</small></time>
          <div className="local-date">{dateLabel.format(now)}<span>{weekday.format(now)}</span></div>
        </div>
        <nav className="atlas-destinations" aria-label="城市与工具">
          <h2>目的地</h2>
          {destinations.map(city => {
            const Daylight = project(sun, city).z > 0 ? Sun : Moon;
            return (
              <Link key={city.id} to={city.path}
                className={'city-link' + (active === city.id ? ' active' : '')}
                style={{ '--tint': city.accent } as CSSProperties}
                onMouseEnter={() => setActive(city.id)} onMouseLeave={() => setActive('')}
                onFocus={() => setActive(city.id)} onBlur={() => setActive('')}>
                <Skyline id={city.id} />
                <div className="city-name">
                  <span className="city-icon"><city.icon size={20} fill="currentColor" /></span>
                  {city.name}
                  <span className="city-time"><Daylight size={14} />{clockTime(now, city.zone)}</span>
                </div>
                <span className="city-title">{city.title}</span>
                <ArrowUpRight className="city-enter" size={19} />
              </Link>
            );
          })}
          <Link
            to="?travel=1"
            className={'city-link travel-entry' + (travelMode ? ' active' : '')}
            style={{ '--tint': '#ffd28b' } as CSSProperties}
            onMouseEnter={() => setActive('travel-entry')}
            onMouseLeave={() => setActive('')}
            onFocus={() => setActive('travel-entry')}
            onBlur={() => setActive('')}
          >
            <div className="city-name"><span className="city-icon"><MapPinned size={20} /></span>旅行导览</div>
            <span className="city-title">{travelPlaces.length ? `探索 ${travelPlaces.length} 个旅游城市` : '发现下一站去哪里'}</span>
            <ArrowUpRight className="city-enter" size={19} />
          </Link>
        </nav>
      </div>
      <Globe
        sun={sun}
        active={active}
        onActive={setActive}
        travelPlaces={travelPlaces}
        spotlightTravelIds={spotlightTravel.map((place) => place.id)}
        travelMode={travelMode}
        selectedTravelId={selectedTravelId}
        onTravelSelect={openTravel}
        onExitTravel={closeTravel}
      />
      {travelMode && travelPlaces.length > 0 && (
        <TravelExplorerPanel
          places={travelPlaces}
          selected={selectedTravel}
          updatedAt={travelUpdatedAt}
          onSelect={openTravel}
          onClose={closeTravel}
        />
      )}
      <div className="atlas-hint"><Mouse size={17}/><span>{travelMode ? '选择城市查看导览' : '拖动旋转'}</span><i/>{travelMode ? '点击城市或列表' : '滚轮缩放'}<i/>{travelMode ? '关闭面板返回概览' : '点击城市进入'}</div>
    </main>
  );
}
