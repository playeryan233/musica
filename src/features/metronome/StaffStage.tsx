import {
  memo,
  useCallback,
  useImperativeHandle,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
  type RefObject,
} from 'react';
import {
  BRAVURA_FAMILY,
  MUSIC_GLYPHS,
  ensureBravuraFont,
  timeSigGlyph,
} from '../../shared/bravura';
import { buildPitchMap } from './pitch';
import { clickKindAtStep, stepCount } from './pattern';
import type { BeatUnit, ClickKind, MetronomePattern, Playhead, Subdivision } from './types';

interface StaffStageProps {
  pattern: MetronomePattern;
  playing: boolean;
  playhead: Playhead | null;
  getPosition: () => number | null;
  noteSpeed: number;
}

interface Layout {
  width: number;
  lineX: number;
  minSpacing: number;
  /** Distance between two staff lines, in px. Scales the whole engraving. */
  space: number;
  metaLeft: number;
  metaRight: number;
  clefEm: number;
  sigEm: number;
  /** Centre of the time signature, relative to the staff's left edge. */
  sigCenter: number;
  showClef: boolean;
}

interface StaffNote {
  step: number;
  kind: ClickKind | null;
  pitch: number;
  /** Vertical offset from the middle staff line, in px. */
  y: number;
  /** Half notes use a hollow notehead. */
  hollow: boolean;
  rest: string | null;
  restTop: number;
  accent: boolean;
  barLine: boolean;
  /** Horizontal offset in steps for rests centred on a muted beat. */
  shift: number;
  beamCount: number;
  /** Consecutive steps that share one beam, following the meter. */
  groupSteps: number;
  tuplet: boolean;
  // Stems and beams, in note-local px coordinates.
  stemUp: boolean;
  stemX: number;
  stemTop: number;
  stemHeight: number;
  beamDraw: boolean;
  beamTops: number[];
  beamSlope: number;
  flag: string | null;
  flagTop: number;
  tupletTop: number;
  accentTop: number;
  accentLeft: number;
}

const CROSSFADE_MS = 160;
const SPEED_GLIDE_MS = 210;
const SHIFT_AFTER_STEPS = 6;

/** Fractions of one staff space (the distance between two staff lines). */
const MIN_SPACING_FACTOR = 1.35;
const MAX_SPACING_FACTOR = 3.5;
const NOTE_HEAD_SCALE = 0.9;
const STEM_WIDTH_FACTOR = 0.12;
const STEM_LENGTH_FACTOR = 3.4;
const MIN_STEM_FACTOR = 2.6;
const MAX_BEAM_SLOPE_FACTOR = 0.7;
const BEAM_THICKNESS_FACTOR = 0.46;
const BEAM_GAP_FACTOR = 0.72;
const TUPLET_EM_FACTOR = 2.4;
// Outer pitch = 2 staff spaces. Even a stem at that pitch pointing out
// must fit, together with its outer beam and the strike-line marker.
const MAX_STEM_TIP = 2 + MIN_STEM_FACTOR;
const MAX_REACH = MAX_STEM_TIP + BEAM_THICKNESS_FACTOR;
const ACCENT_EM_FACTOR = 3.6;

/** Glyph metrics in SMuFL units (one unit = one staff space). */
const CLEF_WIDTH_FACTOR = 2.684;
const CLEF_GAP_FACTOR = 0.42;
const SIG_DIGIT_WIDTH_FACTOR = 1.9;
const SHOW_CLEF_MIN_WIDTH = 340;
/**
 * A full-size treble clef is seven staff spaces tall, which would dominate the
 * animated strip. These scales keep the engraving recognisable without letting
 * the fixed clef/signature eat the whole runway.
 */
const CLEF_SCALE = 0.74;
const SIG_SCALE = 0.78;

function staffSpaceFor(width: number): number {
  if (width < 520) return 21;
  if (width < 900) return 25;
  return 30;
}

function layoutFor(width: number, height: number): Layout {
  const verticalLimit = Math.floor((height / 2 - 26) / MAX_REACH);
  const space = Math.min(staffSpaceFor(width), Math.max(16, verticalLimit));
  const showClef = width >= SHOW_CLEF_MIN_WIDTH;
  const metaLeft = Math.round(width * 0.04) + 6;
  const clefEm = 4 * space * CLEF_SCALE;
  const clefWidth = showClef ? CLEF_WIDTH_FACTOR * (clefEm / 4) : 0;
  const gap = showClef ? CLEF_GAP_FACTOR * space : 0;
  const sigEm = 4 * space * SIG_SCALE;
  // Reserve two digits even for 4/4, so changing to 12/8 never moves the strike line.
  const sigWidth = SIG_DIGIT_WIDTH_FACTOR * (sigEm / 4) * 2;
  const metaRight = metaLeft + clefWidth + gap + sigWidth;
  return {
    width,
    space,
    minSpacing: MIN_SPACING_FACTOR * space,
    lineX: Math.max(Math.round(width * .27), Math.round(metaRight + 34)),
    metaLeft,
    metaRight,
    clefEm,
    sigEm,
    sigCenter: clefWidth + gap + sigWidth / 2,
    showClef,
  };
}

function geometryFor(space: number) {
  const headEm = space * 4 * NOTE_HEAD_SCALE;
  return {
    headEm,
    // Bravura noteheadBlack is 1.18 × 1.0 staff spaces.
    headHalfWidth: 0.1475 * headEm,
    headAttach: 0.042 * headEm,
    stemWidth: STEM_WIDTH_FACTOR * space,
    stemLength: STEM_LENGTH_FACTOR * space,
    minStem: MIN_STEM_FACTOR * space,
    maxBeamSlope: MAX_BEAM_SLOPE_FACTOR * space,
    beamThickness: BEAM_THICKNESS_FACTOR * space,
    beamGap: BEAM_GAP_FACTOR * space,
    flagEm: 4 * space,
    restEm: 4 * space,
    tupletEm: TUPLET_EM_FACTOR * space,
    accentEm: ACCENT_EM_FACTOR * space,
  };
}
type Geometry = ReturnType<typeof geometryFor>;

interface BuildContext {
  pattern: MetronomePattern;
  pitchMap: number[];
  space: number;
}

function beamCountFor(beatUnit: BeatUnit, subdivision: Subdivision): number {
  const value = subdivision === 3 ? beatUnit * 2 : beatUnit * subdivision;
  return Math.min(3, Math.max(0, Math.round(Math.log2(value / 4))));
}

function noteValueFor(beatUnit: BeatUnit, subdivision: Subdivision): number {
  return subdivision === 3 ? beatUnit * 2 : beatUnit * subdivision;
}

/**
 * How many consecutive steps share one beam. Compound meters beam eighths or
 * sixteenths in threes (6/8, 9/8, 12/8); simple meters beam inside one beat.
 */
function beamGroupSteps(pattern: MetronomePattern): number {
  const { beatsPerBar, beatUnit, subdivision } = pattern;
  const value = noteValueFor(beatUnit, subdivision);
  if (value <= 4) return Math.max(1, subdivision);

  let beatsPerGroup = 1;
  if (beatUnit === 8) {
    beatsPerGroup = beatsPerBar % 3 === 0 ? 3 : beatsPerBar % 2 === 0 ? 2 : 1;
  } else if (beatUnit === 16) {
    beatsPerGroup = beatsPerBar % 4 === 0 ? 4 : beatsPerBar % 2 === 0 ? 2 : 1;
  }
  return Math.max(1, beatsPerGroup * subdivision);
}

/**
 * Rest glyph for a muted beat. `top` positions the glyph's line box so the
 * rest is optically centred on the middle staff line.
 */
function restFor(beatUnit: BeatUnit, space: number): { glyph: string; top: number } {
  switch (beatUnit) {
    case 2:
      return { glyph: MUSIC_GLYPHS.restHalf, top: -2 * space };
    case 8:
      return { glyph: MUSIC_GLYPHS.rest8th, top: -2.16 * space };
    case 16:
      return { glyph: MUSIC_GLYPHS.rest16th, top: -2.65 * space };
    default:
      return { glyph: MUSIC_GLYPHS.restQuarter, top: -2 * space };
  }
}

function flagFor(beamCount: number, stemUp: boolean): string {
  if (beamCount >= 3) {
    return stemUp ? MUSIC_GLYPHS.flag32ndUp : MUSIC_GLYPHS.flag32ndDown;
  }
  if (beamCount === 2) {
    return stemUp ? MUSIC_GLYPHS.flag16thUp : MUSIC_GLYPHS.flag16thDown;
  }
  return stemUp ? MUSIC_GLYPHS.flag8thUp : MUSIC_GLYPHS.flag8thDown;
}

function buildNotes(context: BuildContext, base: number, count: number): StaffNote[] {
  const { pattern, pitchMap, space } = context;
  const notes: StaffNote[] = [];
  const stepY = space / 2;
  const loopLength = stepCount(pattern);
  const subdivision = pattern.subdivision;

  for (let i = 0; i < count; i++) {
    const step = base + i;
    const loopStep = step % loopLength;
    const kind = clickKindAtStep(pattern, loopStep);
    const isBeatStart = loopStep % subdivision === 0;
    // A muted beat is drawn as one rest; its subdivisions stay empty.
    if (kind === null && !isBeatStart) continue;

    const pitch = pitchMap[loopStep] ?? 0;
    const rest = kind === null ? restFor(pattern.beatUnit, space) : null;
    notes.push({
      step,
      kind,
      pitch,
      // Rests sit on the middle line regardless of the pitch the walk chose.
      y: kind === null ? 0 : -pitch * stepY,
      hollow: noteValueFor(pattern.beatUnit, subdivision) <= 2,
      rest: rest?.glyph ?? null,
      restTop: rest?.top ?? 0,
      accent: kind === 'accent',
      barLine: loopStep % Math.max(1, pattern.beatsPerBar * subdivision) === 0,
      // One rest represents the whole muted beat; centre it over the beat's
      // subdivisions instead of leaving it hanging on the first one.
      shift: kind === null ? (subdivision - 1) / 2 : 0,
      beamCount: kind === null ? 0 : beamCountFor(pattern.beatUnit, subdivision),
      groupSteps: beamGroupSteps(pattern),
      tuplet: kind !== null && subdivision === 3 && loopStep % subdivision === 1,
      stemUp: false,
      stemX: 0,
      stemTop: 0,
      stemHeight: 0,
      beamDraw: false,
      beamTops: [],
      beamSlope: 0,
      flag: null,
      flagTop: 0,
      tupletTop: 0,
      accentTop: 0,
      accentLeft: 0,
    });
  }

  decorateNotes(notes, geometryFor(space), space);
  return notes;
}

function decorateNotes(notes: StaffNote[], geo: Geometry, space: number): void {
  const beatKey = (note: StaffNote) => Math.floor(note.step / note.groupSteps);

  let index = 0;
  while (index < notes.length) {
    const key = beatKey(notes[index]);
    let end = index + 1;
    while (end < notes.length && beatKey(notes[end]) === key) end++;

    // A rest breaks the beam; each remaining run gets its own stem/beam line.
    let runStart = -1;
    for (let cursor = index; cursor <= end; cursor++) {
      const playable = cursor < end && notes[cursor].kind !== null;
      if (playable && runStart < 0) runStart = cursor;
      if (!playable && runStart >= 0) {
        decorateRun(notes, runStart, cursor - 1, geo, space);
        runStart = -1;
      }
    }
    index = end;
  }

  for (const note of notes) {
    if (!note.accent) continue;
    // Child coordinates are relative to the note anchor, not to the staff
    // centre. Sit the articulation about half a space above the notehead.
    note.accentTop = -0.85 * space - 0.5 * geo.accentEm;
    // The stem rises from one side of the head; nudge the accent the other way
    // so the chevron tip clears it.
    note.accentLeft = (note.stemUp ? -0.1 : 0.1) * space;
  }
}

function decorateRun(
  notes: StaffNote[],
  start: number,
  end: number,
  geo: Geometry,
  space: number,
): void {
  const run = notes.slice(start, end + 1);
  const beamCount = run[0].beamCount;
  const beamed = run.length > 1 && beamCount > 0;

  if (!beamed) {
    for (const note of run) {
      const stemUp = note.pitch <= 0;
      const attach = note.y + (stemUp ? -geo.headAttach : geo.headAttach);
      const tip = note.y + (stemUp ? -geo.stemLength : geo.stemLength);
      note.stemUp = stemUp;
      note.stemX = stemUp ? geo.headHalfWidth : -geo.headHalfWidth;
      note.stemTop = Math.min(attach, tip) - note.y;
      note.stemHeight = Math.abs(attach - tip);
      note.beamDraw = false;
      note.beamTops = [];
      note.beamSlope = 0;
      if (beamCount > 0) {
        note.flag = flagFor(beamCount, stemUp);
        note.flagTop = tip - 0.5 * geo.flagEm - note.y;
      }
    }
    decorateTuplets(run, geo, space, null);
    return;
  }

  const down = run.reduce((sum, note) => sum + note.pitch, 0) / run.length > 0;
  const ideal = run.map((note) => note.y + (down ? geo.stemLength : -geo.stemLength));

  // Fit a beam line through the ideal stem tips, then clamp its slope and
  // shift it vertically so every stem keeps a usable length.
  const n = run.length;
  const meanX = (n - 1) / 2;
  const meanY = ideal.reduce((sum, value) => sum + value, 0) / n;
  let covariance = 0;
  let variance = 0;
  ideal.forEach((value, i) => {
    covariance += (i - meanX) * (value - meanY);
    variance += (i - meanX) ** 2;
  });
  const rawSlope = variance > 0 ? covariance / variance : 0;
  const slope = Math.max(-geo.maxBeamSlope, Math.min(geo.maxBeamSlope, rawSlope));
  let line = ideal.map((_, i) => meanY + slope * (i - meanX));

  let shift = 0;
  for (let i = 0; i < n; i++) {
    const bound = run[i].y + (down ? geo.minStem : -geo.minStem);
    shift = down ? Math.max(shift, bound - line[i]) : Math.min(shift, bound - line[i]);
  }
  line = line.map((value) => value + shift);

  // A long compound group can put the fitted endpoint outside the stage.
  // Interpolate towards a legal horizontal beam to retain a straight line
  // and a usable stem length for every head.
  const direction = down ? 1 : -1;
  const outer = Math.max(...line.map(value => value * direction));
  const limit = MAX_STEM_TIP * space;
  if (outer > limit) {
    const flat = Math.max(...run.map(note => note.y * direction)) + geo.minStem;
    const ratio = (limit - flat) / (outer - flat);
    line = line.map(value => direction * flat + (value - direction * flat) * ratio);
  }

  run.forEach((note, i) => {
    const beamY = line[i];
    const attach = note.y + (down ? geo.headAttach : -geo.headAttach);
    note.stemUp = !down;
    note.stemX = down ? -geo.headHalfWidth : geo.headHalfWidth;
    note.stemTop = Math.min(attach, beamY) - note.y;
    note.stemHeight = Math.max(4, Math.abs(attach - beamY));
    note.beamDraw = i < n - 1;
    note.beamSlope = i < n - 1 ? line[i + 1] - line[i] : 0;
    const primaryTop = down ? beamY : beamY - geo.beamThickness;
    note.beamTops = Array.from({ length: beamCount }, (_, level) =>
      (down ? primaryTop - level * geo.beamGap : primaryTop + level * geo.beamGap) - note.y,
    );
    note.flag = null;
  });

  decorateTuplets(run, geo, space, { down, line });
}

/**
 * Keep the tuplet clear of the stems. Move it below the heads when the
 * upper beam would push it into the top margin.
 */
function decorateTuplets(
  run: StaffNote[],
  geo: Geometry,
  space: number,
  beams: { down: boolean; line: number[] } | null,
): void {
  const marked = run.filter((note) => note.tuplet);
  if (marked.length === 0) return;

  let baseline: number;
  if (beams) {
    if (beams.down) {
      baseline = Math.min(...run.map((note) => note.y)) - 1.9 * space;
    } else {
      baseline = Math.min(...beams.line) - geo.beamThickness - 0.2 * space;
    }
  } else {
    const note = marked[0];
    baseline = note.stemUp ? note.y - geo.stemLength - 0.45 * space : note.y - 1.9 * space;
  }

  // Bravura's tuplet 3 extends 0.375 em above its baseline.
  if (baseline - geo.tupletEm * 0.375 < -MAX_REACH * space) {
    baseline = Math.max(...run.map(note => note.y)) + 1.85 * space;
  }

  for (const note of marked) {
    note.tupletTop = baseline - 0.5 * geo.tupletEm - note.y;
  }
}

interface Motion {
  /** Fractional beat shared by the current and retiring engravings. */
  beat: number | null;
  spacing: number;
}

interface Track {
  paint(): void;
  hit(step: number | null): HTMLElement | null;
  layer: HTMLDivElement;
}

interface TrackProps {
  ref: Ref<Track>;
  motion: RefObject<Motion>;
  pattern: MetronomePattern;
  layout: Layout;
  retiring: boolean;
}

/**
 * Each track converts the same beat into its own subdivision grid. Translate
 * one belt per frame. Note positions only need recalculating when the window
 * advances or the shared spacing changes.
 */
const StaffTrack = memo(function StaffTrack({ ref, motion, pattern, layout, retiring }: TrackProps) {
  const layer = useRef<HTMLDivElement>(null);
  const belt = useRef<HTMLDivElement>(null);
  const lit = useRef<HTMLElement | null>(null);
  const anchors = useRef<{ node: HTMLElement; offset: number }[]>([]);
  const { space, width, minSpacing, lineX, metaRight } = layout;
  const geo = useMemo(() => geometryFor(space), [space]);
  const pitchMap = useMemo(() => buildPitchMap(pattern), [pattern]);
  const [base, setBase] = useState(0);
  // Keep complete beam groups in the window. Otherwise re-windowing midway
  // through a group can flip the direction and slope of its visible stems.
  const group = beamGroupSteps(pattern);
  const stride = Math.ceil(SHIFT_AFTER_STEPS / group) * group;
  const trailing = Math.ceil((lineX - metaRight) / minSpacing) + 1;
  const count = Math.ceil(width / minSpacing / stride) * stride + stride * 2;
  const notes = useMemo(
    () => buildNotes({ pattern, pitchMap, space }, base, count),
    [pattern, pitchMap, space, base, count],
  );

  const paint = useCallback(() => {
    const { beat, spacing } = motion.current;
    const position = (beat ?? 0) * pattern.subdivision;
    const nextBase = Math.max(0, Math.floor((position - trailing) / stride) * stride);
    if (nextBase !== base) {
      setBase(nextBase);
      // A resumed tab or large subdivision change may be far beyond the
      // current window. Mount the correct notes before moving the belt.
      if (Math.abs(nextBase - base) > stride) return;
    }
    const delta = (base - position) * spacing;
    if (belt.current) belt.current.style.transform = `translate3d(${delta}px,0,0)`;
    const fadeStart = metaRight + 6;
    const fadeWidth = Math.max(8, lineX - 18 - fadeStart);
    for (const { node, offset } of anchors.current) {
      const x = lineX + delta + offset * spacing;
      const alpha = Math.max(0, Math.min(1, (x - fadeStart) / fadeWidth, (width - x) / (width * .04)));
      const opacity = String(Math.round(alpha * 1000) / 1000);
      if (node.style.opacity !== opacity) node.style.opacity = opacity;
    }
  }, [base, lineX, metaRight, motion, pattern.subdivision, stride, trailing, width]);

  useLayoutEffect(() => {
    anchors.current = Array.from(belt.current!.querySelectorAll<HTMLElement>('[data-offset]'),
      node => ({ node, offset: Number(node.dataset.offset) }));
    paint();
  }, [notes, paint]);

  useImperativeHandle(ref, () => ({
    layer: layer.current!,
    paint,
    hit(step) {
      lit.current?.classList.remove('is-hit');
      const note = step === null ? null : belt.current?.querySelector<HTMLElement>(`[data-step="${step}"]`);
      lit.current = note && !note.classList.contains('is-skip') ? note : null;
      lit.current?.classList.add('is-hit');
      return lit.current;
    },
  }), [paint]);

  const offsetLeft = (steps: number) => `calc(${lineX}px + ${steps} * var(--beam-width))`;
  const staffHeight = space * 4;
  const numeratorTop = -space - layout.sigEm / 2;
  const denominatorTop = space - layout.sigEm / 2;
  const numeratorDigits = String(pattern.beatsPerBar).split('').map(Number);
  const denominatorDigits = String(pattern.beatUnit).split('').map(Number);

  return (
    <div ref={layer} className={retiring ? 'staff-track is-retiring' : 'staff-track'}>
      <div className="staff-meta" style={{ left: layout.metaLeft }}>
        <span className="staff-timesig" style={{ left: layout.sigCenter }}>
          <span
            className="staff-timesig-row"
            style={{ top: numeratorTop, fontSize: layout.sigEm }}
          >
            {numeratorDigits.map((digit, i) => (
              <span key={i}>{timeSigGlyph(digit)}</span>
            ))}
          </span>
          <span
            className="staff-timesig-row"
            style={{ top: denominatorTop, fontSize: layout.sigEm }}
          >
            {denominatorDigits.map((digit, i) => (
              <span key={i}>{timeSigGlyph(digit)}</span>
            ))}
          </span>
        </span>
      </div>
      <div ref={belt} className="staff-belt" style={{ position: 'absolute', inset: 0 }}>
        {notes.filter(note => note.barLine).map((note) => (
          <span
            key={`bar-${note.step}`}
            data-offset={note.step - base - 0.5}
            className="staff-barline"
            style={{
              left: offsetLeft(note.step - base - 0.5),
              top: `calc(50% - ${staffHeight / 2}px)`,
              height: staffHeight,
            }}
          />
        ))}

        {notes.map((note) => (
          <span
            key={note.step}
            data-step={note.step}
            data-offset={note.step - base + note.shift}
            className={`staff-note${note.accent ? ' is-accent' : ''}${
              note.rest ? ' is-skip' : note.kind === 'sub' ? ' is-sub' : ''
            }`}
            style={{ left: offsetLeft(note.step - base + note.shift), top: `calc(50% + ${note.y}px)` }}
          >
            {note.rest ? (
              <span className="staff-rest" style={{ fontSize: geo.restEm, top: note.restTop }}>
                {note.rest}
              </span>
            ) : (
              <>
                <span className="staff-note-head" style={{ fontSize: geo.headEm }}>
                  {note.hollow ? MUSIC_GLYPHS.noteheadHalf : MUSIC_GLYPHS.noteheadBlack}
                </span>
                <span
                  className="staff-stem"
                  style={{
                    left: note.stemX,
                    top: note.stemTop,
                    height: note.stemHeight,
                    width: geo.stemWidth,
                  }}
                />
                {note.beamDraw &&
                  note.beamTops.map((top, level) => (
                    <span
                      key={level}
                      className="staff-beam"
                      style={
                        {
                          left: note.stemX,
                          top,
                          height: geo.beamThickness,
                          '--beam-skew': `atan2(${note.beamSlope}px, var(--beam-width))`,
                        } as CSSProperties
                      }
                    />
                  ))}
                {note.flag && (
                  <span
                    className="staff-flag"
                    style={{ fontSize: geo.flagEm, left: note.stemX, top: note.flagTop }}
                  >
                    {note.flag}
                  </span>
                )}
                {note.accent && (
                  <span
                    className="staff-accent"
                    style={{
                      fontSize: geo.accentEm,
                      top: note.accentTop,
                      left: note.accentLeft,
                    }}
                  >
                    {MUSIC_GLYPHS.accentAbove}
                  </span>
                )}
                {note.tuplet && (
                  <span className="staff-tuplet" style={{ fontSize: geo.tupletEm, top: note.tupletTop }}>
                    {MUSIC_GLYPHS.tuplet3}
                  </span>
                )}
              </>
            )}
          </span>
        ))}
      </div>
    </div>
  );
});

function reduceMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function burstAt(stage: HTMLElement, note: HTMLElement, lineX: number) {
  if (reduceMotion() || stage.closest('[data-particles="off"]')) return;
  const bursts = stage.querySelectorAll('.staff-burst');
  if (bursts.length >= 6) bursts[0].remove();
  const kind = note.classList.contains('is-accent')
    ? 'accent'
    : note.classList.contains('is-sub') ? 'sub' : 'normal';
  const count = kind === 'accent' ? 13 : kind === 'sub' ? 3 : 7;
  const radius = kind === 'accent' ? 62 : kind === 'sub' ? 24 : 42;
  const burst = document.createElement('div');
  burst.className = `staff-burst is-${kind}`;
  burst.style.left = `${lineX}px`;
  burst.style.top = note.style.top;
  for (let i = 0; i < count; i++) {
    const particle = document.createElement('span');
    particle.className = 'staff-particle';
    const angle = (i + Math.random()) * 2 * Math.PI / count;
    const distance = radius * (.45 + Math.random() * .55);
    particle.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    particle.style.setProperty('--dy', `${Math.sin(angle) * distance - 10}px`);
    particle.style.setProperty('--delay', `${Math.random() * 40}ms`);
    burst.appendChild(particle);
  }
  stage.appendChild(burst);
  window.setTimeout(() => burst.remove(), 700);
}

interface Layer {
  pattern: MetronomePattern;
  key: number;
}

interface Layers {
  current: Layer;
  previous: Layer | null;
  startOpacity: number;
}

export function StaffStage({ pattern, playing, playhead, getPosition, noteSpeed }: StaffStageProps) {
  const stageRef = useRef<HTMLElement>(null);
  const [layout, setLayout] = useState(() => layoutFor(0, 0));
  const [fontReady, setFontReady] = useState(false);
  const motion = useRef<Motion>({ beat: null, spacing: 0 });
  const activeTrack = useRef<Track>(null);
  const retiringTrack = useRef<Track>(null);
  const fadeIn = useRef<Animation | null>(null);
  const [layers, setLayers] = useState<Layers>({
    current: { pattern, key: 0 },
    previous: null,
    startOpacity: 0,
  });

  // When a fade is interrupted, keep the brighter track at its current
  // opacity and give the remaining opacity to the new engraving.
  useLayoutEffect(() => {
    if (pattern === layers.current.pattern) return;
    const progress = fadeIn.current ? fadeIn.current.effect?.getComputedTiming().progress ?? 0 : 1;
    const opacity = layers.startOpacity + (1 - layers.startOpacity) * progress;
    const keepPrevious = layers.previous && opacity < 0.5;
    setLayers({
      current: { pattern, key: layers.current.key + 1 },
      previous: keepPrevious ? layers.previous : layers.current,
      startOpacity: keepPrevious ? opacity : 1 - opacity,
    });
  }, [pattern, layers]);

  // Load the music font once, then reveal the glyphs. Until it is ready the
  // score is hidden instead of flashing fallback characters.
  useEffect(() => {
    ensureBravuraFont();
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    if (!fonts) {
      setFontReady(true);
      return;
    }
    let cancelled = false;
    fonts
      .load(`16px ${BRAVURA_FAMILY}`)
      .then(() => {
        if (!cancelled) setFontReady(true);
      })
      .catch(() => {
        if (!cancelled) setFontReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useLayoutEffect(() => {
    const stage = stageRef.current!;
    const measure = () => {
      const next = layoutFor(stage.clientWidth, stage.clientHeight);
      setLayout(prev => prev.width === next.width && prev.space === next.space ? prev : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // The old track keeps moving while the new one takes over, including on
  // rapid edits. Never retain more than one retiring layer.
  useLayoutEffect(() => {
    if (!layers.previous) return;
    const finish = () => setLayers(prev => prev === layers ? { ...prev, previous: null } : prev);
    if (reduceMotion() || !activeTrack.current?.layer.animate || !retiringTrack.current) {
      finish();
      return;
    }
    const { startOpacity } = layers;
    const duration = CROSSFADE_MS * (1 - startOpacity);
    const timing = { duration, easing: 'ease-out', fill: 'forwards' } as const;
    const appear = activeTrack.current.layer.animate({ opacity: [startOpacity, 1] }, timing);
    const retire = retiringTrack.current.layer.animate({ opacity: [1 - startOpacity, 0] }, timing);
    fadeIn.current = appear;
    retire.onfinish = finish;
    return () => {
      fadeIn.current = null;
      retire.onfinish = null;
      appear.cancel();
      retire.cancel();
    };
  }, [layers]);

  useLayoutEffect(() => {
    if (!layout.width) return;
    const stage = stageRef.current!;
    const state = motion.current;
    // Spacing follows the staff scale, so even on a phone each visual speed
    // gets a distinct distance, with room for a head and a bar line.
    const target = Math.max(layout.minSpacing, Math.min(MAX_SPACING_FACTOR, 2 * noteSpeed) * layout.space);
    const initial = state.spacing || target;
    const duration = initial === target || reduceMotion() ? 0 : SPEED_GLIDE_MS;
    const started = performance.now();
    let frame = 0;

    if (!playing) {
      state.beat = null;
      activeTrack.current?.hit(null);
      stage.querySelectorAll('.staff-burst').forEach(node => node.remove());
    }
    const paint = (now: number, sampleAudio: boolean) => {
      const t = duration ? Math.max(0, Math.min(1, (now - started) / duration)) : 1;
      const spacing = target + (initial - target) * (1 - t) ** 3;
      if (spacing !== state.spacing) {
        state.spacing = spacing;
        stage.style.setProperty('--beam-width', `${spacing}px`);
      }

      // A parent layout effect may still be reconfiguring the audio engine.
      // Reproject the last *beat* immediately, then sample new steps on rAF.
      const position = sampleAudio ? getPosition() : null;
      if (position !== null) {
        const step = Math.floor(position);
        const before = state.beat === null ? -1 : Math.floor(state.beat * pattern.subdivision);
        state.beat = position / pattern.subdivision;
        if (step >= 0 && step > before) {
          const note = activeTrack.current?.hit(step);
          if (note) burstAt(stage, note, layout.lineX);
        }
      }
      activeTrack.current?.paint();
      retiringTrack.current?.paint();
      if (playing || t < 1) frame = requestAnimationFrame(tick);
    };
    const tick = (now: number) => paint(now, playing);
    paint(started, false);
    return () => cancelAnimationFrame(frame);
  }, [playing, getPosition, layout, noteSpeed, pattern.subdivision]);

  const staffHeight = layout.space * 4;
  const liveBeat = playing && playhead ? playhead.beat + 1 : 1;
  const barLabel = playing && playhead ? `第 ${playhead.bar + 1} 小节` : null;
  return (
    <section
      className={`staff-stage${playing ? ' is-live' : ''}${fontReady ? ' is-font-ready' : ''}`}
      ref={stageRef}
      aria-hidden="true"
    >
      <div className="staff-paper">
        {[0, 1, 2, 3, 4].map((line) => (
          <span
            key={line}
            className="staff-line"
            style={{ top: `calc(50% + ${(line - 2) * layout.space}px)` }}
          />
        ))}
        <span
          className="staff-system-line"
          style={{ top: `calc(50% - ${staffHeight / 2}px)`, height: staffHeight }}
        />

        <div className="staff-meta" style={{ left: layout.metaLeft }}>
          {layout.showClef && (
            <span
              className="staff-clef"
              style={{ fontSize: layout.clefEm, top: layout.space - layout.clefEm / 2 }}
            >
              {MUSIC_GLYPHS.gClef}
            </span>
          )}
        </div>
      </div>

      {layout.width > 0 && (
        <StaffTrack
          key={layers.current.key}
          ref={activeTrack}
          pattern={layers.current.pattern}
          motion={motion}
          layout={layout}
          retiring={false}
        />
      )}
      {layers.previous && (
        <StaffTrack
          key={layers.previous.key}
          ref={retiringTrack}
          pattern={layers.previous.pattern}
          motion={motion}
          layout={layout}
          retiring
        />
      )}

      <div className="beat-line" style={{ left: layout.lineX }} />

      <div className="staff-hud" style={{ left: layout.metaLeft + 8 }}>
        <span
          className="staff-beat"
          key={playhead ? Math.floor(playhead.step / pattern.subdivision) : 'idle'}
        >
          {liveBeat}
        </span>
        {barLabel && <span className="staff-bar">{barLabel}</span>}
      </div>
    </section>
  );
}
