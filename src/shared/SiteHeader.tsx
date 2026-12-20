import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, Earth, MapPin } from 'lucide-react';
import { destinationFor, destinations } from '../app/destinations';
import { AppearanceMenu } from '../features/ambience/MusicTheme';
import { BrandLogo } from './BrandLogo';
import { clockTime, useNow } from './time';

function CityClock({ name, zone }: { name: string; zone: string }) {
  const now = useNow();
  return (
    <span className="site-clock">
      <MapPin size={15} /> {name}
      <time dateTime={now.toISOString()}>{clockTime(now, zone, true)}</time>
    </span>
  );
}

export function SiteHeader() {
  const { pathname } = useLocation();
  const city = destinationFor(pathname);
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const dismiss = (e: Event) => {
      if (!menu.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        menu.current?.querySelector('button')?.focus();
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  if (!city) return null;
  return (
    <header className="site-header">
      <BrandLogo />
      <div className="site-switch" ref={menu}>
        <button type="button" aria-label="切换城市" aria-expanded={open} onClick={() => setOpen(!open)}>
          <city.icon size={17} color={city.id === 'vienna' ? 'var(--accent)' : city.accent} /> {city.name} <ChevronDown size={15} />
        </button>
        {open && (
          <div className="site-menu" onClick={() => setOpen(false)}>
            <Link to="/"><Earth size={17} />返回地球</Link>
            {destinations.map(place => (
              <Link key={place.id} to={place.path}>
                <place.icon size={17} color={place.accent} />
                {place.name} · {place.title}
              </Link>
            ))}
          </div>
        )}
      </div>
      {city.id === 'vienna' && (
        <nav className="site-nav" aria-label="音乐导航">
          <NavLink to="/music">音乐室</NavLink>
          <NavLink to="/songs">歌曲</NavLink>
          <NavLink to="/metronome">节拍器</NavLink>
        </nav>
      )}
      {city.id === 'vegas' && (
        <nav className="site-nav" aria-label="扑克导航">
          <NavLink to="/poker">普通场</NavLink>
          <NavLink to="/poker/advanced">高级场</NavLink>
        </nav>
      )}
      {city.id === 'vienna' && <AppearanceMenu />}
      <CityClock name={city.english} zone={city.zone} />
    </header>
  );
}
