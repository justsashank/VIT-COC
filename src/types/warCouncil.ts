export type ScreenId =
  | 'camp'
  | 'scout'
  | 'confirm'
  | 'warroom'
  | 'replay'
  | 'liveraid'
  | 'village'
  | 'library';

export type AgentId =
  | 'hawk'
  | 'jackal'
  | 'fox'
  | 'owl'
  | 'lion'
  | 'porcupine'
  | 'tortoise'
  | 'camel'
  | 'wolf'
  | 'falcon';

export type AgentStatus =
  | 'Waiting'
  | 'Thinking'
  | 'Speaking'
  | 'Agrees'
  | 'Objects';

export type ConfidenceLevel = 'Verified' | 'Estimated' | 'Unsure';

export type KnowledgeCategory =
  | 'troops'
  | 'spells'
  | 'siege machines'
  | 'heroes'
  | 'pets'
  | 'equipment'
  | 'defences'
  | 'traps'
  | 'buildings'
  | 'magic items'
  | 'resources'
  | 'capacities'
  | 'war rules'
  | 'strategies';

export type KnowledgeStatus = 'Confirmed' | 'Unconfirmed';

export interface KnowledgeEntry {
  id: string;
  category: KnowledgeCategory;
  name: string;
  aliases: string[];
  tags: string[];
  facts: Record<string, string | number | boolean | null>;
  appliesTo: string;
  source: string;
  gameVersion: string;
  lastChecked: string;
  status: KnowledgeStatus;
  demoOnly?: boolean;
}

export interface PlayerUnitEntry {
  key: string;
  name: string;
  level: number | null;
  unlocked: boolean;
}

export interface PlayerHeroEntry {
  key: string;
  name: string;
  level: number | null;
  unlocked: boolean;
  upgradingHoursRemaining?: number | null;
  assignedPet?: string;
  equipment?: string[];
}

export interface PlayerData {
  playerTag?: string;
  playerName?: string;
  townHall: number | 'demo' | null;
  lastUpdated: string;
  sourceNote: string;
  troops: PlayerUnitEntry[];
  spells: PlayerUnitEntry[];
  siegeMachines: PlayerUnitEntry[];
  heroes: PlayerHeroEntry[];
  pets: PlayerUnitEntry[];
  equipment: PlayerUnitEntry[];
}

export interface BuilderSlot {
  id: number;
  task: string;
  freeInHours: number;
}

export interface VillageData {
  now: string;
  exportTimestamp?: string;
  builders: BuilderSlot[];
  laboratory: {
    status: 'idle' | 'busy' | 'unknown';
    currentResearch?: string;
    freeInHours?: number | null;
  };
  heroHall: 'available' | 'upgrading' | 'unknown';
  blacksmith: {
    ore: number | null;
    cap: number | null;
    shinyOre?: number | null;
    glowyOre?: number | null;
    starryOre?: number | null;
  };
  magicItems: string[];
  storage: {
    gold: { current: number | null; cap: number | null };
    elixir: { current: number | null; cap: number | null };
    darkElixir?: { current: number | null; cap: number | null };
  };
  clanWarStarts?: string;
  clanWarLeagueStarts?: string;
  clanTargets: Array<{
    position: number;
    label: string;
    townHall: number | null;
    notes: string;
  }>;
  warTypeRules: {
    regularWar: { upgradingHeroUsableInWar: boolean };
    clanWarLeague: { upgradingHeroUsableInWar: boolean };
    friendlyWar: { upgradingHeroUsableInWar: boolean };
  };
}

export type MarkerType =
  | 'Town Hall'
  | 'Scattershot'
  | 'Inferno Tower'
  | 'Air Defense'
  | 'Eagle Artillery'
  | 'Monolith'
  | 'X-Bow'
  | 'Clan Castle range'
  | 'Air Sweeper'
  | 'Trap Risk Zone'
  | 'Other Defence';

export interface BaseMarker {
  id: string;
  type: MarkerType | string;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  confidence: ConfidenceLevel;
  note?: string;
}

export interface ScoutReport {
  imageDataUrl: string;
  imageWidth: number;
  imageHeight: number;
  markers: BaseMarker[];
  weakSides: string[];
  unclearAreas: string[];
  citations: string[];
  confirmedByUser: boolean;
  isDemoBase?: boolean;
}

export interface PlanUnitItem {
  unit: string;
  name?: string;
  count: number;
  level: number | null;
}

export interface PlanSpellDrop {
  spell: string;
  x: number;
  y: number;
  t: number;
  radius?: number;
}

export interface PlanCallout {
  t: number;
  say: string;
  focusX?: number;
  focusY?: number;
}

export interface AttackPlan {
  id: string;
  label: string;
  entry: string;
  summary: string;
  army: PlanUnitItem[];
  spells: PlanUnitItem[];
  siegeMachine?: string;
  clanCastleTroops?: string;
  heroRoles?: Array<{
    hero: string;
    role: string;
    abilityTiming: string;
  }>;
  paths: {
    westFunnel?: Array<[number, number]>;
    eastFunnel?: Array<[number, number]>;
    main: Array<[number, number]>;
  };
  spellDrops?: PlanSpellDrop[];
  riskZones?: Array<{ x: number; y: number; radius: number; label: string }>;
  backupPlan?: string;
  callouts: PlanCallout[];
  emergencies: {
    'Funnel Failed': string;
    'Hero in Danger': string;
    'Troops Drifting': string;
    'Time Running Low': string;
  };
  criticReason?: string;
  reviewerCatch?: string;
}

export interface CouncilMessage {
  id: string;
  agentId: AgentId;
  stage:
    | 'scout'
    | 'specialists'
    | 'disagreement'
    | 'plan'
    | 'critique'
    | 'revision'
    | 'verdict'
    | 'callouts'
    | 'village';
  text: string;
  reasoningSummary: string;
  contribution: string;
  citations: string[];
  rejectedCitations?: string[];
  statusAfter: AgentStatus;
  focusMarkerId?: string;
  focusPoint?: { x: number; y: number };
  timestamp: string;
}

export interface ConfidenceClaim {
  id: string;
  level: ConfidenceLevel;
  statement: string;
  reason: string;
  sourceEntryId?: string;
  agentId: AgentId;
  relatedMarkerId?: string;
  relatedUpgradeTask?: string;
}

export type TortoiseVerdict =
  | 'APPROVED'
  | 'APPROVED WITH RISKS'
  | 'NOT APPROVED';

export interface TortoiseCheckItem {
  id: string;
  label: string;
  passed: boolean;
  severity: 'pass' | 'risk' | 'fail';
  detail: string;
  sourceEntryId?: string;
}

export interface TortoiseCheckResult {
  verdict: TortoiseVerdict;
  checks: TortoiseCheckItem[];
  summary: string;
  claims: ConfidenceClaim[];
}

export interface VillageScheduleItem {
  id: string;
  task: string;
  lane: string;
  startInHours: number;
  durationHours: number;
  cost?: string;
  reason: string;
  note?: string;
  conflict?: boolean;
  verified?: boolean;
}

export interface VillageCodeMap {
  troops: Record<string, string>;
  spells: Record<string, string>;
  heroes: Record<string, string>;
  siegeMachines: Record<string, string>;
  pets: Record<string, string>;
  equipment: Record<string, string>;
  buildings: Record<string, string>;
}

export type CouncilViewMode = 'top' | '3d';
export type CameraPreset = 'overview' | 'entry' | 'core' | 'follow';

export interface TableLayerState {
  markers: boolean;
  domes: boolean;
  riskZones: boolean;
  paths: boolean;
  spells: boolean;
  grid: boolean;
  domeOpacity: number;
}
