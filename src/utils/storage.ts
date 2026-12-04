import { STARTER_KNOWLEDGE_BASE } from '../data/starterKnowledge';
import {
  DEFAULT_PLAYER_DATA,
  DEFAULT_VILLAGE_CODE_MAP,
  DEFAULT_VILLAGE_DATA,
} from '../data/villageCodeMap';
import type {
  KnowledgeEntry,
  PlayerData,
  VillageCodeMap,
  VillageData,
} from '../types/warCouncil';

const KEYS = {
  kb: 'warcouncil_kb_v1',
  player: 'warcouncil_player_v1',
  village: 'warcouncil_village_v1',
  codeMap: 'warcouncil_codemap_v1',
};

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function loadKnowledgeBase(): KnowledgeEntry[] {
  const stored = safeRead<KnowledgeEntry[]>(KEYS.kb, STARTER_KNOWLEDGE_BASE);
  // Guarantee demoOnly entries never leak into persisted real KB
  return stored.filter((e) => !e.demoOnly);
}

export function saveKnowledgeBase(entries: KnowledgeEntry[]) {
  safeWrite(
    KEYS.kb,
    entries.filter((e) => !e.demoOnly)
  );
}

export function loadPlayerData(): PlayerData {
  return safeRead<PlayerData>(KEYS.player, DEFAULT_PLAYER_DATA);
}

export function savePlayerData(player: PlayerData) {
  safeWrite(KEYS.player, player);
}

export function loadVillageData(): VillageData {
  return safeRead<VillageData>(KEYS.village, DEFAULT_VILLAGE_DATA);
}

export function saveVillageData(village: VillageData) {
  safeWrite(KEYS.village, village);
}

export function loadVillageCodeMap(): VillageCodeMap {
  return safeRead<VillageCodeMap>(KEYS.codeMap, DEFAULT_VILLAGE_CODE_MAP);
}

export function saveVillageCodeMap(map: VillageCodeMap) {
  safeWrite(KEYS.codeMap, map);
}

export function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
