import React, { useState } from 'react';
import {
  Upload,
  Radar,
  AlertTriangle,
  CheckCircle2,
  Plus,
  FileJson,
  RefreshCw,
} from 'lucide-react';
import { AgentAvatar } from '../components/AgentAvatar';
import type {
  KnowledgeEntry,
  PlayerData,
  PlayerUnitEntry,
  ScoutReport,
  VillageData,
} from '../types/warCouncil';
import { computeDataReadiness, retrieveKnowledgeForAgent, validateCitations } from '../utils/retrieval';
import { scoutBaseWithHawk } from '../utils/api';
import { warAudio } from '../utils/audio';

interface ScoutingScreenProps {
  playerData: PlayerData;
  onUpdatePlayerData: (next: PlayerData) => void;
  villageData: VillageData;
  knowledgeBase: KnowledgeEntry[];
  scoutReport: ScoutReport | null;
  onScoutComplete: (report: ScoutReport) => void;
  onOpenImportModal: () => void;
  onOpenLibrary: () => void;
  isDemoMode: boolean;
}

export const ScoutingScreen: React.FC<ScoutingScreenProps> = ({
  playerData,
  onUpdatePlayerData,
  villageData,
  knowledgeBase,
  scoutReport,
  onScoutComplete,
  onOpenImportModal,
  onOpenLibrary,
  isDemoMode,
}) => {
  const [previewUrl, setPreviewUrl] = useState<string>(scoutReport?.imageDataUrl || '');
  const [imgDims, setImgDims] = useState<{ w: number; h: number }>({
    w: scoutReport?.imageWidth || 1200,
    h: scoutReport?.imageHeight || 900,
  });
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeArmyTab, setActiveArmyTab] = useState<
    'troops' | 'spells' | 'siegeMachines' | 'heroes' | 'pets' | 'equipment'
  >('troops');
  const [customUnitName, setCustomUnitName] = useState('');

  const readiness = computeDataReadiness(
    knowledgeBase,
    playerData,
    scoutReport,
    villageData,
    isDemoMode
  );

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        setImgDims({ w: img.naturalWidth || 1200, h: img.naturalHeight || 900 });
        setPreviewUrl(dataUrl);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleRunHawkScout = async () => {
    if (!previewUrl) {
      setError('Upload an enemy base screenshot first.');
      return;
    }
    warAudio.playClick();
    setScanning(true);
    setError(null);
    try {
      const hawkEntries = retrieveKnowledgeForAgent({
        agentId: 'hawk',
        query: 'Scattershot Inferno Tower Air Defense Eagle Artillery Monolith Clan Castle',
        entries: knowledgeBase,
        townHall: playerData.townHall,
        isDemoMode,
        limit: 8,
      });

      const result = await scoutBaseWithHawk({
        imageDataUrl: previewUrl,
        townHall: playerData.townHall,
        knowledgeEntries: hawkEntries,
      });

      const { valid: validCitations } = validateCitations(
        result.citations ?? [],
        hawkEntries
      );

      const cleanedMarkers = (result.markers ?? []).map((m, idx) => ({
        id: m.id || `hawk-${idx + 1}`,
        type: m.type || 'Other Defence',
        x: Math.max(0.02, Math.min(0.98, Number(m.x) || 0.5)),
        y: Math.max(0.02, Math.min(0.98, Number(m.y) || 0.5)),
        confidence:
          m.confidence === 'Unsure' ? ('Unsure' as const) : ('Estimated' as const),
        note: m.note || '',
      }));

      warAudio.playApprove();
      onScoutComplete({
        imageDataUrl: previewUrl,
        imageWidth: imgDims.w,
        imageHeight: imgDims.h,
        markers: cleanedMarkers,
        weakSides: result.weakSides ?? [],
        unclearAreas: result.unclearAreas ?? [],
        citations: validCitations,
        confirmedByUser: false,
      });
    } catch (err) {
      warAudio.playReject();
      setError(
        err instanceof Error
          ? err.message
          : 'Hawk Scout could not analyze this screenshot. Retry or place markers manually in Confirm Scout Report.'
      );
    } finally {
      setScanning(false);
    }
  };

  const handleManualProceed = () => {
    if (!previewUrl) {
      setError('Upload a base screenshot before placing markers manually.');
      return;
    }
    warAudio.playClick();
    onScoutComplete({
      imageDataUrl: previewUrl,
      imageWidth: imgDims.w,
      imageHeight: imgDims.h,
      markers: [],
      weakSides: [],
      unclearAreas: ['Manual placement — add key defence markers in Top View'],
      citations: [],
      confirmedByUser: false,
    });
  };

  const updateUnitList = (
    listKey: 'troops' | 'spells' | 'siegeMachines' | 'pets' | 'equipment',
    itemKey: string,
    patch: Partial<PlayerUnitEntry>
  ) => {
    const nextList = playerData[listKey].map((item) =>
      item.key === itemKey ? { ...item, ...patch } : item
    );
    onUpdatePlayerData({
      ...playerData,
      [listKey]: nextList,
      lastUpdated: new Date().toISOString(),
      sourceNote: 'Manual entry',
    });
  };

  const handleAddCustomUnit = () => {
    const name = customUnitName.trim();
    if (!name) return;
    const key = name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    if (activeArmyTab === 'heroes') {
      onUpdatePlayerData({
        ...playerData,
        heroes: [
          ...playerData.heroes,
          { key, name, level: 1, unlocked: true, upgradingHoursRemaining: null },
        ],
        lastUpdated: new Date().toISOString(),
        sourceNote: 'Manual entry',
      });
    } else {
      onUpdatePlayerData({
        ...playerData,
        [activeArmyTab]: [
          ...playerData[activeArmyTab],
          { key, name, level: 1, unlocked: true },
        ],
        lastUpdated: new Date().toISOString(),
        sourceNote: 'Manual entry',
      });
    }
    setCustomUnitName('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <AgentAvatar
            agentId="hawk"
            status={scanning ? 'Thinking' : 'Speaking'}
            size={54}
          />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1A1C30]">
              Scouting & Army Readiness
            </h1>
            <p className="text-sm text-[#59473A]">
              Upload an enemy base screenshot for Hawk Scout and confirm your actual Town Hall & unit levels.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenImportModal}
            className="canyon-btn px-4 py-2 rounded-xl bg-[#1A8885] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileJson className="w-4 h-4" />
            Import Village / API Sync
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Enemy Base Screenshot Upload + Scan-Line Animation */}
        <div className="lg:col-span-6 ceramic-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#1A1C30]">
              1. Enemy Base Screenshot
            </h2>
            <label className="canyon-btn px-3.5 py-2 rounded-xl bg-[#1A1C30] text-[#F6EFE4] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              Upload Screenshot
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleImageFile}
                className="hidden"
              />
            </label>
          </div>

          <div className="relative rounded-xl overflow-hidden border-2 border-dashed border-[#CEB898] bg-[#232642] min-h-[290px] flex items-center justify-center">
            {previewUrl ? (
              <>
                <img
                  src={previewUrl}
                  alt="Uploaded enemy base"
                  className="max-h-[340px] w-full object-contain"
                />
                {scanning && (
                  <div className="absolute inset-0 pointer-events-none bg-[#1A1C30]/35">
                    <div className="animate-scan-line w-full h-12 bg-gradient-to-b from-transparent via-[#2BB3A9]/80 to-transparent border-b-2 border-[#2BB3A9]" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="px-4 py-2 rounded-xl bg-[#1A1C30]/95 text-[#2BB3A9] font-display text-sm font-bold shadow-lg flex items-center gap-2">
                        <Radar className="w-4 h-4 animate-spin" />
                        Hawk is scanning key defences...
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center p-8 space-y-2">
                <Radar className="w-10 h-10 text-[#F2B154] mx-auto opacity-80" />
                <p className="text-sm font-semibold text-[#F6EFE4]">
                  Drop or upload an enemy base screenshot (PNG, JPG, WebP)
                </p>
                <p className="text-xs text-[#C9C1B2]">
                  Hawk detects Scattershots, Inferno Towers, Air Defenses, and Clan Castle range. You confirm every marker next.
                </p>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#FEE2E2] text-[#B93829] text-xs font-semibold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div>{error}</div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleRunHawkScout}
                    className="underline font-bold flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" /> Retry Hawk Scout
                  </button>
                  <span>or</span>
                  <button
                    type="button"
                    onClick={handleManualProceed}
                    className="underline font-bold"
                  >
                    Place markers manually in Top View
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!previewUrl || scanning}
              onClick={handleRunHawkScout}
              className="canyon-btn flex-1 px-5 py-3 rounded-xl bg-[#C8553D] hover:bg-[#B24731] text-white font-display font-bold text-sm shadow-[0_3px_0_#7F2B1B] disabled:opacity-45 flex items-center justify-center gap-2"
            >
              <Radar className="w-4 h-4" />
              {scanning ? 'Hawk Scanning...' : 'Run Hawk Vision Scout'}
            </button>

            <button
              type="button"
              disabled={!previewUrl || scanning}
              onClick={handleManualProceed}
              className="canyon-btn px-4 py-3 rounded-xl bg-[#EFE3D0] hover:bg-[#E2D1B8] text-[#1A1C30] text-xs font-bold disabled:opacity-45 whitespace-nowrap"
            >
              Manual Top View
            </button>
          </div>
        </div>

        {/* Right: Actual Player Data & Town Hall Editor */}
        <div className="lg:col-span-6 ceramic-panel rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1A1C30]">
                2. Your Town Hall & Actual Levels
              </h2>
              <p className="text-xs text-[#6B5A4C]">
                Last updated:{' '}
                <span className="font-mono">
                  {playerData.lastUpdated
                    ? playerData.lastUpdated.slice(0, 16).replace('T', ' ')
                    : 'Not yet saved'}
                </span>{' '}
                · {playerData.sourceNote}
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#1A1C30] bg-[#EFE3D0] px-3 py-1.5 rounded-xl">
              Town Hall
              <input
                type="number"
                min={1}
                max={20}
                value={typeof playerData.townHall === 'number' ? playerData.townHall : ''}
                placeholder="?"
                onChange={(e) =>
                  onUpdatePlayerData({
                    ...playerData,
                    townHall: e.target.value ? Number(e.target.value) : null,
                    lastUpdated: new Date().toISOString(),
                    sourceNote: 'Manual entry',
                  })
                }
                className="w-14 px-2 py-1 rounded-lg bg-white border border-[#CEB898] font-mono text-center tabular-nums"
              />
            </label>
          </div>

          {/* Sub-tabs */}
          <div className="flex flex-wrap gap-1.5 p-1 bg-[#EFE3D0] rounded-xl">
            {(
              [
                ['troops', 'Troops'],
                ['spells', 'Spells'],
                ['heroes', 'Heroes'],
                ['siegeMachines', 'Siege'],
                ['pets', 'Pets'],
                ['equipment', 'Equipment'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setActiveArmyTab(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  activeArmyTab === k
                    ? 'bg-[#1A1C30] text-[#F6EFE4]'
                    : 'text-[#59473A] hover:bg-white/60'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Unit/Hero list */}
          <div className="max-h-[250px] overflow-y-auto space-y-1.5 pr-1">
            {activeArmyTab === 'heroes'
              ? playerData.heroes.map((h) => (
                  <div
                    key={h.key}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF4EA] border border-[#E5D7C3] text-xs"
                  >
                    <label className="flex items-center gap-2 font-semibold text-[#1A1C30]">
                      <input
                        type="checkbox"
                        checked={h.unlocked}
                        onChange={(e) =>
                          onUpdatePlayerData({
                            ...playerData,
                            heroes: playerData.heroes.map((item) =>
                              item.key === h.key
                                ? { ...item, unlocked: e.target.checked }
                                : item
                            ),
                            lastUpdated: new Date().toISOString(),
                            sourceNote: 'Manual entry',
                          })
                        }
                        className="accent-[#1A8885]"
                      />
                      {h.name}
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-[#6B5A4C]">Lvl</span>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={h.level ?? ''}
                        placeholder="—"
                        onChange={(e) =>
                          onUpdatePlayerData({
                            ...playerData,
                            heroes: playerData.heroes.map((item) =>
                              item.key === h.key
                                ? {
                                    ...item,
                                    level: e.target.value ? Number(e.target.value) : null,
                                    unlocked: Boolean(e.target.value),
                                  }
                                : item
                            ),
                            lastUpdated: new Date().toISOString(),
                            sourceNote: 'Manual entry',
                          })
                        }
                        className="w-16 px-2 py-1 rounded bg-white border border-[#CEB898] font-mono text-center tabular-nums"
                      />
                      <span className="text-[#6B5A4C]">Upg (h)</span>
                      <input
                        type="number"
                        min={0}
                        max={400}
                        value={h.upgradingHoursRemaining ?? ''}
                        placeholder="0"
                        onChange={(e) =>
                          onUpdatePlayerData({
                            ...playerData,
                            heroes: playerData.heroes.map((item) =>
                              item.key === h.key
                                ? {
                                    ...item,
                                    upgradingHoursRemaining: e.target.value
                                      ? Number(e.target.value)
                                      : null,
                                  }
                                : item
                            ),
                            lastUpdated: new Date().toISOString(),
                            sourceNote: 'Manual entry',
                          })
                        }
                        className="w-16 px-2 py-1 rounded bg-white border border-[#CEB898] font-mono text-center tabular-nums"
                      />
                    </div>
                  </div>
                ))
              : playerData[activeArmyTab].map((u) => (
                  <div
                    key={u.key}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF4EA] border border-[#E5D7C3] text-xs"
                  >
                    <label className="flex items-center gap-2 font-semibold text-[#1A1C30]">
                      <input
                        type="checkbox"
                        checked={u.unlocked}
                        onChange={(e) =>
                          updateUnitList(activeArmyTab, u.key, {
                            unlocked: e.target.checked,
                          })
                        }
                        className="accent-[#1A8885]"
                      />
                      {u.name}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[#6B5A4C]">Level</span>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={u.level ?? ''}
                        placeholder="—"
                        onChange={(e) =>
                          updateUnitList(activeArmyTab, u.key, {
                            level: e.target.value ? Number(e.target.value) : null,
                            unlocked: Boolean(e.target.value),
                          })
                        }
                        className="w-16 px-2 py-1 rounded bg-white border border-[#CEB898] font-mono text-center tabular-nums"
                      />
                    </div>
                  </div>
                ))}
          </div>

          {/* Add custom unit */}
          <div className="flex gap-2">
            <input
              type="text"
              value={customUnitName}
              onChange={(e) => setCustomUnitName(e.target.value)}
              placeholder={`Add ${activeArmyTab} name...`}
              className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-[#CEB898] text-xs"
            />
            <button
              type="button"
              onClick={handleAddCustomUnit}
              className="px-3 py-1.5 rounded-xl bg-[#EFE3D0] hover:bg-[#DFCEB5] text-xs font-bold text-[#1A1C30] flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </div>
      </div>

      {/* Data Readiness Checklist */}
      <div className="ceramic-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5D7C3]">
          <div>
            <h2 className="font-display text-base font-bold text-[#1A1C30]">
              Data Readiness Checklist
            </h2>
            <p className="text-xs text-[#59473A]">
              Tortoise can only mark claims Verified when required War Library entries are Confirmed and Player Data is filled.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenLibrary}
            className="text-xs font-bold text-[#1A8885] hover:underline"
          >
            Open War Library
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-3">
          {readiness.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-xl bg-[#FAF4EA] border border-[#E5D7C3] flex items-start gap-2.5 text-xs"
            >
              {item.ready ? (
                <CheckCircle2 className="w-4 h-4 text-[#147A74] shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#B45D09] shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5">
                <div className="font-bold text-[#1A1C30]">{item.label}</div>
                <div className="text-[#59473A]">{item.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
