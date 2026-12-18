import { AudioLines, ChevronRight, Metronome, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ScrollingStaff } from '../features/home/ScrollingStaff';
import { preferenceRepository } from '../features/preferences/preferenceRepository';
import { SongRepository } from '../features/songs/songRepository';
import { SCORE_VIEWS, VIEW_LABELS, type ScoreView, type SongMetadata } from '../features/songs/types';
import { LightDust } from '../features/ambience/LightDust';
import { SiteHeader } from '../shared/SiteHeader';
import { MUSIC_GLYPHS } from '../shared/bravura';
import './music.css';

function StaffIllustration() {
  return (
    <div className="music-illustration" aria-hidden="true">
      <LightDust count={72} />
      <svg viewBox="0 0 800 400" preserveAspectRatio="none" className="music-waves">
        <defs>
          <linearGradient id="staff-aurora">
            <stop stopColor="var(--music-glow)" stopOpacity="0" />
            <stop offset=".3" stopColor="var(--accent)" />
            <stop offset=".57" stopColor="var(--accent)" />
            <stop offset=".8" stopColor="var(--music-glint)" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g fill="none" stroke="url(#staff-aurora)" strokeWidth=".85">
          {Array.from({ length: 34 }, (_, i) => (
            <path
              key={i}
              d={`M0 270 C245 ${325 - i * 10} 351 ${-100 + i * 15} 550 ${160 + i * 2} S770 ${240 - i * 9} 820 128`}
              opacity={i % 11 === 0 ? 0.48 : 0.18}
            />
          ))}
        </g>
        <g fill="var(--accent-strong)">
          {Array.from({ length: 94 }, (_, i) => (
            <circle
              key={i}
              cx={24 + ((i * 149) % 748)}
              cy={26 + ((i * i * 17) % 334)}
              r={i % 9 === 0 ? 1.7 : 0.85}
              opacity={0.24 + (i % 7) * 0.1}
            />
          ))}
        </g>
      </svg>
      <div className="music-score">
        <ScrollingStaff />
        <span className="music-clef">{MUSIC_GLYPHS.gClef}</span>
      </div>
    </div>
  );
}

// Overlapping ellipses form a different harmonic figure for each score.
function ScoreCover({ index }: { index: number }) {
  const variant = index % 4;
  return (
    <svg viewBox="-100 -76 200 152" className="music-cover" fill="none" aria-hidden="true">
      {Array.from({ length: 32 }, (_, i) => (
        <ellipse
          key={i}
          rx={28 + 14 * Math.cos((i * Math.PI) / 16)}
          ry={63 - variant * 3}
          cy={variant * 4}
          transform={`rotate(${(i * 360) / 32}) translate(${10 * Math.sin((i * (variant + 2) * Math.PI) / 16)} 0)`}
          stroke="currentColor"
          strokeWidth=".82"
          opacity=".72"
        />
      ))}
    </svg>
  );
}

export function MusicPage() {
  const [songs, setSongs] = useState<SongMetadata[] | null>(null);
  const [error, setError] = useState(false);
  const [view, setView] = useState<ScoreView | null>(null);
  const prefs = preferenceRepository.load();

  useEffect(() => {
    const request = new AbortController();
    SongRepository.fetchManifest(request.signal)
      .then((manifest) => setSongs(manifest.songs))
      .catch(() => {
        if (!request.signal.aborted) setError(true);
      });
    return () => request.abort();
  }, []);

  const recent = songs?.find((song) => song.id === prefs.lastSongId);
  const views = SCORE_VIEWS.filter((mode) => songs?.some((song) => song.availableViews.includes(mode)));
  const filtered = songs?.map((song, index) => ({ song, index }))
    .filter(({ song }) => !view || song.availableViews.includes(view));
  return (
    <main className="music-page">
      <SiteHeader />
      <div className="music-content">
        <section className="music-hero">
          <div className="music-intro">
            <div className="music-location"><AudioLines size={18} /> VIENNA · 个人练琴室</div>
            <h1>Musica</h1>
            <p>
              {recent
                ? `上次练习 · ${recent.title} · ${prefs.songs[recent.id]?.bpm ?? recent.defaultBpm} BPM`
                : '调好速度，乐谱会随节拍自动高亮和滚动。'}
            </p>
            <div className="music-actions">
              <Link to={recent ? `/songs/${recent.id}` : '/songs'} className="music-start">
                <Play size={15} fill="currentColor" /> {recent ? '继续练习' : '开始练习'}
              </Link>
              <Link to="/metronome">
                <Metronome size={18} /> 独立节拍器
              </Link>
            </div>
          </div>
          <StaffIllustration />
        </section>

        <section aria-labelledby="library-heading">
          <div className="music-library-header">
            <h2 id="library-heading">练习曲库</h2>
            {views.length > 1 && (
              <div className="music-filters" role="group" aria-label="按谱种筛选">
                {[null, ...views].map((mode) => (
                  <button
                    key={mode ?? 'all'}
                    type="button"
                    aria-pressed={view === mode}
                    onClick={() => setView(mode)}
                  >
                    {mode ? VIEW_LABELS[mode] : '全部'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p role="alert">曲库加载失败，<Link to="/songs">前往曲库重试</Link></p>
          )}
          {!error && !songs && <p role="status">正在加载曲库…</p>}
          {filtered?.length === 0 && <p>暂无练习曲</p>}
          <ul className="music-library">
            {filtered?.map(({ song, index }) => (
              <li key={song.id} className={`music-variant-${index % 4}`}>
                <Link to={`/songs/${song.id}`} className="music-piece">
                  <div className="music-art">
                    <ScoreCover index={index} />
                  </div>
                  <div className="music-piece-text">
                    <h3>{song.title}</h3>
                    <span>{song.artist}</span>
                    <div className="music-piece-info">
                      <span>{song.availableViews.map((mode) => VIEW_LABELS[mode]).join(' / ')}</span>
                      <span>{prefs.songs[song.id]?.bpm ?? song.defaultBpm} BPM</span>
                      <ChevronRight size={17} aria-hidden="true" />
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
