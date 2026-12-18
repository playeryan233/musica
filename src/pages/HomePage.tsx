import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Clock3, Info, Maximize, Minimize, Moon, Mouse, Sun, X } from 'lucide-react';
import { destinations } from '../app/destinations';
import { Globe } from '../features/globe/Globe';
import { Skyline } from '../features/globe/Skyline';
import { project, subsolarPoint } from '../features/globe/geometry';
import { BrandLogo } from '../shared/BrandLogo';
import { clockTime, useNow } from '../shared/time';
import './atlas.css';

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
  const clock = clockTime(now, undefined, true);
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
        </nav>
      </div>
      <Globe sun={sun} active={active} onActive={setActive} />
      <div className="atlas-hint"><Mouse size={17}/><span>拖动旋转</span><i/>滚轮缩放<i/>点击城市进入</div>
    </main>
  );
}
