import { AGENTS } from '../data/agents';
import type {
  AgentId,
  KnowledgeEntry,
  PlayerData,
  ScoutReport,
  VillageData,
} from '../types/warCouncil';

export interface RetrievalOptions {
  agentId: AgentId;
  query: string;
  entries: KnowledgeEntry[];
  townHall?: number | 'demo' | null;
  unitLevels?: Array<{ name: string; level: number | null }>;
  isDemoMode: boolean;
  limit?: number;
  semanticScores?: Record<string, number>;
}

/**
 * Strictly isolates demoOnly entries from real analysis and enforces per-agent
 * category permissions (plus Tortoise's Confirmed-only requirement).
 */
export function getAccessibleEntries(
  agentId: AgentId,
  entries: KnowledgeEntry[],
  isDemoMode: boolean
): KnowledgeEntry[] {
  const allowed = new Set(AGENTS[agentId].allowedCategories);
  return entries.filter((entry) => {
    if (isDemoMode) {
      if (!entry.demoOnly) return false;
    } else {
      if (entry.demoOnly) return false;
    }
    if (!allowed.has(entry.category)) return false;
    if (agentId === 'tortoise' && entry.status !== 'Confirmed') return false;
    return true;
  });
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

/**
 * Lightweight RAG retrieval combining keyword/alias/tag/category/TH/level matching
 * with optional Gemini semantic embedding scores. Returns top ~8 entries.
 */
export function retrieveKnowledgeForAgent(
  options: RetrievalOptions
): KnowledgeEntry[] {
  const {
    agentId,
    query,
    entries,
    townHall,
    unitLevels = [],
    isDemoMode,
    limit = 8,
    semanticScores,
  } = options;

  const pool = getAccessibleEntries(agentId, entries, isDemoMode);
  if (pool.length === 0) return [];

  const qTokens = tokenize(query);
  const unitNames = new Set(unitLevels.map((u) => u.name.toLowerCase()));
  const thToken = townHall ? `th${townHall}`.toLowerCase() : '';
  const thPlain = townHall ? String(townHall).toLowerCase() : '';

  const scored = pool.map((entry) => {
    let score = 0;
    const nameLower = entry.name.toLowerCase();
    const aliasesLower = entry.aliases.map((a) => a.toLowerCase());
    const tagsLower = entry.tags.map((t) => t.toLowerCase());
    const appliesLower = entry.appliesTo.toLowerCase();
    const factsStr = JSON.stringify(entry.facts).toLowerCase();

    if (query.toLowerCase().includes(nameLower)) score += 12;
    for (const a of aliasesLower) {
      if (a && query.toLowerCase().includes(a)) score += 9;
    }

    for (const tok of qTokens) {
      if (nameLower.includes(tok)) score += 5;
      if (aliasesLower.some((a) => a.includes(tok))) score += 4;
      if (tagsLower.some((t) => t.includes(tok))) score += 3.5;
      if (entry.category.toLowerCase().includes(tok)) score += 2.5;
      if (appliesLower.includes(tok)) score += 2;
      if (factsStr.includes(tok)) score += 1.5;
    }

    // Boost entries matching player's unlocked/used units & Town Hall
    if (unitNames.has(nameLower)) score += 6;
    if (thToken && (appliesLower.includes(thToken) || appliesLower.includes(`town hall ${thPlain}`))) {
      score += 4;
    }

    // Prefer Confirmed entries over Unconfirmed when otherwise equal
    if (entry.status === 'Confirmed') score += 2;

    // Optional semantic boost from Gemini embeddings
    if (semanticScores && typeof semanticScores[entry.id] === 'number') {
      score += semanticScores[entry.id] * 14;
    }

    return { entry, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.entry);
}

/**
 * Validates citations returned by any AI agent against real existing entries.
 * Rejects hallucinated or non-existent IDs.
 */
export function validateCitations(
  returnedIds: string[],
  validEntries: KnowledgeEntry[]
): { valid: string[]; rejected: string[] } {
  const validSet = new Set(validEntries.map((e) => e.id));
  const valid: string[] = [];
  const rejected: string[] = [];
  for (const id of returnedIds) {
    if (validSet.has(id)) {
      if (!valid.includes(id)) valid.push(id);
    } else if (id && !rejected.includes(id)) {
      rejected.push(id);
    }
  }
  return { valid, rejected };
}

export interface LibraryAuditWarning {
  id: string;
  type: 'duplicate' | 'conflict' | 'missing_values' | 'stale_date' | 'unconfirmed';
  entryId: string;
  entryName: string;
  message: string;
}

/**
 * Audits the War Library for duplicates, conflicting facts, missing (null) values,
 * and old "lastChecked" dates (> 90 days).
 */
export function auditKnowledgeBase(entries: KnowledgeEntry[]): LibraryAuditWarning[] {
  const warnings: LibraryAuditWarning[] = [];
  const realEntries = entries.filter((e) => !e.demoOnly);

  // 1. Duplicate name + category + appliesTo
  const seenKey = new Map<string, KnowledgeEntry[]>();
  for (const entry of realEntries) {
    const key = `${entry.category}::${entry.name.trim().toLowerCase()}::${entry.appliesTo.trim().toLowerCase()}`;
    const list = seenKey.get(key) ?? [];
    list.push(entry);
    seenKey.set(key, list);
  }
  for (const [, list] of seenKey.entries()) {
    if (list.length > 1) {
      const firstFacts = JSON.stringify(list[0].facts);
      const hasConflict = list.some((e) => JSON.stringify(e.facts) !== firstFacts);
      for (const e of list) {
        warnings.push({
          id: `dup-${e.id}`,
          type: hasConflict ? 'conflict' : 'duplicate',
          entryId: e.id,
          entryName: e.name,
          message: hasConflict
            ? `Conflicting facts with another "${e.name}" entry (${e.appliesTo}).`
            : `Duplicate entry detected for "${e.name}" (${e.appliesTo}).`,
        });
      }
    }
  }

  // 2. Missing values & stale dates
  const nowMs = Date.now();
  const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;

  for (const entry of realEntries) {
    const missingKeys = Object.entries(entry.facts)
      .filter(([, val]) => val === null || val === '' || val === undefined)
      .map(([k]) => k);
    if (missingKeys.length > 0) {
      warnings.push({
        id: `missing-${entry.id}`,
        type: 'missing_values',
        entryId: entry.id,
        entryName: entry.name,
        message: `Missing values for: ${missingKeys.join(', ')}.`,
      });
    }

    if (!entry.lastChecked) {
      warnings.push({
        id: `nocheck-${entry.id}`,
        type: 'stale_date',
        entryId: entry.id,
        entryName: entry.name,
        message: 'No "last checked" date recorded.',
      });
    } else {
      const parsed = Date.parse(entry.lastChecked);
      if (!Number.isNaN(parsed) && nowMs - parsed > ninetyDaysMs) {
        warnings.push({
          id: `stale-${entry.id}`,
          type: 'stale_date',
          entryId: entry.id,
          entryName: entry.name,
          message: `Last checked on ${entry.lastChecked} (> 90 days ago). Re-verify against in-game screens.`,
        });
      }
    }
  }

  return warnings;
}

export interface DataReadinessItem {
  id: string;
  label: string;
  ready: boolean;
  detail: string;
  actionHint: string;
}

/**
 * Computes a Data Readiness checklist showing what real facts are still needed
 * for the current army, scouted base, and village.
 */
export function computeDataReadiness(
  entries: KnowledgeEntry[],
  player: PlayerData,
  scout: ScoutReport | null,
  village: VillageData,
  isDemoMode: boolean
): DataReadinessItem[] {
  const activeEntries = entries.filter((e) => (isDemoMode ? Boolean(e.demoOnly) : !e.demoOnly));
  const confirmed = activeEntries.filter((e) => e.status === 'Confirmed');

  const items: DataReadinessItem[] = [];

  // 1. Town Hall & player levels
  const unlockedTroops = player.troops.filter((t) => t.unlocked && t.level !== null);
  items.push({
    id: 'readiness-player',
    label: 'Town Hall & Player Unit Levels',
    ready: player.townHall !== null && unlockedTroops.length > 0,
    detail:
      player.townHall !== null && unlockedTroops.length > 0
        ? `TH ${player.townHall}, ${unlockedTroops.length} unlocked troops recorded.`
        : 'Enter or import your Town Hall level and unlocked troop/spell/hero levels.',
    actionHint: 'Import Village or edit in Scouting',
  });

  // 2. Confirmed capacities
  const capEntry = confirmed.find(
    (e) =>
      e.category === 'capacities' &&
      typeof e.facts.army === 'number' &&
      typeof e.facts.spells === 'number'
  );
  items.push({
    id: 'readiness-capacities',
    label: 'Confirmed Army & Spell Capacities',
    ready: Boolean(capEntry),
    detail: capEntry
      ? `Confirmed: ${capEntry.facts.army} army / ${capEntry.facts.spells} spells (${capEntry.id}).`
      : 'Confirm a Capacities entry with your Army Camp and Spell space so Tortoise can verify plans.',
    actionHint: 'Confirm in War Library',
  });

  // 3. Confirmed troop housing spaces for unlocked troops
  const missingTroopSpace = unlockedTroops.filter((u) => {
    const match = confirmed.find(
      (e) =>
        e.category === 'troops' &&
        e.name.toLowerCase() === u.name.toLowerCase() &&
        typeof e.facts.housingSpace === 'number'
    );
    return !match;
  });
  items.push({
    id: 'readiness-troop-housing',
    label: 'Confirmed Housing Space for Active Troops',
    ready: unlockedTroops.length > 0 && missingTroopSpace.length === 0,
    detail:
      unlockedTroops.length === 0
        ? 'Unlock at least one troop in Player Data first.'
        : missingTroopSpace.length === 0
        ? 'All active troops have Confirmed housingSpace values.'
        : `Missing Confirmed housingSpace for: ${missingTroopSpace.map((m) => m.name).join(', ')}.`,
    actionHint: 'Add/Confirm in War Library',
  });

  // 4. Scouted defences coverage
  const markerTypes = scout
    ? Array.from(new Set(scout.markers.map((m) => m.type)))
    : [];
  const missingDefences = markerTypes.filter((type) => {
    if (type.toLowerCase().includes('clan castle') || type.toLowerCase().includes('trap')) {
      return false;
    }
    return !confirmed.some(
      (e) => e.category === 'defences' && e.name.toLowerCase() === type.toLowerCase()
    );
  });
  items.push({
    id: 'readiness-defences',
    label: 'Confirmed Defence Entries for Scouted Base',
    ready: markerTypes.length > 0 && missingDefences.length === 0,
    detail:
      markerTypes.length === 0
        ? 'Scout a base to check defence coverage.'
        : missingDefences.length === 0
        ? 'All scouted key defences have Confirmed entries.'
        : `Unconfirmed/missing defence entries: ${missingDefences.join(', ')}.`,
    actionHint: 'Confirm Defences in War Library',
  });

  // 5. War hero rule & village storage caps
  const warRuleEntry = confirmed.find(
    (e) =>
      e.category === 'war rules' &&
      typeof e.facts.upgradingHeroUsableInWar === 'boolean'
  );
  const storageSet =
    village.storage.gold.cap !== null && village.storage.elixir.cap !== null;
  items.push({
    id: 'readiness-village-war',
    label: 'War Hero Rule & Village Storage Caps',
    ready: Boolean(warRuleEntry) && storageSet,
    detail:
      Boolean(warRuleEntry) && storageSet
        ? 'Confirmed war hero availability rule and storage caps recorded.'
        : 'Confirm the War Hero rule in War Library and set Gold/Elixir storage caps in Village Planner.',
    actionHint: 'Update Village Planner & Library',
  });

  return items;
}

/**
 * Optional client helper to fetch semantic embeddings via our server-side /api/embed route.
 * Falls back cleanly to empty scores if unavailable or in Demo Mode.
 */
export async function fetchSemanticScores(
  query: string,
  entries: KnowledgeEntry[],
  isDemoMode: boolean
): Promise<Record<string, number>> {
  if (isDemoMode || entries.length === 0) return {};
  try {
    const res = await fetch('/api/embed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query,
        documents: entries.slice(0, 24).map((e) => ({
          id: e.id,
          text: `${e.category}: ${e.name} (${e.aliases.join(', ')}) ${e.tags.join(' ')} ${JSON.stringify(e.facts)}`,
        })),
      }),
    });
    if (!res.ok) return {};
    const data = await res.json();
    return data.scores ?? {};
  } catch {
    return {};
  }
}
