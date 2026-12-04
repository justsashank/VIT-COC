import type { AgentId, KnowledgeCategory } from '../types/warCouncil';

export interface AgentProfile {
  id: AgentId;
  name: string;
  title: string;
  animal: string;
  color: string;
  bgTint: string;
  personality: string;
  roleSummary: string;
  allowedCategories: KnowledgeCategory[];
  seatAngleDeg: number;
}

export const AGENTS: Record<AgentId, AgentProfile> = {
  hawk: {
    id: 'hawk',
    name: 'Hawk',
    title: 'Scout',
    animal: 'Desert Hawk',
    color: '#D97706',
    bgTint: '#FEF3C7',
    personality: 'Sharp-eyed, terse, refuses to guess what clouds hide.',
    roleSummary: 'Detects key defences, Clan Castle range, weak flanks and unclear zones.',
    allowedCategories: ['defences'],
    seatAngleDeg: -144,
  },
  jackal: {
    id: 'jackal',
    name: 'Jackal',
    title: 'Battle Tactician',
    animal: 'Canyon Jackal',
    color: '#C8553D',
    bgTint: '#FDE8E2',
    personality: 'Decisive lead planner who weighs rival advice and commits to one clean plan.',
    roleSummary: 'Combines specialist advice into army, entry side, phases, timings and backup.',
    allowedCategories: ['troops', 'spells', 'siege machines', 'heroes', 'pets', 'equipment', 'strategies'],
    seatAngleDeg: -108,
  },
  fox: {
    id: 'fox',
    name: 'Fox',
    title: 'Funnel & Pathing',
    animal: 'Red Canyon Fox',
    color: '#E87A35',
    bgTint: '#FFEDD5',
    personality: 'Clever geometer obsessed with clean edges and drift prevention.',
    roleSummary: 'Plans funnel steps, drop coordinates, troop trails and drift corrections.',
    allowedCategories: ['troops', 'spells', 'siege machines', 'heroes', 'pets', 'equipment', 'strategies'],
    seatAngleDeg: -72,
  },
  owl: {
    id: 'owl',
    name: 'Owl',
    title: 'Spell & Siege Master',
    animal: 'Mesa Owl',
    color: '#5B4B9E',
    bgTint: '#EDE9FE',
    personality: 'Patient timing perfectionist who counts every second of spell value.',
    roleSummary: 'Selects spells, drop coordinates, timings, siege machine and Clan Castle troops.',
    allowedCategories: ['troops', 'spells', 'siege machines', 'heroes', 'pets', 'equipment', 'strategies'],
    seatAngleDeg: -36,
  },
  lion: {
    id: 'lion',
    name: 'Lion',
    title: 'Hero Commander',
    animal: 'Sunmane Lion',
    color: '#B45309',
    bgTint: '#FEF3C7',
    personality: 'Bold front-line leader who guards hero timing and war readiness.',
    roleSummary: 'Assigns hero roles, deployment order, pets, equipment and ability timings.',
    allowedCategories: ['troops', 'spells', 'siege machines', 'heroes', 'pets', 'equipment', 'strategies'],
    seatAngleDeg: 0,
  },
  porcupine: {
    id: 'porcupine',
    name: 'Porcupine',
    title: 'Critic',
    animal: 'Quill Porcupine',
    color: '#B93829',
    bgTint: '#FEE2E2',
    personality: 'Prickly sceptic who hunts trap zones, loose funnels and shaky schedules.',
    roleSummary: 'Challenges weak funnels, likely trap zones, spell timing and risky upgrades.',
    allowedCategories: ['traps', 'strategies', 'defences'],
    seatAngleDeg: 36,
  },
  tortoise: {
    id: 'tortoise',
    name: 'Tortoise',
    title: 'Chief Reviewer',
    animal: 'Ironback Tortoise',
    color: '#1A8885',
    bgTint: '#CCFBF1',
    personality: 'Impartial final authority bound by deterministic code checks and Confirmed rules.',
    roleSummary: 'Runs code checks on capacities, levels, unlocks, hero war availability and builders.',
    allowedCategories: ['capacities', 'war rules', 'troops', 'spells', 'siege machines', 'heroes', 'buildings'],
    seatAngleDeg: 72,
  },
  camel: {
    id: 'camel',
    name: 'Camel',
    title: 'Upgrade & Economy',
    animal: 'Caravan Camel',
    color: '#A16207',
    bgTint: '#FEF9C3',
    personality: 'Thrifty quartermaster watching every idle lab and overflowing vault.',
    roleSummary: 'Tracks builders, Lab, Hero Hall, Blacksmith ores, magic items and storage caps.',
    allowedCategories: ['buildings', 'magic items', 'resources'],
    seatAngleDeg: 108,
  },
  wolf: {
    id: 'wolf',
    name: 'Wolf',
    title: 'War Strategist',
    animal: 'Ridge Wolf',
    color: '#374151',
    bgTint: '#E5E7EB',
    personality: 'Pack-minded war coordinator protecting war-day hero rosters and matchups.',
    roleSummary: 'Coordinates war & CWL schedules, target priority and hero conflict warnings.',
    allowedCategories: ['war rules'],
    seatAngleDeg: 144,
  },
  falcon: {
    id: 'falcon',
    name: 'Falcon',
    title: 'Raid Caller',
    animal: 'Peregrine Falcon',
    color: '#0F766E',
    bgTint: '#CCFBF1',
    personality: 'Calm, rapid-fire spotter calling timed cues and emergency pivots.',
    roleSummary: 'Converts the approved plan into timed voice callouts and 4 emergency pivots.',
    allowedCategories: ['strategies'],
    seatAngleDeg: 180,
  },
};

export const AGENT_ORDER: AgentId[] = [
  'hawk',
  'fox',
  'owl',
  'lion',
  'jackal',
  'porcupine',
  'tortoise',
  'camel',
  'wolf',
  'falcon',
];
