import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Sparkles,
  Monitor,
  Music2,
  Music,
  Home,
  Compass,
  Swords,
  Hammer,
  BookOpen,
  Settings,
  Shield,
} from 'lucide-react';
import { WarCampScreen } from './screens/WarCampScreen';
import { ScoutingScreen } from './screens/ScoutingScreen';
import { ConfirmScoutScreen } from './screens/ConfirmScoutScreen';
import { WarRoomScreen } from './screens/WarRoomScreen';
import { BlueprintReplayScreen } from './screens/BlueprintReplayScreen';
import { LiveRaidScreen } from './screens/LiveRaidScreen';
import { VillagePlannerScreen } from './screens/VillagePlannerScreen';
import { WarLibraryScreen } from './screens/WarLibraryScreen';
import { VillageImportModal } from './components/VillageImportModal';
import { DemoDock } from './components/DemoDock';
import type {
  AgentId,
  AttackPlan,
  BaseMarker,
  CameraPreset,
  CouncilMessage,
  CouncilViewMode,
  KnowledgeEntry,
  PlayerData,
  ScoutReport,
  ScreenId,
  TableLayerState,
  TortoiseCheckResult,
  VillageCodeMap,
  VillageData,
  VillageScheduleItem,
} from './types/warCouncil';
import {
  loadKnowledgeBase,
  loadPlayerData,
  loadVillageCodeMap,
  loadVillageData,
  saveKnowledgeBase,
  savePlayerData,
  saveVillageCodeMap,
  saveVillageData,
} from './utils/storage';
import { buildDemoBundle } from './utils/demoBaseRenderer';
import {
  buildDemoCouncilMessages,
  buildDemoVillageMessages,
  DEMO_SCENES,
} from './data/demoScenes';
import {
  fetchSemanticScores,
  retrieveKnowledgeForAgent,
  validateCitations,
} from './utils/retrieval';
import { runTortoiseAttackChecks } from './utils/tortoiseChecks';
import { normalizeAttackPlanFromApi, runAttackCouncilStage } from './utils/api';
import { warAudio } from './utils/audio';
import { CouncilSelector } from './components/CouncilSelector';

const INITIAL_LAYERS: TableLayerState = {
  markers: true,
  domes: true,
  riskZones: true,
  paths: true,
  spells: true,
  grid: false,
  domeOpacity: 0.45,
};

export default function App() {
  const [screen, setScreen] = useState<ScreenId>('camp');
  const [councilSelection, setCouncilSelection] = useState<AgentId | 'full'>('full');

  // Persisted real user data
  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeEntry[]>(() =>
    loadKnowledgeBase()
  );
  const [playerData, setPlayerData] = useState<PlayerData>(() => loadPlayerData());
  const [villageData, setVillageData] = useState<VillageData>(() => loadVillageData());
  const [codeMap, setCodeMap] = useState<VillageCodeMap>(() => loadVillageCodeMap());

  // Accessibility & Performance Preferences
  const [muted, setMuted] = useState(() =>
    window.localStorage.getItem('warcouncil_sfx_enabled') === 'false'
  );
  const [musicEnabled, setMusicEnabled] = useState(false);
  const [musicVolume, setMusicVolume] = useState(() =>
    Number(window.localStorage.getItem('warcouncil_music_volume') ?? '22') / 100
  );
  const [sfxVolume, setSfxVolume] = useState(() =>
    Number(window.localStorage.getItem('warcouncil_sfx_volume') ?? '55') / 100
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      : false
  );
  const [lowGraphics, setLowGraphics] = useState(false);

  // Shared Council Table State (preserved smoothly between Top View & 3D View)
  const [viewMode, setViewMode] = useState<CouncilViewMode>('top');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [layers, setLayers] = useState<TableLayerState>(INITIAL_LAYERS);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);

  // Real Attack Flow State
  const [scoutReport, setScoutReport] = useState<ScoutReport | null>(null);
  const [councilMessages, setCouncilMessages] = useState<CouncilMessage[]>([]);
  const [visibleMessageCount, setVisibleMessageCount] = useState<number>(0);
  const [activePlan, setActivePlan] = useState<AttackPlan | null>(null);
  const [previousPlan, setPreviousPlan] = useState<AttackPlan | null>(null);
  const [tortoiseAttackResult, setTortoiseAttackResult] =
    useState<TortoiseCheckResult | null>(null);
  const [isRunningCouncil, setIsRunningCouncil] = useState(false);
  const [councilError, setCouncilError] = useState<string | null>(null);
  const [showSandstorm, setShowSandstorm] = useState(false);
  const [showApprovalBurst, setShowApprovalBurst] = useState(false);

  // Real Village Flow State
  const [villageSchedule, setVillageSchedule] = useState<VillageScheduleItem[]>([]);
  const [villageMessages, setVillageMessages] = useState<CouncilMessage[]>([]);

  // Modals & Deep-link citations
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [highlightedEntryId, setHighlightedEntryId] = useState<string | null>(null);

  // FULL DEMO MODE STATE (strictly isolated from real user data)
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoSceneIndex, setDemoSceneIndex] = useState(0);
  const [demoAutoPlay, setDemoAutoPlay] = useState(true);
  const [demoSpeed, setDemoSpeed] = useState(1);
  const demoTimerRef = useRef<number | null>(null);

  const demoBundle = useMemo(() => buildDemoBundle(), []);
  const demoCouncilMessages = useMemo(() => buildDemoCouncilMessages(), []);

  // Persist real user data changes to localStorage
  useEffect(() => {
    saveKnowledgeBase(knowledgeBase);
  }, [knowledgeBase]);

  useEffect(() => {
    savePlayerData(playerData);
  }, [playerData]);

  useEffect(() => {
    saveVillageData(villageData);
  }, [villageData]);

  useEffect(() => {
    saveVillageCodeMap(codeMap);
  }, [codeMap]);

  // Apply mute state to audio engine
  useEffect(() => {
    warAudio.setMuted(muted);
    window.localStorage.setItem('warcouncil_sfx_enabled', String(!muted));
  }, [muted]);

  useEffect(() => {
    window.localStorage.setItem('warcouncil_music_volume', String(Math.round(musicVolume * 100)));
    warAudio.setMusicVolume(musicVolume);
  }, [musicVolume]);

  useEffect(() => {
    window.localStorage.setItem('warcouncil_sfx_volume', String(Math.round(sfxVolume * 100)));
    warAudio.setSfxVolume(sfxVolume);
  }, [sfxVolume]);

  // One-by-one message reveal cadence in Real War Room mode
  useEffect(() => {
    if (isDemoMode) return;
    if (visibleMessageCount >= councilMessages.length) return;
    const delay = reducedMotion ? 150 : 1200;
    const t = window.setTimeout(() => {
      warAudio.playMessage();
      setVisibleMessageCount((c) => Math.min(councilMessages.length, c + 1));
    }, delay);
    return () => window.clearTimeout(t);
  }, [isDemoMode, visibleMessageCount, councilMessages.length, reducedMotion]);

  // Active Demo Scene derived data
  const currentDemoScene = isDemoMode ? DEMO_SCENES[demoSceneIndex] : null;

  const activeScoutReport = useMemo<ScoutReport | null>(() => {
    if (!isDemoMode || !currentDemoScene) return scoutReport;
    return demoBundle.createDemoScoutReport(Boolean(currentDemoScene.withScoutError));
  }, [isDemoMode, currentDemoScene, scoutReport, demoBundle]);

  const activeKnowledgeBase = useMemo<KnowledgeEntry[]>(() => {
    if (isDemoMode) return demoBundle.knowledgeBase;
    return knowledgeBase;
  }, [isDemoMode, demoBundle, knowledgeBase]);

  const activePlayerData = isDemoMode ? demoBundle.player : playerData;
  const activeVillageData = isDemoMode ? demoBundle.village : villageData;

  const effectiveAttackPlan = useMemo<AttackPlan | null>(() => {
    if (!isDemoMode || !currentDemoScene) return activePlan;
    if (currentDemoScene.planKind === 'rejected') return demoBundle.rejectedPlan;
    if (currentDemoScene.planKind === 'revisedWithError') return demoBundle.revisedWithErrorPlan;
    if (currentDemoScene.planKind === 'approved') return demoBundle.approvedPlan;
    return null;
  }, [isDemoMode, currentDemoScene, activePlan, demoBundle]);

  const effectivePreviousPlan = useMemo<AttackPlan | null>(() => {
    if (!isDemoMode || !currentDemoScene) return previousPlan;
    if (currentDemoScene.previousPlanKind === 'rejected') return demoBundle.rejectedPlan;
    return null;
  }, [isDemoMode, currentDemoScene, previousPlan, demoBundle]);

  // Real deterministic Tortoise code checks run LIVE in Demo Mode too!
  const effectiveTortoiseAttackResult = useMemo<TortoiseCheckResult | null>(() => {
    if (!isDemoMode || !currentDemoScene) return tortoiseAttackResult;
    if (!effectiveAttackPlan) return null;
    // In Scene 9 we also verify that revisedWithError genuinely fails code check before approving
    if (currentDemoScene.id === 9) {
      const errCheck = runTortoiseAttackChecks({
        plan: demoBundle.revisedWithErrorPlan,
        player: demoBundle.player,
        knowledgeBase: demoBundle.knowledgeBase,
        village: demoBundle.village,
        isDemoMode: true,
      });
      const okCheck = runTortoiseAttackChecks({
        plan: demoBundle.approvedPlan,
        player: demoBundle.player,
        knowledgeBase: demoBundle.knowledgeBase,
        village: demoBundle.village,
        isDemoMode: true,
      });
      // Prepend the caught mismatch note for full transparency
      const caughtCheck = errCheck.checks.find((c) => c.severity === 'fail');
      return {
        ...okCheck,
        checks: [
          ...(caughtCheck
            ? [
                {
                  id: 'chk-demo-caught',
                  label: 'Caught & Fixed Before Approval',
                  passed: true,
                  severity: 'pass' as const,
                  detail: `Initial revision blocked (${caughtCheck.detail}) → Corrected to Dragon L7.`,
                },
              ]
            : []),
          ...okCheck.checks,
        ],
      };
    }
    return runTortoiseAttackChecks({
      plan: effectiveAttackPlan,
      player: demoBundle.player,
      knowledgeBase: demoBundle.knowledgeBase,
      village: demoBundle.village,
      isDemoMode: true,
    });
  }, [isDemoMode, currentDemoScene, effectiveAttackPlan, tortoiseAttackResult, demoBundle]);

  const effectiveVillageSchedule = useMemo<VillageScheduleItem[]>(() => {
    if (!isDemoMode || !currentDemoScene) return villageSchedule;
    return currentDemoScene.villageScheduleKind === 'unsafe'
      ? demoBundle.unsafeSchedule
      : demoBundle.approvedSchedule;
  }, [isDemoMode, currentDemoScene, villageSchedule, demoBundle]);

  const effectiveVillageMessages = useMemo<CouncilMessage[]>(() => {
    if (!isDemoMode || !currentDemoScene) return villageMessages;
    return buildDemoVillageMessages(currentDemoScene.villageScheduleKind === 'approved');
  }, [isDemoMode, currentDemoScene, villageMessages]);

  // Apply scene side-effects when Demo Scene changes
  const applyDemoScene = useCallback((idx: number) => {
    const clamped = Math.max(0, Math.min(DEMO_SCENES.length - 1, idx));
    const scene = DEMO_SCENES[clamped];
    warAudio.stopSpeech();
    setDemoSceneIndex(clamped);
    setScreen(scene.screen);
    if (scene.viewMode) setViewMode(scene.viewMode);
    if (scene.cameraPreset) setCameraPreset(scene.cameraPreset);
    setHighlightedEntryId(scene.highlightEntryId ?? null);
    if (scene.showSandstorm) warAudio.playReject();
    if (scene.showApprovalBurst) warAudio.playApprove();
    if (scene.voiceLine) {
      warAudio.speak(scene.voiceLine);
    }
  }, []);

  // Auto-Play timer for Full Demo Mode (deterministic, zero overlapping timers)
  useEffect(() => {
    if (demoTimerRef.current) {
      window.clearTimeout(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    if (!isDemoMode || !demoAutoPlay) return;
    if (demoSceneIndex >= DEMO_SCENES.length - 1) return;

    const scene = DEMO_SCENES[demoSceneIndex];
    const ms = Math.max(2500, Math.round((scene.durationSec * 1000) / demoSpeed));
    demoTimerRef.current = window.setTimeout(() => {
      applyDemoScene(demoSceneIndex + 1);
    }, ms);

    return () => {
      if (demoTimerRef.current) {
        window.clearTimeout(demoTimerRef.current);
        demoTimerRef.current = null;
      }
    };
  }, [isDemoMode, demoAutoPlay, demoSceneIndex, demoSpeed, applyDemoScene]);

  const handleStartDemo = () => {
    warAudio.stopSpeech();
    setIsDemoMode(true);
    setDemoAutoPlay(true);
    setDemoSpeed(1);
    applyDemoScene(0);
  };

  const handleRestartDemo = () => {
    warAudio.stopSpeech();
    setDemoAutoPlay(true);
    applyDemoScene(0);
  };

  const handleExitDemo = (targetScreen: ScreenId = 'camp') => {
    warAudio.stopSpeech();
    if (demoTimerRef.current) {
      window.clearTimeout(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    setIsDemoMode(false);
    setHighlightedEntryId(null);
    setScreen(targetScreen);
  };

  // Real Attack Council Orchestrator (batched specialists -> Jackal -> Porcupine -> revision -> Tortoise -> Falcon)
  const handleRunRealAttackCouncil = async () => {
    if (!scoutReport || isDemoMode) return;
    setIsRunningCouncil(true);
    setCouncilError(null);
    setCouncilMessages([]);
    setVisibleMessageCount(0);
    setShowSandstorm(false);
    setShowApprovalBurst(false);

    try {
      const markerQuery = scoutReport.markers.map((m) => m.type).join(' ');
      const unitLevels = [
        ...playerData.troops.filter((t) => t.unlocked),
        ...playerData.spells.filter((s) => s.unlocked),
      ].map((u) => ({ name: u.name, level: u.level }));

      const semanticScores = await fetchSemanticScores(
        `${markerQuery} funnel spell hero capacity`,
        knowledgeBase,
        false
      );

      const kbByAgent = {
        fox: retrieveKnowledgeForAgent({
          agentId: 'fox',
          query: `${markerQuery} funnel pathing drift`,
          entries: knowledgeBase,
          townHall: playerData.townHall,
          unitLevels,
          isDemoMode: false,
          semanticScores,
        }),
        owl: retrieveKnowledgeForAgent({
          agentId: 'owl',
          query: `${markerQuery} spell siege rage freeze`,
          entries: knowledgeBase,
          townHall: playerData.townHall,
          unitLevels,
          isDemoMode: false,
          semanticScores,
        }),
        lion: retrieveKnowledgeForAgent({
          agentId: 'lion',
          query: 'hero queen king warden equipment pet',
          entries: knowledgeBase,
          townHall: playerData.townHall,
          unitLevels,
          isDemoMode: false,
          semanticScores,
        }),
        jackal: retrieveKnowledgeForAgent({
          agentId: 'jackal',
          query: `${markerQuery} strategy army plan`,
          entries: knowledgeBase,
          townHall: playerData.townHall,
          unitLevels,
          isDemoMode: false,
          semanticScores,
        }),
        porcupine: retrieveKnowledgeForAgent({
          agentId: 'porcupine',
          query: `${markerQuery} trap counter mistake funnel`,
          entries: knowledgeBase,
          townHall: playerData.townHall,
          isDemoMode: false,
          semanticScores,
        }),
        falcon: retrieveKnowledgeForAgent({
          agentId: 'falcon',
          query: 'callout emergency funnel hero drift',
          entries: knowledgeBase,
          townHall: playerData.townHall,
          isDemoMode: false,
          semanticScores,
        }),
      };

      const allProvidedKb = Object.values(kbByAgent).flat();

      // Stage 1: Specialists (Fox, Owl, Lion) + Disagreement + Jackal combined plan
      const stage1 = await runAttackCouncilStage({
        stage: 'specialists_and_plan',
        scoutReport: {
          markers: scoutReport.markers,
          weakSides: scoutReport.weakSides,
          unclearAreas: scoutReport.unclearAreas,
        },
        playerData,
        knowledgeByAgent: kbByAgent,
      });

      let plan = normalizeAttackPlanFromApi(
        stage1.plan ?? {},
        `plan-v1-${Date.now()}`,
        'Initial Combined Plan'
      );

      const stream: CouncilMessage[] = (stage1.messages ?? []).map(
        (m: Record<string, unknown>, idx: number) => {
          const { valid, rejected } = validateCitations(
            Array.isArray(m.citations) ? (m.citations as string[]) : [],
            allProvidedKb
          );
          const idStr = String(m.agentId || 'jackal');
          const agentId = (
            ['hawk', 'fox', 'owl', 'lion', 'jackal', 'porcupine', 'tortoise', 'falcon'].includes(
              idStr
            )
              ? idStr
              : 'jackal'
          ) as AgentId;
          return {
            id: `msg-s1-${idx}`,
            agentId,
            stage:
              m.stage === 'disagreement'
                ? 'disagreement'
                : m.stage === 'plan'
                ? 'plan'
                : 'specialists',
            text: String(m.text || ''),
            reasoningSummary: String(m.reasoningSummary || ''),
            contribution: String(m.contribution || ''),
            citations: valid,
            rejectedCitations: rejected,
            statusAfter: m.statusAfter === 'Objects' ? 'Objects' : 'Agrees',
            focusMarkerId: scoutReport.markers[idx % Math.max(1, scoutReport.markers.length)]?.id,
            timestamp: new Date().toISOString(),
          };
        }
      );

      // Stage 2: Porcupine Critic
      const critique = await runAttackCouncilStage({
        stage: 'porcupine_critique',
        scoutReport: { markers: scoutReport.markers },
        playerData,
        previousPlan: plan,
        knowledgeByAgent: { porcupine: kbByAgent.porcupine },
      });

      const { valid: porcCitations } = validateCitations(
        Array.isArray(critique.citations) ? critique.citations : [],
        kbByAgent.porcupine
      );

      const rejectedByPorcupine =
        String(critique.decision || '').toUpperCase() === 'REJECT';

      plan.riskZones = Array.isArray(critique.riskZones) ? critique.riskZones : [];
      if (rejectedByPorcupine) {
        plan.criticReason = (critique.reasons ?? []).join(' ');
        setPreviousPlan(plan);
        setShowSandstorm(true);
        warAudio.playReject();
        window.setTimeout(() => setShowSandstorm(false), 1600);
      }

      stream.push({
        id: `msg-porcupine-${Date.now()}`,
        agentId: 'porcupine',
        stage: 'critique',
        text: String(critique.text || 'Reviewed plan for trap risks and drift.'),
        reasoningSummary: String(critique.reasoningSummary || ''),
        contribution: rejectedByPorcupine
          ? `Rejected plan: ${plan.criticReason}`
          : 'Approved funnel and risk profile.',
        citations: porcCitations,
        statusAfter: rejectedByPorcupine ? 'Objects' : 'Agrees',
        focusMarkerId: scoutReport.markers[0]?.id,
        timestamp: new Date().toISOString(),
      });

      // Deterministic Tortoise Pre-check before Revision / Callouts
      let tCheck = runTortoiseAttackChecks({
        plan,
        player: playerData,
        knowledgeBase,
        village: villageData,
        isDemoMode: false,
      });

      // Stage 3: Revision + Falcon Callouts (runs whenever rejected or Tortoise failed, AND prepares Falcon callouts)
      const stage3 = await runAttackCouncilStage({
        stage: 'revise_and_callouts',
        scoutReport: { markers: scoutReport.markers },
        playerData,
        previousPlan: plan,
        critiqueReason: rejectedByPorcupine ? plan.criticReason : '',
        tortoiseFeedback: tCheck.verdict !== 'APPROVED' ? tCheck.summary : '',
        knowledgeByAgent: { jackal: kbByAgent.jackal, falcon: kbByAgent.falcon },
      });

      const revised = normalizeAttackPlanFromApi(
        stage3.revisedPlan ?? plan,
        `plan-v2-${Date.now()}`,
        rejectedByPorcupine ? 'Revised Battle Plan' : 'Final Battle Plan'
      );
      revised.riskZones = plan.riskZones;
      revised.callouts = Array.isArray(stage3.callouts) ? stage3.callouts : [];
      if (stage3.emergencies) {
        revised.emergencies = {
          'Funnel Failed': stage3.emergencies.funnelFailed || revised.emergencies['Funnel Failed'],
          'Hero in Danger': stage3.emergencies.heroInDanger || revised.emergencies['Hero in Danger'],
          'Troops Drifting':
            stage3.emergencies.troopsDrifting || revised.emergencies['Troops Drifting'],
          'Time Running Low':
            stage3.emergencies.timeRunningLow || revised.emergencies['Time Running Low'],
        };
      }

      plan = revised;

      stream.push({
        id: `msg-rev-${Date.now()}`,
        agentId: 'jackal',
        stage: 'revision',
        text: String(stage3.jackalMessage || 'Finalized plan with clean funnel and timings.'),
        reasoningSummary: String(stage3.jackalReasoning || ''),
        contribution: 'Delivered final battle plan.',
        citations: validateCitations(stage3.citations ?? [], allProvidedKb).valid,
        statusAfter: 'Agrees',
        timestamp: new Date().toISOString(),
      });

      // Final Deterministic Tortoise Verification (cannot override failed checks)
      tCheck = runTortoiseAttackChecks({
        plan,
        player: playerData,
        knowledgeBase,
        village: villageData,
        isDemoMode: false,
      });

      stream.push({
        id: `msg-tortoise-${Date.now()}`,
        agentId: 'tortoise',
        stage: 'verdict',
        text: `${tCheck.verdict}: ${tCheck.summary}`,
        reasoningSummary: tCheck.checks.map((c) => `${c.label}: ${c.detail}`).join(' '),
        contribution: `Final deterministic verdict: ${tCheck.verdict}`,
        citations: tCheck.checks
          .map((c) => c.sourceEntryId)
          .filter((x): x is string => Boolean(x)),
        statusAfter: tCheck.verdict === 'NOT APPROVED' ? 'Objects' : 'Agrees',
        timestamp: new Date().toISOString(),
      });

      stream.push({
        id: `msg-falcon-${Date.now()}`,
        agentId: 'falcon',
        stage: 'callouts',
        text: String(
          stage3.falconMessage || 'Timed callouts and emergency backups are armed for Live Raid.'
        ),
        reasoningSummary: `Prepared ${plan.callouts.length} timed raid callouts and 4 instant emergency responses.`,
        contribution: 'Armed Blueprint Replay and Live Raid voice script.',
        citations: [],
        statusAfter: 'Agrees',
        timestamp: new Date().toISOString(),
      });

      setActivePlan(plan);
      setTortoiseAttackResult(tCheck);
      setCouncilMessages(stream);
      setVisibleMessageCount(1);

      if (tCheck.verdict === 'APPROVED') {
        setShowApprovalBurst(true);
        warAudio.playApprove();
      }
    } catch (err) {
      warAudio.playReject();
      setCouncilError(
        err instanceof Error
          ? err.message
          : 'Attack Council failed. No agent responses were faked — retry once ready.'
      );
    } finally {
      setIsRunningCouncil(false);
    }
  };

  const handleOpenCitation = (entryId: string) => {
    warAudio.playClick();
    setHighlightedEntryId(entryId);
    setScreen('library');
  };

  const navItems: Array<{ id: ScreenId; label: string; icon: React.ComponentType<{ size?: number }> }> = [
    { id: 'camp', label: 'Kingdom', icon: Home },
    { id: 'scout', label: 'Scouting', icon: Compass },
    { id: 'warroom', label: 'War Room', icon: Swords },
    { id: 'liveraid', label: 'Live Raid', icon: Shield },
    { id: 'village', label: 'Planner', icon: Hammer },
    { id: 'library', label: 'Library', icon: BookOpen },
  ];

  return (
    <div
      className={`game-shell min-h-screen flex flex-col screen-${screen} bg-[#F7F8F6] text-[#24364B] ${
        reducedMotion ? 'reduced-motion' : ''
      } ${isDemoMode ? 'pb-28' : ''}`}
    >
      {/* Compact application header */}
      <header className="wc-header sticky top-0 z-30 px-3 sm:px-5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            warAudio.playClick();
            setScreen('camp');
          }}
          className="wc-brand flex items-center gap-2 font-display text-lg sm:text-xl font-extrabold whitespace-nowrap shrink-0 transition-colors"
        >
          <span className="app-shield" aria-hidden="true"><span /></span>
          <span>WAR COUNCIL</span>
        </button>

        {/* Zone 2: 5 Concise Single-Line Navigation Links */}
        <nav className="wc-nav hidden md:flex items-center gap-6">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                warAudio.playSfx('navigation');
                setScreen(item.id);
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                screen === item.id ||
                (item.id === 'scout' && screen === 'confirm') ||
                (item.id === 'warroom' && screen === 'replay')
                  ? 'border-[#76B82A] text-[#24364B]'
                  : 'border-transparent hover:text-[#1A1C30]'
              }`}
              aria-current={screen === item.id || (item.id === 'scout' && screen === 'confirm') || (item.id === 'warroom' && screen === 'replay') ? 'page' : undefined}
            >
              <item.icon size={15} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <CouncilSelector value={councilSelection} onChange={setCouncilSelection} />
          <button
            type="button"
            className="wc-settings-button"
            aria-label="Open audio and display settings"
            aria-expanded={settingsOpen}
            onClick={() => {
              warAudio.playSfx('toggle');
              setSettingsOpen((open) => !open);
            }}
          >
            <Settings size={18} aria-hidden="true" />
          </button>
          {settingsOpen && (
            <div className="wc-settings-popover" role="dialog" aria-label="Audio settings">
              <div className="wc-settings-heading">Game Audio</div>
              <label className="wc-setting-row">
                <span><Music2 size={15} /> Kingdom Music</span>
                <input
                  type="checkbox"
                  checked={musicEnabled}
                  onChange={(event) => {
                    const enabled = event.target.checked;
                    setMusicEnabled(enabled);
                    window.localStorage.setItem('warcouncil_music_enabled', String(enabled));
                    warAudio.setMusicEnabled(enabled);
                  }}
                />
              </label>
              <label className="wc-volume-row">
                <span>Music Volume</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={Math.round(musicVolume * 100)}
                  onChange={(event) => setMusicVolume(Number(event.target.value) / 100)}
                />
              </label>
              <label className="wc-setting-row">
                <span>{muted ? <VolumeX size={15} /> : <Volume2 size={15} />} Interface Sounds</span>
                <input
                  type="checkbox"
                  checked={!muted}
                  onChange={(event) => {
                    warAudio.playSfx('toggle');
                    setMuted(!event.target.checked);
                  }}
                />
              </label>
              <label className="wc-volume-row">
                <span>Effects Volume</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={Math.round(sfxVolume * 100)}
                  onChange={(event) => setSfxVolume(Number(event.target.value) / 100)}
                />
              </label>
            </div>
          )}
          {isDemoMode && (
            <button
              type="button"
              onClick={() => handleExitDemo('scout')}
              className="hidden text-xs font-semibold text-[#737B70] sm:inline-flex"
            >
              Exit demo
            </button>
          )}
        </div>
      </header>

      {/* Mobile Nav Bar */}
      <div className="wc-mobile-nav md:hidden border-b px-3 py-1.5 flex items-center gap-1 overflow-x-auto">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              warAudio.playSfx('navigation');
              setScreen(item.id);
            }}
            className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap ${
              screen === item.id ? 'bg-[#1A1C30] text-[#F6EFE4]' : 'text-[#59473A]'
            }`}
          >
            <item.icon size={13} aria-hidden="true" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* Main Screen Content */}
      <main className="flex-1">
        {screen === 'camp' && (
          <WarCampScreen
            onNavigate={setScreen}
            onStartDemo={handleStartDemo}
            lowGraphics={lowGraphics}
            reducedMotion={reducedMotion}
            playerData={activePlayerData}
            knowledgeBase={activeKnowledgeBase}
            scoutReport={activeScoutReport}
            onScoutComplete={(report) => {
              setScoutReport(report);
              setScreen('confirm');
            }}
            isDemoMode={isDemoMode}
          />
        )}

        {screen === 'scout' && (
          <ScoutingScreen
            playerData={activePlayerData}
            onUpdatePlayerData={setPlayerData}
            villageData={activeVillageData}
            knowledgeBase={activeKnowledgeBase}
            scoutReport={activeScoutReport}
            onScoutComplete={(report) => {
              setScoutReport(report);
              setScreen('confirm');
            }}
            onOpenImportModal={() => setImportModalOpen(true)}
            onOpenLibrary={() => setScreen('library')}
            isDemoMode={isDemoMode}
          />
        )}

        {screen === 'confirm' && (
          <ConfirmScoutScreen
            scoutReport={activeScoutReport}
            onUpdateMarkers={(markers: BaseMarker[]) => {
              if (!isDemoMode && scoutReport) {
                setScoutReport({ ...scoutReport, markers });
              }
            }}
            selectedMarkerId={selectedMarkerId}
            onSelectMarker={setSelectedMarkerId}
            layers={layers}
            onChangeLayers={setLayers}
            onConfirmAndConvene={() => {
              if (!isDemoMode && scoutReport) {
                setScoutReport({ ...scoutReport, confirmedByUser: true });
              }
              setScreen('warroom');
            }}
            onBackToScout={() => setScreen('scout')}
            lowGraphics={lowGraphics}
            reducedMotion={reducedMotion}
            demoHint={currentDemoScene?.demoHint}
          />
        )}

        {screen === 'warroom' && (
          <WarRoomScreen
            scoutReport={activeScoutReport}
            messages={isDemoMode ? demoCouncilMessages : councilMessages}
            visibleMessageCount={
              isDemoMode
                ? currentDemoScene?.messagesCount ?? demoCouncilMessages.length
                : visibleMessageCount
            }
            onChangeVisibleCount={setVisibleMessageCount}
            activePlan={effectiveAttackPlan}
            previousPlan={effectivePreviousPlan}
            tortoiseResult={effectiveTortoiseAttackResult}
            isRunningCouncil={isRunningCouncil}
            councilError={councilError}
            onRunRealCouncil={handleRunRealAttackCouncil}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            cameraPreset={cameraPreset}
            onChangeCameraPreset={setCameraPreset}
            layers={layers}
            onChangeLayers={setLayers}
            selectedMarkerId={selectedMarkerId}
            onSelectMarker={setSelectedMarkerId}
            onOpenCitation={handleOpenCitation}
            onGoToReplay={() => setScreen('replay')}
            onGoToLiveRaid={() => setScreen('liveraid')}
            onGoToScout={() => setScreen('scout')}
            lowGraphics={lowGraphics}
            reducedMotion={reducedMotion}
            showCompareDefault={Boolean(currentDemoScene?.showCompare)}
            showSandstorm={
              isDemoMode ? Boolean(currentDemoScene?.showSandstorm) : showSandstorm
            }
            showApprovalBurst={
              isDemoMode
                ? Boolean(currentDemoScene?.showApprovalBurst)
                : showApprovalBurst
            }
          />
        )}

        {screen === 'replay' && (
          <BlueprintReplayScreen
            scoutReport={activeScoutReport}
            plan={effectiveAttackPlan}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            cameraPreset={cameraPreset}
            onChangeCameraPreset={setCameraPreset}
            layers={layers}
            onChangeLayers={setLayers}
            selectedMarkerId={selectedMarkerId}
            onSelectMarker={setSelectedMarkerId}
            onGoToLiveRaid={() => setScreen('liveraid')}
            onGoToWarRoom={() => setScreen('warroom')}
            lowGraphics={lowGraphics}
            reducedMotion={reducedMotion}
            autoPlayOnMount={Boolean(currentDemoScene?.autoReplay)}
          />
        )}

        {screen === 'liveraid' && (
          <LiveRaidScreen
            plan={effectiveAttackPlan}
            scoutReport={activeScoutReport}
            onGoToWarRoom={() => setScreen('warroom')}
            simulatedEmergency={currentDemoScene?.liveEmergency ?? null}
            simulatedScreenShare={Boolean(currentDemoScene?.simulatedScreenShare)}
          />
        )}

        {screen === 'village' && (
          <VillagePlannerScreen
            villageData={activeVillageData}
            onUpdateVillageData={setVillageData}
            playerData={activePlayerData}
            knowledgeBase={activeKnowledgeBase}
            schedule={effectiveVillageSchedule}
            onChangeSchedule={setVillageSchedule}
            villageMessages={effectiveVillageMessages}
            onChangeVillageMessages={setVillageMessages}
            onOpenImportModal={() => setImportModalOpen(true)}
            onOpenCitation={handleOpenCitation}
            isDemoMode={isDemoMode}
          />
        )}

        {screen === 'library' && (
          <WarLibraryScreen
            entries={activeKnowledgeBase}
            onChangeEntries={setKnowledgeBase}
            highlightedEntryId={highlightedEntryId}
            onClearHighlight={() => setHighlightedEntryId(null)}
            playerData={activePlayerData}
            scoutReport={activeScoutReport}
            villageData={activeVillageData}
            isDemoMode={isDemoMode}
          />
        )}
      </main>

      {/* Quiet Utility Footer for Mute, Reduced Motion & Low Graphics (2D Fallback) */}
      <footer className="wc-footer border-t px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-[11px] sm:px-6">
        <div>
          WAR COUNCIL · Advisory Strategy Assistant · Clash strategy command
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={musicEnabled}
            onClick={() => {
              const next = !musicEnabled;
              setMusicEnabled(next);
              warAudio.setMusicEnabled(next);
            }}
            className="px-2.5 py-1 font-semibold flex items-center gap-1.5"
          >
            {musicEnabled ? <Music2 className="w-3.5 h-3.5 text-[#547c3f]" /> : <Music className="w-3.5 h-3.5" />}
            {musicEnabled ? 'Kingdom Music On' : 'Kingdom Music Off'}
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="px-2.5 py-1 rounded-lg bg-[#FFFBF4] border border-[#D9C7AE] font-semibold text-[#1A1C30] flex items-center gap-1.5"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-[#B93829]" /> : <Volume2 className="w-3.5 h-3.5 text-[#1A8885]" />}
            {muted ? 'Audio Muted' : 'Audio On'}
          </button>

          <button
            type="button"
            onClick={() => setReducedMotion((r) => !r)}
            className={`px-2.5 py-1 rounded-lg border font-semibold flex items-center gap-1.5 ${
              reducedMotion
                ? 'bg-[#1A1C30] text-[#F6EFE4] border-[#1A1C30]'
                : 'bg-[#FFFBF4] text-[#1A1C30] border-[#D9C7AE]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {reducedMotion ? 'Reduced Motion: On' : 'Reduced Motion: Off'}
          </button>

          <button
            type="button"
            onClick={() => setLowGraphics((g) => !g)}
            className={`px-2.5 py-1 rounded-lg border font-semibold flex items-center gap-1.5 ${
              lowGraphics
                ? 'bg-[#1A1C30] text-[#F6EFE4] border-[#1A1C30]'
                : 'bg-[#FFFBF4] text-[#1A1C30] border-[#D9C7AE]'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            {lowGraphics ? 'Low Graphics (2D): On' : '3D Graphics: On'}
          </button>
        </div>
      </footer>

      {/* Import Village / Official Player API Sync Modal */}
      <VillageImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        playerData={playerData}
        villageData={villageData}
        codeMap={codeMap}
        onSaveCodeMap={setCodeMap}
        onApply={(nextPlayer, nextVillage) => {
          setPlayerData(nextPlayer);
          setVillageData(nextVillage);
        }}
      />

      {/* Full Demo 17-Scene Dock */}
      {isDemoMode && (
        <DemoDock
          sceneIndex={demoSceneIndex}
          autoPlay={demoAutoPlay}
          speed={demoSpeed}
          onToggleAutoPlay={() => setDemoAutoPlay((a) => !a)}
          onPrev={() => {
            setDemoAutoPlay(false);
            applyDemoScene(demoSceneIndex - 1);
          }}
          onNext={() => {
            setDemoAutoPlay(false);
            applyDemoScene(demoSceneIndex + 1);
          }}
          onRestart={handleRestartDemo}
          onJumpToScene={(idx) => {
            setDemoAutoPlay(false);
            applyDemoScene(idx);
          }}
          onChangeSpeed={setDemoSpeed}
          onExit={() => handleExitDemo('camp')}
          onTryWithMyBase={() => handleExitDemo('scout')}
        />
      )}
    </div>
  );
}
