import type {
  AttackPlan,
  CameraPreset,
  CouncilMessage,
  CouncilViewMode,
  ScreenId,
  VillageScheduleItem,
} from '../types/warCouncil';
import { buildDemoBundle } from '../utils/demoBaseRenderer';

export interface DemoSceneSpec {
  id: number;
  title: string;
  screen: ScreenId;
  durationSec: number;
  caption: string;
  voiceLine?: string;
  viewMode?: CouncilViewMode;
  cameraPreset?: CameraPreset;
  withScoutError?: boolean;
  demoHint?: string | null;
  highlightEntryId?: string | null;
  planKind?: 'none' | 'rejected' | 'revisedWithError' | 'approved';
  previousPlanKind?: 'none' | 'rejected';
  showCompare?: boolean;
  showSandstorm?: boolean;
  showApprovalBurst?: boolean;
  messagesCount?: number;
  autoReplay?: boolean;
  liveEmergency?: keyof AttackPlan['emergencies'] | null;
  simulatedScreenShare?: boolean;
  villageScheduleKind?: 'unsafe' | 'approved';
  isSummary?: boolean;
}

export function buildDemoCouncilMessages(): CouncilMessage[] {
  const now = '2026-12-04T16:00:00+05:30';
  return [
    {
      id: 'demo-msg-1',
      agentId: 'hawk',
      stage: 'scout',
      text: 'Scouted 2 Scattershots, 2 Inferno Towers, 3 Air Defenses and central Clan Castle range. Southern Air Defense corrected by commander in Top View.',
      reasoningSummary: 'All 8 visible sample defences mapped from the drawn demo fortress.',
      contribution: 'Confirmed normalized coordinates for all 8 demo markers.',
      citations: ['demo-scatter', 'demo-inferno', 'demo-air'],
      statusAfter: 'Agrees',
      focusMarkerId: 'm5',
      timestamp: now,
    },
    {
      id: 'demo-msg-2',
      agentId: 'fox',
      stage: 'specialists',
      text: 'Clear both West and East southern edges before launching the main Dragon pack. Without both corners cleared, troops will wrap outside.',
      reasoningSummary: 'Cited Demo funnel rule (demo-funnel) to prevent drift away from core.',
      contribution: 'Proposed West & East funnel lanes and South main corridor.',
      citations: ['demo-funnel'],
      statusAfter: 'Speaking',
      focusMarkerId: 'm6',
      timestamp: now,
    },
    {
      id: 'demo-msg-3',
      agentId: 'owl',
      stage: 'specialists',
      text: 'Bring 3 Rage Spells and 3 Freeze Spells (9 total spell space). Drop Rage near the south core and Freeze both central Inferno Towers together.',
      reasoningSummary: 'Matched Demo spell space (2 per Rage, 1 per Freeze = 9/9) against Demo capacities.',
      contribution: 'Timed core Rage at 45s and dual-Inferno Freeze at 60s.',
      citations: ['demo-rage', 'demo-freeze', 'demo-capacity'],
      statusAfter: 'Agrees',
      focusMarkerId: 'm3',
      timestamp: now,
    },
    {
      id: 'demo-msg-4',
      agentId: 'lion',
      stage: 'specialists',
      text: 'Barbarian King (L60) anchors West, Archer Queen (L60) trims East, and Grand Warden (L40) backs the main Dragon push. All three heroes are ready today.',
      reasoningSummary: 'Assigned hero roles using exact sample hero levels from player data.',
      contribution: 'Hero deployment order and ability timing near core Scattershots.',
      citations: ['demo-dragon'],
      statusAfter: 'Agrees',
      focusMarkerId: 'm1',
      timestamp: now,
    },
    {
      id: 'demo-msg-5',
      agentId: 'fox',
      stage: 'disagreement',
      text: 'Disagreement: Jackal wants a narrow single-lane South drop, which leaves the East buildings untouched. I insist we open the East corner first.',
      reasoningSummary: 'Entry width dispute between Fox and Jackal over funnel safety.',
      contribution: 'Warned of East-side drift before Jackal committed.',
      citations: ['demo-funnel'],
      statusAfter: 'Objects',
      focusMarkerId: 'm6',
      timestamp: now,
    },
    {
      id: 'demo-msg-6',
      agentId: 'jackal',
      stage: 'plan',
      text: 'Resolved: We keep the South entry for direct Inferno access, using 6 Dragons, 10 Balloons, 5 Wizards and 10 Archers. Presenting initial combined plan now.',
      reasoningSummary: 'Accepted Owl spells and Lion hero assignments; initially under-budgeted East edge cleanup.',
      contribution: 'Combined army composition and South entry plan.',
      citations: ['demo-dragon', 'demo-balloon', 'demo-wizard', 'demo-archer'],
      statusAfter: 'Speaking',
      focusMarkerId: 'm8',
      timestamp: now,
    },
    {
      id: 'demo-msg-7',
      agentId: 'porcupine',
      stage: 'critique',
      text: 'REJECTED! East edge is not cleared, so the main army may drift away from the core into likely air trap pockets. Fix the East funnel, Jackal and Fox!',
      reasoningSummary: 'Porcupine challenged the missing East funnel lane and highlighted estimated air trap risk zones.',
      contribution: 'Blocked weak funnel plan before Tortoise review.',
      citations: ['demo-funnel', 'demo-air'],
      statusAfter: 'Objects',
      focusMarkerId: 'm6',
      timestamp: now,
    },
    {
      id: 'demo-msg-8',
      agentId: 'jackal',
      stage: 'revision',
      text: 'Revised plan adds dedicated West (0.20→0.25) and East (0.80→0.75) funnel paths before sending the main Dragon line straight through the centre.',
      reasoningSummary: 'Adopted Fox and Porcupine two-edge funnel requirement; submitted revised plan for Tortoise verification.',
      contribution: 'Produced revised two-edge funnel blueprint.',
      citations: ['demo-funnel', 'demo-dragon'],
      statusAfter: 'Agrees',
      focusMarkerId: 'm4',
      timestamp: now,
    },
    {
      id: 'demo-msg-9',
      agentId: 'tortoise',
      stage: 'verdict',
      text: 'Code check caught an error: revised plan listed Dragon level 8, but player data has level 7! Corrected to Dragon level 7 — 200/200 army, 9/9 spells, all checks APPROVED.',
      reasoningSummary: 'Deterministic code checks blocked Dragon L8 mismatch, then verified exact L7 army & capacities against Confirmed demo entries.',
      contribution: 'Verified capacities, unlock status and exact levels via code.',
      citations: ['demo-capacity', 'demo-dragon', 'demo-rage'],
      statusAfter: 'Agrees',
      focusMarkerId: 'm3',
      timestamp: now,
    },
    {
      id: 'demo-msg-10',
      agentId: 'falcon',
      stage: 'callouts',
      text: 'Timed callouts armed: Clear both edges (0s), Send main army (20s), Rage core (45s), Freeze Infernos (60s). Four instant emergency pivots ready.',
      reasoningSummary: 'Translated Tortoise-approved plan into live timed voice cues and emergency backups.',
      contribution: 'Prepared Blueprint Replay and Live Raid voice script.',
      citations: ['demo-funnel'],
      statusAfter: 'Agrees',
      focusMarkerId: 'm3',
      timestamp: now,
    },
  ];
}

export function buildDemoVillageMessages(approved: boolean): CouncilMessage[] {
  const now = '2026-12-04T16:00:00+05:30';
  const base: CouncilMessage[] = [
    {
      id: 'dv-1',
      agentId: 'camel',
      stage: 'village',
      text: 'Alert: Laboratory is IDLE, Builders 1 & 2 finish in 3 hours, and Gold Storage sits at 95% cap. Start Dragon research immediately and spend Gold as builders free.',
      reasoningSummary: 'Detected idle Lab, 2 builders finishing in 3h, and 9.5M/10M Gold.',
      contribution: 'Flagged economy bottlenecks and initial upgrade priority.',
      citations: ['demo-dragon'],
      statusAfter: 'Speaking',
      timestamp: now,
    },
    {
      id: 'dv-2',
      agentId: 'wolf',
      stage: 'village',
      text: 'Warning: Sample Clan War League begins in 24 hours! Putting Archer Queen down for 7 days leaves her unavailable on war day under the demo rule.',
      reasoningSummary: 'Checked CWL start (2026-12-05) against Confirmed demo-war-hero rule (upgradingHeroUsableInWar: false).',
      contribution: 'Flagged Archer Queen war-day conflict.',
      citations: ['demo-war-hero'],
      statusAfter: 'Objects',
      timestamp: now,
    },
    {
      id: 'dv-3',
      agentId: 'lion',
      stage: 'village',
      text: 'I second Wolf — we need Archer Queen (L60) awake for East flank cleanup during CWL. Defer her upgrade until after the war league finishes.',
      reasoningSummary: 'Confirmed Archer Queen is critical to CWL attacks.',
      contribution: 'Protected hero roster for war week.',
      citations: ['demo-war-hero'],
      statusAfter: 'Objects',
      timestamp: now,
    },
  ];

  if (!approved) {
    base.push({
      id: 'dv-4',
      agentId: 'tortoise',
      stage: 'village',
      text: 'NOT APPROVED! Code check failed: 7-day Archer Queen upgrade overlaps the demo CWL window under demo-war-hero rule.',
      reasoningSummary: 'Deterministic war-window overlap check blocked unsafe schedule.',
      contribution: 'Blocked war-day hero conflict.',
      citations: ['demo-war-hero'],
      statusAfter: 'Objects',
      timestamp: now,
    });
  } else {
    base.push({
      id: 'dv-4',
      agentId: 'tortoise',
      stage: 'village',
      text: 'APPROVED! Revised Gantt starts Dragon Lab at 0h, Air Defense & Gold Storage at 3h, and moves Archer Queen to T+240h after CWL.',
      reasoningSummary: 'All Lab, storage and war-day hero code checks passed.',
      contribution: 'Verified safe post-CWL Gantt schedule.',
      citations: ['demo-war-hero', 'demo-air'],
      statusAfter: 'Agrees',
      timestamp: now,
    });
  }
  return base;
}

/** All 17 scripted Full Demo scenes (~4 minutes total at 1x Auto Play) */
export const DEMO_SCENES: DemoSceneSpec[] = [
  {
    id: 1,
    title: 'Welcome: Meet All 10 Generals',
    screen: 'camp',
    durationSec: 12,
    caption:
      'Welcome to WAR COUNCIL. Ten original Canyon Kingdom generals scout, debate, verify by code, and call your raids — using fictional sample data here.',
    voiceLine: 'Welcome to War Council. Ten AI generals argue over your attack before you risk it.',
  },
  {
    id: 2,
    title: 'Hawk Scouts the Enemy Base',
    screen: 'confirm',
    durationSec: 14,
    withScoutError: true,
    demoHint:
      'Scene 2: Hawk scouted the drawn demo base — notice Air Defense (m5) was placed slightly off-centre at (0.36, 0.62).',
    caption:
      'Hawk detects 2 Scattershots, 2 Inferno Towers, 3 Air Defenses and Clan Castle range, intentionally showing one off-centre marker (m5) for you to verify.',
  },
  {
    id: 3,
    title: 'User Corrects Marker in Top View',
    screen: 'confirm',
    durationSec: 12,
    withScoutError: false,
    demoHint:
      'Scene 3: Marker m5 (Air Defense) corrected in Top View to exact position (0.30, 0.68) and marked Verified.',
    caption:
      'In Top View, the commander drags marker m5 to its true spot (0.30, 0.68). Now all 8 markers are confirmed before the council debates.',
  },
  {
    id: 4,
    title: 'Specialists Cite War Library Entries',
    screen: 'library',
    durationSec: 14,
    highlightEntryId: 'demo-funnel',
    caption:
      'Fox, Owl, and Lion retrieve top relevant entries from the War Library — here we inspect the cited fictional sample rule "demo-funnel".',
  },
  {
    id: 5,
    title: 'Fox & Jackal Disagree on Entry Width',
    screen: 'warroom',
    durationSec: 14,
    viewMode: 'top',
    planKind: 'rejected',
    messagesCount: 5,
    caption:
      'Fox and Jackal clash over the South entry width: Fox warns an uncleared East corner will cause troop drift.',
  },
  {
    id: 6,
    title: 'Jackal Presents the Combined Plan',
    screen: 'warroom',
    durationSec: 13,
    viewMode: 'top',
    planKind: 'rejected',
    messagesCount: 6,
    caption:
      'Jackal commits to a South entry with 6 Dragons, 10 Balloons, 5 Wizards, 10 Archers, 3 Rage and 3 Freeze Spells — leaving the East edge thin.',
  },
  {
    id: 7,
    title: 'Porcupine Rejects Weak Funnel & Trap Zone',
    screen: 'warroom',
    durationSec: 14,
    viewMode: 'top',
    planKind: 'rejected',
    messagesCount: 7,
    showSandstorm: true,
    caption:
      'Porcupine bristles and slams PLAN REJECTED: "East edge is not cleared, so the main army may drift away from the core." Sandstorm clears the weak plan.',
    voiceLine: 'Plan rejected! East edge is not cleared.',
  },
  {
    id: 8,
    title: 'Old vs Revised Plans Compared',
    screen: 'warroom',
    durationSec: 14,
    viewMode: 'top',
    planKind: 'approved',
    previousPlanKind: 'rejected',
    showCompare: true,
    messagesCount: 8,
    caption:
      'Side-by-side comparison: the revised plan adds both West (0.20→0.25) and East (0.80→0.75) funnel paths before launching the main Dragon pack.',
  },
  {
    id: 9,
    title: 'Tortoise Catches Dragon L8 Error & Approves Fix',
    screen: 'warroom',
    durationSec: 16,
    viewMode: 'top',
    planKind: 'approved',
    previousPlanKind: 'rejected',
    showApprovalBurst: true,
    messagesCount: 10,
    caption:
      'Real code checks catch revisedWithError ("Plan says Dragon level 8. Player has level 7"), fix it to level 7, verify 200/200 army & 9/9 spells, and stamp APPROVED!',
    voiceLine: 'Dragon level mismatch fixed. All code checks passed. Plan approved!',
  },
  {
    id: 10,
    title: '3D View Camera Tour & Confidence Panel',
    screen: 'warroom',
    durationSec: 16,
    viewMode: '3d',
    cameraPreset: 'core',
    planKind: 'approved',
    messagesCount: 10,
    caption:
      'Switching smoothly to 3D View (key 2): inspect composite defence totems, range domes, troop trails, and the Confidence Panel below (counts only, never promised stars).',
  },
  {
    id: 11,
    title: 'Blueprint Replay With Falcon Voice',
    screen: 'replay',
    durationSec: 18,
    viewMode: '3d',
    cameraPreset: 'follow',
    planKind: 'approved',
    autoReplay: true,
    caption:
      'Blueprint Replay ("Planned preview, not a battle simulation"): moving troop tokens, spell rings, and Falcon timed voice callouts.',
  },
  {
    id: 12,
    title: 'Live Raid: Callouts & Emergency Pivots',
    screen: 'liveraid',
    durationSec: 15,
    planKind: 'approved',
    liveEmergency: 'Hero in Danger',
    caption:
      'Live Raid Mode: Falcon calls timed steps and provides zero-latency emergency buttons ("Funnel Failed" & "Hero in Danger").',
  },
  {
    id: 13,
    title: 'Simulated Screen Share With Delayed Advice',
    screen: 'liveraid',
    durationSec: 14,
    planKind: 'approved',
    simulatedScreenShare: true,
    caption:
      'Labelled Simulated Screen Share demonstrates delayed frame analysis (1.85s) while timed Falcon voice callouts continue uninterrupted.',
  },
  {
    id: 14,
    title: 'Village Import: Idle Lab & Builders Finishing Soon',
    screen: 'village',
    durationSec: 14,
    villageScheduleKind: 'unsafe',
    caption:
      'Camel inspects the sample village: Laboratory is idle, Builders 1 & 2 finish in 3 hours, and Gold Storage is at 95% cap.',
  },
  {
    id: 15,
    title: 'Wolf & Lion Flag Hero Upgrade War Conflict',
    screen: 'village',
    durationSec: 14,
    villageScheduleKind: 'unsafe',
    caption:
      'Wolf and Lion warn that starting a 7-day Archer Queen upgrade conflicts with tomorrow’s sample Clan War League under demo-war-hero.',
  },
  {
    id: 16,
    title: 'Tortoise Rejects Unsafe Plan & Approves Revised Gantt',
    screen: 'village',
    durationSec: 16,
    villageScheduleKind: 'approved',
    caption:
      'Real Tortoise code checks reject the overlapping Archer Queen upgrade, then approve the revised Gantt placing Archer Queen at T+240h post-CWL.',
  },
  {
    id: 17,
    title: 'Demo Complete — Try With My Base',
    screen: 'warroom',
    durationSec: 12,
    viewMode: '3d',
    cameraPreset: 'overview',
    planKind: 'approved',
    messagesCount: 10,
    showApprovalBurst: true,
    isSummary: true,
    caption:
      'Full 17-scene Canyon Kingdom demo complete! Click "Try With My Base" to exit Demo Mode and scout your own real base.',
  },
];

export function getDemoSchedule(kind: 'unsafe' | 'approved'): VillageScheduleItem[] {
  const bundle = buildDemoBundle();
  return kind === 'unsafe' ? bundle.unsafeSchedule : bundle.approvedSchedule;
}
