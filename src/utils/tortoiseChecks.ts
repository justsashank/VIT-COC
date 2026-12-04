import type {
  AttackPlan,
  ConfidenceClaim,
  KnowledgeEntry,
  PlayerData,
  TortoiseCheckItem,
  TortoiseCheckResult,
  VillageData,
  VillageScheduleItem,
} from '../types/warCouncil';

function findConfirmedEntry(
  entries: KnowledgeEntry[],
  category: KnowledgeEntry['category'],
  nameOrKey: string,
  isDemoMode: boolean
): KnowledgeEntry | undefined {
  const needle = nameOrKey.trim().toLowerCase().replace(/_/g, ' ');
  return entries.find((e) => {
    if (isDemoMode ? !e.demoOnly : e.demoOnly) return false;
    if (e.status !== 'Confirmed') return false;
    if (e.category !== category) return false;
    if (e.name.toLowerCase() === needle) return true;
    if (e.id.toLowerCase().includes(needle)) return true;
    return e.aliases.some((a) => a.toLowerCase() === needle);
  });
}

function findPlayerUnit(
  list: PlayerData['troops'],
  unitKeyOrName: string
) {
  const needle = unitKeyOrName.trim().toLowerCase().replace(/_/g, ' ');
  return list.find(
    (u) =>
      u.key.toLowerCase().replace(/_/g, ' ') === needle ||
      u.name.toLowerCase() === needle
  );
}

/**
 * Deterministic Tortoise Chief Reviewer verification for an Attack Plan.
 * Runs real code checks against Confirmed Knowledge Base entries and actual Player Data.
 * Cannot override a failed check. If a required rule is missing or Unconfirmed,
 * Tortoise explicitly says it cannot verify it and downgrades to APPROVED WITH RISKS or NOT APPROVED.
 */
export function runTortoiseAttackChecks(params: {
  plan: AttackPlan;
  player: PlayerData;
  knowledgeBase: KnowledgeEntry[];
  village?: VillageData;
  isDemoMode: boolean;
}): TortoiseCheckResult {
  const { plan, player, knowledgeBase, village, isDemoMode } = params;
  const checks: TortoiseCheckItem[] = [];
  const claims: ConfidenceClaim[] = [];

  const confirmedEntries = knowledgeBase.filter(
    (e) => (isDemoMode ? Boolean(e.demoOnly) : !e.demoOnly) && e.status === 'Confirmed'
  );

  // 1. Capacity entry check
  const capEntry = confirmedEntries.find(
    (e) =>
      e.category === 'capacities' &&
      typeof e.facts.army === 'number' &&
      typeof e.facts.spells === 'number'
  );

  // 2. Army housing space check
  let totalArmyHousing = 0;
  const missingTroopFacts: string[] = [];

  for (const item of plan.army) {
    const kb = findConfirmedEntry(knowledgeBase, 'troops', item.name || item.unit, isDemoMode);
    const space = kb && typeof kb.facts.housingSpace === 'number' ? kb.facts.housingSpace : null;
    if (space === null) {
      missingTroopFacts.push(item.name || item.unit);
    } else {
      totalArmyHousing += space * item.count;
    }
  }

  if (!capEntry || missingTroopFacts.length > 0) {
    checks.push({
      id: 'chk-army-cap',
      label: 'Army Housing Capacity',
      passed: false,
      severity: 'risk',
      detail: !capEntry
        ? 'Cannot verify army capacity: no Confirmed Capacities entry found in War Library.'
        : `Cannot verify army capacity: missing Confirmed housingSpace for ${missingTroopFacts.join(', ')}.`,
      sourceEntryId: capEntry?.id,
    });
    claims.push({
      id: 'claim-army-cap',
      level: 'Unsure',
      statement: 'Army housing space could not be verified against Confirmed rules.',
      reason: !capEntry
        ? 'No Confirmed Capacities entry exists.'
        : `Missing Confirmed housingSpace for ${missingTroopFacts.join(', ')}.`,
      sourceEntryId: capEntry?.id,
      agentId: 'tortoise',
    });
  } else {
    const maxArmy = capEntry.facts.army as number;
    const ok = totalArmyHousing <= maxArmy;
    checks.push({
      id: 'chk-army-cap',
      label: 'Army Housing Capacity',
      passed: ok,
      severity: ok ? 'pass' : 'fail',
      detail: ok
        ? `${totalArmyHousing} / ${maxArmy} housing space fits Confirmed capacity.`
        : `${totalArmyHousing} / ${maxArmy} housing space EXCEEDS Confirmed capacity!`,
      sourceEntryId: capEntry.id,
    });
    claims.push({
      id: 'claim-army-cap',
      level: ok ? 'Verified' : 'Unsure',
      statement: `Army uses ${totalArmyHousing} of ${maxArmy} housing space.`,
      reason: ok
        ? 'Code-checked against Confirmed capacities and troop housingSpace entries.'
        : 'Exceeds Confirmed army camp capacity.',
      sourceEntryId: capEntry.id,
      agentId: 'tortoise',
    });
  }

  // 3. Spell housing space check
  let totalSpellSpace = 0;
  const missingSpellFacts: string[] = [];

  for (const sp of plan.spells) {
    const kb = findConfirmedEntry(knowledgeBase, 'spells', sp.name || sp.unit, isDemoMode);
    const space = kb && typeof kb.facts.spellSpace === 'number' ? kb.facts.spellSpace : null;
    if (space === null) {
      missingSpellFacts.push(sp.name || sp.unit);
    } else {
      totalSpellSpace += space * sp.count;
    }
  }

  if (!capEntry || missingSpellFacts.length > 0) {
    checks.push({
      id: 'chk-spell-cap',
      label: 'Spell Space Capacity',
      passed: false,
      severity: 'risk',
      detail: !capEntry
        ? 'Cannot verify spell capacity: no Confirmed Capacities entry.'
        : `Cannot verify spell capacity: missing Confirmed spellSpace for ${missingSpellFacts.join(', ')}.`,
      sourceEntryId: capEntry?.id,
    });
    claims.push({
      id: 'claim-spell-cap',
      level: 'Unsure',
      statement: 'Spell capacity could not be verified against Confirmed rules.',
      reason: missingSpellFacts.length
        ? `Missing Confirmed spellSpace for ${missingSpellFacts.join(', ')}.`
        : 'No Confirmed Capacities entry exists.',
      sourceEntryId: capEntry?.id,
      agentId: 'tortoise',
    });
  } else {
    const maxSpells = capEntry.facts.spells as number;
    const ok = totalSpellSpace <= maxSpells;
    checks.push({
      id: 'chk-spell-cap',
      label: 'Spell Space Capacity',
      passed: ok,
      severity: ok ? 'pass' : 'fail',
      detail: ok
        ? `${totalSpellSpace} / ${maxSpells} spell space fits Confirmed capacity.`
        : `${totalSpellSpace} / ${maxSpells} spell space EXCEEDS Confirmed capacity!`,
      sourceEntryId: capEntry.id,
    });
    claims.push({
      id: 'claim-spell-cap',
      level: ok ? 'Verified' : 'Unsure',
      statement: `Spells use ${totalSpellSpace} of ${maxSpells} spell space.`,
      reason: ok
        ? 'Code-checked against Confirmed spell space rules.'
        : 'Exceeds Confirmed spell factory capacity.',
      sourceEntryId: capEntry.id,
      agentId: 'tortoise',
    });
  }

  // 4. Unit levels & unlock status check against Player Data
  const levelMismatches: string[] = [];
  const unlockedMissing: string[] = [];

  for (const item of plan.army) {
    const pUnit = findPlayerUnit(player.troops, item.unit) || findPlayerUnit(player.troops, item.name || '');
    if (!pUnit || !pUnit.unlocked || pUnit.level === null) {
      unlockedMissing.push(`${item.name || item.unit} (not unlocked or level missing in Player Data)`);
    } else if (item.level !== null && item.level !== pUnit.level) {
      levelMismatches.push(
        `Plan says ${pUnit.name} level ${item.level}. Player has level ${pUnit.level}.`
      );
    }
  }

  for (const sp of plan.spells) {
    const pSpell = findPlayerUnit(player.spells, sp.unit) || findPlayerUnit(player.spells, sp.name || '');
    if (!pSpell || !pSpell.unlocked || pSpell.level === null) {
      unlockedMissing.push(`${sp.name || sp.unit} (not unlocked or level missing in Player Data)`);
    } else if (sp.level !== null && sp.level !== pSpell.level) {
      levelMismatches.push(
        `Plan says ${pSpell.name} level ${sp.level}. Player has level ${pSpell.level}.`
      );
    }
  }

  if (levelMismatches.length > 0 || unlockedMissing.length > 0) {
    const detail = [...levelMismatches, ...unlockedMissing].join(' ');
    checks.push({
      id: 'chk-unit-levels',
      label: 'Unit Unlock & Exact Level Match',
      passed: false,
      severity: 'fail',
      detail,
    });
    claims.push({
      id: 'claim-unit-levels',
      level: 'Unsure',
      statement: 'Unit levels or unlock status failed verification.',
      reason: detail,
      agentId: 'tortoise',
    });
  } else {
    checks.push({
      id: 'chk-unit-levels',
      label: 'Unit Unlock & Exact Level Match',
      passed: true,
      severity: 'pass',
      detail: 'All planned troops and spells match player unlock status and exact levels.',
    });
    claims.push({
      id: 'claim-unit-levels',
      level: 'Verified',
      statement: 'All army troops and spells match actual player levels.',
      reason: 'Code-checked directly against Player Data.',
      agentId: 'tortoise',
    });
  }

  // 5. Hero availability check
  const upgradingHeroes = player.heroes.filter(
    (h) => h.unlocked && typeof h.upgradingHoursRemaining === 'number' && h.upgradingHoursRemaining > 0
  );
  const heroUsableRule = village?.warTypeRules.clanWarLeague.upgradingHeroUsableInWar ?? false;

  if (upgradingHeroes.length > 0 && !heroUsableRule) {
    const names = upgradingHeroes.map((h) => `${h.name} (${h.upgradingHoursRemaining}h left)`).join(', ');
    checks.push({
      id: 'chk-hero-avail',
      label: 'Hero Availability',
      passed: false,
      severity: 'risk',
      detail: `Upgrading heroes may be unavailable: ${names}.`,
    });
    claims.push({
      id: 'claim-hero-avail',
      level: 'Estimated',
      statement: `Hero availability risk: ${names}.`,
      reason: 'Current war rule marks upgrading heroes unavailable.',
      agentId: 'lion',
    });
  } else {
    checks.push({
      id: 'chk-hero-avail',
      label: 'Hero Availability',
      passed: true,
      severity: 'pass',
      detail:
        player.heroes.filter((h) => h.unlocked).length > 0
          ? `${player.heroes.filter((h) => h.unlocked).length} unlocked heroes available.`
          : 'No hero conflicts detected.',
    });
    claims.push({
      id: 'claim-hero-avail',
      level: 'Verified',
      statement: 'Assigned heroes are available for the planned attack.',
      reason: 'Checked against player hero upgrade timers.',
      agentId: 'lion',
    });
  }

  // 6. Funnel & path completeness check
  const hasBothEdges =
    Boolean(plan.paths.westFunnel && plan.paths.westFunnel.length >= 2) &&
    Boolean(plan.paths.eastFunnel && plan.paths.eastFunnel.length >= 2);
  checks.push({
    id: 'chk-funnel',
    label: 'Two-Edge Funnel Coverage',
    passed: hasBothEdges,
    severity: hasBothEdges ? 'pass' : 'risk',
    detail: hasBothEdges
      ? 'Both west and east funnel lanes are defined before the main army push.'
      : 'Only one or no funnel lane is defined — main army may drift.',
  });
  claims.push({
    id: 'claim-funnel-path',
    level: hasBothEdges ? 'Estimated' : 'Unsure',
    statement: hasBothEdges
      ? 'Two-edge funnel reduces drift risk toward the core.'
      : 'Funnel path is incomplete; drift risk is high.',
    reason: 'Troop pathing is an informed tactical estimate, not a guaranteed battle simulation.',
    agentId: 'fox',
  });

  // Final verdict: Tortoise CANNOT override any failed code check
  const hasFail = checks.some((c) => c.severity === 'fail');
  const hasRisk = checks.some((c) => c.severity === 'risk');

  const verdict = hasFail
    ? 'NOT APPROVED'
    : hasRisk
    ? 'APPROVED WITH RISKS'
    : 'APPROVED';

  const summary =
    verdict === 'APPROVED'
      ? 'All deterministic code checks passed against Confirmed War Library rules and Player Data.'
      : verdict === 'NOT APPROVED'
      ? `Blocked by failed code check: ${checks
          .filter((c) => c.severity === 'fail')
          .map((c) => c.detail)
          .join(' ')}`
      : `Plan passes core math, but carries unverified risks: ${checks
          .filter((c) => c.severity === 'risk')
          .map((c) => c.label)
          .join(', ')}.`;

  return { verdict, checks, summary, claims };
}

/**
 * Deterministic Tortoise verification for a Village Upgrade Schedule.
 * Checks war-day hero conflicts against Confirmed war rules (or editable war-type rule),
 * idle Laboratory alerts, builders finishing soon, and storage overflow risks.
 */
export function runTortoiseVillageChecks(params: {
  schedule: VillageScheduleItem[];
  village: VillageData;
  knowledgeBase: KnowledgeEntry[];
  warType: 'regularWar' | 'clanWarLeague' | 'friendlyWar';
  isDemoMode: boolean;
}): TortoiseCheckResult {
  const { schedule, village, knowledgeBase, warType, isDemoMode } = params;
  const checks: TortoiseCheckItem[] = [];
  const claims: ConfidenceClaim[] = [];

  const confirmedWarRule = knowledgeBase.find(
    (e) =>
      (isDemoMode ? Boolean(e.demoOnly) : !e.demoOnly) &&
      e.status === 'Confirmed' &&
      e.category === 'war rules' &&
      typeof e.facts.upgradingHeroUsableInWar === 'boolean'
  );

  const upgradingHeroUsable =
    isDemoMode && confirmedWarRule
      ? Boolean(confirmedWarRule.facts.upgradingHeroUsableInWar)
      : village.warTypeRules[warType].upgradingHeroUsableInWar;

  // Compute hours until next war / CWL start
  const nowMs = Date.parse(village.now) || Date.now();
  const warDateStr =
    warType === 'clanWarLeague'
      ? village.clanWarLeagueStarts || village.clanWarStarts
      : village.clanWarStarts || village.clanWarLeagueStarts;
  const warStartMs = warDateStr ? Date.parse(warDateStr) : NaN;
  const hoursUntilWar = !Number.isNaN(warStartMs)
    ? (warStartMs - nowMs) / (1000 * 60 * 60)
    : null;
  // CWL lasts ~8 days (192h), regular war ~48h
  const warDurationHours = warType === 'clanWarLeague' ? 192 : 48;

  // 1. Check every hero upgrade in schedule against war window
  const heroKeywords = ['king', 'queen', 'warden', 'champion', 'minion prince', 'hero'];
  const heroConflicts: string[] = [];

  for (const item of schedule) {
    const lower = item.task.toLowerCase();
    const isHeroUpgrade =
      heroKeywords.some((kw) => lower.includes(kw)) && !lower.includes('hero hall');
    if (!isHeroUpgrade) continue;

    if (!upgradingHeroUsable && hoursUntilWar !== null) {
      const upStart = item.startInHours;
      const upEnd = item.startInHours + item.durationHours;
      const warEnd = hoursUntilWar + warDurationHours;
      const overlaps = upStart < warEnd && upEnd > hoursUntilWar;
      if (overlaps) {
        heroConflicts.push(
          `"${item.task}" (${upStart}h–${upEnd}h) overlaps war window (${Math.max(0, Math.round(hoursUntilWar))}h–${Math.round(warEnd)}h).`
        );
      }
    }
  }

  if (heroConflicts.length > 0) {
    checks.push({
      id: 'vchk-war-hero',
      label: 'War-Day Hero Availability',
      passed: false,
      severity: 'fail',
      detail: heroConflicts.join(' '),
      sourceEntryId: confirmedWarRule?.id,
    });
    claims.push({
      id: 'vclaim-war-hero',
      level: 'Verified',
      statement: 'Hero upgrade conflicts with upcoming war schedule.',
      reason: heroConflicts.join(' '),
      sourceEntryId: confirmedWarRule?.id,
      agentId: 'wolf',
      relatedUpgradeTask: schedule.find((s) =>
        heroKeywords.some((kw) => s.task.toLowerCase().includes(kw))
      )?.task,
    });
  } else {
    const verifiedByKb = Boolean(confirmedWarRule);
    checks.push({
      id: 'vchk-war-hero',
      label: 'War-Day Hero Availability',
      passed: true,
      severity: verifiedByKb ? 'pass' : 'risk',
      detail:
        hoursUntilWar === null
          ? 'No upcoming war date set — confirm war schedule to verify hero conflicts.'
          : verifiedByKb
          ? 'No hero upgrades overlap the scheduled war window under Confirmed rules.'
          : 'No hero overlap detected, but war rule is not Confirmed in War Library.',
      sourceEntryId: confirmedWarRule?.id,
    });
    claims.push({
      id: 'vclaim-war-hero',
      level: verifiedByKb && hoursUntilWar !== null ? 'Verified' : 'Unsure',
      statement:
        hoursUntilWar === null
          ? 'War date not entered; hero conflict check incomplete.'
          : 'All hero upgrades respect the war-day window.',
      reason: verifiedByKb
        ? 'Code-checked against Confirmed war hero rule.'
        : 'War rule entry is Unconfirmed in War Library.',
      sourceEntryId: confirmedWarRule?.id,
      agentId: 'wolf',
    });
  }

  // 2. Idle Laboratory check
  const labIdle = village.laboratory.status === 'idle';
  const labScheduledImmediate = schedule.some(
    (s) =>
      (s.lane.toLowerCase().includes('lab') || s.task.toLowerCase().includes('lab')) &&
      s.startInHours <= 1
  );
  if (labIdle && !labScheduledImmediate) {
    checks.push({
      id: 'vchk-lab-idle',
      label: 'Laboratory Utilization',
      passed: false,
      severity: 'risk',
      detail: 'Laboratory is currently idle and no immediate research is scheduled.',
    });
  } else {
    checks.push({
      id: 'vchk-lab-idle',
      label: 'Laboratory Utilization',
      passed: true,
      severity: 'pass',
      detail: labIdle
        ? 'Idle Laboratory is filled immediately at T+0h.'
        : 'Laboratory status accounted for.',
    });
    claims.push({
      id: 'vclaim-lab',
      level: 'Verified',
      statement: labIdle
        ? 'Idle Laboratory assigned immediate research at 0h.'
        : 'Laboratory schedule checked.',
      reason: 'Checked against current Laboratory status.',
      agentId: 'camel',
      relatedUpgradeTask: schedule.find((s) => s.task.toLowerCase().includes('lab'))?.task,
    });
  }

  // 3. Storage overflow risk check
  const goldPct =
    village.storage.gold.current !== null && village.storage.gold.cap
      ? village.storage.gold.current / village.storage.gold.cap
      : null;
  const elixirPct =
    village.storage.elixir.current !== null && village.storage.elixir.cap
      ? village.storage.elixir.current / village.storage.elixir.cap
      : null;
  const nearFull = (goldPct !== null && goldPct >= 0.85) || (elixirPct !== null && elixirPct >= 0.85);
  const soonBuilder = village.builders.some((b) => b.freeInHours <= 6);

  checks.push({
    id: 'vchk-storage',
    label: 'Storage Cap & Builder Readiness',
    passed: true,
    severity: nearFull && !soonBuilder ? 'risk' : 'pass',
    detail: nearFull
      ? `High storage alert (Gold ${goldPct ? Math.round(goldPct * 100) : '?'}%, Elixir ${elixirPct ? Math.round(elixirPct * 100) : '?'}%). Spend promptly as builders free up.`
      : 'Storage levels within normal bounds or caps not near overflow.',
  });
  claims.push({
    id: 'vclaim-storage',
    level: goldPct !== null || elixirPct !== null ? 'Verified' : 'Unsure',
    statement: nearFull
      ? 'Gold/Elixir storage is near cap — prioritise immediate sink when builders free.'
      : 'Storage levels reviewed against caps.',
    reason:
      goldPct !== null
        ? 'Calculated directly from entered storage current/cap values.'
        : 'Storage values missing; enter current/cap for verification.',
    agentId: 'camel',
  });

  const hasFail = checks.some((c) => c.severity === 'fail');
  const hasRisk = checks.some((c) => c.severity === 'risk');
  const verdict = hasFail
    ? 'NOT APPROVED'
    : hasRisk
    ? 'APPROVED WITH RISKS'
    : 'APPROVED';

  const summary =
    verdict === 'APPROVED'
      ? 'Upgrade schedule passes all war-day hero, builder and Laboratory code checks.'
      : verdict === 'NOT APPROVED'
      ? `Schedule blocked: ${checks
          .filter((c) => c.severity === 'fail')
          .map((c) => c.detail)
          .join(' ')}`
      : 'Schedule has no hard failures, but includes unconfirmed rules or alerts to review.';

  return { verdict, checks, summary, claims };
}
