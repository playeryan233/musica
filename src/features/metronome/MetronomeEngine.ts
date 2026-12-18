import type {
  MetronomeAudio,
  MetronomeSettings,
  Playhead,
  ScheduledClick,
} from './types';
import { clickKindAtStep, loopDurationSeconds, stepCount } from './pattern';

export interface MetronomeEngineOptions {
  /** How far ahead clicks are scheduled, in seconds. */
  lookAheadSeconds?: number;
  /** How often the scheduler wakes up, in milliseconds. */
  checkIntervalMs?: number;
  /** Extra delay before the first click so the audio clock is ready. */
  startLeadSeconds?: number;
  /** Clicks later than this are skipped instead of played off-grid. */
  lateToleranceSeconds?: number;
}

const DEFAULT_OPTIONS: Required<MetronomeEngineOptions> = {
  lookAheadSeconds: 0.1,
  checkIntervalMs: 25,
  startLeadSeconds: 0.05,
  lateToleranceSeconds: 0.005,
};

// Round-off at a grid boundary must not turn a sounded click into a future one.
const CLOCK_EPSILON = 1e-9;

/**
 * The audio clock advances in beats. Subdivisions only change the number of
 * steps per beat, so switching grids never resets the current beat's phase.
 */
export class MetronomeEngine {
  private settings: MetronomeSettings;
  private readonly options: Required<MetronomeEngineOptions>;
  private playing = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private session = 0;
  private anchorAudio = 0;
  private anchorBeat = 0;
  private nextStep = 0;
  private scheduled = new Set<ScheduledClick>();

  constructor(
    private audio: MetronomeAudio,
    settings: MetronomeSettings,
    options: MetronomeEngineOptions = {},
  ) {
    this.settings = settings;
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.audio.setVolume(settings.volume);
    this.audio.setTimbre(settings.timbre);
  }

  get currentSettings(): MetronomeSettings {
    return this.settings;
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  get loopDurationSeconds(): number {
    return loopDurationSeconds(this.settings.bpm, this.settings.pattern);
  }

  async start(settings: MetronomeSettings = this.settings): Promise<void> {
    this.setSettings(settings);
    if (this.playing) return;

    const session = ++this.session;
    await this.audio.ensureRunning();
    if (session !== this.session) return; // stopped or superseded while resuming

    this.playing = true;
    this.nextStep = 0;
    this.anchorBeat = 0;
    this.anchorAudio = this.audio.now() + this.options.startLeadSeconds;
    this.timer = setInterval(this.check, this.options.checkIntervalMs);
    this.check();
  }

  stop(): void {
    this.session++;
    this.playing = false;
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    for (const click of this.scheduled) click.cancel();
    this.scheduled.clear();
    this.nextStep = 0;
  }

  dispose(): void {
    this.stop();
  }

  setSettings(next: MetronomeSettings): void {
    const prev = this.settings;
    if (next.volume !== prev.volume) this.audio.setVolume(next.volume);

    const newTempo = next.bpm !== prev.bpm;
    const newTimbre = next.timbre !== prev.timbre;
    const needsReschedule = newTempo || newTimbre || next.pattern !== prev.pattern;
    if (!this.playing || !needsReschedule) {
      if (newTimbre) this.audio.setTimbre(next.timbre);
      this.settings = next;
      return;
    }

    const now = this.audio.now();
    const boundary = now + CLOCK_EPSILON;
    // Finish the previous grid through this instant, even when a control
    // event runs just ahead of a delayed scheduler tick.
    this.scheduleThrough(now, boundary);
    for (const click of this.scheduled) {
      if (click.at > boundary) {
        click.cancel();
        this.scheduled.delete(click);
      }
    }

    // Preserve the start lead-in. After beat zero, change only the clock's
    // slope, keeping the exact fractional beat at the moment of the edit.
    if (newTempo && now >= this.anchorAudio) {
      this.anchorBeat = this.beatAt(now);
      this.anchorAudio = now;
    }
    if (newTimbre) this.audio.setTimbre(next.timbre);
    this.settings = next;
    // A previously muted beat may now sound. Recompute the first future
    // step from time, since muted steps left no scheduled audio to rewind.
    this.nextStep = Math.max(0, Math.floor(this.stepAt(boundary)) + 1);
    this.check();
  }

  /** Where the playhead is right now, or null while stopped. */
  getPlayhead(now: number = this.audio.now()): Playhead | null {
    if (!this.playing) return null;

    const step = Math.max(0, Math.floor(this.stepAt(now + CLOCK_EPSILON)));
    const loopStep = step % stepCount(this.settings.pattern);
    const { beatsPerBar, subdivision, beats } = this.settings.pattern;
    const beatIndex = Math.floor(loopStep / subdivision);
    const beat = beatIndex % beatsPerBar;
    const bar = Math.floor(beatIndex / beatsPerBar);
    const subdivisionIndex = loopStep % subdivision;
    const beatState = beats[beatIndex] ?? 'normal';

    return {
      step,
      loopStep,
      bar,
      beat,
      subdivisionIndex,
      state: subdivisionIndex > 0 && beatState !== 'skip' ? 'sub' : beatState,
    };
  }

  /** Fractional position on the current grid. Negative during the start lead-in. */
  getPosition(now: number = this.audio.now()): number | null {
    return this.playing ? this.stepAt(now) : null;
  }

  private beatAt(now: number): number {
    return this.anchorBeat + (now - this.anchorAudio) * this.settings.bpm / 60;
  }

  private stepAt(now: number): number {
    return this.beatAt(now) * this.settings.pattern.subdivision;
  }

  private timeOfStep(step: number): number {
    const beat = step / this.settings.pattern.subdivision;
    return this.anchorAudio + (beat - this.anchorBeat) * 60 / this.settings.bpm;
  }

  private check = (): void => {
    if (!this.playing) return;
    const now = this.audio.now();
    this.scheduleThrough(now, now + this.options.lookAheadSeconds);
  };

  private scheduleThrough(now: number, horizon: number): void {
    // A suspended tab may have missed many loops. Skip straight to the
    // first playable step instead of iterating through missed clicks.
    const first = Math.ceil(this.stepAt(now - this.options.lateToleranceSeconds - CLOCK_EPSILON));
    const last = Math.floor(this.stepAt(horizon));
    this.nextStep = Math.max(this.nextStep, first);
    const pattern = this.settings.pattern;
    const length = stepCount(pattern);
    while (this.nextStep <= last) {
      const step = this.nextStep++;
      const kind = clickKindAtStep(pattern, step % length);
      if (!kind) continue;
      const click = this.audio.play(this.timeOfStep(step), kind);
      if (!click) continue;
      this.scheduled.add(click);
      click.onEnd(() => this.scheduled.delete(click));
    }
  }
}
