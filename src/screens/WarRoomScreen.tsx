import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  SkipForward,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  BookOpen,
  GitBranch,
  ArrowRight,
  RefreshCw,
  Columns2,
} from 'lucide-react';
import { CouncilTable } from '../components/CouncilTable';
import { AgentAvatar } from '../components/AgentAvatar';
import { ConfidencePanel } from '../components/ConfidencePanel';
import { AGENTS, AGENT_ORDER } from '../data/agents';
import type {
  AgentId,
  AgentStatus,
  AttackPlan,
  CameraPreset,
  ConfidenceClaim,
  CouncilMessage,
  CouncilViewMode,
  ScoutReport,
  TableLayerState,
  TortoiseCheckResult,
} from '../types/warCouncil';
import { warAudio } from '../utils/audio';

interface WarRoomScreenProps {
  scoutReport: ScoutReport | null;
  messages: CouncilMessage[];
  visibleMessageCount: number;
  onChangeVisibleCount: (n: number) => void;
  activePlan: AttackPlan | null;
  previousPlan: AttackPlan | null;
  tortoiseResult: TortoiseCheckResult | null;
  isRunningCouncil: boolean;
  councilError: string | null;
  onRunRealCouncil: () => void;
  viewMode: CouncilViewMode;
  onChangeViewMode: (mode: CouncilViewMode) => void;
  cameraPreset: CameraPreset;
  onChangeCameraPreset: (preset: CameraPreset) => void;
  layers: TableLayerState;
  onChangeLayers: (layers: TableLayerState) => void;
  selectedMarkerId: string | null;
  onSelectMarker: (id: string | null) => void;
  onOpenCitation: (entryId: string) => void;
  onGoToReplay: () => void;
  onGoToLiveRaid: () => void;
  onGoToScout: () => void;
  lowGraphics: boolean;
  reducedMotion: boolean;
  showCompareDefault?: boolean;
  showSandstorm?: boolean;
  showApprovalBurst?: boolean;
}

const PROGRESS_STEPS = [
  { id: 'hawk', label: 'Hawk' },
  { id: 'confirm', label: 'Confirm' },
  { id: 'specialists', label: 'Fox · Owl · Lion' },
  { id: 'plan', label: 'Jackal' },
  { id: 'critique', label: 'Porcupine' },
  { id: 'revision', label: 'Revision' },
  { id: 'verdict', label: 'Tortoise' },
  { id: 'callouts', label: 'Falcon' },
];

export const WarRoomScreen: React.FC<WarRoomScreenProps> = ({
  scoutReport,
  messages,
  visibleMessageCount,
  onChangeVisibleCount,
  activePlan,
  previousPlan,
  tortoiseResult,
  isRunningCouncil,
  councilError,
  onRunRealCouncil,
  viewMode,
  onChangeViewMode,
  cameraPreset,
  onChangeCameraPreset,
  layers,
  onChangeLayers,
  selectedMarkerId,
  onSelectMarker,
  onOpenCitation,
  onGoToReplay,
  onGoToLiveRaid,
  onGoToScout,
  lowGraphics,
  reducedMotion,
  showCompareDefault = false,
  showSandstorm = false,
  showApprovalBurst = false,
}) => {
  const [agentFilter, setAgentFilter] = useState<AgentId | 'all'>('all');
  const [inspectedAgent, setInspectedAgent] = useState<AgentId | null>(null);
  const [showFlowDiagram, setShowFlowDiagram] = useState(false);
  const [showCompare, setShowCompare] = useState(showCompareDefault);
  const [highlightedMarkerId, setHighlightedMarkerId] = useState<string | null>(null);

  useEffect(() => {
    setShowCompare(showCompareDefault);
  }, [showCompareDefault]);

  const visibleMessages = useMemo(
    () => messages.slice(0, visibleMessageCount),
    [messages, visibleMessageCount]
  );

  const latestMessage = visibleMessages[visibleMessages.length - 1] ?? null;

  // Spotlight map marker whenever a new message appears
  useEffect(() => {
    if (latestMessage?.focusMarkerId) {
      setHighlightedMarkerId(latestMessage.focusMarkerId);
    } else {
      setHighlightedMarkerId(null);
    }
  }, [latestMessage?.id, latestMessage?.focusMarkerId]);

  // Compute live status for each of the 10 seated generals
  const agentStatuses = useMemo(() => {
    const map: Record<AgentId, AgentStatus> = {
      hawk: scoutReport ? 'Agrees' : 'Waiting',
      jackal: 'Waiting',
      fox: 'Waiting',
      owl: 'Waiting',
      lion: 'Waiting',
      porcupine: 'Waiting',
      tortoise: 'Waiting',
      camel: 'Waiting',
      wolf: 'Waiting',
      falcon: 'Waiting',
    };

    for (let i = 0; i < visibleMessages.length; i++) {
      const m = visibleMessages[i];
      map[m.agentId] = i === visibleMessages.length - 1 ? 'Speaking' : m.statusAfter;
    }

    if (isRunningCouncil) {
      map.jackal = 'Thinking';
      map.fox = 'Thinking';
      map.owl = 'Thinking';
      map.lion = 'Thinking';
    }
    return map;
  }, [visibleMessages, isRunningCouncil, scoutReport]);

  const filteredMessages = useMemo(
    () =>
      agentFilter === 'all'
        ? visibleMessages
        : visibleMessages.filter((m) => m.agentId === agentFilter),
    [visibleMessages, agentFilter]
  );

  // Build combined Confidence Panel claims from scout markers + Tortoise deterministic checks
  const confidenceClaims = useMemo<ConfidenceClaim[]>(() => {
    const list: ConfidenceClaim[] = [];
    if (scoutReport) {
      for (const m of scoutReport.markers.slice(0, 4)) {
        list.push({
          id: `marker-claim-${m.id}`,
          level: m.confidence,
          statement: `${m.type} positioned at (${m.x.toFixed(2)}, ${m.y.toFixed(2)})`,
          reason:
            m.confidence === 'Verified'
              ? 'Confirmed by user in Top View.'
              : 'Detected by Hawk Scout — confirm in Top View if needed.',
          sourceEntryId: scoutReport.citations[0],
          agentId: 'hawk',
          relatedMarkerId: m.id,
        });
      }
      if (scoutReport.unclearAreas.length > 0) {
        list.push({
          id: 'claim-hidden-traps',
          level: 'Unsure',
          statement: 'Hidden trap positions cannot be seen from a screenshot.',
          reason: scoutReport.unclearAreas[0],
          agentId: 'porcupine',
        });
      }
    }
    if (tortoiseResult) {
      list.push(...tortoiseResult.claims);
    }
    return list;
  }, [scoutReport, tortoiseResult]);

  // Determine active progress step index
  const activeStageIndex = useMemo(() => {
    if (!scoutReport) return 0;
    if (!latestMessage) return 1;
    const stageOrder = [
      'scout',
      'confirm',
      'specialists',
      'plan',
      'critique',
      'revision',
      'verdict',
      'callouts',
    ];
    const mapped =
      latestMessage.stage === 'disagreement' ? 'specialists' : latestMessage.stage;
    const idx = stageOrder.indexOf(mapped);
    return idx >= 0 ? idx : 1;
  }, [scoutReport, latestMessage]);

  const inspectedMessages = inspectedAgent
    ? visibleMessages.filter((m) => m.agentId === inspectedAgent)
    : [];

  if (!scoutReport) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-extrabold text-[#1A1C30]">
          War Room Awaits a Scouted Base
        </h1>
        <p className="text-sm text-[#59473A]">
          Scout an enemy base first or launch Full Demo Mode to watch all ten generals debate.
        </p>
        <button
          type="button"
          onClick={onGoToScout}
          className="canyon-btn px-5 py-2.5 rounded-xl bg-[#C8553D] text-white font-display font-bold text-sm"
        >
          Go to Scouting
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Top Progress Stepper + Flow Diagram Toggle + Convene / Skip */}
      <div className="ceramic-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {PROGRESS_STEPS.map((st, idx) => {
            const done = idx < activeStageIndex;
            const current = idx === activeStageIndex;
            return (
              <React.Fragment key={st.id}>
                <span
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap ${
                    current
                      ? 'bg-[#C8553D] text-white'
                      : done
                      ? 'bg-[#E6F7F5] text-[#147A74]'
                      : 'text-[#857363]'
                  }`}
                >
                  {st.label}
                </span>
                {idx < PROGRESS_STEPS.length - 1 && (
                  <span className="text-[#C7B49A] text-xs" aria-hidden="true">
                    →
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFlowDiagram((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-[#EFE3D0] hover:bg-[#E1D0B5] text-xs font-bold text-[#1A1C30] flex items-center gap-1.5 whitespace-nowrap"
          >
            <GitBranch className="w-3.5 h-3.5 text-[#1A8885]" />
            Flow Diagram
          </button>

          {previousPlan && activePlan && (
            <button
              type="button"
              onClick={() => setShowCompare((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${
                showCompare
                  ? 'bg-[#1A1C30] text-[#F6EFE4]'
                  : 'bg-[#EFE3D0] hover:bg-[#E1D0B5] text-[#1A1C30]'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              Compare Plans
            </button>
          )}

          {visibleMessageCount < messages.length && (
            <button
              type="button"
              onClick={() => {
                warAudio.playClick();
                onChangeVisibleCount(messages.length);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#1A1C30] text-[#F6EFE4] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <SkipForward className="w-3.5 h-3.5" />
              Skip to Verdict
            </button>
          )}

          {messages.length === 0 && (
            <button
              type="button"
              disabled={isRunningCouncil}
              onClick={onRunRealCouncil}
              className="canyon-btn px-4 py-1.5 rounded-lg bg-[#C8553D] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              {isRunningCouncil ? 'Council Debating...' : 'Convene Attack Council'}
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Agent Flow Diagram */}
      {showFlowDiagram && (
        <div className="canvas-panel rounded-2xl p-4 text-xs space-y-2">
          <div className="font-display font-bold text-sm text-[#1A1C30]">
            Attack Council Workflow (Max 2 Revision Rounds)
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[#1A1C30] font-semibold">
            <span>Hawk (Scout)</span>
            <span>→</span>
            <span>User Confirms Top View</span>
            <span>→</span>
            <span>Fox + Owl + Lion (Specialists)</span>
            <span>→</span>
            <span>Jackal (Combined Plan)</span>
            <span>→</span>
            <span>Porcupine (Critic)</span>
            <span>→</span>
            <span>Revision if Rejected</span>
            <span>→</span>
            <span className="text-[#147A74]">Tortoise (Code Checks & Verdict)</span>
            <span>→</span>
            <span className="text-[#0F766E]">Falcon (Timed Callouts)</span>
          </div>
        </div>
      )}

      {/* Error banner with retry if real API failed */}
      {councilError && (
        <div className="p-3.5 rounded-xl bg-[#FEE2E2] border border-[#F5B7B1] text-[#B93829] text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {councilError}
          </span>
          <button
            type="button"
            onClick={onRunRealCouncil}
            className="px-3 py-1 rounded-lg bg-[#B93829] text-white font-bold flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry Council
          </button>
        </div>
      )}

      {/* Main Split: Centre Council Table + Seated Generals | Right Debate Stream */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left/Centre (7 cols): Council Table + 10 Seated Generals Strip */}
        <div className="xl:col-span-7 space-y-4">
          {/* 10 Generals Seated Around the Table */}
          <div className="ceramic-panel rounded-2xl p-3">
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
              {AGENT_ORDER.map((id) => {
                const agent = AGENTS[id];
                const status = agentStatuses[id];
                const isSpeaking = status === 'Speaking';
                const isSelected = inspectedAgent === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      warAudio.playClick();
                      setInspectedAgent(isSelected ? null : id);
                    }}
                    className={`flex flex-col items-center p-1.5 rounded-xl transition-all text-center ${
                      isSpeaking
                        ? 'bg-[#FEF3C7] ring-2 ring-[#E87A35]'
                        : isSelected
                        ? 'bg-[#EFE3D0] ring-2 ring-[#1A1C30]'
                        : 'hover:bg-[#FAF4EA]'
                    }`}
                  >
                    <AgentAvatar
                      agentId={id}
                      status={status}
                      bristling={id === 'porcupine' && (status === 'Objects' || showSandstorm)}
                      size={38}
                    />
                    <span className="mt-1 text-[11px] font-bold text-[#1A1C30] leading-tight">
                      {agent.name}
                    </span>
                    <span
                      className={`text-[10px] font-semibold leading-tight ${
                        status === 'Objects'
                          ? 'text-[#B93829]'
                          : status === 'Agrees'
                          ? 'text-[#147A74]'
                          : status === 'Speaking'
                          ? 'text-[#C8553D]'
                          : 'text-[#7A6A5B]'
                      }`}
                    >
                      {status}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Click-an-Agent Reasoning Inspector */}
            {inspectedAgent && (
              <div className="mt-3 pt-3 border-t border-[#E5D7C3] flex flex-wrap items-start justify-between gap-3 text-xs">
                <div className="space-y-1 flex-1">
                  <div className="font-display font-bold text-sm text-[#1A1C30]">
                    {AGENTS[inspectedAgent].name} · {AGENTS[inspectedAgent].title}
                  </div>
                  <p className="text-[#59473A]">
                    {inspectedMessages.length > 0
                      ? inspectedMessages[inspectedMessages.length - 1].reasoningSummary
                      : AGENTS[inspectedAgent].roleSummary}
                  </p>
                  {inspectedMessages.length > 0 && (
                    <div className="text-[#1A1C30]">
                      <strong>Contribution:</strong>{' '}
                      {inspectedMessages[inspectedMessages.length - 1].contribution}
                    </div>
                  )}
                </div>
                {inspectedMessages.length > 0 &&
                  inspectedMessages[inspectedMessages.length - 1].citations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {inspectedMessages[inspectedMessages.length - 1].citations.map((cid) => (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => onOpenCitation(cid)}
                          className="px-2 py-1 rounded bg-[#E6F7F5] text-[#147A74] font-mono text-[11px] hover:underline flex items-center gap-1"
                        >
                          <BookOpen className="w-3 h-3" /> {cid}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            )}
          </div>

          {/* Interactive Council Table (Top View 1 / 3D View 2) */}
          <CouncilTable
            scoutReport={scoutReport}
            plan={activePlan}
            viewMode={viewMode}
            onChangeViewMode={onChangeViewMode}
            selectedMarkerId={selectedMarkerId}
            onSelectMarker={onSelectMarker}
            highlightedMarkerId={highlightedMarkerId}
            layers={layers}
            onChangeLayers={onChangeLayers}
            cameraPreset={cameraPreset}
            onChangeCameraPreset={onChangeCameraPreset}
            lowGraphics={lowGraphics}
            reducedMotion={reducedMotion}
            showSandstorm={showSandstorm}
            showApprovalBurst={showApprovalBurst}
          />

          {/* Side-by-Side Old vs Revised Plan Comparison */}
          {showCompare && previousPlan && activePlan && (
            <div className="ceramic-panel rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#1A1C30]">
                  Old Plan vs Revised Plan Comparison
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCompare(false)}
                  className="text-xs font-semibold text-[#6B5A4C] hover:text-[#1A1C30]"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#FEE2E2]/60 border border-[#F5B7B1] space-y-1.5">
                  <div className="font-bold text-[#B93829]">
                    {previousPlan.label} (Rejected)
                  </div>
                  <p className="text-[#59473A]">{previousPlan.summary}</p>
                  {previousPlan.criticReason && (
                    <p className="font-semibold text-[#B93829]">
                      Porcupine: {previousPlan.criticReason}
                    </p>
                  )}
                  <div className="text-[#59473A]">
                    Funnels: West {previousPlan.paths.westFunnel ? 'Yes' : 'No'} · East{' '}
                    {previousPlan.paths.eastFunnel ? 'Yes' : 'Missing'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#E6F7F5]/70 border border-[#99E2DB] space-y-1.5">
                  <div className="font-bold text-[#147A74]">{activePlan.label}</div>
                  <p className="text-[#1A1C30]">{activePlan.summary}</p>
                  <div className="text-[#147A74] font-semibold">
                    Funnels: West {activePlan.paths.westFunnel ? 'Cleared' : '—'} · East{' '}
                    {activePlan.paths.eastFunnel ? 'Cleared' : '—'}
                  </div>
                  {activePlan.backupPlan && (
                    <p className="text-[#59473A]">Backup: {activePlan.backupPlan}</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right (5 cols): Debate Stream + Tortoise Verdict */}
        <div className="xl:col-span-5 space-y-4">
          <div className="ceramic-panel rounded-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 bg-[#EFE3D0] border-b-2 border-[#D9C7AE] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-[#1A1C30]">
                  Council Debate ({visibleMessages.length}/{messages.length})
                </h2>
                <p className="text-[11px] text-[#59473A]">
                  Messages appear one by one; click any citation to inspect the War Library entry.
                </p>
              </div>
              {visibleMessageCount < messages.length && (
                <button
                  type="button"
                  onClick={() => {
                    warAudio.playMessage();
                    onChangeVisibleCount(Math.min(messages.length, visibleMessageCount + 1));
                  }}
                  className="canyon-btn px-3 py-1.5 rounded-lg bg-[#E87A35] text-white text-xs font-bold whitespace-nowrap"
                >
                  Next Speaker
                </button>
              )}
            </div>

            {/* Agent Filter Bar */}
            <div className="px-3 py-2 bg-[#FAF4EA] border-b border-[#E5D7C3] flex items-center gap-1 overflow-x-auto">
              <button
                type="button"
                onClick={() => setAgentFilter('all')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap ${
                  agentFilter === 'all'
                    ? 'bg-[#1A1C30] text-[#F6EFE4]'
                    : 'text-[#59473A] hover:bg-[#EFE3D0]'
                }`}
              >
                All
              </button>
              {(['hawk', 'fox', 'owl', 'lion', 'jackal', 'porcupine', 'tortoise', 'falcon'] as AgentId[]).map(
                (id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAgentFilter(id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap ${
                      agentFilter === id
                        ? 'bg-[#1A1C30] text-[#F6EFE4]'
                        : 'text-[#59473A] hover:bg-[#EFE3D0]'
                    }`}
                  >
                    {AGENTS[id].name}
                  </button>
                )
              )}
            </div>

            {/* Messages Stream */}
            <div className="p-3.5 space-y-2.5 max-h-[420px] overflow-y-auto bg-[#FFFBF4]">
              {filteredMessages.length === 0 ? (
                <div className="text-center py-10 text-xs text-[#6B5A4C] space-y-2">
                  <p>
                    {isRunningCouncil
                      ? 'The generals are reviewing the confirmed markers and War Library entries...'
                      : 'Press "Convene Attack Council" to start the specialist debate.'}
                  </p>
                </div>
              ) : (
                filteredMessages.map((msg, idx) => {
                  const agent = AGENTS[msg.agentId];
                  const isLatest = idx === filteredMessages.length - 1;
                  const isObject = msg.statusAfter === 'Objects';
                  return (
                    <div
                      key={msg.id}
                      onClick={() => {
                        setInspectedAgent(msg.agentId);
                        if (msg.focusMarkerId) {
                          setHighlightedMarkerId(msg.focusMarkerId);
                          onSelectMarker(msg.focusMarkerId);
                        }
                      }}
                      className={`p-3 rounded-xl border transition-all cursor-pointer ${
                        isObject
                          ? 'bg-[#FEE2E2]/55 border-[#E5989B]'
                          : isLatest
                          ? 'bg-[#FEF3C7]/60 border-[#E87A35]'
                          : 'bg-[#FAF4EA] border-[#E5D7C3] hover:border-[#C8B296]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <AgentAvatar
                          agentId={msg.agentId}
                          status={isLatest ? 'Speaking' : msg.statusAfter}
                          bristling={msg.agentId === 'porcupine' && isObject}
                          size={36}
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                            <span className="font-bold text-[#1A1C30]">
                              {agent.name}{' '}
                              <span className="font-normal text-[#6B5A4C]">
                                · {agent.title}
                              </span>
                            </span>
                            <span
                              className={`text-[11px] font-semibold ${
                                isObject ? 'text-[#B93829]' : 'text-[#147A74]'
                              }`}
                            >
                              {msg.statusAfter}
                            </span>
                          </div>
                          <p className="text-xs text-[#1A1C30] leading-relaxed">
                            {msg.text}
                          </p>
                          {msg.citations.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {msg.citations.map((cid) => (
                                <button
                                  key={cid}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenCitation(cid);
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] font-mono text-[#1A8885] hover:underline"
                                >
                                  <BookOpen className="w-3 h-3" />
                                  {cid}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Tortoise Chief Reviewer Verdict Card */}
          {tortoiseResult && (
            <div className="ceramic-panel rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <AgentAvatar agentId="tortoise" status="Speaking" size={40} />
                  <div>
                    <div className="text-xs font-semibold text-[#59473A]">
                      Tortoise Chief Reviewer Verdict
                    </div>
                    <div
                      className={`font-display text-lg font-extrabold flex items-center gap-1.5 ${
                        tortoiseResult.verdict === 'APPROVED'
                          ? 'text-[#147A74]'
                          : tortoiseResult.verdict === 'NOT APPROVED'
                          ? 'text-[#B93829]'
                          : 'text-[#B45D09]'
                      }`}
                    >
                      {tortoiseResult.verdict === 'APPROVED' ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : tortoiseResult.verdict === 'NOT APPROVED' ? (
                        <XCircle className="w-5 h-5" />
                      ) : (
                        <AlertTriangle className="w-5 h-5" />
                      )}
                      {tortoiseResult.verdict}
                    </div>
                  </div>
                </div>

                {activePlan && tortoiseResult.verdict !== 'NOT APPROVED' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        warAudio.playClick();
                        onGoToReplay();
                      }}
                      className="canyon-btn px-3.5 py-2 rounded-xl bg-[#1A8885] text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap"
                    >
                      Blueprint Replay
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        warAudio.playClick();
                        onGoToLiveRaid();
                      }}
                      className="canyon-btn px-3.5 py-2 rounded-xl bg-[#C8553D] text-white text-xs font-bold whitespace-nowrap"
                    >
                      Live Raid
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                {tortoiseResult.checks.map((chk) => (
                  <div
                    key={chk.id}
                    className="flex items-start gap-2 text-xs p-2 rounded-lg bg-[#FAF4EA] border border-[#E5D7C3]"
                  >
                    {chk.severity === 'pass' ? (
                      <CheckCircle2 className="w-4 h-4 text-[#147A74] shrink-0 mt-0.5" />
                    ) : chk.severity === 'fail' ? (
                      <XCircle className="w-4 h-4 text-[#B93829] shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[#B45D09] shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1">
                      <span className="font-bold text-[#1A1C30]">{chk.label}: </span>
                      <span className="text-[#59473A]">{chk.detail}</span>
                    </div>
                    {chk.sourceEntryId && (
                      <button
                        type="button"
                        onClick={() => onOpenCitation(chk.sourceEntryId!)}
                        className="font-mono text-[11px] text-[#1A8885] hover:underline shrink-0"
                      >
                        {chk.sourceEntryId}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Army, Spell & Hero Cards Below */}
      {activePlan && (
        <div className="ceramic-panel rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#1A1C30]">
                Planned Army & Spells · Entry: {activePlan.entry.toUpperCase()}
              </h3>
              <p className="text-xs text-[#59473A]">{activePlan.summary}</p>
            </div>
            {activePlan.siegeMachine && (
              <span className="text-xs font-semibold text-[#1A1C30]">
                Siege: {activePlan.siegeMachine}
                {activePlan.clanCastleTroops ? ` · CC: ${activePlan.clanCastleTroops}` : ''}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {activePlan.army.map((item, idx) => (
              <div
                key={`army-${idx}`}
                className="p-2.5 rounded-xl bg-[#FAF4EA] border border-[#DFCEB5] flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold text-[#1A1C30] capitalize">
                    {item.name || item.unit}
                  </div>
                  <div className="text-[11px] text-[#6B5A4C] tabular-nums">
                    Level {item.level ?? '?'}
                  </div>
                </div>
                <span className="font-display text-lg font-extrabold text-[#C8553D] tabular-nums">
                  ×{item.count}
                </span>
              </div>
            ))}
            {activePlan.spells.map((sp, idx) => (
              <div
                key={`spell-${idx}`}
                className="p-2.5 rounded-xl bg-[#EDE9FE]/55 border border-[#C7BFE8] flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold text-[#1A1C30] capitalize">
                    {sp.name || sp.unit}
                  </div>
                  <div className="text-[11px] text-[#5B4B9E] tabular-nums">
                    Level {sp.level ?? '?'}
                  </div>
                </div>
                <span className="font-display text-lg font-extrabold text-[#5B4B9E] tabular-nums">
                  ×{sp.count}
                </span>
              </div>
            ))}
          </div>

          {activePlan.heroRoles && activePlan.heroRoles.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
              {activePlan.heroRoles.map((hr, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl bg-[#FEF3C7]/45 border border-[#ECD399] text-xs"
                >
                  <div className="font-bold text-[#1A1C30]">{hr.hero}</div>
                  <div className="text-[#59473A]">{hr.role}</div>
                  <div className="text-[11px] text-[#92400E] mt-0.5">
                    Ability: {hr.abilityTiming}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Confidence Panel */}
      <ConfidencePanel
        claims={confidenceClaims}
        onClickClaim={(claim) => {
          if (claim.relatedMarkerId) {
            onSelectMarker(claim.relatedMarkerId);
            setHighlightedMarkerId(claim.relatedMarkerId);
          }
        }}
        onOpenCitation={onOpenCitation}
      />
    </div>
  );
};
