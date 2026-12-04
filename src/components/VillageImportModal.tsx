import React, { useState } from 'react';
import { Upload, AlertTriangle, CheckCircle2, X, RefreshCw, Wrench } from 'lucide-react';
import type { PlayerData, VillageCodeMap, VillageData } from '../types/warCouncil';
import {
  applyVillagePreview,
  inspectVillageExportJson,
  type VillageImportPreview,
} from '../utils/villageImport';
import { syncOfficialPlayerApi } from '../utils/api';
import { warAudio } from '../utils/audio';

interface VillageImportModalProps {
  open: boolean;
  onClose: () => void;
  playerData: PlayerData;
  villageData: VillageData;
  codeMap: VillageCodeMap;
  onSaveCodeMap: (map: VillageCodeMap) => void;
  onApply: (nextPlayer: PlayerData, nextVillage: VillageData) => void;
}

export const VillageImportModal: React.FC<VillageImportModalProps> = ({
  open,
  onClose,
  playerData,
  villageData,
  codeMap,
  onSaveCodeMap,
  onApply,
}) => {
  const [tab, setTab] = useState<'json' | 'codemap' | 'api'>('json');
  const [rawText, setRawText] = useState('');
  const [preview, setPreview] = useState<VillageImportPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [codeMapText, setCodeMapText] = useState(() => JSON.stringify(codeMap, null, 2));
  const [codeMapStatus, setCodeMapStatus] = useState<string | null>(null);

  // Official API sync state
  const [playerTag, setPlayerTag] = useState(playerData.playerTag || '');
  const [apiLoading, setApiLoading] = useState(false);
  const [apiMessage, setApiMessage] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  if (!open) return null;

  const handleInspect = (textToInspect: string) => {
    setError(null);
    const result = inspectVillageExportJson(textToInspect, codeMap);
    if (result.error) {
      setError(result.error);
      setPreview(null);
    } else {
      setPreview(result.preview);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      setRawText(content);
      handleInspect(content);
    };
    reader.readAsText(file);
  };

  const handleSaveCodeMap = () => {
    try {
      const parsed = JSON.parse(codeMapText) as VillageCodeMap;
      if (!parsed.troops || !parsed.spells || !parsed.heroes) {
        setCodeMapStatus('Mapping JSON must keep troops, spells, and heroes sections.');
        return;
      }
      onSaveCodeMap(parsed);
      setCodeMapStatus('Saved mapping file. Re-inspecting JSON if present.');
      if (rawText.trim()) {
        const res = inspectVillageExportJson(rawText, parsed);
        setPreview(res.preview);
        setError(res.error);
      }
    } catch (err) {
      setCodeMapStatus(
        `Invalid mapping JSON: ${err instanceof Error ? err.message : 'parse error'}`
      );
    }
  };

  const handleApplyPreview = () => {
    if (!preview) return;
    warAudio.playApprove();
    const { player, village } = applyVillagePreview(preview, playerData, villageData);
    onApply(player, village);
    onClose();
  };

  const handleOfficialApiSync = async () => {
    setApiError(null);
    setApiMessage(null);
    if (!playerTag.trim()) {
      setApiError('Enter your player tag (e.g. #2PP).');
      return;
    }
    setApiLoading(true);
    try {
      const synced = await syncOfficialPlayerApi(playerTag);
      const nextPlayer: PlayerData = {
        ...playerData,
        playerTag: synced.playerTag,
        playerName: synced.playerName,
        townHall: synced.townHall ?? playerData.townHall,
        lastUpdated: new Date().toISOString(),
        sourceNote: synced.note,
        troops: synced.troops.length > 0 ? synced.troops : playerData.troops,
        spells: synced.spells.length > 0 ? synced.spells : playerData.spells,
        heroes: synced.heroes.length > 0 ? synced.heroes : playerData.heroes,
        equipment: synced.equipment.length > 0 ? synced.equipment : playerData.equipment,
      };
      onApply(nextPlayer, villageData);
      setApiMessage(
        `Synced ${synced.playerName || synced.playerTag} (TH ${synced.townHall ?? '?'}). ${synced.note}`
      );
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Official API sync failed.');
    } finally {
      setApiLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1A1C30]/65 flex items-center justify-center p-4">
      <div className="ceramic-panel rounded-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#EFE3D0] border-b-2 border-[#D9C7AE] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#1A1C30]">
              Import Village & Player Sync
            </h2>
            <p className="text-xs text-[#59473A]">
              Inspect pasted/uploaded village JSON, customize code mappings, or sync via official API. Missing values are never invented.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[#D9C7AE]/50 text-[#1A1C30]"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 flex gap-2 border-b border-[#E5D7C3] bg-[#FFFBF4]">
          {(
            [
              ['json', 'Village Export JSON'],
              ['codemap', 'Editable Code Map'],
              ['api', 'Optional Player API Sync'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
                tab === id
                  ? 'border-[#C8553D] text-[#C8553D]'
                  : 'border-transparent text-[#6B5A4C] hover:text-[#1A1C30]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {tab === 'json' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="canyon-btn inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1A8885] text-white text-xs font-bold cursor-pointer hover:bg-[#14706D]">
                  <Upload className="w-4 h-4" />
                  Upload JSON File
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => handleInspect(rawText)}
                  className="canyon-btn px-3.5 py-2 rounded-xl bg-[#1A1C30] text-[#F6EFE4] text-xs font-bold"
                >
                  Inspect Pasted JSON
                </button>
              </div>

              <textarea
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                rows={6}
                placeholder='Paste your Village Export JSON here (e.g. {"tag":"#...","timestamp":...,"units":[{"data":4000008,"lvl":7}],"spells":[...],"heroes":[...],"buildings":[...]})'
                className="w-full p-3 rounded-xl bg-white border border-[#CEB898] font-mono text-xs text-[#1A1C30] focus:outline-none focus:border-[#1A8885]"
              />

              {error && (
                <div className="p-3 rounded-xl bg-[#FEE2E2] text-[#B93829] text-xs font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  {error}
                </div>
              )}

              {preview && (
                <div className="space-y-3 pt-2 border-t border-[#E5D7C3]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-sm text-[#1A1C30]">
                      Inspection Preview (Keys: {preview.rawKeys.join(', ')})
                    </h3>
                    <div className="flex items-center gap-2 text-xs">
                      <label className="font-semibold text-[#59473A]">
                        Town Hall:
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={preview.townHall ?? ''}
                          onChange={(e) =>
                            setPreview({
                              ...preview,
                              townHall: e.target.value ? Number(e.target.value) : null,
                            })
                          }
                          placeholder="?"
                          className="ml-1.5 w-16 px-2 py-0.5 rounded bg-white border border-[#CEB898] font-mono"
                        />
                      </label>
                    </div>
                  </div>

                  {preview.warnings.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-[#FEF3C7] text-[#92400E] text-xs space-y-1">
                      {preview.warnings.map((w, i) => (
                        <div key={i}>{w}</div>
                      ))}
                    </div>
                  )}

                  {preview.missingFields.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-[#FEE2E2] text-[#B93829] text-xs">
                      <strong>Missing fields (not guessed):</strong>{' '}
                      {preview.missingFields.join(', ')}
                    </div>
                  )}

                  {preview.unknownCodes.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-[#FEE2E2] text-[#B93829] text-xs space-y-1">
                      <strong>
                        Unknown numeric codes ({preview.unknownCodes.length}) — add them in Editable Code Map:
                      </strong>
                      {preview.unknownCodes.slice(0, 6).map((u, i) => (
                        <div key={i} className="font-mono">
                          [{u.category}] code {u.code}: {u.rawItem}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-xl bg-[#FAF4EA] border border-[#E5D7C3]">
                      <div className="font-bold text-[#1A1C30]">
                        Builders ({preview.builders.length})
                      </div>
                      <div className="text-[#59473A] mt-1 space-y-0.5">
                        {preview.builders.length === 0
                          ? 'None detected'
                          : preview.builders.map((b) => (
                              <div key={b.id} className="tabular-nums">
                                #{b.id}: {b.task} ({b.freeInHours}h)
                              </div>
                            ))}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#FAF4EA] border border-[#E5D7C3]">
                      <div className="font-bold text-[#1A1C30]">Laboratory</div>
                      <div className="text-[#59473A] mt-1">
                        Status: {preview.laboratory.status}
                        {preview.laboratory.currentResearch
                          ? ` (${preview.laboratory.currentResearch}, ${preview.laboratory.freeInHours}h)`
                          : ''}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#FAF4EA] border border-[#E5D7C3]">
                      <div className="font-bold text-[#1A1C30]">
                        Heroes ({preview.heroes.length})
                      </div>
                      <div className="text-[#59473A] mt-1">
                        {preview.heroes
                          .map((h) => `${h.name} L${h.level ?? '?'}`)
                          .join(', ') || 'None'}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#FAF4EA] border border-[#E5D7C3]">
                      <div className="font-bold text-[#1A1C30]">
                        Troops ({preview.troops.length})
                      </div>
                      <div className="text-[#59473A] mt-1 line-clamp-3">
                        {preview.troops
                          .map((t) => `${t.name} L${t.level ?? '?'}`)
                          .join(', ') || 'None'}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#FAF4EA] border border-[#E5D7C3]">
                      <div className="font-bold text-[#1A1C30]">
                        Spells ({preview.spells.length})
                      </div>
                      <div className="text-[#59473A] mt-1 line-clamp-3">
                        {preview.spells
                          .map((s) => `${s.name} L${s.level ?? '?'}`)
                          .join(', ') || 'None'}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#FAF4EA] border border-[#E5D7C3]">
                      <div className="font-bold text-[#1A1C30]">
                        Equipment ({preview.equipment.length})
                      </div>
                      <div className="text-[#59473A] mt-1 line-clamp-3">
                        {preview.equipment
                          .map((eq) => `${eq.name} L${eq.level ?? '?'}`)
                          .join(', ') || 'None'}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'codemap' && (
            <div className="space-y-3">
              <p className="text-xs text-[#59473A]">
                Edit numeric ID mappings used when village exports encode units, spells, heroes, or buildings as numbers.
              </p>
              <textarea
                value={codeMapText}
                onChange={(e) => setCodeMapText(e.target.value)}
                rows={12}
                className="w-full p-3 rounded-xl bg-white border border-[#CEB898] font-mono text-xs text-[#1A1C30]"
              />
              <div className="flex items-center justify-between gap-2">
                {codeMapStatus && (
                  <span className="text-xs font-semibold text-[#1A8885]">
                    {codeMapStatus}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleSaveCodeMap}
                  className="canyon-btn px-4 py-2 rounded-xl bg-[#1A8885] text-white text-xs font-bold flex items-center gap-1.5 ml-auto"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Save Code Map
                </button>
              </div>
            </div>
          )}

          {tab === 'api' && (
            <div className="space-y-3">
              <p className="text-xs text-[#59473A] leading-relaxed">
                Optional server-side adapter for the official Clash of Clans API. Fetches Town Hall, troop, spell, hero, and equipment levels by player tag using a server-only <code className="font-mono">COC_API_KEY</code>. Does not provide builder timers or resources.
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={playerTag}
                  onChange={(e) => setPlayerTag(e.target.value)}
                  placeholder="#2PP"
                  className="px-3 py-2 rounded-xl bg-white border border-[#CEB898] text-sm font-mono text-[#1A1C30] w-56"
                />
                <button
                  type="button"
                  disabled={apiLoading}
                  onClick={handleOfficialApiSync}
                  className="canyon-btn px-4 py-2 rounded-xl bg-[#C8553D] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${apiLoading ? 'animate-spin' : ''}`} />
                  {apiLoading ? 'Syncing...' : 'Sync Player Levels'}
                </button>
              </div>

              {apiError && (
                <div className="p-3 rounded-xl bg-[#FEF3C7] text-[#92400E] text-xs font-semibold">
                  {apiError}
                </div>
              )}
              {apiMessage && (
                <div className="p-3 rounded-xl bg-[#E6F7F5] text-[#147A74] text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {apiMessage}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#EFE3D0] border-t border-[#D9C7AE] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-[#59473A] hover:bg-[#D9C7AE]/50"
          >
            Cancel
          </button>
          {tab === 'json' && (
            <button
              type="button"
              disabled={!preview}
              onClick={handleApplyPreview}
              className="canyon-btn px-4 py-2 rounded-xl bg-[#C8553D] text-white text-xs font-bold disabled:opacity-40"
            >
              Apply Reviewed Village Data
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
