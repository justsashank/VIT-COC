import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Download,
  Upload,
  Camera,
  Trash2,
  Edit3,
  X,
} from 'lucide-react';
import { KNOWLEDGE_CATEGORIES } from '../data/starterKnowledge';
import type {
  KnowledgeCategory,
  KnowledgeEntry,
  PlayerData,
  ScoutReport,
  VillageData,
} from '../types/warCouncil';
import { auditKnowledgeBase, computeDataReadiness } from '../utils/retrieval';
import { downloadJsonFile } from '../utils/storage';
import { importLibraryScreenshot } from '../utils/api';
import { warAudio } from '../utils/audio';

interface WarLibraryScreenProps {
  entries: KnowledgeEntry[];
  onChangeEntries: (next: KnowledgeEntry[]) => void;
  highlightedEntryId: string | null;
  onClearHighlight: () => void;
  playerData: PlayerData;
  scoutReport: ScoutReport | null;
  villageData: VillageData;
  isDemoMode: boolean;
}

const EMPTY_FORM: KnowledgeEntry = {
  id: '',
  category: 'defences',
  name: '',
  aliases: [],
  tags: [],
  facts: { level: null, range: null },
  appliesTo: '',
  source: 'In-game info screen',
  gameVersion: '',
  lastChecked: '',
  status: 'Unconfirmed',
};

export const WarLibraryScreen: React.FC<WarLibraryScreenProps> = ({
  entries,
  onChangeEntries,
  highlightedEntryId,
  onClearHighlight,
  playerData,
  scoutReport,
  villageData,
  isDemoMode,
}) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<KnowledgeCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Confirmed' | 'Unconfirmed'>('all');
  const [editingEntry, setEditingEntry] = useState<KnowledgeEntry | null>(null);
  const [factsJson, setFactsJson] = useState('{}');
  const [formError, setFormError] = useState<string | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [extractingShot, setExtractingShot] = useState(false);

  const visiblePool = useMemo(
    () => entries.filter((e) => (isDemoMode ? Boolean(e.demoOnly) : !e.demoOnly)),
    [entries, isDemoMode]
  );

  const warnings = useMemo(() => auditKnowledgeBase(visiblePool), [visiblePool]);
  const readiness = useMemo(
    () =>
      computeDataReadiness(entries, playerData, scoutReport, villageData, isDemoMode),
    [entries, playerData, scoutReport, villageData, isDemoMode]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visiblePool.filter((e) => {
      if (catFilter !== 'all' && e.category !== catFilter) return false;
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        e.aliases.some((a) => a.toLowerCase().includes(q)) ||
        e.tags.some((t) => t.toLowerCase().includes(q)) ||
        e.appliesTo.toLowerCase().includes(q)
      );
    });
  }, [visiblePool, search, catFilter, statusFilter]);

  const openEditor = (entry?: KnowledgeEntry) => {
    const target = entry ? { ...entry } : { ...EMPTY_FORM, id: `custom-${Date.now().toString().slice(-5)}` };
    setEditingEntry(target);
    setFactsJson(JSON.stringify(target.facts, null, 2));
    setFormError(null);
  };

  const handleSaveEntry = () => {
    if (!editingEntry) return;
    if (!editingEntry.name.trim() || !editingEntry.id.trim()) {
      setFormError('Entry ID and Name are required.');
      return;
    }
    try {
      const parsedFacts = JSON.parse(factsJson);
      if (!parsedFacts || typeof parsedFacts !== 'object' || Array.isArray(parsedFacts)) {
        setFormError('Facts must be a JSON object of named fields.');
        return;
      }
      const nextEntry: KnowledgeEntry = {
        ...editingEntry,
        facts: parsedFacts,
        demoOnly: false,
      };
      const exists = entries.some((e) => e.id === nextEntry.id);
      const nextList = exists
        ? entries.map((e) => (e.id === nextEntry.id ? nextEntry : e))
        : [nextEntry, ...entries];
      onChangeEntries(nextList);
      setEditingEntry(null);
      warAudio.playApprove();
    } catch (err) {
      setFormError(
        `Invalid facts JSON: ${err instanceof Error ? err.message : 'parse error'}`
      );
    }
  };

  const handleConfirmEntry = (id: string) => {
    warAudio.playApprove();
    const today = new Date().toISOString().slice(0, 10);
    onChangeEntries(
      entries.map((e) =>
        e.id === id ? { ...e, status: 'Confirmed', lastChecked: today } : e
      )
    );
  };

  const handleDeleteEntry = (id: string) => {
    warAudio.playClick();
    onChangeEntries(entries.filter((e) => e.id !== id));
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const incoming: KnowledgeEntry[] = Array.isArray(parsed) ? parsed : [parsed];
        const sanitized = incoming
          .filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string')
          .map((item) => ({
            ...item,
            aliases: Array.isArray(item.aliases) ? item.aliases : [],
            tags: Array.isArray(item.tags) ? item.tags : [],
            facts: item.facts && typeof item.facts === 'object' ? item.facts : {},
            status: item.status === 'Confirmed' ? ('Confirmed' as const) : ('Unconfirmed' as const),
            demoOnly: false,
          }));
        if (sanitized.length === 0) {
          setImportMsg('No valid knowledge entries found in JSON.');
          return;
        }
        const map = new Map(entries.map((item) => [item.id, item]));
        for (const item of sanitized) {
          map.set(item.id, item);
        }
        onChangeEntries(Array.from(map.values()));
        setImportMsg(`Imported ${sanitized.length} entries into War Library.`);
        warAudio.playApprove();
      } catch (err) {
        setImportMsg(
          `Import error: ${err instanceof Error ? err.message : 'Invalid JSON'}`
        );
      }
    };
    reader.readAsText(file);
  };

  const handleScreenshotImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtractingShot(true);
    setImportMsg(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await importLibraryScreenshot(String(reader.result || ''));
        openEditor(res.entry);
        setImportMsg(
          'Extracted clearly visible fields as Unconfirmed. Review every field before saving or confirming.'
        );
      } catch (err) {
        setImportMsg(
          `Screenshot import failed: ${err instanceof Error ? err.message : 'error'}`
        );
      } finally {
        setExtractingShot(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1A1C30]">
            War Library {isDemoMode ? '(Fictional Demo Entries)' : '(Game Knowledge Base)'}
          </h1>
          <p className="text-sm text-[#59473A]">
            Source priority: 1. In-game info screens → 2. Official release notes → 3. Fan wiki (labelled). Tortoise verifies only against Confirmed entries.
          </p>
        </div>

        {!isDemoMode && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openEditor()}
              className="canyon-btn px-3.5 py-2 rounded-xl bg-[#C8553D] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Add Entry
            </button>

            <label className="canyon-btn px-3.5 py-2 rounded-xl bg-[#1A8885] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
              <Camera className="w-4 h-4" />
              {extractingShot ? 'Reading Screen...' : 'Import Info Screenshot'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleScreenshotImport}
                className="hidden"
              />
            </label>

            <label className="px-3 py-2 rounded-xl bg-[#EFE3D0] hover:bg-[#DFCEB5] text-[#1A1C30] text-xs font-bold flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Import JSON
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportJsonFile}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() =>
                downloadJsonFile(
                  'war-council-library.json',
                  entries.filter((e) => !e.demoOnly)
                )
              }
              className="px-3 py-2 rounded-xl bg-[#EFE3D0] hover:bg-[#DFCEB5] text-[#1A1C30] text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
          </div>
        )}
      </div>

      {importMsg && (
        <div className="p-3 rounded-xl bg-[#E6F7F5] border border-[#99E2DB] text-[#147A74] text-xs font-semibold flex items-center justify-between">
          <span>{importMsg}</span>
          <button type="button" onClick={() => setImportMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {highlightedEntryId && (
        <div className="p-3 rounded-xl bg-[#FEF3C7] border border-[#F2B154] text-[#92400E] text-xs font-semibold flex items-center justify-between">
          <span>Opened cited entry: {highlightedEntryId}</span>
          <button
            type="button"
            onClick={onClearHighlight}
            className="underline font-bold"
          >
            Clear highlight
          </button>
        </div>
      )}

      {/* Search, Category Filter & Status Filter */}
      <div className="ceramic-panel rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#857363] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, alias, tag, ID, or Town Hall..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#CEB898] text-xs text-[#1A1C30]"
            />
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as KnowledgeCategory | 'all')}
            className="px-3 py-2 rounded-xl bg-white border border-[#CEB898] text-xs font-semibold text-[#1A1C30]"
          >
            <option value="all">All Categories ({visiblePool.length})</option>
            {KNOWLEDGE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl bg-[#EFE3D0] p-0.5 text-xs">
            {(['all', 'Confirmed', 'Unconfirmed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg font-bold ${
                  statusFilter === st
                    ? 'bg-[#1A1C30] text-[#F6EFE4]'
                    : 'text-[#59473A]'
                }`}
              >
                {st === 'all' ? 'All' : st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Audit Warnings & Data Readiness Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="ceramic-panel rounded-2xl p-4 space-y-2">
          <div className="font-display font-bold text-sm text-[#1A1C30] flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-[#B45D09]" />
            Library Integrity Warnings ({warnings.length})
          </div>
          {warnings.length === 0 ? (
            <p className="text-xs text-[#147A74] font-semibold">
              No duplicate, conflict, missing-value, or stale-date warnings.
            </p>
          ) : (
            <div className="max-h-[120px] overflow-y-auto space-y-1 text-xs text-[#59473A]">
              {warnings.slice(0, 12).map((w) => (
                <div key={w.id}>
                  <span className="font-bold text-[#92400E]">[{w.type}]</span>{' '}
                  {w.entryName}: {w.message}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="ceramic-panel rounded-2xl p-4 space-y-2">
          <div className="font-display font-bold text-sm text-[#1A1C30]">
            Data Readiness Checklist
          </div>
          <div className="max-h-[120px] overflow-y-auto space-y-1 text-xs">
            {readiness.map((r) => (
              <div key={r.id} className="flex items-center gap-2">
                {r.ready ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#147A74] shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-[#B45D09] shrink-0" />
                )}
                <span className="font-semibold text-[#1A1C30]">{r.label}:</span>
                <span className="text-[#59473A] truncate">{r.detail}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Entries Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((entry) => {
          const isHighlighted = entry.id === highlightedEntryId;
          const hasMissing = Object.values(entry.facts).some(
            (v) => v === null || v === ''
          );
          return (
            <article
              key={entry.id}
              className={`ceramic-panel rounded-2xl p-4 flex flex-col justify-between space-y-3 transition-all ${
                isHighlighted ? 'ring-4 ring-[#E87A35] bg-[#FEF3C7]/35' : ''
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#1A1C30]">
                      {entry.name}
                    </h3>
                    <div className="text-[11px] text-[#6B5A4C]">
                      <span>{entry.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono">{entry.id}</span>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold shrink-0 ${
                      entry.status === 'Confirmed'
                        ? 'text-[#147A74]'
                        : 'text-[#B45D09]'
                    }`}
                  >
                    {entry.status === 'Confirmed' ? 'Confirmed' : 'Unconfirmed'}
                  </span>
                </div>

                {/* Facts Key/Value Grid */}
                <div className="p-2.5 rounded-xl bg-[#FAF4EA] border border-[#E5D7C3] space-y-1 text-xs">
                  {Object.entries(entry.facts).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2">
                      <span className="text-[#6B5A4C] font-medium">{k}</span>
                      <span
                        className={`font-mono font-semibold text-right ${
                          v === null || v === '' ? 'text-[#B93829]' : 'text-[#1A1C30]'
                        }`}
                      >
                        {v === null || v === '' ? 'missing (null)' : String(v)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="text-[11px] text-[#59473A] space-y-0.5">
                  <div>
                    <strong>Applies to:</strong> {entry.appliesTo || 'Not specified'}
                  </div>
                  <div>
                    <strong>Source:</strong> {entry.source || 'Unrecorded'}
                    {entry.lastChecked ? ` · Checked ${entry.lastChecked}` : ' · Never checked'}
                  </div>
                  {hasMissing && (
                    <div className="text-[#B93829] font-semibold">
                      Contains empty/null values — verify in-game before confirming.
                    </div>
                  )}
                </div>
              </div>

              {!isDemoMode && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5D7C3]">
                  {entry.status !== 'Confirmed' ? (
                    <button
                      type="button"
                      onClick={() => handleConfirmEntry(entry.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#1A8885] hover:bg-[#14706D] text-white text-xs font-bold flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Confirm Entry
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-[#147A74]">
                      Verified Source
                    </span>
                  )}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditor(entry)}
                      className="p-1.5 rounded-lg bg-[#EFE3D0] hover:bg-[#DFCEB5] text-[#1A1C30]"
                      title="Edit entry"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteEntry(entry.id)}
                      className="p-1.5 rounded-lg bg-[#FEE2E2] hover:bg-[#FECACA] text-[#B93829]"
                      title="Delete entry"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Add / Edit Entry Modal */}
      {editingEntry && (
        <div className="fixed inset-0 z-50 bg-[#1A1C30]/65 flex items-center justify-center p-4">
          <div className="ceramic-panel rounded-2xl w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-[#EFE3D0] border-b border-[#D9C7AE] flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-[#1A1C30]">
                Edit War Library Entry
              </h2>
              <button type="button" onClick={() => setEditingEntry(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 font-semibold">
                  ID
                  <input
                    type="text"
                    value={editingEntry.id}
                    onChange={(e) =>
                      setEditingEntry({ ...editingEntry, id: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#CEB898] font-mono"
                  />
                </label>
                <label className="space-y-1 font-semibold">
                  Category
                  <select
                    value={editingEntry.category}
                    onChange={(e) =>
                      setEditingEntry({
                        ...editingEntry,
                        category: e.target.value as KnowledgeCategory,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#CEB898]"
                  >
                    {KNOWLEDGE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 font-semibold">
                  Name
                  <input
                    type="text"
                    value={editingEntry.name}
                    onChange={(e) =>
                      setEditingEntry({ ...editingEntry, name: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#CEB898]"
                  />
                </label>
                <label className="space-y-1 font-semibold">
                  Applies To (TH / Level)
                  <input
                    type="text"
                    value={editingEntry.appliesTo}
                    onChange={(e) =>
                      setEditingEntry({ ...editingEntry, appliesTo: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#CEB898]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 font-semibold">
                  Source Note / Link
                  <input
                    type="text"
                    value={editingEntry.source}
                    onChange={(e) =>
                      setEditingEntry({ ...editingEntry, source: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#CEB898]"
                  />
                </label>
                <label className="space-y-1 font-semibold">
                  Status
                  <select
                    value={editingEntry.status}
                    onChange={(e) =>
                      setEditingEntry({
                        ...editingEntry,
                        status: e.target.value as 'Confirmed' | 'Unconfirmed',
                        lastChecked:
                          e.target.value === 'Confirmed'
                            ? new Date().toISOString().slice(0, 10)
                            : editingEntry.lastChecked,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#CEB898]"
                  >
                    <option value="Unconfirmed">Unconfirmed</option>
                    <option value="Confirmed">Confirmed</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1 font-semibold">
                Facts (JSON object — use null for unknown values, never guess)
                <textarea
                  rows={6}
                  value={factsJson}
                  onChange={(e) => setFactsJson(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-white border border-[#CEB898] font-mono"
                />
              </label>

              {formError && (
                <div className="p-2.5 rounded-lg bg-[#FEE2E2] text-[#B93829] font-semibold">
                  {formError}
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-[#EFE3D0] border-t border-[#D9C7AE] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#59473A]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEntry}
                className="canyon-btn px-4 py-2 rounded-xl bg-[#1A8885] text-white text-xs font-bold"
              >
                Save Entry
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
