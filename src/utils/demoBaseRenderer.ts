import demoData from '../data/demoData.json';
import type {
  AttackPlan,
  BaseMarker,
  KnowledgeEntry,
  PlayerData,
  ScoutReport,
  VillageData,
  VillageScheduleItem,
} from '../types/warCouncil';

/**
 * Procedurally draws an original top-down Canyon Kingdom enemy fortress
 * directly from demoData.base.markers so Top View, 3D View, and 2D fallback
 * all share one sharp, authentic base image aligned 1:1 with the marker coordinates.
 */
export function renderOriginalDemoBaseImage(
  markers: BaseMarker[] = demoData.base.markers as BaseMarker[]
): { dataUrl: string; width: number; height: number } {
  const width = 1200;
  const height = 900;
  if (typeof document === 'undefined') {
    return { dataUrl: '', width, height };
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: '', width, height };

  // 1. Sunset canyon sand plateau background
  const bg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    60,
    width * 0.5,
    height * 0.5,
    width * 0.68
  );
  bg.addColorStop(0, '#E9C48E');
  bg.addColorStop(0.55, '#D7A36B');
  bg.addColorStop(1, '#9E5A3B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // 2. Terraced canyon mesa contour rings
  ctx.strokeStyle = 'rgba(110, 52, 28, 0.28)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.roundRect(
      40 + i * 28,
      36 + i * 22,
      width - 80 - i * 56,
      height - 72 - i * 44,
      44
    );
    ctx.stroke();
  }

  // 3. Subtle tactical sandstone tile grid inside the fortress courtyard
  const padX = 165;
  const padY = 125;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  ctx.fillStyle = '#DFB680';
  ctx.beginPath();
  ctx.roundRect(padX, padY, innerW, innerH, 24);
  ctx.fill();

  ctx.strokeStyle = 'rgba(130, 74, 38, 0.14)';
  ctx.lineWidth = 1.5;
  for (let gx = padX; gx <= padX + innerW; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, padY);
    ctx.lineTo(gx, padY + innerH);
    ctx.stroke();
  }
  for (let gy = padY; gy <= padY + innerH; gy += 48) {
    ctx.beginPath();
    ctx.moveTo(padX, gy);
    ctx.lineTo(padX + innerW, gy);
    ctx.stroke();
  }

  // 4. Original Canyon Kingdom outer stone ramparts & bastion walls
  ctx.strokeStyle = '#6C4332';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.roundRect(padX + 24, padY + 24, innerW - 48, innerH - 48, 22);
  ctx.stroke();

  ctx.strokeStyle = '#F3DFC1';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.roundRect(padX + 24, padY + 24, innerW - 48, innerH - 48, 22);
  ctx.stroke();
  ctx.setLineDash([]);

  // Inner core compartment walls
  ctx.strokeStyle = '#7D4D38';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(width * 0.31, height * 0.33, width * 0.38, height * 0.34, 16);
  ctx.stroke();

  // Outer trash/funnel huts on West & East south flanks (for funnel demonstration!)
  const huts = [
    { x: 0.22, y: 0.78 },
    { x: 0.26, y: 0.84 },
    { x: 0.78, y: 0.78 },
    { x: 0.74, y: 0.84 },
    { x: 0.2, y: 0.45 },
    { x: 0.8, y: 0.45 },
    { x: 0.32, y: 0.2 },
    { x: 0.68, y: 0.2 },
  ];
  for (const h of huts) {
    const hx = h.x * width;
    const hy = h.y * height;
    ctx.fillStyle = 'rgba(26, 28, 48, 0.22)';
    ctx.fillRect(hx - 18, hy - 14, 40, 36);
    ctx.fillStyle = '#B86A43';
    ctx.strokeStyle = '#4E2A1E';
    ctx.lineWidth = 3;
    ctx.fillRect(hx - 20, hy - 18, 40, 36);
    ctx.strokeRect(hx - 20, hy - 18, 40, 36);
    ctx.fillStyle = '#E89B54';
    ctx.fillRect(hx - 12, hy - 10, 24, 20);
  }

  // 5. Draw stylized Canyon Kingdom defence citadels at the EXACT marker positions
  for (const m of markers) {
    const mx = m.x * width;
    const my = m.y * height;

    if (m.type.toLowerCase().includes('clan castle')) {
      // Ornate turquoise ceramic pavilion + faint guard ring
      ctx.strokeStyle = 'rgba(26, 136, 133, 0.42)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(mx, my, 135, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#1A8885';
      ctx.strokeStyle = '#1A1C30';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(mx, my, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F2B154';
      ctx.beginPath();
      ctx.arc(mx, my, 12, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    // Drop shadow
    ctx.fillStyle = 'rgba(26, 28, 48, 0.28)';
    ctx.beginPath();
    ctx.arc(mx + 4, my + 6, 30, 0, Math.PI * 2);
    ctx.fill();

    if (m.type === 'Scattershot') {
      // Terracotta octagon bastion with orange boulder sling
      ctx.fillStyle = '#9D3B27';
      ctx.strokeStyle = '#1A1C30';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(mx - 28, my - 28, 56, 56, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F4A259';
      ctx.beginPath();
      ctx.arc(mx, my, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1A1C30';
      ctx.fillRect(mx - 6, my - 6, 12, 12);
    } else if (m.type === 'Inferno Tower') {
      // Obsidian spire with sunset-ember core
      ctx.fillStyle = '#2A2E4C';
      ctx.strokeStyle = '#1A1C30';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(mx, my, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E87A35';
      ctx.beginPath();
      ctx.arc(mx, my, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF3C4';
      ctx.beginPath();
      ctx.arc(mx, my, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (m.type === 'Air Defense') {
      // Crimson & brass rocket battery
      ctx.fillStyle = '#C8553D';
      ctx.strokeStyle = '#1A1C30';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(mx - 24, my - 24, 48, 48, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F6EFE4';
      ctx.beginPath();
      ctx.moveTo(mx, my - 16);
      ctx.lineTo(mx + 12, my + 12);
      ctx.lineTo(mx - 12, my + 12);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#4B5563';
      ctx.strokeStyle = '#1A1C30';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(mx, my, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 6. Subtle compass labels (N / S / E / W) carved into the canyon margin
  ctx.fillStyle = 'rgba(26, 28, 48, 0.55)';
  ctx.font = '700 22px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NORTH', width / 2, 28);
  ctx.fillText('SOUTH (ENTRY)', width / 2, height - 14);
  ctx.save();
  ctx.translate(24, height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('WEST', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(width - 24, height / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('EAST', 0, 0);
  ctx.restore();

  return { dataUrl: canvas.toDataURL('image/png'), width, height };
}

/**
 * Builds typed Demo Mode data strictly from demoData.json.
 */
export function buildDemoBundle() {
  const kb = demoData.knowledgeBase as unknown as KnowledgeEntry[];
  const baseMarkers = demoData.base.markers as BaseMarker[];
  const scoutError = demoData.base.scoutError;

  const initialErrorMarkers: BaseMarker[] = baseMarkers.map((m) =>
    m.id === scoutError.markerId
      ? { ...m, x: scoutError.wrongX, y: scoutError.wrongY, note: 'Hawk scouted slightly off-centre — drag to correct' }
      : m
  );

  const player: PlayerData = {
    playerName: 'Demo Commander (Sample)',
    townHall: 'demo',
    lastUpdated: demoData.village.now,
    sourceNote: demoData.label,
    troops: Object.entries(demoData.player.units).map(([key, u]) => ({
      key,
      name: u.name,
      level: u.level,
      unlocked: true,
    })),
    spells: Object.entries(demoData.player.spells).map(([key, s]) => ({
      key,
      name: s.name,
      level: s.level,
      unlocked: true,
    })),
    siegeMachines: [],
    heroes: demoData.player.heroes.map((h) => ({
      key: h.name.toLowerCase().replace(/\s+/g, '_'),
      name: h.name,
      level: h.level,
      unlocked: true,
      upgradingHoursRemaining: null,
    })),
    pets: [],
    equipment: [],
  };

  const village: VillageData = {
    now: demoData.village.now,
    builders: demoData.village.builders.map((b) => ({
      id: b.id,
      task: `Sample Upgrade #${b.id}`,
      freeInHours: b.freeInHours,
    })),
    laboratory: { status: demoData.village.laboratory.status as 'idle' },
    heroHall: 'available',
    blacksmith: { ...demoData.village.blacksmith },
    magicItems: [...demoData.village.magicItems],
    storage: {
      gold: { ...demoData.village.storage.gold },
      elixir: { ...demoData.village.storage.elixir },
    },
    clanWarLeagueStarts: demoData.village.clanWarLeagueStarts,
    clanTargets: [
      {
        position: 1,
        label: 'Sample CWL Mirror #1',
        townHall: null,
        notes: 'Demo CWL matchup starting in 24 hours',
      },
    ],
    warTypeRules: {
      regularWar: { upgradingHeroUsableInWar: false },
      clanWarLeague: { upgradingHeroUsableInWar: false },
      friendlyWar: { upgradingHeroUsableInWar: true },
    },
  };

  const rejectedPlan: AttackPlan = {
    id: 'demo-plan-rejected',
    label: 'Initial Plan (Rejected)',
    entry: demoData.plans.rejected.entry,
    summary: 'South main push directly into the core without clearing the East flank.',
    army: demoData.plans.rejected.army.map((u) => ({
      unit: u.unit,
      name: demoData.player.units[u.unit as keyof typeof demoData.player.units]?.name ?? u.unit,
      count: u.count,
      level: u.level,
    })),
    spells: demoData.plans.rejected.spells.map((s) => ({
      unit: s.unit,
      name: demoData.player.spells[s.unit as keyof typeof demoData.player.spells]?.name ?? s.unit,
      count: s.count,
      level: s.level,
    })),
    paths: {
      westFunnel: [[0.2, 0.95], [0.25, 0.75]],
      main: demoData.plans.rejected.path as Array<[number, number]>,
    },
    riskZones: [{ x: 0.75, y: 0.72, radius: 0.11, label: 'Unclear East Flank & Likely Air Traps' }],
    criticReason: demoData.plans.rejected.criticReason,
    callouts: [],
    emergencies: demoData.plans.approved.emergencies,
  };

  const revisedWithErrorPlan: AttackPlan = {
    id: 'demo-plan-revised-err',
    label: 'Revised Plan (Level Error)',
    entry: demoData.plans.revisedWithError.entry,
    summary: 'Added East & West funnel lanes, but listed Dragon level 8 instead of level 7.',
    army: demoData.plans.revisedWithError.army.map((u) => ({
      unit: u.unit,
      name: demoData.player.units[u.unit as keyof typeof demoData.player.units]?.name ?? u.unit,
      count: u.count,
      level: u.level,
    })),
    spells: demoData.plans.revisedWithError.spells.map((s) => ({
      unit: s.unit,
      name: demoData.player.spells[s.unit as keyof typeof demoData.player.spells]?.name ?? s.unit,
      count: s.count,
      level: s.level,
    })),
    paths: {
      westFunnel: demoData.plans.approved.paths.westFunnel as Array<[number, number]>,
      eastFunnel: demoData.plans.approved.paths.eastFunnel as Array<[number, number]>,
      main: demoData.plans.approved.paths.main as Array<[number, number]>,
    },
    reviewerCatch: demoData.plans.revisedWithError.reviewerCatch,
    callouts: demoData.plans.approved.callouts,
    emergencies: demoData.plans.approved.emergencies,
  };

  const approvedPlan: AttackPlan = {
    id: 'demo-plan-approved',
    label: 'Approved Battle Plan',
    entry: demoData.plans.approved.entry,
    summary: 'South two-edge funnel (West & East) into central Dragon + Balloon push with Rage & Freeze on core Infernos.',
    army: demoData.plans.approved.army.map((u) => ({
      unit: u.unit,
      name: demoData.player.units[u.unit as keyof typeof demoData.player.units]?.name ?? u.unit,
      count: u.count,
      level: u.level,
    })),
    spells: demoData.plans.approved.spells.map((s) => ({
      unit: s.unit,
      name: demoData.player.spells[s.unit as keyof typeof demoData.player.spells]?.name ?? s.unit,
      count: s.count,
      level: s.level,
    })),
    heroRoles: [
      { hero: 'Barbarian King (L60)', role: 'West funnel anchor', abilityTiming: 'Pop when taking heavy point fire' },
      { hero: 'Archer Queen (L60)', role: 'East flank cleanup & Air Defense snipe', abilityTiming: 'Save for core or danger' },
      { hero: 'Grand Warden (L40)', role: 'Support main Dragon & Balloon pack', abilityTiming: 'Trigger through core Scattershots' },
    ],
    paths: {
      westFunnel: demoData.plans.approved.paths.westFunnel as Array<[number, number]>,
      eastFunnel: demoData.plans.approved.paths.eastFunnel as Array<[number, number]>,
      main: demoData.plans.approved.paths.main as Array<[number, number]>,
    },
    spellDrops: [
      { spell: 'Rage Spell', x: 0.5, y: 0.62, t: 45, radius: 0.09 },
      { spell: 'Freeze Spell', x: 0.51, y: 0.47, t: 60, radius: 0.075 },
    ],
    riskZones: [
      { x: 0.34, y: 0.62, radius: 0.08, label: 'Likely Air Mine Zone' },
      { x: 0.66, y: 0.62, radius: 0.08, label: 'East Funnel Guard Zone' },
    ],
    backupPlan: 'If the East edge stalls, hold 2 Dragons and drop a Rage on the group still tracking the core.',
    callouts: [
      { t: 0, say: 'Clear both edges', focusX: 0.5, focusY: 0.9 },
      { t: 20, say: 'Send the main army', focusX: 0.5, focusY: 0.75 },
      { t: 45, say: 'Rage near the core', focusX: 0.5, focusY: 0.6 },
      { t: 60, say: 'Freeze the Inferno Towers', focusX: 0.51, focusY: 0.48 },
    ],
    emergencies: demoData.plans.approved.emergencies,
  };

  const unsafeSchedule: VillageScheduleItem[] = [
    {
      id: 'demo-sched-lab',
      task: 'Laboratory: Dragon research',
      lane: 'Laboratory',
      startInHours: 0,
      durationHours: 96,
      reason: 'Laboratory is currently idle — start immediately.',
    },
    {
      id: 'demo-sched-aq-unsafe',
      task: `${demoData.village.unsafeUpgrade.name} upgrade`,
      lane: 'Builder 1',
      startInHours: 3,
      durationHours: demoData.village.unsafeUpgrade.days * 24,
      reason: 'Upgrade Archer Queen as soon as Builder 1 finishes.',
      note: demoData.village.unsafeUpgrade.reason,
      conflict: true,
    },
    {
      id: 'demo-sched-b2',
      task: 'Builder 2: Gold Storage',
      lane: 'Builder 2',
      startInHours: 3,
      durationHours: 48,
      reason: 'Gold is at 95% cap — prevent overflow.',
    },
  ];

  const approvedSchedule: VillageScheduleItem[] = demoData.village.approvedSchedule.map(
    (s, idx) => ({
      id: `demo-sched-ok-${idx}`,
      task: s.task,
      lane: s.task.startsWith('Laboratory')
        ? 'Laboratory'
        : s.task.startsWith('Builder 1')
        ? 'Builder 1'
        : s.task.startsWith('Builder 2')
        ? 'Builder 2'
        : 'Hero Slot (Post-CWL)',
      startInHours: s.startInHours,
      durationHours: s.durationHours,
      reason:
        s.note ??
        (s.startInHours === 0
          ? 'Eliminates idle Laboratory immediately.'
          : 'Starts right as builder finishes and spends near-cap Gold.'),
      note: s.note,
      verified: true,
    })
  );

  return {
    label: demoData.label,
    knowledgeBase: kb,
    baseMarkers,
    initialErrorMarkers,
    scoutError,
    player,
    village,
    rejectedPlan,
    revisedWithErrorPlan,
    approvedPlan,
    unsafeSchedule,
    approvedSchedule,
    createDemoScoutReport: (withError: boolean): ScoutReport => {
      const rendered = renderOriginalDemoBaseImage(baseMarkers);
      return {
        imageDataUrl: rendered.dataUrl,
        imageWidth: rendered.width,
        imageHeight: rendered.height,
        markers: withError ? initialErrorMarkers : baseMarkers,
        weakSides: ['South corridor after both West and East edges are cleared'],
        unclearAreas: ['Hidden air traps near southern Air Defenses cannot be seen from a screenshot'],
        citations: ['demo-scatter', 'demo-inferno', 'demo-air'],
        confirmedByUser: !withError,
        isDemoBase: true,
      };
    },
  };
}
