import React, { useMemo, useState } from 'react';
import {
  Hammer,
  FlaskConical,
  Shield,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  FileJson,
  Play,
  BookOpen,
  Plus,
  Trash2,
} from 'lucide-react';
import { AgentAvatar } from '../components/AgentAvatar';
import { ConfidencePanel } from '../components/ConfidencePanel';
import { AGENTS } from '../data/agents';
import type {
  AgentId,
  CouncilMessage,
  KnowledgeEntry,
  PlayerData,
  TortoiseCheckResult,
  VillageData,
  VillageScheduleItem,
} from '../types/warCouncil';
import { runTortoiseVillageChecks } from '../utils/tortoiseChecks';
import { retrieveKnowledgeForAgent, validateCitations } from '../utils/retrieval';
import { runVillageCouncil } from '../utils/api';
import { warAudio } from '../utils/audio';

interface VillagePlannerScreenProps {
  villageData: VillageData;
  onUpdateVillageData: (next: VillageData) => void;
  playerData: PlayerData;
  knowledgeBase: KnowledgeEntry[];
  schedule: VillageScheduleItem[];
  onChangeSchedule: (items: VillageScheduleItem[]) => void;
  villageMessages: CouncilMessage[];
  onChangeVillageMessages: (msgs: CouncilMessage[]) => void;
  onOpenImportModal: () => void;
  onOpenCitation: (entryId: string) => void;
  isDemoMode: boolean;
}

export const VillagePlannerScreen: React.FC<VillagePlannerScreenProps> = ({
  villageData,
  onUpdateVillageData,
  playerData,
  knowledgeBase,
  schedule,
  onChangeSchedule,
  villageMessages,
  onChangeVillageMessages,
  onOpenImportModal,
  onOpenCitation,
  isDemoMode,
}) => {
  const [warType, setWarType] = useState<'clanWarLeague' | 'regularWar' | 'friendlyWar'>(
    'clanWarLeague'
  );
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlightedTask, setHighlightedTask] = useState<string | null>(null);
  const [newTargetLabel, setNewTargetLabel] = useState('');

  // Run deterministic Tortoise village code checks live against current schedule & rules
  const tortoiseResult: TortoiseCheckResult = useMemo(
    () =>
      runTortoiseVillageChecks({
        schedule,
        village: villageData,
        knowledgeBase,
        warType,
        isDemoMode,
      }),
    [schedule, villageData, knowledgeBase, warType, isDemoMode]
  );

  // Compute immediate Camel economic alerts
  const camelAlerts = useMemo(() => {
    const alerts: string[] = [];
    if (villageData.laboratory.status === 'idle') {
      alerts.push('Laboratory is IDLE — start research immediately to avoid bottlenecking army upgrades.');
    }
    const finishingSoon = villageData.builders.filter((b) => b.freeInHours <= 4);
    if (finishingSoon.length > 0) {
      alerts.push(
        `${finishingSoon.length} Builder(s) finishing within 4 hours (${finishingSoon
          .map((b) => `#${b.id} in ${b.freeInHours}h`)
          .join(', ')}).`
      );
    }
    if (
      villageData.storage.gold.current !== null &&
      villageData.storage.gold.cap &&
      villageData.storage.gold.current / villageData.storage.gold.cap >= 0.85
    ) {
      alerts.push(
        `Gold Storage at ${Math.round(
          (villageData.storage.gold.current / villageData.storage.gold.cap) * 100
        )}% capacity — risk of overflow.`
      );
    }
    if (
      villageData.storage.elixir.current !== null &&
      villageData.storage.elixir.cap &&
      villageData.storage.elixir.current / villageData.storage.elixir.cap >= 0.85
    ) {
      alerts.push(
        `Elixir Storage at ${Math.round(
          (villageData.storage.elixir.current / villageData.storage.elixir.cap) * 100
        )}% capacity — risk of overflow.`
      );
    }
    return alerts;
  }, [villageData]);

  const handleRunVillageCouncil = async () => {
    warAudio.playClick();
    setRunning(true);
    setError(null);
    try {
      const camelKb = retrieveKnowledgeForAgent({
        agentId: 'camel',
        query: 'Laboratory Builder Gold Elixir Storage Blacksmith Ore Magic Items',
        entries: knowledgeBase,
        townHall: playerData.townHall,
        isDemoMode,
        limit: 8,
      });
      const wolfKb = retrieveKnowledgeForAgent({
        agentId: 'wolf',
        query: 'Clan War League CWL War Day Hero upgrade availability',
        entries: knowledgeBase,
        townHall: playerData.townHall,
        isDemoMode,
        limit: 8,
      });
      const porcupineKb = retrieveKnowledgeForAgent({
        agentId: 'porcupine',
        query: 'upgrade mistakes builder overlap war conflict',
        entries: knowledgeBase,
        townHall: playerData.townHall,
        isDemoMode,
        limit: 6,
      });

      const res = await runVillageCouncil({
        villageData,
        playerData,
        warType,
        knowledgeByAgent: {
          camel: camelKb,
          wolf: wolfKb,
          porcupine: porcupineKb,
        },
      });

      const allProvided = [...camelKb, ...wolfKb, ...porcupineKb];
      const formattedMsgs: CouncilMessage[] = (res.messages ?? []).map((m, idx) => {
        const { valid, rejected } = validateCitations(m.citations ?? [], allProvided);
        const agentId = (['camel', 'wolf', 'lion', 'porcupine', 'tortoise'].includes(m.agentId)
          ? m.agentId
          : 'camel') as AgentId;
        return {
          id: `vmsg-${Date.now()}-${idx}`,
          agentId,
          stage: 'village',
          text: m.text,
          reasoningSummary: m.reasoningSummary,
          contribution: m.contribution,
          citations: valid,
          rejectedCitations: rejected,
          statusAfter:
            m.statusAfter === 'Objects'
              ? 'Objects'
              : m.statusAfter === 'Agrees'
              ? 'Agrees'
              : 'Speaking',
          timestamp: new Date().toISOString(),
        };
      });

      onChangeVillageMessages(formattedMsgs);
      onChangeSchedule(res.schedule ?? []);
      warAudio.playApprove();
    } catch (err) {
      warAudio.playReject();
      setError(
        err instanceof Error
          ? err.message
          : 'Village Council failed to run. Check API setup or edit schedule manually.'
      );
    } finally {
      setRunning(false);
    }
  };

  // Calculate Gantt horizon width in hours
  const maxHours = Math.max(
    120,
    ...schedule.map((s) => s.startInHours + s.durationHours + 12)
  );
  const nowMs = Date.parse(villageData.now) || Date.now();
  const warDateStr =
    warType === 'clanWarLeague'
      ? villageData.clanWarLeagueStarts || villageData.clanWarStarts
      : villageData.clanWarStarts || villageData.clanWarLeagueStarts;
  const warStartHours = warDateStr
    ? Math.max(0, (Date.parse(warDateStr) - nowMs) / 3600000)
    : null;
  const warSpanHours = warType === 'clanWarLeague' ? 192 : 48;

  const goldPct =
    villageData.storage.gold.current !== null && villageData.storage.gold.cap
      ? Math.min(
          100,
          Math.round((villageData.storage.gold.current / villageData.storage.gold.cap) * 100)
        )
      : null;
  const elixirPct =
    villageData.storage.elixir.current !== null && villageData.storage.elixir.cap
      ? Math.min(
          100,
          Math.round((villageData.storage.elixir.current / villageData.storage.elixir.cap) * 100)
        )
      : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <AgentAvatar agentId="camel" status={running ? 'Thinking' : 'Speaking'} size={52} />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1A1C30]">
              Village Planner & Upgrade Council
            </h1>
            <p className="text-sm text-[#59473A]">
              Camel, Wolf, Lion, Porcupine and Tortoise coordinate builders, Lab, Blacksmith and war-day hero readiness.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenImportModal}
            className="canyon-btn px-4 py-2 rounded-xl bg-[#EFE3D0] hover:bg-[#DFCEB5] text-[#1A1C30] text-xs font-bold flex items-center gap-1.5"
          >
            <FileJson className="w-4 h-4 text-[#1A8885]" />
            Import Village
          </button>
          {!isDemoMode && (
            <button
              type="button"
              disabled={running}
              onClick={handleRunVillageCouncil}
              className="canyon-btn px-5 py-2.5 rounded-xl bg-[#C8553D] hover:bg-[#B24731] text-white font-display font-bold text-xs shadow-[0_3px_0_#7F2B1B] flex items-center gap-1.5 disabled:opacity-50"
            >
              <Play className="w-4 h-4" />
              {running ? 'Village Council Debating...' : 'Run Village Council'}
            </button>
          )}
        </div>
      </div>

      {/* Camel Live Alerts */}
      {camelAlerts.length > 0 && (
        <div className="p-4 rounded-2xl bg-[#FEF3C7] border-2 border-[#F2B154] space-y-1.5">
          <div className="font-display font-bold text-sm text-[#92400E] flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            Camel Economy Alerts ({camelAlerts.length})
          </div>
          <ul className="list-disc pl-5 text-xs text-[#78350F] space-y-0.5">
            {camelAlerts.map((a, idx) => (
              <li key={idx}>{a}</li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-[#FEE2E2] text-[#B93829] text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Top Grid: Village State Cards + War Rules & Targets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Builders, Lab, Hero Hall, Blacksmith, Magic Items, Storages */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Builders */}
          <div className="ceramic-panel rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-sm text-[#1A1C30] flex items-center gap-1.5">
                <Hammer className="w-4 h-4 text-[#C8553D]" />
                Builders ({villageData.builders.length})
              </h2>
              {!isDemoMode && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateVillageData({
                      ...villageData,
                      builders: [
                        ...villageData.builders,
                        {
                          id: villageData.builders.length + 1,
                          task: 'Idle',
                          freeInHours: 0,
                        },
                      ],
                    })
                  }
                  className="text-xs font-bold text-[#1A8885] hover:underline flex items-center gap-0.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              )}
            </div>
            <div className="space-y-1.5 text-xs">
              {villageData.builders.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#FAF4EA] border border-[#E5D7C3]"
                >
                  <span className="font-semibold text-[#1A1C30]">
                    Builder {b.id} · {b.task}
                  </span>
                  <div className="flex items-center gap-1 tabular-nums">
                    <input
                      type="number"
                      min={0}
                      max={400}
                      disabled={isDemoMode}
                      value={b.freeInHours}
                      onChange={(e) =>
                        onUpdateVillageData({
                          ...villageData,
                          builders: villageData.builders.map((slot) =>
                            slot.id === b.id
                              ? { ...slot, freeInHours: Number(e.target.value) || 0 }
                              : slot
                          ),
                        })
                      }
                      className="w-14 px-1.5 py-0.5 rounded bg-white border border-[#CEB898] font-mono text-right"
                    />
                    <span className="text-[#6B5A4C]">h</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Laboratory, Hero Hall & Blacksmith */}
          <div className="ceramic-panel rounded-2xl p-4 space-y-3 text-xs">
            <h2 className="font-display font-bold text-sm text-[#1A1C30] flex items-center gap-1.5">
              <FlaskConical className="w-4 h-4 text-[#1A8885]" />
              Lab · Hero Hall · Blacksmith
            </h2>

            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#59473A]">Laboratory</span>
              <select
                disabled={isDemoMode}
                value={villageData.laboratory.status}
                onChange={(e) =>
                  onUpdateVillageData({
                    ...villageData,
                    laboratory: {
                      ...villageData.laboratory,
                      status: e.target.value as VillageData['laboratory']['status'],
                    },
                  })
                }
                className={`px-2 py-1 rounded-lg font-bold border ${
                  villageData.laboratory.status === 'idle'
                    ? 'bg-[#FEE2E2] text-[#B93829] border-[#F5B7B1]'
                    : 'bg-white text-[#1A1C30] border-[#CEB898]'
                }`}
              >
                <option value="idle">Idle (Alert)</option>
                <option value="busy">Researching</option>
                <option value="unknown">Unknown</option>
              </select>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#59473A]">Hero Hall</span>
              <span className="font-bold capitalize text-[#1A1C30]">
                {villageData.heroHall}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#59473A]">Blacksmith Ore</span>
              <span className="font-mono font-bold tabular-nums text-[#1A1C30]">
                {villageData.blacksmith.ore ?? '—'} / {villageData.blacksmith.cap ?? '—'}
              </span>
            </div>

            <div>
              <div className="font-semibold text-[#59473A] mb-1">Magic Items</div>
              <div className="text-[#1A1C30]">
                {villageData.magicItems.length > 0
                  ? villageData.magicItems.join(' · ')
                  : 'None recorded'}
              </div>
            </div>
          </div>

          {/* Resource Storages & Caps */}
          <div className="sm:col-span-2 ceramic-panel rounded-2xl p-4 space-y-3 text-xs">
            <h2 className="font-display font-bold text-sm text-[#1A1C30]">
              Resource Storages & Caps
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Gold */}
              <div className="space-y-1.5">
                <div className="flex justify-between font-semibold">
                  <span className="text-[#92400E]">Gold</span>
                  <span className="font-mono tabular-nums text-[#1A1C30]">
                    {villageData.storage.gold.current?.toLocaleString() ?? '—'} /{' '}
                    {villageData.storage.gold.cap?.toLocaleString() ?? '—'}
                    {goldPct !== null ? ` (${goldPct}%)` : ''}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#EDE2D0] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      (goldPct ?? 0) >= 85 ? 'bg-[#C8553D]' : 'bg-[#F2B154]'
                    }`}
                    style={{ width: `${goldPct ?? 0}%` }}
                  />
                </div>
                {!isDemoMode && (
                  <div className="flex gap-2">
                    <input
                      type="number"
                      placeholder="Current Gold"
                      value={villageData.storage.gold.current ?? ''}
                      onChange={(e) =>
                        onUpdateVillageData({
                          ...villageData,
                          storage: {
                            ...villageData.storage,
                            gold: {
                              ...villageData.storage.gold,
                              current: e.target.value ? Number(e.target.value) : null,
                            },
                          },
                        })
                      }
                      className="w-1/2 px-2 py-1 rounded bg-white border border-[#CEB898] font-mono"
                    />
                    <input
                      type="number"
                      placeholder="Gold Cap"
                      value={villageData.storage.gold.cap ?? ''}
                      onChange={(e) =>
                        onUpdateVillageData({
                          ...villageData,
                          storage: {
                            ...villageData.storage,
                            gold: {
                              ...villageData.storage.gold,
                              cap: e.target.value ? Number(e.target.value) : null,
                            },
                          },
                        })
                      }
                      className="w-1/2 px-2 py-1 rounded bg-white border border-[#CEB898] font-mono"
                    />
                  </div>
                )}
              </div>

              {/* Elixir */}
              <div className="space-y-1.5">
                <div className="flex justify-between font-semibold">
                  <span className="text-[#6B21A8]">Elixir</span>
                  <span className="font-mono tabular-nums text-[#1A1C30]">
                    {villageData.storage.elixir.current?.toLocaleString() ?? '—'} /{' '}
                    {villageData.storage.elixir.cap?.toLocaleString() ?? '—'}
                    {elixirPct !== null ? ` (${elixirPct}%)` : ''}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#EDE2D0] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      (elixirPct ?? 0) >= 85 ? 'bg-[#C8553D]' : 'bg-[#9333EA]'
                    }`}
                    style={{ width: `${elixirPct ?? 0}%` }}
                  />
                </div>
                {!isDemoMode && (
                  <div className="flex gap-2">
                    <input
                      type="number"
                      placeholder="Current Elixir"
                      value={villageData.storage.elixir.current ?? ''}
                      onChange={(e) =>
                        onUpdateVillageData({
                          ...villageData,
                          storage: {
                            ...villageData.storage,
                            elixir: {
                              ...villageData.storage.elixir,
                              current: e.target.value ? Number(e.target.value) : null,
                            },
                          },
                        })
                      }
                      className="w-1/2 px-2 py-1 rounded bg-white border border-[#CEB898] font-mono"
                    />
                    <input
                      type="number"
                      placeholder="Elixir Cap"
                      value={villageData.storage.elixir.cap ?? ''}
                      onChange={(e) =>
                        onUpdateVillageData({
                          ...villageData,
                          storage: {
                            ...villageData.storage,
                            elixir: {
                              ...villageData.storage.elixir,
                              cap: e.target.value ? Number(e.target.value) : null,
                            },
                          },
                        })
                      }
                      className="w-1/2 px-2 py-1 rounded bg-white border border-[#CEB898] font-mono"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: War Schedule, Editable Hero Availability Rule Per War Type & Clan Targets */}
        <div className="lg:col-span-5 ceramic-panel rounded-2xl p-4 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-sm text-[#1A1C30] flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-[#1A8885]" />
              War Schedule & Editable Hero Rules
            </h2>
            <select
              value={warType}
              onChange={(e) =>
                setWarType(e.target.value as 'clanWarLeague' | 'regularWar' | 'friendlyWar')
              }
              className="px-2.5 py-1 rounded-lg bg-[#EFE3D0] font-bold text-[#1A1C30]"
            >
              <option value="clanWarLeague">Clan War League</option>
              <option value="regularWar">Regular Clan War</option>
              <option value="friendlyWar">Friendly War</option>
            </select>
          </div>

          {/* Editable Hero Availability per war type */}
          <div className="p-3 rounded-xl bg-[#FAF4EA] border border-[#E5D7C3] space-y-2">
            <div className="font-bold text-[#1A1C30]">
              Hero Availability During Upgrades (Editable Rule — Never Assumed)
            </div>
            {(
              [
                ['clanWarLeague', 'Clan War League'],
                ['regularWar', 'Regular War'],
                ['friendlyWar', 'Friendly War'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-2">
                <span className="text-[#59473A]">{label}: Usable while upgrading?</span>
                <input
                  type="checkbox"
                  checked={villageData.warTypeRules[key].upgradingHeroUsableInWar}
                  onChange={(e) =>
                    onUpdateVillageData({
                      ...villageData,
                      warTypeRules: {
                        ...villageData.warTypeRules,
                        [key]: { upgradingHeroUsableInWar: e.target.checked },
                      },
                    })
                  }
                  className="accent-[#1A8885]"
                />
              </label>
            ))}
          </div>

          {/* War start date */}
          <div className="space-y-1.5">
            <label className="block font-semibold text-[#59473A]">
              Next Clan War League Start
              <input
                type="text"
                disabled={isDemoMode}
                value={villageData.clanWarLeagueStarts || ''}
                placeholder="YYYY-MM-DDTHH:mm:ss"
                onChange={(e) =>
                  onUpdateVillageData({
                    ...villageData,
                    clanWarLeagueStarts: e.target.value,
                  })
                }
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#CEB898] font-mono"
              />
            </label>
          </div>

          {/* Clan Target List */}
          <div className="space-y-2">
            <div className="font-bold text-[#1A1C30]">
              Clan Target List ({villageData.clanTargets.length})
            </div>
            <div className="space-y-1 max-h-[110px] overflow-y-auto">
              {villageData.clanTargets.map((t) => (
                <div
                  key={t.position}
                  className="flex items-center justify-between p-2 rounded-lg bg-[#FAF4EA] border border-[#E5D7C3]"
                >
                  <span>
                    #{t.position} {t.label} — {t.notes}
                  </span>
                  {!isDemoMode && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateVillageData({
                          ...villageData,
                          clanTargets: villageData.clanTargets.filter(
                            (x) => x.position !== t.position
                          ),
                        })
                      }
                      className="text-[#B93829] hover:opacity-75"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {!isDemoMode && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTargetLabel}
                  onChange={(e) => setNewTargetLabel(e.target.value)}
                  placeholder="Add war target note (e.g. Mirror #3 anti-air)"
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#CEB898]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newTargetLabel.trim()) return;
                    onUpdateVillageData({
                      ...villageData,
                      clanTargets: [
                        ...villageData.clanTargets,
                        {
                          position: villageData.clanTargets.length + 1,
                          label: newTargetLabel.trim(),
                          townHall: null,
                          notes: 'Added by player',
                        },
                      ],
                    });
                    setNewTargetLabel('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#1A1C30] text-[#F6EFE4] font-bold"
                >
                  Add
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Prioritised Gantt Schedule + Tortoise Verification */}
      <div className="ceramic-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5D7C3]">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#1A1C30]">
              Prioritised Upgrade Gantt Schedule
            </h2>
            <p className="text-xs text-[#59473A]">
              Timeline horizon: 0h to {Math.round(maxHours)}h · Shaded orange band shows upcoming war window.
            </p>
          </div>
          <div
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 ${
              tortoiseResult.verdict === 'APPROVED'
                ? 'bg-[#E6F7F5] text-[#147A74]'
                : tortoiseResult.verdict === 'NOT APPROVED'
                ? 'bg-[#FEE2E2] text-[#B93829]'
                : 'bg-[#FEF3C7] text-[#92400E]'
            }`}
          >
            {tortoiseResult.verdict === 'APPROVED' ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : tortoiseResult.verdict === 'NOT APPROVED' ? (
              <XCircle className="w-4 h-4" />
            ) : (
              <AlertTriangle className="w-4 h-4" />
            )}
            Tortoise Verdict: {tortoiseResult.verdict}
          </div>
        </div>

        {schedule.length === 0 ? (
          <p className="text-sm text-[#59473A] py-4">
            Click “Run Village Council” to let Camel, Wolf, Lion, Porcupine and Tortoise build and verify your Gantt upgrade schedule.
          </p>
        ) : (
          <div className="space-y-3">
            {schedule.map((item) => {
              const leftPct = (item.startInHours / maxHours) * 100;
              const widthPct = Math.max(8, (item.durationHours / maxHours) * 100);
              const isHighlighted = highlightedTask === item.task;
              return (
                <div
                  key={item.id}
                  className={`p-3 rounded-xl border transition-colors ${
                    item.conflict
                      ? 'bg-[#FEE2E2]/65 border-[#E5989B]'
                      : isHighlighted
                      ? 'bg-[#FEF3C7]/60 border-[#E87A35]'
                      : 'bg-[#FAF4EA] border-[#E5D7C3]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                    <div>
                      <span className="font-bold text-[#1A1C30]">{item.task}</span>
                      <span className="text-[#6B5A4C]"> · {item.lane}</span>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-[#59473A] tabular-nums">
                      Start T+{item.startInHours}h · Duration {item.durationHours}h
                    </span>
                  </div>

                  {/* Gantt track */}
                  <div className="relative h-7 rounded-lg bg-[#EDE2D0] overflow-hidden">
                    {/* War Window Highlight */}
                    {warStartHours !== null && (
                      <div
                        className="absolute top-0 bottom-0 bg-[#E87A35]/20 border-x border-dashed border-[#C8553D]"
                        style={{
                          left: `${Math.min(98, (warStartHours / maxHours) * 100)}%`,
                          width: `${Math.min(100, (warSpanHours / maxHours) * 100)}%`,
                        }}
                        title="War / CWL Window"
                      />
                    )}

                    {/* Task Bar */}
                    <div
                      className={`absolute top-1 bottom-1 rounded-md px-2 flex items-center text-[11px] font-bold text-white truncate shadow-sm ${
                        item.conflict
                          ? 'bg-[#B93829]'
                          : item.lane.toLowerCase().includes('lab')
                          ? 'bg-[#5B4B9E]'
                          : 'bg-[#1A8885]'
                      }`}
                      style={{
                        left: `${Math.min(90, leftPct)}%`,
                        width: `${Math.min(100 - leftPct, widthPct)}%`,
                      }}
                    >
                      {item.task}
                    </div>
                  </div>

                  <p className="text-xs text-[#59473A] mt-1.5">
                    <strong>Reason:</strong> {item.reason}
                    {item.note ? ` · ${item.note}` : ''}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {/* Tortoise Code Checks Detail */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-2">
          {tortoiseResult.checks.map((c) => (
            <div
              key={c.id}
              className="p-2.5 rounded-xl bg-[#FAF4EA] border border-[#E5D7C3] text-xs space-y-1"
            >
              <div className="font-bold text-[#1A1C30] flex items-center gap-1.5">
                {c.severity === 'pass' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#147A74]" />
                ) : c.severity === 'fail' ? (
                  <XCircle className="w-3.5 h-3.5 text-[#B93829]" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-[#B45D09]" />
                )}
                {c.label}
              </div>
              <p className="text-[#59473A]">{c.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Village Council Debate Stream */}
      {villageMessages.length > 0 && (
        <div className="ceramic-panel rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-[#1A1C30]">
            Village Council Deliberation
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {villageMessages.map((msg) => {
              const agent = AGENTS[msg.agentId];
              return (
                <div
                  key={msg.id}
                  className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                    msg.statusAfter === 'Objects'
                      ? 'bg-[#FEE2E2]/55 border-[#E5989B]'
                      : 'bg-[#FAF4EA] border-[#E5D7C3]'
                  }`}
                >
                  <AgentAvatar
                    agentId={msg.agentId}
                    status={msg.statusAfter}
                    bristling={msg.agentId === 'porcupine' && msg.statusAfter === 'Objects'}
                    size={38}
                  />
                  <div className="space-y-1">
                    <div className="font-bold text-[#1A1C30]">
                      {agent.name} · {agent.title}
                    </div>
                    <p className="text-[#1A1C30]">{msg.text}</p>
                    {msg.citations.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        {msg.citations.map((cid) => (
                          <button
                            key={cid}
                            type="button"
                            onClick={() => onOpenCitation(cid)}
                            className="inline-flex items-center gap-1 font-mono text-[11px] text-[#1A8885] hover:underline"
                          >
                            <BookOpen className="w-3 h-3" /> {cid}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Shared Confidence Panel */}
      <ConfidencePanel
        title="Village Schedule Confidence Panel"
        claims={tortoiseResult.claims}
        onClickClaim={(c) => {
          if (c.relatedUpgradeTask) setHighlightedTask(c.relatedUpgradeTask);
        }}
        onOpenCitation={onOpenCitation}
      />
    </div>
  );
};
