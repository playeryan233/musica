import {
  createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode,
} from 'react';
import { Check, MoonStar, Sparkles, Sun, Sunrise, Sunset, Clock3 } from 'lucide-react';
import { ClickNotes } from '../../shared/ClickNotes';
import { clockTime } from '../../shared/time';
import { paletteAt, palettes, type Phase, type ThemeMode } from './palette';

const icons = { dawn: Sunrise, day: Sun, dusk: Sunset, night: MoonStar };
const phases = Object.keys(palettes) as Phase[];
const STORAGE_KEY = 'musica.appearance.v1';

interface Preferences { mode: ThemeMode; particles: boolean }

function readSettings(): Preferences {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if ((stored?.mode === 'auto' || phases.includes(stored?.mode)) &&
        typeof stored?.particles === 'boolean') return stored;
  } catch { /* Browsers can disable local storage. */ }
  return { mode: 'auto', particles: true };
}

const ThemeContext = createContext<{
  preferences: Preferences;
  change: (settings: Preferences) => void;
  now: Date;
  phase: Phase;
} | null>(null);

export function MusicTheme({ children }: { children: ReactNode }) {
  const [now, setNow] = useState(() => new Date());
  const [preferences, setPreferences] = useState(readSettings);
  useEffect(() => {
    let id: number;
    const update = () => {
      window.clearTimeout(id);
      setNow(new Date());
      id = window.setTimeout(update, 60000 - Date.now() % 60000);
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  function change(next: Preferences) {
    setPreferences(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* In-memory only. */ }
  }

  const { phase, sky, glow, accent, glint } = paletteAt(now, preferences.mode);
  return (
    <ThemeContext.Provider value={{ now, preferences, change, phase }}>
      <div className="music-room" data-phase={phase} data-particles={preferences.particles ? 'on' : 'off'}
        style={{ '--music-sky': sky, '--music-glow': glow, '--music-accent': accent, '--music-glint': glint } as CSSProperties}>
        {children}
        <ClickNotes disabled={!preferences.particles} />
      </div>
    </ThemeContext.Provider>
  );
}

export function AppearanceMenu() {
  const theme = useContext(ThemeContext);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (!menu.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        menu.current?.querySelector('button')?.focus();
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('focusin', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('focusin', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!theme) return null;
  const { phase, preferences, change, now } = theme;
  const { mode, particles } = preferences;
  const Icon = icons[phase];
  return (
    <div className="music-appearance" ref={menu}>
      <button className="appearance-trigger" aria-expanded={open} aria-label="音乐室外观"
        title={(mode === 'auto' ? '跟随本地时间 · ' : '') + palettes[phase].label}
        onClick={() => setOpen(!open)}>
        <Icon size={17} /><span>{palettes[phase].label}</span>
      </button>
      {open && (
        <section className="appearance-menu" aria-label="音乐室外观设置">
          <button aria-pressed={mode === 'auto'} className="appearance-auto"
            onClick={() => change({ ...preferences, mode: 'auto' })}>
            <Clock3 size={16} /> 跟随本地时间 <time>{clockTime(now)}</time>
            {mode === 'auto' && <Check size={16} />}
          </button>
          <div className="appearance-phases">
            {phases.map(key => {
              const Glyph = icons[key];
              return (
                <button key={key} aria-pressed={mode === key} style={{ color: palettes[key].accent }}
                  onClick={() => change({ ...preferences, mode: key })}>
                  <Glyph size={18} />{palettes[key].label}
                </button>
              );
            })}
          </div>
          <button role="switch" aria-checked={particles} onClick={() => change({ ...preferences, particles: !particles })}>
            <Sparkles size={16} /> 粒子效果 <span className="appearance-toggle" />
          </button>
        </section>
      )}
    </div>
  );
}
