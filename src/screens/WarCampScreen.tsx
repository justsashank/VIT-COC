import React from 'react';
import { ArrowRight, BookOpen, Crown, Swords, Compass, Shield, Users, Music2 } from 'lucide-react';
import { HomeUpload } from '../components/HomeUpload';
import type { KnowledgeEntry, PlayerData, ScoutReport, ScreenId } from '../types/warCouncil';
import { warAudio } from '../utils/audio';

interface WarCampScreenProps {
  onNavigate: (screen: ScreenId) => void;
  onStartDemo: () => void;
  lowGraphics: boolean;
  reducedMotion: boolean;
  playerData: PlayerData;
  knowledgeBase: KnowledgeEntry[];
  scoutReport: ScoutReport | null;
  onScoutComplete: (report: ScoutReport) => void;
  isDemoMode: boolean;
}

const specialists = [
  ['H', 'Hawk', 'Reconnaissance', 'hawk'], ['F', 'Fox', 'Tactics', 'fox'], ['O', 'Owl', 'Strategy', 'owl'],
  ['L', 'Lion', 'Command', 'lion'], ['J', 'Jackal', 'Planning', 'jackal'], ['P', 'Porcupine', 'Defense', 'porcupine'],
  ['T', 'Tortoise', 'Validation', 'tortoise'], ['C', 'Camel', 'Resources', 'camel'], ['W', 'Wolf', 'Strategy', 'wolf'], ['A', 'Falcon', 'Coordination', 'falcon'],
] as const;
const stages = ['Reconnaissance', 'Intelligence', 'Deliberation', 'Strategy', 'Validation', 'Battle Ready'];

export const WarCampScreen: React.FC<WarCampScreenProps> = ({ onNavigate, onStartDemo, lowGraphics, reducedMotion, playerData, knowledgeBase, scoutReport, onScoutComplete, isDemoMode }) => (
  <section className={`kingdom-home game-home ${lowGraphics ? 'kingdom-home-static' : ''} ${reducedMotion ? 'kingdom-home-reduced' : ''}`}>
    <div className="kingdom-home-art" aria-hidden="true" /><div className="kingdom-home-shade" aria-hidden="true" /><div className="kingdom-home-grain" aria-hidden="true" />
    <aside className="game-council-ribbon"><span className="ribbon-heading">FULL WAR<br/>COUNCIL</span><span className="ribbon-count"><Users size={13}/> 10 Specialists</span><div className="ribbon-faces">{specialists.map(([face,name],i)=><span title={name} key={i}>{face}</span>)}</div></aside>
    <aside className="game-progress"><h3><Compass size={20}/> Mission Progress</h3>{stages.map((s,i)=><div className={`progress-step ${i===0?'is-current':''}`} key={s}><i/><span>{s}</span></div>)}</aside>
    <div className="game-hero">
      <div className="game-crown"><span/> <Crown size={34}/><span/></div>
      <h1>Your Kingdom awaits its next victory.</h1>
      <p>Command your war council. Study enemy defences. Prepare your winning strategy.</p>
    </div>
    <div className="game-mission">
      <div className="game-scroll-title"><span>✦</span><h2>Begin Reconnaissance</h2><span>✦</span></div>
      <p className="game-mission-subtitle">Bring an enemy village into the war room.</p>
      <div className="game-upload"><HomeUpload playerData={playerData} knowledgeBase={knowledgeBase} scoutReport={scoutReport} onScoutComplete={onScoutComplete} isDemoMode={isDemoMode}/></div>
    </div>
    <section className="game-specialists"><div className="specialists-title"><span/><b>Your War Council</b><span/></div><div className="specialist-grid">{specialists.map(([face,name,role])=><div className="specialist-card" key={name}><div className="specialist-portrait">{face}</div><strong>{name}</strong><small>{role}</small></div>)}</div></section>
    <button className="game-explore" onClick={()=>{warAudio.playClick();onStartDemo();}}><Shield size={18}/> Explore the Kingdom <ArrowRight size={16}/></button>
    <button className="game-library" onClick={()=>onNavigate('library')}><BookOpen size={15}/> War Library</button>
  </section>
);
