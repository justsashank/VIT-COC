import type {
  BuilderSlot,
  PlayerData,
  PlayerHeroEntry,
  PlayerUnitEntry,
  VillageCodeMap,
  VillageData,
} from '../types/warCouncil';

export interface VillageImportPreview {
  rawKeys: string[];
  exportTimestamp: string | null;
  elapsedHoursSinceExport: number;
  townHall: number | null;
  playerTag: string | null;
  builders: BuilderSlot[];
  laboratory: VillageData['laboratory'];
  troops: PlayerUnitEntry[];
  spells: PlayerUnitEntry[];
  siegeMachines: PlayerUnitEntry[];
  heroes: PlayerHeroEntry[];
  pets: PlayerUnitEntry[];
  equipment: PlayerUnitEntry[];
  unknownCodes: Array<{ category: keyof VillageCodeMap; code: string; rawItem: string }>;
  missingFields: string[];
  warnings: string[];
}

function toKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

function parseTimestamp(raw: Record<string, unknown>): { iso: string | null; elapsedHours: number } {
  const tsCandidate =
    raw.timestamp ?? raw.exportTime ?? raw.exportedAt ?? raw.now ?? raw.time;
  if (typeof tsCandidate === 'number') {
    const ms = tsCandidate < 1e12 ? tsCandidate * 1000 : tsCandidate;
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      const elapsed = Math.max(0, (Date.now() - ms) / 3600000);
      return { iso: d.toISOString(), elapsedHours: elapsed };
    }
  } else if (typeof tsCandidate === 'string') {
    const ms = Date.parse(tsCandidate);
    if (!Number.isNaN(ms)) {
      const elapsed = Math.max(0, (Date.now() - ms) / 3600000);
      return { iso: new Date(ms).toISOString(), elapsedHours: elapsed };
    }
  }
  return { iso: null, elapsedHours: 0 };
}

function extractRemainingHours(
  item: Record<string, unknown>,
  elapsedHours: number
): number | null {
  if (typeof item.timer === 'number') {
    return Math.max(0, Number(((item.timer / 3600) - elapsedHours).toFixed(1)));
  }
  if (typeof item.timerSeconds === 'number') {
    return Math.max(0, Number(((item.timerSeconds / 3600) - elapsedHours).toFixed(1)));
  }
  if (typeof item.freeInHours === 'number') {
    return Math.max(0, Number((item.freeInHours - elapsedHours).toFixed(1)));
  }
  return null;
}

/**
 * Inspects an arbitrary pasted or uploaded Village JSON export without assuming its exact schema.
 * Maps numeric data IDs using the user-editable VillageCodeMap, calculates remaining timer values
 * from the export timestamp when available, flags unknown codes and missing fields, and never guesses.
 */
export function inspectVillageExportJson(
  jsonText: string,
  codeMap: VillageCodeMap
): { preview: VillageImportPreview | null; error: string | null } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    return {
      preview: null,
      error: `Invalid JSON: ${err instanceof Error ? err.message : 'Unable to parse text'}`,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { preview: null, error: 'Village export must be a JSON object.' };
  }

  const raw = parsed as Record<string, unknown>;
  const rawKeys = Object.keys(raw);
  const { iso: exportTimestamp, elapsedHours } = parseTimestamp(raw);

  const unknownCodes: VillageImportPreview['unknownCodes'] = [];
  const missingFields: string[] = [];
  const warnings: string[] = [];

  const playerTag = typeof raw.tag === 'string' ? raw.tag : typeof raw.playerTag === 'string' ? raw.playerTag : null;
  let townHall: number | null =
    typeof raw.townHallLevel === 'number'
      ? raw.townHallLevel
      : typeof raw.townHall === 'number'
      ? raw.townHall
      : null;

  const builders: BuilderSlot[] = [];
  const laboratory: VillageData['laboratory'] = {
    status: 'unknown',
    currentResearch: '',
    freeInHours: null,
  };

  // Helper to resolve an array of units/spells/heroes/pets/equipment
  const resolveList = (
    candidates: unknown[],
    category: keyof VillageCodeMap
  ): PlayerUnitEntry[] => {
    const out: PlayerUnitEntry[] = [];
    for (const entry of candidates) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      const rawCode = obj.data !== undefined ? String(obj.data) : obj.id !== undefined ? String(obj.id) : null;
      let name = typeof obj.name === 'string' ? obj.name : '';

      if (!name && rawCode) {
        const mapped = codeMap[category][rawCode];
        if (mapped) {
          name = mapped;
        } else {
          unknownCodes.push({
            category,
            code: rawCode,
            rawItem: JSON.stringify(obj).slice(0, 120),
          });
          name = `Unknown code ${rawCode}`;
        }
      }

      if (!name) continue;
      const lvl =
        typeof obj.lvl === 'number'
          ? obj.lvl
          : typeof obj.level === 'number'
          ? obj.level
          : null;

      out.push({
        key: toKey(name),
        name,
        level: lvl,
        unlocked: lvl !== null ? lvl > 0 : true,
      });

      // Check if unit is currently researching in Laboratory
      const remHours = extractRemainingHours(obj, elapsedHours);
      if (remHours !== null && remHours > 0 && (category === 'troops' || category === 'spells')) {
        laboratory.status = 'busy';
        laboratory.currentResearch = name;
        laboratory.freeInHours = remHours;
      }
    }
    return out;
  };

  const troopsRaw = Array.isArray(raw.units)
    ? raw.units
    : Array.isArray(raw.troops)
    ? raw.troops
    : [];
  const spellsRaw = Array.isArray(raw.spells) ? raw.spells : [];
  const siegeRaw = Array.isArray(raw.siege_machines)
    ? raw.siege_machines
    : Array.isArray(raw.siegeMachines)
    ? raw.siegeMachines
    : [];
  const petsRaw = Array.isArray(raw.pets) ? raw.pets : [];
  const equipRaw = Array.isArray(raw.equipment) ? raw.equipment : [];
  const heroesRaw = Array.isArray(raw.heroes) ? raw.heroes : [];

  const troops = resolveList(troopsRaw, 'troops');
  const spells = resolveList(spellsRaw, 'spells');
  const siegeMachines = resolveList(siegeRaw, 'siegeMachines');
  const pets = resolveList(petsRaw, 'pets');
  const equipment = resolveList(equipRaw, 'equipment');

  const heroes: PlayerHeroEntry[] = [];
  for (const h of heroesRaw) {
    if (!h || typeof h !== 'object') continue;
    const obj = h as Record<string, unknown>;
    const rawCode = obj.data !== undefined ? String(obj.data) : obj.id !== undefined ? String(obj.id) : null;
    let name = typeof obj.name === 'string' ? obj.name : '';
    if (!name && rawCode) {
      if (codeMap.heroes[rawCode]) {
        name = codeMap.heroes[rawCode];
      } else {
        unknownCodes.push({
          category: 'heroes',
          code: rawCode,
          rawItem: JSON.stringify(obj).slice(0, 120),
        });
        name = `Unknown hero ${rawCode}`;
      }
    }
    if (!name) continue;
    const lvl =
      typeof obj.lvl === 'number'
        ? obj.lvl
        : typeof obj.level === 'number'
        ? obj.level
        : null;
    const remHours = extractRemainingHours(obj, elapsedHours);
    heroes.push({
      key: toKey(name),
      name,
      level: lvl,
      unlocked: lvl !== null ? lvl > 0 : true,
      upgradingHoursRemaining: remHours,
    });
    if (remHours !== null && remHours > 0) {
      builders.push({
        id: builders.length + 1,
        task: `${name} upgrade`,
        freeInHours: remHours,
      });
    }
  }

  // Inspect buildings for Town Hall level and active builder timers
  const buildingsRaw = Array.isArray(raw.buildings) ? raw.buildings : [];
  for (const b of buildingsRaw) {
    if (!b || typeof b !== 'object') continue;
    const obj = b as Record<string, unknown>;
    const rawCode = obj.data !== undefined ? String(obj.data) : null;
    const name =
      typeof obj.name === 'string'
        ? obj.name
        : rawCode && codeMap.buildings[rawCode]
        ? codeMap.buildings[rawCode]
        : rawCode
        ? `Building ${rawCode}`
        : 'Building';

    if (
      (rawCode === '1000001' || name.toLowerCase() === 'town hall') &&
      townHall === null
    ) {
      const lvl = typeof obj.lvl === 'number' ? obj.lvl : typeof obj.level === 'number' ? obj.level : null;
      if (lvl !== null) townHall = lvl;
    }

    const remHours = extractRemainingHours(obj, elapsedHours);
    if (remHours !== null && remHours > 0) {
      builders.push({
        id: builders.length + 1,
        task: name,
        freeInHours: remHours,
      });
    }
  }

  // Direct builders array if present
  if (Array.isArray(raw.builders)) {
    for (const b of raw.builders) {
      if (!b || typeof b !== 'object') continue;
      const obj = b as Record<string, unknown>;
      const rem = extractRemainingHours(obj, elapsedHours) ?? 0;
      builders.push({
        id: typeof obj.id === 'number' ? obj.id : builders.length + 1,
        task: typeof obj.task === 'string' ? obj.task : `Builder ${builders.length + 1}`,
        freeInHours: rem,
      });
    }
  }

  if (laboratory.status === 'unknown' && (troops.length > 0 || spells.length > 0)) {
    laboratory.status = 'idle';
  }

  if (townHall === null) missingFields.push('Town Hall level');
  if (troops.length === 0) missingFields.push('Troops (units)');
  if (spells.length === 0) missingFields.push('Spells');
  if (heroes.length === 0) missingFields.push('Heroes');
  if (builders.length === 0) missingFields.push('Active builder timers');
  if (!exportTimestamp) {
    warnings.push('No export timestamp found — timers cannot be adjusted for elapsed time since export.');
  } else if (elapsedHours > 0.1) {
    warnings.push(`Timers adjusted by ${elapsedHours.toFixed(1)}h elapsed since export timestamp.`);
  }

  return {
    preview: {
      rawKeys,
      exportTimestamp,
      elapsedHoursSinceExport: elapsedHours,
      townHall,
      playerTag,
      builders,
      laboratory,
      troops,
      spells,
      siegeMachines,
      heroes,
      pets,
      equipment,
      unknownCodes,
      missingFields,
      warnings,
    },
    error: null,
  };
}

/**
 * Merges a user-reviewed VillageImportPreview into PlayerData and VillageData without inventing missing values.
 */
export function applyVillagePreview(
  preview: VillageImportPreview,
  currentPlayer: PlayerData,
  currentVillage: VillageData
): { player: PlayerData; village: VillageData } {
  const mergeUnits = (
    existing: PlayerUnitEntry[],
    incoming: PlayerUnitEntry[]
  ): PlayerUnitEntry[] => {
    if (incoming.length === 0) return existing;
    const map = new Map(existing.map((u) => [u.key, u]));
    for (const item of incoming) {
      map.set(item.key, item);
    }
    return Array.from(map.values());
  };

  const mergeHeroes = (
    existing: PlayerHeroEntry[],
    incoming: PlayerHeroEntry[]
  ): PlayerHeroEntry[] => {
    if (incoming.length === 0) return existing;
    const map = new Map(existing.map((h) => [h.key, h]));
    for (const item of incoming) {
      map.set(item.key, { ...map.get(item.key), ...item });
    }
    return Array.from(map.values());
  };

  const nextPlayer: PlayerData = {
    ...currentPlayer,
    playerTag: preview.playerTag ?? currentPlayer.playerTag,
    townHall: preview.townHall ?? currentPlayer.townHall,
    lastUpdated: new Date().toISOString(),
    sourceNote: preview.exportTimestamp
      ? `Village JSON export (${preview.exportTimestamp.slice(0, 16)})`
      : 'Village JSON import (manual timestamp)',
    troops: mergeUnits(currentPlayer.troops, preview.troops),
    spells: mergeUnits(currentPlayer.spells, preview.spells),
    siegeMachines: mergeUnits(currentPlayer.siegeMachines, preview.siegeMachines),
    heroes: mergeHeroes(currentPlayer.heroes, preview.heroes),
    pets: mergeUnits(currentPlayer.pets, preview.pets),
    equipment: mergeUnits(currentPlayer.equipment, preview.equipment),
  };

  const nextVillage: VillageData = {
    ...currentVillage,
    now: new Date().toISOString(),
    exportTimestamp: preview.exportTimestamp ?? currentVillage.exportTimestamp,
    builders: preview.builders.length > 0 ? preview.builders : currentVillage.builders,
    laboratory:
      preview.laboratory.status !== 'unknown'
        ? preview.laboratory
        : currentVillage.laboratory,
  };

  return { player: nextPlayer, village: nextVillage };
}
