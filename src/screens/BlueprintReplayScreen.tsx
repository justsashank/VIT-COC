import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Radio,
  Info,
} from 'lucide-react';
import { CouncilTable } from '../components/CouncilTable';
import { AgentAvatar } from '../components/AgentAvatar';
import type {
  AttackPlan,
  CameraPreset,
  CouncilViewMode,
  ScoutReport,
  TableLayerState,
} from '../types/warCouncil';
import { warAudio } from '../utils/audio';

interface BlueprintReplayScreenProps {
  scoutReport: ScoutReport | null;
  plan: AttackPlan | null;
  viewMode: CouncilViewMode;
  onChangeViewMode: (mode: CouncilViewMode) => void;
  cameraPreset: CameraPreset;
  onChangeCameraPreset: (preset: CameraPreset) => void;
  layers: TableLayerState;
  onChangeLayers: (layers: TableLayerState) => void;
  selectedMarkerId: string | null;
  onSelectMarker: (id: string | null) => void;
  onGoToLiveRaid: () => void;
  onGoToWarRoom: () => void;
  lowGraphics: boolean;
  reducedMotion: boolean;
  autoPlayOnMount?: boolean;
}

const TOTAL_DURATION = 75;

export const BlueprintReplayScreen: React.FC<BlueprintReplayScreenProps> = ({
  scoutReport,
  plan,
  viewMode,
  onChangeViewMode,
  cameraPreset,
  onChangeCameraPreset,
  layers,
  onChangeLayers,
  selectedMarkerId,
  onSelectMarker,
  onGoToLiveRaid,
  onGoToWarRoom,
  lowGraphics,
  reducedMotion,
  autoPlayOnMount = false,
}) => {
  const [playing, setPlaying] = useState(autoPlayOnMount);
  const [speed, setSpeed] = useState<number>(1);
  const [replayTime, setReplayTime] = useState<number>(0);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const spokenSetRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (autoPlayOnMount) {
      setReplayTime(0);
      spokenSetRef.current.clear();
      setPlaying(true);
    }
  }, [autoPlayOnMount]);

  useEffect(() => {
    if (!playing) return;
    const interval = window.setInterval(() => {
      setReplayTime((prev) => {
        const next = prev + 0.25 * speed;
        if (next >= TOTAL_DURATION) {
          setPlaying(false);
          return TOTAL_DURATION;
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [playing, speed]);

  // Trigger non-overlapping Falcon voice cues at each callout timestamp
  useEffect(() => {
    if (!plan || !playing) return;
    for (const c of plan.callouts) {
      if (replayTime >= c.t && !spokenSetRef.current.has(c.t)) {
        spokenSetRef.current.add(c.t);
        warAudio.playCalloutPing();
        if (voiceEnabled) {
          warAudio.speak(c.say);
        }
      }
    }
  }, [replayTime, playing, plan, voiceEnabled]);

  useEffect(() => {
    return () => {
      warAudio.stopSpeech();
    };
  }, []);

  if (!scoutReport || !plan) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-extrabold text-[#1A1C30]">
          No Approved Blueprint to Replay
        </h1>
        <p className="text-sm text-[#59473A]">
          Convene the War Room first to generate and verify a battle plan.
        </p>
        <button
          type="button"
          onClick={onGoToWarRoom}
          className="canyon-btn px-5 py-2.5 rounded-xl bg-[#C8553D] text-white text-sm font-bold"
        >
          Go to War Room
        </button>
      </div>
    );
  }

  const activeCallout =
    [...plan.callouts].reverse().find((c) => replayTime >= c.t) ??
    plan.callouts[0] ?? { t: 0, say: 'Review deployment paths and spell rings.' };

  const handleRestart = () => {
    warAudio.stopSpeech();
    spokenSetRef.current.clear();
    setReplayTime(0);
    setPlaying(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Mandatory Honesty Label */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B45D09]">
            <Info className="w-4 h-4" />
            <span>Planned preview, not a battle simulation</span>
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#1A1C30]">
            Blueprint Replay
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            warAudio.stopSpeech();
            onGoToLiveRaid();
          }}
          className="canyon-btn px-5 py-2.5 rounded-xl bg-[#C8553D] text-white font-display font-bold text-sm shadow-[0_3px_0_#7F2B1B] flex items-center gap-2 whitespace-nowrap"
        >
          <Radio className="w-4 h-4" />
          Take Plan to Live Raid
        </button>
      </div>

      {/* Council Table synced to replayTime */}
      <CouncilTable
        scoutReport={scoutReport}
        plan={plan}
        viewMode={viewMode}
        onChangeViewMode={onChangeViewMode}
        selectedMarkerId={selectedMarkerId}
        onSelectMarker={onSelectMarker}
        layers={layers}
        onChangeLayers={onChangeLayers}
        cameraPreset={cameraPreset}
        onChangeCameraPreset={onChangeCameraPreset}
        replayTime={replayTime}
        lowGraphics={lowGraphics}
        reducedMotion={reducedMotion}
      />

      {/* Synchronized Caption & Voice Scrubber Bar */}
      <div className="ceramic-panel rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AgentAvatar
              agentId="falcon"
              status={playing ? 'Speaking' : 'Waiting'}
              size={44}
            />
            <div>
              <div className="text-xs font-semibold text-[#0F766E]">
                Falcon Callout · T+{Math.floor(replayTime)}s
              </div>
              <div className="font-display text-lg font-extrabold text-[#1A1C30]">
                “{activeCallout.say}”
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (playing) {
                  warAudio.stopSpeech();
                  setPlaying(false);
                } else {
                  if (replayTime >= TOTAL_DURATION) {
                    handleRestart();
                  } else {
                    setPlaying(true);
                  }
                }
              }}
              className="canyon-btn px-4 py-2 rounded-xl bg-[#1A8885] text-white text-xs font-bold flex items-center gap-1.5"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {playing ? 'Pause' : 'Play Preview'}
            </button>

            <button
              type="button"
              onClick={handleRestart}
              className="px-3 py-2 rounded-xl bg-[#EFE3D0] hover:bg-[#DFCEB5] text-xs font-bold text-[#1A1C30] flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restart
            </button>

            <div className="inline-flex rounded-xl bg-[#EFE3D0] p-0.5">
              {[0.5, 1, 1.5, 2].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeed(sp)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums ${
                    speed === sp ? 'bg-[#1A1C30] text-[#F6EFE4]' : 'text-[#59473A]'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !voiceEnabled;
                setVoiceEnabled(next);
                if (!next) warAudio.stopSpeech();
              }}
              className="px-3 py-2 rounded-xl bg-[#EFE3D0] text-xs font-bold text-[#1A1C30] flex items-center gap-1.5"
            >
              {voiceEnabled ? <Volume2 className="w-4 h-4 text-[#1A8885]" /> : <VolumeX className="w-4 h-4" />}
              {voiceEnabled ? 'Voice On' : 'Voice Off'}
            </button>
          </div>
        </div>

        {/* Scrubber + Callout Markers */}
        <div className="space-y-2">
          <input
            type="range"
            min={0}
            max={TOTAL_DURATION}
            step={0.5}
            value={replayTime}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              setReplayTime(v);
              spokenSetRef.current = new Set(
                plan.callouts.filter((c) => c.t < v).map((c) => c.t)
              );
            }}
            className="w-full accent-[#C8553D]"
          />
          <div className="flex flex-wrap gap-2">
            {plan.callouts.map((c) => (
              <button
                key={c.t}
                type="button"
                onClick={() => {
                  setReplayTime(c.t);
                  warAudio.playCalloutPing();
                  if (voiceEnabled) warAudio.speak(c.say);
                }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                  replayTime >= c.t
                    ? 'bg-[#1A1C30] text-[#F6EFE4]'
                    : 'bg-[#FAF4EA] text-[#59473A] border border-[#E5D7C3]'
                }`}
              >
                {c.t}s · {c.say}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
