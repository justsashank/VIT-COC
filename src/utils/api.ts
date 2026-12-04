import type {
  AttackPlan,
  BaseMarker,
  KnowledgeEntry,
  PlayerData,
  ScoutReport,
  VillageData,
  VillageScheduleItem,
} from '../types/warCouncil';

export async function scoutBaseWithHawk(params: {
  imageDataUrl: string;
  townHall: number | 'demo' | null;
  knowledgeEntries: KnowledgeEntry[];
}): Promise<{
  markers: BaseMarker[];
  weakSides: string[];
  unclearAreas: string[];
  summary: string;
  citations: string[];
}> {
  const res = await fetch('/api/scout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Hawk scout failed.');
  }
  return data;
}

export async function runAttackCouncilStage(payload: Record<string, unknown>) {
  const res = await fetch('/api/council/attack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Attack Council call failed.');
  }
  return data;
}

export async function runVillageCouncil(params: {
  villageData: VillageData;
  playerData: PlayerData;
  warType: 'regularWar' | 'clanWarLeague' | 'friendlyWar';
  knowledgeByAgent: Record<string, KnowledgeEntry[]>;
}): Promise<{
  messages: Array<{
    agentId: string;
    text: string;
    reasoningSummary: string;
    contribution: string;
    citations: string[];
    statusAfter: string;
  }>;
  alerts: string[];
  schedule: VillageScheduleItem[];
}> {
  const res = await fetch('/api/council/village', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Village Council call failed.');
  }
  return data;
}

export async function analyzeLiveRaidFrame(params: {
  imageDataUrl: string;
  elapsedSeconds: number;
  planSummary: string;
  nextCallout: string;
}): Promise<{ advice: string; urgency: string; observation: string; delayMs: number }> {
  const res = await fetch('/api/raid/analyze-frame', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Frame analysis failed.');
  }
  return data;
}

export async function importLibraryScreenshot(
  imageDataUrl: string
): Promise<{ entry: KnowledgeEntry }> {
  const res = await fetch('/api/library/import-screenshot', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageDataUrl }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Screenshot extraction failed.');
  }
  return data;
}

export async function syncOfficialPlayerApi(tag: string) {
  const clean = tag.trim().replace(/^#/, '');
  const res = await fetch(`/api/coc/player/${encodeURIComponent(clean)}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Official API sync unavailable.');
  }
  return data as {
    available: boolean;
    playerTag: string;
    playerName: string;
    townHall: number | null;
    troops: PlayerData['troops'];
    spells: PlayerData['spells'];
    heroes: PlayerData['heroes'];
    equipment: PlayerData['equipment'];
    note: string;
  };
}

export function normalizeAttackPlanFromApi(
  raw: Record<string, unknown>,
  id: string,
  label: string
): AttackPlan {
  const toPath = (arr: unknown): Array<[number, number]> | undefined => {
    if (!Array.isArray(arr)) return undefined;
    const pts: Array<[number, number]> = [];
    for (const p of arr) {
      if (Array.isArray(p) && p.length >= 2) {
        pts.push([
          Math.max(0, Math.min(1, Number(p[0]) || 0.5)),
          Math.max(0, Math.min(1, Number(p[1]) || 0.5)),
        ]);
      }
    }
    return pts.length >= 2 ? pts : undefined;
  };

  const main = toPath(raw.mainPath) ?? [
    [0.5, 0.92],
    [0.5, 0.65],
    [0.5, 0.45],
  ];

  return {
    id,
    label,
    entry: String(raw.entry || 'south'),
    summary: String(raw.summary || ''),
    army: Array.isArray(raw.army) ? (raw.army as AttackPlan['army']) : [],
    spells: Array.isArray(raw.spells) ? (raw.spells as AttackPlan['spells']) : [],
    siegeMachine: typeof raw.siegeMachine === 'string' ? raw.siegeMachine : undefined,
    clanCastleTroops: typeof raw.clanCastleTroops === 'string' ? raw.clanCastleTroops : undefined,
    heroRoles: Array.isArray(raw.heroRoles) ? (raw.heroRoles as AttackPlan['heroRoles']) : undefined,
    paths: {
      westFunnel: toPath(raw.westFunnel),
      eastFunnel: toPath(raw.eastFunnel),
      main,
    },
    spellDrops: Array.isArray(raw.spellDrops)
      ? (raw.spellDrops as AttackPlan['spellDrops'])
      : undefined,
    backupPlan: typeof raw.backupPlan === 'string' ? raw.backupPlan : undefined,
    callouts: [],
    emergencies: {
      'Funnel Failed': 'Hold remaining main troops and clear the stray flank first.',
      'Hero in Danger': 'Activate hero ability immediately to preserve value.',
      'Troops Drifting': 'Drop Rage on the pack closest to the core to pull momentum inward.',
      'Time Running Low': 'Deploy all remaining cleanup troops on outer collectors.',
    },
  };
}

export type { ScoutReport };
