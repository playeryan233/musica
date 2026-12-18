import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TimbreId } from '../../src/features/audio/timbres';
import { MetronomeEngine } from '../../src/features/metronome/MetronomeEngine';
import { createDefaultSettings, createPattern, setBeat } from '../../src/features/metronome/pattern';
import type {
  ClickKind,
  MetronomeAudio,
  ScheduledClick,
} from '../../src/features/metronome/types';

interface FakeClick extends ScheduledClick {
  kind: ClickKind;
  canceled: boolean;
}

class FakeAudio implements MetronomeAudio {
  nowValue = 0;
  volume = -1;
  timbre: TimbreId | null = null;
  readonly clicks: FakeClick[] = [];

  now(): number {
    return this.nowValue;
  }

  async ensureRunning(): Promise<void> {
    /* already allowed */
  }

  play(at: number, kind: ClickKind): ScheduledClick {
    const click: FakeClick = {
      at,
      kind,
      canceled: false,
      cancel: () => {
        click.canceled = true;
      },
      onEnd: () => {
        /* the scheduler cleans up through cancel/stop in these tests */
      },
    };
    this.clicks.push(click);
    return click;
  }

  setVolume(volume: number): void {
    this.volume = volume;
  }

  setTimbre(timbre: TimbreId): void {
    this.timbre = timbre;
  }

  sounded(): FakeClick[] {
    return this.clicks.filter((click) => !click.canceled);
  }

  times(): number[] {
    return this.sounded().map((click) => Number(click.at.toFixed(3)));
  }

  kinds(): ClickKind[] {
    return this.sounded().map((click) => click.kind);
  }
}

/** Move the fake audio clock and the fake interval timers together. */
function advance(audio: FakeAudio, ms: number, stepMs = 25): void {
  for (let elapsed = 0; elapsed < ms; elapsed += stepMs) {
    audio.nowValue += stepMs / 1000;
    vi.advanceTimersByTime(stepMs);
  }
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('MetronomeEngine', () => {
  it('loops the default 4/4 at 80 BPM with an accent on beat 1', async () => {
    const audio = new FakeAudio();
    const engine = new MetronomeEngine(audio, createDefaultSettings());

    await engine.start();
    expect(engine.isPlaying).toBe(true);
    expect(audio.times()).toEqual([0.05]);

    advance(audio, 3100);
    // 0.75 s per beat, so the loop of 4 beats comes back to the accent at 3.05 s.
    expect(audio.times()).toEqual([0.05, 0.8, 1.55, 2.3, 3.05]);
    expect(audio.kinds()).toEqual(['accent', 'normal', 'normal', 'normal', 'accent']);
  });

  it('does not schedule clicks for skipped beats but keeps the playhead moving', async () => {
    const audio = new FakeAudio();
    const settings = createDefaultSettings();
    settings.pattern = setBeat(settings.pattern, 1, 'skip');

    const engine = new MetronomeEngine(audio, settings);
    await engine.start();
    advance(audio, 2300);

    expect(audio.times()).toEqual([0.05, 1.55, 2.3]);
    expect(audio.kinds()).toEqual(['accent', 'normal', 'normal']);
    expect(engine.getPlayhead()?.beat).toBe(3);
  });

  it('adds subdivisions at one half / third / quarter of a beat', async () => {
    const audio = new FakeAudio();
    const settings = createDefaultSettings();
    settings.pattern = createPattern(4, 4, 1, 2);

    const engine = new MetronomeEngine(audio, settings);
    await engine.start();
    advance(audio, 1000);

    expect(audio.times()).toEqual([0.05, 0.425, 0.8]);
    expect(audio.kinds()).toEqual(['accent', 'sub', 'normal']);
  });

  it('derives the playhead from the audio clock, not from render counts', async () => {
    const audio = new FakeAudio();
    const engine = new MetronomeEngine(audio, createDefaultSettings());
    await engine.start();

    expect(engine.getPlayhead()?.beat).toBe(0);

    audio.nowValue = 0.85;
    const playhead = engine.getPlayhead();
    expect(playhead?.step).toBe(1);
    expect(playhead?.bar).toBe(0);
    expect(playhead?.beat).toBe(1);

    // 3.9 s is step 5 of the loop, i.e. beat 2 of bar 1 (left-closed windows).
    audio.nowValue = 3.9;
    expect(engine.getPlayhead()?.loopStep).toBe(1);
    expect(engine.getPlayhead()?.bar).toBe(0);
    expect(engine.getPlayhead()?.beat).toBe(1);
  });

  it('reports a fractional position for smooth visual tracking', async () => {
    const audio = new FakeAudio();
    const engine = new MetronomeEngine(audio, createDefaultSettings());
    await engine.start();

    // The start lead-in is 50 ms; a beat lasts 0.75 s at 80 BPM and 4/4.
    expect(engine.getPosition()).toBeCloseTo(-0.05 / 0.75, 6);
    audio.nowValue = 0.425; // halfway through the first beat
    expect(engine.getPosition()).toBeCloseTo(0.5, 6);
    audio.nowValue = 0.8;
    expect(engine.getPosition()).toBeCloseTo(1, 6);

    engine.stop();
    expect(engine.getPosition()).toBeNull();
  });

  it('changes tempo from the current fractional beat with no phase jump', async () => {
    const audio = new FakeAudio();
    const settings = createDefaultSettings();
    const engine = new MetronomeEngine(audio, settings);
    await engine.start();
    advance(audio, 1000);
    expect(audio.times()).toEqual([0.05, 0.8]);

    const before = engine.getPosition()!;
    engine.setSettings({ ...settings, bpm: 120 });
    expect(engine.getPosition()).toBeCloseTo(before, 10);
    expect(engine.getPlayhead()?.beat).toBe(1);
    advance(audio, 1100);

    // At t=1 we have played 4/15 of beat two. The remaining 11/15 takes
    // 11/30 seconds at the new tempo. Subsequent beats are 0.5 s apart.
    expect(audio.times()).toEqual([0.05, 0.8, 1.367, 1.867]);
    expect(audio.kinds()).toEqual(['accent', 'normal', 'normal', 'normal']);
  });

  it('replaces a queued click immediately on rapid accent, skip and revert edits', async () => {
    const audio = new FakeAudio();
    const settings = createDefaultSettings();
    const engine = new MetronomeEngine(audio, settings);
    await engine.start();
    advance(audio, 725); // 75 ms to the second beat, already queued by look-ahead
    expect(audio.times()).toEqual([0.05, 0.8]);

    engine.setSettings({ ...settings, pattern: setBeat(settings.pattern, 1, 'accent') });
    expect(audio.kinds()).toEqual(['accent', 'accent']);
    expect(audio.clicks[1].canceled).toBe(true);
    engine.setSettings({ ...settings, pattern: setBeat(settings.pattern, 1, 'skip') });
    expect(audio.times()).toEqual([0.05]);

    // There is no longer an audio node for the next beat to rewind.
    engine.setSettings(settings);
    advance(audio, 250);
    expect(audio.times()).toEqual([0.05, 0.8]);
    expect(audio.kinds()).toEqual(['accent', 'normal']);
  });

  it('applies a long odd meter and a new subdivision without waiting for a common loop', async () => {
    const audio = new FakeAudio();
    const settings = createDefaultSettings();
    const engine = new MetronomeEngine(audio, settings);
    await engine.start();
    advance(audio, 1000);

    const beat = engine.getPosition()!;
    const pattern = createPattern(11, 8, 7, 3);
    engine.setSettings({ ...settings, pattern });
    expect(engine.currentSettings.pattern).toBe(pattern);
    expect(engine.getPosition()).toBeCloseTo(beat * 3, 10);
    expect(engine.getPlayhead()).toMatchObject({ step: 3, beat: 1, subdivisionIndex: 0 });
    expect(engine.loopDurationSeconds).toBeCloseTo(11 * 7 * 0.75);

    advance(audio, 500);
    expect(audio.times()).toEqual([0.05, 0.8, 1.05, 1.3, 1.55]);
    expect(audio.kinds()).toEqual(['accent', 'normal', 'sub', 'sub', 'normal']);
    expect(engine.getPlayhead()).toMatchObject({ step: 5, beat: 1, subdivisionIndex: 2 });
    const position = engine.getPosition()!;
    engine.setSettings(settings);
    expect(engine.getPosition()).toBeCloseTo(position / 3, 10);
    expect(engine.getPlayhead()).toMatchObject({ step: 1, beat: 1, subdivisionIndex: 0 });
    advance(audio, 100);
    expect(audio.times()).toEqual([0.05, 0.8, 1.05, 1.3, 1.55]);
  });

  it('keeps the next downbeat aligned after a 4/4 to 3/4 change', async () => {
    const audio = new FakeAudio();
    const settings = createDefaultSettings();
    const engine = new MetronomeEngine(audio, settings);
    await engine.start();
    advance(audio, 2250);

    engine.setSettings({ ...settings, pattern: createPattern(3, 4) });
    expect(engine.getPlayhead()?.beat).toBe(2);
    expect(audio.kinds()).toEqual(['accent', 'normal', 'normal', 'accent']);
    advance(audio, 50);
    expect(engine.getPlayhead()).toMatchObject({ step: 3, beat: 0, state: 'accent' });
    expect(audio.times()).toEqual([0.05, 0.8, 1.55, 2.3]);
  });

  it('retains the initial lead-in across tempo and pattern changes', async () => {
    const audio = new FakeAudio();
    const settings = createDefaultSettings();
    const engine = new MetronomeEngine(audio, settings);
    await engine.start();
    advance(audio, 25);
    const pattern = setBeat(createPattern(6, 8, 2, 2), 0, 'normal');
    engine.setSettings({ ...settings, pattern, bpm: 120 });
    expect(engine.getPosition()).toBeCloseTo(-0.1);
    expect(engine.getPlayhead()).toMatchObject({ step: 0, state: 'normal' });
    advance(audio, 250);
    expect(audio.times()).toEqual([0.05, 0.3]);
    expect(audio.kinds()).toEqual(['normal', 'sub']);
  });

  it('never duplicates the current click when changing grids at a beat boundary', async () => {
    const audio = new FakeAudio();
    const settings = createDefaultSettings();
    const engine = new MetronomeEngine(audio, settings);
    await engine.start();
    advance(audio, 800);
    const before = audio.sounded()[1];

    for (const subdivision of [2, 4, 1, 3] as const) {
      engine.setSettings({ ...settings, pattern: createPattern(7, 8, 1, subdivision), bpm: 200 });
      expect(engine.getPosition()).toBeCloseTo(subdivision, 10);
    }
    advance(audio, 50);
    expect(audio.sounded()[1]).toBe(before);
    expect(audio.times()).toEqual([0.05, 0.8, 0.9]);
    expect(audio.kinds()).toEqual(['accent', 'normal', 'sub']);
  });

  it('does not drop a due click when a setting edit precedes a delayed timer', async () => {
    const audio = new FakeAudio();
    const settings = createDefaultSettings();
    const engine = new MetronomeEngine(audio, settings);
    await engine.start();
    audio.nowValue = 0.801; // delayed timer has not scheduled beat two yet
    engine.setSettings({ ...settings, bpm: 120 });
    expect(audio.times()).toEqual([0.05, 0.8]);
    advance(audio, 500);
    expect(audio.times()).toEqual([0.05, 0.8, 1.3]);
  });

  it('keeps multiple queued subdivisions in sync through a fast mute/unmute', async () => {
    const audio = new FakeAudio();
    const settings = { ...createDefaultSettings(), bpm: 300, pattern: createPattern(4, 4, 1, 4) };
    const engine = new MetronomeEngine(audio, settings);
    await engine.start();
    advance(audio, 225);
    expect(audio.times()).toEqual([0.05, 0.1, 0.15, 0.2, 0.25, 0.3]);
    engine.setSettings({ ...settings, pattern: setBeat(settings.pattern, 1, 'skip') });
    advance(audio, 50);
    expect(audio.times()).toEqual([0.05, 0.1, 0.15, 0.2]);
    expect(engine.getPlayhead()?.state).toBe('skip');
    engine.setSettings(settings);
    advance(audio, 50);
    expect(audio.times()).toEqual([0.05, 0.1, 0.15, 0.2, 0.3, 0.35, 0.4]);
  });

  it('leaves visual speed and gain edits out of the audio scheduler', async () => {
    const audio = new FakeAudio();
    const settings = createDefaultSettings();
    const engine = new MetronomeEngine(audio, settings);
    await engine.start();
    advance(audio, 725);
    engine.setSettings({ ...settings, volume: 0.2, noteSpeed: 'fastest' });
    expect(audio.volume).toBe(0.2);
    expect(audio.clicks).toHaveLength(2);
    expect(audio.times()).toEqual([0.05, 0.8]);
  });

  it('applies a structural change immediately while stopped', () => {
    const audio = new FakeAudio();
    const engine = new MetronomeEngine(audio, createDefaultSettings());
    engine.setSettings({ ...createDefaultSettings(), pattern: createPattern(3, 4) });
    expect(engine.currentSettings.pattern.beatsPerBar).toBe(3);
  });

  it('stops scheduling and reports no playhead after stop()', async () => {
    const audio = new FakeAudio();
    const engine = new MetronomeEngine(audio, createDefaultSettings());
    await engine.start();
    advance(audio, 1000);

    engine.stop();
    const countAfterStop = audio.clicks.length;
    advance(audio, 2000);

    expect(engine.isPlaying).toBe(false);
    expect(engine.getPlayhead()).toBeNull();
    expect(audio.clicks.length).toBe(countAfterStop);
  });

  it('drops clicks that arrive too late instead of replaying them', async () => {
    const audio = new FakeAudio();
    const engine = new MetronomeEngine(audio, createDefaultSettings());
    await engine.start();
    const before = audio.clicks.length;

    // Jump the clock forward without running the interval callbacks: everything
    // before now is late and must be skipped, not scheduled in a burst.
    audio.nowValue = 5;
    vi.advanceTimersByTime(25);
    expect(audio.clicks.length).toBe(before);

    // The scheduler resumes with the next click after the current time.
    advance(audio, 200);
    const scheduledAfterJump = audio.times().filter((time) => time >= 4.995);
    expect(scheduledAfterJump[0]).toBeGreaterThanOrEqual(5);
  });

  it('forwards the selected timbre to the audio layer', () => {
    const audio = new FakeAudio();
    const settings = createDefaultSettings();
    settings.timbre = 'woodblock';
    const engine = new MetronomeEngine(audio, settings);
    expect(audio.timbre).toBe('woodblock');

    // Changing timbre must not restart the loop or drop queued clicks.
    engine.setSettings({ ...settings, timbre: 'cowbell' });
    expect(audio.timbre).toBe('cowbell');
  });
});
