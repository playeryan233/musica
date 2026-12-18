import { BpmInput } from '../../shared/BpmInput';
import { usePractice } from './PracticeProvider';
import { BPM_MAX, BPM_MIN } from './types';

export function PracticeControls({ onBpmChange }: { onBpmChange: (bpm: number) => void }) {
  const { state, togglePlay, stop, setMetronomeEnabled, setMetronomeVolume } = usePractice();

  const ready = state.scoreStatus === 'ready';

  const playLabel =
    state.transportStatus === 'playing'
      ? '暂停'
      : state.transportStatus === 'paused'
        ? '继续'
        : '开始练习';

  return (
    <div className="practice-controls" role="toolbar" aria-label="练习控制">
      <button
        type="button"
        className="btn btn-primary"
        disabled={!ready}
        onClick={togglePlay}
      >
        {playLabel}
      </button>
      <button type="button" className="btn" disabled={!ready} onClick={stop}>
        回到开头
      </button>

      <label className="bpm-control">
        <span className="bpm-symbol" aria-hidden="true">♩</span>
        <BpmInput
          className="bpm-input"
          bpm={state.bpm}
          min={BPM_MIN}
          max={BPM_MAX}
          label="BPM（每分钟四分音符数）"
          onChange={onBpmChange}
        />
        <span className="bpm-unit">BPM</span>
      </label>

      <div className="practice-controls-spacer" />

      <label className="toggle">
        <input
          type="checkbox"
          checked={state.metronomeEnabled}
          onChange={(e) => setMetronomeEnabled(e.target.checked)}
        />
        <span>节拍器</span>
      </label>

      <label className="volume-control">
        <span>音量</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={state.metronomeVolume}
          aria-label="节拍器音量"
          disabled={!state.metronomeEnabled}
          onChange={(e) => setMetronomeVolume(Number(e.target.value))}
        />
      </label>
    </div>
  );
}
