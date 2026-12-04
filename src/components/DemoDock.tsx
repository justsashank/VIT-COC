import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  X,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { DEMO_SCENES, type DemoSceneSpec } from '../data/demoScenes';

interface DemoDockProps {
  sceneIndex: number;
  autoPlay: boolean;
  speed: number;
  onToggleAutoPlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onRestart: () => void;
  onJumpToScene: (idx: number) => void;
  onChangeSpeed: (speed: number) => void;
  onExit: () => void;
  onTryWithMyBase: () => void;
}

export const DemoDock: React.FC<DemoDockProps> = ({
  sceneIndex,
  autoPlay,
  speed,
  onToggleAutoPlay,
  onPrev,
  onNext,
  onRestart,
  onJumpToScene,
  onChangeSpeed,
  onExit,
  onTryWithMyBase,
}) => {
  const scene: DemoSceneSpec = DEMO_SCENES[sceneIndex] ?? DEMO_SCENES[0];
  const progressPct = ((sceneIndex + 1) / DEMO_SCENES.length) * 100;

  return (
    <>
      {/* Scene 17 Summary Modal Overlay */}
      {scene.isSummary && (
        <div className="fixed inset-0 z-40 bg-[#1A1C30]/60 flex items-center justify-center p-4 pointer-events-auto">
          <div className="ceramic-panel rounded-2xl max-w-lg w-full p-6 text-center space-y-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#147A74]">
              <Sparkles className="w-4 h-4" />
              <span>DEMO: SAMPLE DATA COMPLETE (17 / 17 SCENES)</span>
            </div>
            <h2 className="font-display text-2xl font-extrabold text-[#1A1C30]">
              Ready for Your Own Base?
            </h2>
            <p className="text-sm text-[#59473A] leading-relaxed">
              You saw all 10 generals scout, confirm markers, cite War Library rules, debate, reject weak funnels, verify exact unit levels in code, call a live raid, and protect CWL hero availability. Fictional demo data stays strictly isolated from your real profile.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onTryWithMyBase}
                className="canyon-btn px-6 py-3 rounded-xl bg-[#C8553D] hover:bg-[#B24731] text-white font-display font-bold text-sm shadow-[0_3px_0_#7F2B1B] flex items-center gap-2"
              >
                Try With My Base
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="px-4 py-3 rounded-xl bg-[#EFE3D0] hover:bg-[#DFCEB5] text-[#1A1C30] text-xs font-bold"
              >
                Replay Demo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Bottom Full Demo Control Dock */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 w-[min(1080px,96vw)] indigo-panel rounded-2xl px-4 py-3 space-y-2.5 shadow-2xl">
        {/* Progress Bar */}
        <div className="h-1.5 rounded-full bg-[#2E335A] overflow-hidden">
          <div
            className="h-full bg-[#2BB3A9] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Caption & Badge Row */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-0.5 flex-1 min-w-[240px]">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <span className="text-[#F2B154]">DEMO: SAMPLE DATA</span>
              <span className="text-[#8F96C4]" aria-hidden="true">
                ·
              </span>
              <span className="text-[#2BB3A9] tabular-nums">
                Scene {scene.id} / {DEMO_SCENES.length}: {scene.title}
              </span>
            </div>
            <p className="text-xs text-[#F6EFE4] leading-snug">{scene.caption}</p>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onPrev}
              disabled={sceneIndex === 0}
              className="p-2 rounded-lg bg-[#2B2F52] hover:bg-[#3A406E] text-[#F6EFE4] disabled:opacity-40"
              title="Previous scene"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleAutoPlay}
              className="canyon-btn px-3 py-1.5 rounded-lg bg-[#1A8885] hover:bg-[#14706D] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {autoPlay ? 'Pause Auto' : 'Auto Play'}
            </button>

            <button
              type="button"
              onClick={onNext}
              disabled={sceneIndex >= DEMO_SCENES.length - 1}
              className="p-2 rounded-lg bg-[#2B2F52] hover:bg-[#3A406E] text-[#F6EFE4] disabled:opacity-40"
              title="Next scene (Step-by-Step)"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            <select
              value={sceneIndex}
              onChange={(e) => onJumpToScene(Number(e.target.value))}
              className="px-2 py-1.5 rounded-lg bg-[#2B2F52] text-[#F6EFE4] text-xs font-semibold max-w-[165px]"
              aria-label="Skip to demo scene"
            >
              {DEMO_SCENES.map((s, idx) => (
                <option key={s.id} value={idx}>
                  {s.id}. {s.title}
                </option>
              ))}
            </select>

            <select
              value={speed}
              onChange={(e) => onChangeSpeed(Number(e.target.value))}
              className="px-2 py-1.5 rounded-lg bg-[#2B2F52] text-[#F6EFE4] text-xs font-mono"
              aria-label="Demo playback speed"
            >
              <option value={0.75}>0.75x</option>
              <option value={1}>1x</option>
              <option value={1.5}>1.5x</option>
              <option value={2}>2x</option>
            </select>

            <button
              type="button"
              onClick={onRestart}
              className="p-2 rounded-lg bg-[#2B2F52] hover:bg-[#3A406E] text-[#F6EFE4]"
              title="Restart Demo"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onExit}
              className="px-2.5 py-1.5 rounded-lg bg-[#B93829] hover:bg-[#962B1E] text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              Exit
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
