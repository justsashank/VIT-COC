import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  AlertOctagon,
  Monitor,
  MonitorOff,
  Volume2,
  VolumeX,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import { AgentAvatar } from '../components/AgentAvatar';
import type { AttackPlan, ScoutReport } from '../types/warCouncil';
import { analyzeLiveRaidFrame } from '../utils/api';
import { warAudio } from '../utils/audio';

interface LiveRaidScreenProps {
  plan: AttackPlan | null;
  scoutReport: ScoutReport | null;
  onGoToWarRoom: () => void;
  simulatedEmergency?: keyof AttackPlan['emergencies'] | null;
  simulatedScreenShare?: boolean;
}

const DEFAULT_FALLBACK_PLAN: AttackPlan = {
  id: 'quick-raid-default',
  label: 'Standard Timed Raid Checklist',
  entry: 'south',
  summary: 'Generic advisory raid cues (convene the War Room for a custom base plan).',
  army: [],
  spells: [],
  paths: { main: [[0.5, 0.9], [0.5, 0.5]] },
  callouts: [
    { t: 0, say: 'Clear both edges' },
    { t: 20, say: 'Send the main army' },
    { t: 45, say: 'Rage near the core' },
    { t: 60, say: 'Freeze key splash defences' },
  ],
  emergencies: {
    'Funnel Failed': 'Hold remaining units and clear the open edge.',
    'Hero in Danger': 'Use the hero ability now.',
    'Troops Drifting': 'Rage the group still heading to the core.',
    'Time Running Low': 'Deploy all remaining units.',
  },
};

export const LiveRaidScreen: React.FC<LiveRaidScreenProps> = ({
  plan,
  scoutReport,
  onGoToWarRoom,
  simulatedEmergency = null,
  simulatedScreenShare = false,
}) => {
  const activePlan = plan ?? DEFAULT_FALLBACK_PLAN;
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [voiceOn, setVoiceOn] = useState(true);
  const [activeEmergency, setActiveEmergency] = useState<{
    key: string;
    advice: string;
  } | null>(null);

  // Screen sharing state
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [liveVisionAdvice, setLiveVisionAdvice] = useState<{
    advice: string;
    observation: string;
    delayMs: number;
    simulated?: boolean;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const spokenRef = useRef<Set<number>>(new Set());

  // Handle demo triggers cleanly
  useEffect(() => {
    if (simulatedEmergency && activePlan.emergencies[simulatedEmergency]) {
      const advice = activePlan.emergencies[simulatedEmergency];
      setActiveEmergency({ key: simulatedEmergency, advice });
      warAudio.playReject();
      if (voiceOn) warAudio.speak(`${simulatedEmergency}. ${advice}`);
    } else if (simulatedEmergency === null) {
      setActiveEmergency(null);
    }
  }, [simulatedEmergency, activePlan, voiceOn]);

  useEffect(() => {
    if (simulatedScreenShare) {
      setLiveVisionAdvice({
        advice:
          'Simulated Screen Share: Main pack approaching core — prepare Freeze on right Inferno Tower.',
        observation:
          'DEMO SIMULATED FRAME (no real screen capture active). Demonstrates delayed frame analysis while timed callouts continue.',
        delayMs: 1850,
        simulated: true,
      });
    } else if (!sharing) {
      setLiveVisionAdvice(null);
    }
  }, [simulatedScreenShare, sharing]);

  // Raid timer
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  // Fire Falcon timed voice & text callouts
  useEffect(() => {
    if (!running) return;
    for (const c of activePlan.callouts) {
      if (elapsed >= c.t && !spokenRef.current.has(c.t)) {
        spokenRef.current.add(c.t);
        warAudio.playCalloutPing();
        if (voiceOn) warAudio.speak(c.say);
      }
    }
  }, [elapsed, running, activePlan.callouts, voiceOn]);

  // Periodic frame analysis when real browser screen sharing is active
  useEffect(() => {
    if (!sharing) return;
    const interval = window.setInterval(async () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = Math.round((video.videoHeight / (video.videoWidth || 1)) * 640) || 360;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        const nextC = activePlan.callouts.find((c) => c.t > elapsed)?.say ?? 'Finish cleanup';
        const res = await analyzeLiveRaidFrame({
          imageDataUrl: dataUrl,
          elapsedSeconds: elapsed,
          planSummary: activePlan.summary,
          nextCallout: nextC,
        });
        setLiveVisionAdvice({
          advice: res.advice,
          observation: res.observation,
          delayMs: res.delayMs,
        });
      } catch (err) {
        setShareError(
          `Screen-share analysis paused (${
            err instanceof Error ? err.message : 'frame error'
          }). Timed Falcon callouts are still running.`
        );
      }
    }, 4500);
    return () => window.clearInterval(interval);
  }, [sharing, elapsed, activePlan]);

  // Clean up screen stream & speech on unmount
  useEffect(() => {
    return () => {
      warAudio.stopSpeech();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleStartRaid = () => {
    warAudio.playApprove();
    if (!running && elapsed === 0) {
      spokenRef.current.clear();
    }
    setRunning(true);
    const first = activePlan.callouts[0];
    if (elapsed === 0 && first && !spokenRef.current.has(first.t)) {
      spokenRef.current.add(first.t);
      if (voiceOn) warAudio.speak(first.say);
    }
  };

  const handleResetRaid = () => {
    warAudio.stopSpeech();
    setRunning(false);
    setElapsed(0);
    setActiveEmergency(null);
    spokenRef.current.clear();
  };

  const handleSkipStep = () => {
    const next = activePlan.callouts.find((c) => c.t > elapsed);
    if (next) {
      warAudio.playCalloutPing();
      setElapsed(next.t);
      spokenRef.current.add(next.t);
      if (voiceOn) warAudio.speak(next.say);
    }
  };

  const handleEmergency = (key: keyof AttackPlan['emergencies']) => {
    const advice = activePlan.emergencies[key];
    setActiveEmergency({ key, advice });
    warAudio.playReject();
    if (voiceOn) warAudio.speak(`${key}. ${advice}`);
  };

  const handleToggleScreenShare = async () => {
    if (sharing) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setSharing(false);
      return;
    }
    setShareError(null);
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setShareError(
        'Browser screen sharing is unavailable here. Timed Falcon callouts continue normally.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 5 },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setSharing(false);
      });
      setSharing(true);
    } catch (err) {
      setShareError(
        `Screen share cancelled or blocked (${
          err instanceof Error ? err.message : 'permission denied'
        }). Timed Falcon callouts continue normally.`
      );
    }
  };

  const currentCallout =
    [...activePlan.callouts].reverse().find((c) => elapsed >= c.t) ??
    activePlan.callouts[0];
  const nextCallout = activePlan.callouts.find((c) => c.t > elapsed) ?? null;

  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <AgentAvatar
            agentId="falcon"
            status={running ? 'Speaking' : 'Waiting'}
            size={52}
          />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1A1C30]">
              Live Raid Mode
            </h1>
            <p className="text-xs sm:text-sm text-[#59473A]">
              Advisory voice & visual cues only — press Start Raid when your real attack begins.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !voiceOn;
              setVoiceOn(next);
              if (!next) warAudio.stopSpeech();
            }}
            className="px-3.5 py-2 rounded-xl bg-[#EFE3D0] text-xs font-bold text-[#1A1C30] flex items-center gap-1.5"
          >
            {voiceOn ? <Volume2 className="w-4 h-4 text-[#1A8885]" /> : <VolumeX className="w-4 h-4" />}
            {voiceOn ? 'Voice Callouts On' : 'Voice Muted'}
          </button>
          {!plan && (
            <button
              type="button"
              onClick={onGoToWarRoom}
              className="px-3.5 py-2 rounded-xl bg-[#1A1C30] text-[#F6EFE4] text-xs font-bold"
            >
              Load Custom Plan
            </button>
          )}
        </div>
      </div>

      {/* Main Live Raid Timer & Falcon Callout Banner */}
      <div className="indigo-panel rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[#2BB3A9] flex items-center gap-1.5">
              <Clock className="w-4 h-4" />
              RAID TIMER (3:00 MAX)
            </div>
            <div className="font-mono text-5xl sm:text-6xl font-bold text-[#FFFBF4] tabular-nums">
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </div>
          </div>

          <div className="flex-1 min-w-[240px] space-y-1.5">
            <div className="text-xs font-semibold text-[#F2B154]">
              CURRENT FALCON CALLOUT
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#FFFBF4]">
              “{currentCallout?.say ?? 'Ready to deploy'}”
            </div>
            {nextCallout && (
              <div className="text-xs text-[#C9C1B2] tabular-nums">
                Next at T+{nextCallout.t}s: {nextCallout.say}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!running ? (
              <button
                type="button"
                onClick={handleStartRaid}
                className="canyon-btn px-6 py-3.5 rounded-2xl bg-[#1A8885] hover:bg-[#14706D] text-white font-display font-bold text-base shadow-[0_4px_0_#0D4E4C] flex items-center gap-2"
              >
                <Play className="w-5 h-5" />
                {elapsed > 0 ? 'Resume Raid' : 'Start Raid'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  warAudio.stopSpeech();
                  setRunning(false);
                }}
                className="canyon-btn px-5 py-3.5 rounded-2xl bg-[#E87A35] text-white font-display font-bold text-base flex items-center gap-2"
              >
                <Pause className="w-5 h-5" />
                Pause
              </button>
            )}

            <button
              type="button"
              onClick={handleSkipStep}
              className="canyon-btn px-4 py-3.5 rounded-2xl bg-[#2F345C] hover:bg-[#3B4170] text-[#F6EFE4] text-xs font-bold flex items-center gap-1.5"
            >
              <SkipForward className="w-4 h-4" />
              Skip Step
            </button>

            <button
              type="button"
              onClick={handleResetRaid}
              className="canyon-btn px-4 py-3.5 rounded-2xl bg-[#2F345C] hover:bg-[#3B4170] text-[#F6EFE4] text-xs font-bold flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>
          </div>
        </div>

        {/* Active Emergency Advice Box */}
        {activeEmergency && (
          <div className="p-4 rounded-xl bg-[#B93829] text-[#FFFBF4] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-6 h-6 shrink-0 mt-0.5 text-[#FFE4A3]" />
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-[#FFE4A3]">
                  Emergency Pivot · {activeEmergency.key}
                </div>
                <div className="font-display text-lg font-extrabold">
                  {activeEmergency.advice}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveEmergency(null)}
              className="px-3 py-1 rounded-lg bg-white/20 text-xs font-bold"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* 4 Instant Emergency Buttons */}
      <div className="ceramic-panel rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#1A1C30] flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 text-[#C8553D]" />
            Instant Emergency Advice (Zero Latency)
          </h2>
          <span className="text-xs text-[#6B5A4C]">
            Pre-prepared by Falcon before the raid begins
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(
            [
              'Funnel Failed',
              'Hero in Danger',
              'Troops Drifting',
              'Time Running Low',
            ] as Array<keyof AttackPlan['emergencies']>
          ).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handleEmergency(key)}
              className={`canyon-btn p-4 rounded-xl text-left border-2 transition-colors ${
                activeEmergency?.key === key
                  ? 'bg-[#FEE2E2] border-[#B93829]'
                  : 'bg-[#FAF4EA] hover:bg-[#EFE3D0] border-[#D9C7AE]'
              }`}
            >
              <div className="font-display font-extrabold text-sm text-[#B93829]">
                {key}
              </div>
              <p className="text-xs text-[#59473A] mt-1 leading-snug">
                {activePlan.emergencies[key]}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Optional Browser Screen Sharing + Step Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 ceramic-panel rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#1A1C30]">
                Optional Screen Sharing Frame Advisor
              </h2>
              <p className="text-xs text-[#59473A]">
                Captures a frame every 4.5s for Falcon to comment on. Shows actual delay; timed callouts continue even if screen share fails.
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleScreenShare}
              className={`canyon-btn px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${
                sharing
                  ? 'bg-[#B93829] text-white'
                  : 'bg-[#1A1C30] text-[#F6EFE4]'
              }`}
            >
              {sharing ? <MonitorOff className="w-4 h-4" /> : <Monitor className="w-4 h-4" />}
              {sharing ? 'Stop Screen Share' : 'Share Screen'}
            </button>
          </div>

          {shareError && (
            <div className="p-3 rounded-xl bg-[#FEF3C7] text-[#92400E] text-xs font-semibold">
              {shareError}
            </div>
          )}

          {liveVisionAdvice && (
            <div className="p-3.5 rounded-xl bg-[#E6F7F5] border border-[#99E2DB] space-y-1 text-xs">
              <div className="flex items-center justify-between font-bold text-[#147A74]">
                <span>
                  {liveVisionAdvice.simulated
                    ? 'SIMULATED SCREEN SHARE (DEMO)'
                    : 'LIVE SCREEN FRAME ADVICE'}
                </span>
                <span className="font-mono tabular-nums">
                  Delay: {(liveVisionAdvice.delayMs / 1000).toFixed(2)}s
                </span>
              </div>
              <p className="font-display text-sm font-bold text-[#1A1C30]">
                {liveVisionAdvice.advice}
              </p>
              <p className="text-[#59473A]">{liveVisionAdvice.observation}</p>
            </div>
          )}

          <div className="rounded-xl overflow-hidden bg-[#232642] min-h-[180px] flex items-center justify-center relative">
            <video
              ref={videoRef}
              muted
              playsInline
              className={`w-full max-h-[240px] object-contain ${sharing ? 'block' : 'hidden'}`}
            />
            {!sharing && simulatedScreenShare && scoutReport?.imageDataUrl && (
              <div className="relative w-full">
                <img
                  src={scoutReport.imageDataUrl}
                  alt="Simulated demo screen share frame"
                  className="w-full max-h-[230px] object-contain opacity-90"
                />
                <div className="absolute top-2 left-2 px-2.5 py-1 rounded bg-[#1A1C30]/90 text-[#F2B154] text-[11px] font-bold">
                  SIMULATED SCREEN SHARE · DELAY 1.85s
                </div>
              </div>
            )}
            {!sharing && !simulatedScreenShare && (
              <p className="text-xs text-[#C9C1B2] p-6 text-center">
                Screen sharing is off. Click “Share Screen” to let Falcon inspect a frame every few seconds, or rely solely on the timed callout schedule.
              </p>
            )}
          </div>
        </div>

        {/* Full Callout Queue */}
        <div className="lg:col-span-5 ceramic-panel rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-[#1A1C30]">
            Timed Callout Queue
          </h2>
          <div className="space-y-2">
            {activePlan.callouts.map((c) => {
              const passed = elapsed >= c.t;
              return (
                <div
                  key={c.t}
                  className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                    passed
                      ? 'bg-[#E6F7F5] border-[#99E2DB] text-[#147A74]'
                      : 'bg-[#FAF4EA] border-[#E5D7C3] text-[#1A1C30]'
                  }`}
                >
                  <span className="font-mono font-bold tabular-nums">
                    T+{c.t}s
                  </span>
                  <span className="font-semibold flex-1">{c.say}</span>
                  <button
                    type="button"
                    onClick={() => {
                      warAudio.playCalloutPing();
                      if (voiceOn) warAudio.speak(c.say);
                    }}
                    className="text-[11px] underline font-semibold shrink-0"
                  >
                    Speak
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
