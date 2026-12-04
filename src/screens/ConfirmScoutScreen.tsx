import React from 'react';
import { CheckCircle2, AlertTriangle, ArrowRight, ArrowLeft } from 'lucide-react';
import { CouncilTable } from '../components/CouncilTable';
import { AgentAvatar } from '../components/AgentAvatar';
import type {
  BaseMarker,
  CameraPreset,
  CouncilViewMode,
  ScoutReport,
  TableLayerState,
} from '../types/warCouncil';
import { warAudio } from '../utils/audio';

interface ConfirmScoutScreenProps {
  scoutReport: ScoutReport | null;
  onUpdateMarkers: (markers: BaseMarker[]) => void;
  selectedMarkerId: string | null;
  onSelectMarker: (id: string | null) => void;
  layers: TableLayerState;
  onChangeLayers: (layers: TableLayerState) => void;
  onConfirmAndConvene: () => void;
  onBackToScout: () => void;
  lowGraphics: boolean;
  reducedMotion: boolean;
  demoHint?: string | null;
}

export const ConfirmScoutScreen: React.FC<ConfirmScoutScreenProps> = ({
  scoutReport,
  onUpdateMarkers,
  selectedMarkerId,
  onSelectMarker,
  layers,
  onChangeLayers,
  onConfirmAndConvene,
  onBackToScout,
  lowGraphics,
  reducedMotion,
  demoHint,
}) => {
  if (!scoutReport) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-extrabold text-[#1A1C30]">
          No Scout Report Yet
        </h1>
        <p className="text-sm text-[#59473A]">
          Upload an enemy base screenshot on the Scouting screen first, or start Full Demo Mode.
        </p>
        <button
          type="button"
          onClick={onBackToScout}
          className="canyon-btn px-5 py-2.5 rounded-xl bg-[#C8553D] text-white text-sm font-bold"
        >
          Go to Scouting
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <AgentAvatar agentId="hawk" status="Speaking" size={50} />
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#1A1C30]">
              Confirm Scout Report (Top View)
            </h1>
            <p className="text-sm text-[#59473A]">
              Drag markers to exact defences, add missing buildings, rename or delete before the Council debates.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToScout}
            className="px-4 py-2.5 rounded-xl bg-[#EFE3D0] hover:bg-[#DFCEB5] text-xs font-bold text-[#1A1C30] flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <button
            type="button"
            onClick={() => {
              warAudio.playApprove();
              onConfirmAndConvene();
            }}
            className="canyon-btn px-5 py-2.5 rounded-xl bg-[#1A8885] hover:bg-[#14706D] text-white font-display font-bold text-sm shadow-[0_3px_0_#0D4E4C] flex items-center gap-2 whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            Confirm Markers & Enter War Room
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {demoHint && (
        <div className="p-3.5 rounded-xl bg-[#FEF3C7] border border-[#F2B154] text-[#92400E] text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {demoHint}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-9">
          <CouncilTable
            scoutReport={scoutReport}
            viewMode={'top' as CouncilViewMode}
            onChangeViewMode={() => {}}
            editable
            onUpdateMarkers={onUpdateMarkers}
            selectedMarkerId={selectedMarkerId}
            onSelectMarker={onSelectMarker}
            layers={layers}
            onChangeLayers={onChangeLayers}
            cameraPreset={'overview' as CameraPreset}
            onChangeCameraPreset={() => {}}
            lowGraphics={lowGraphics}
            reducedMotion={reducedMotion}
          />
        </div>

        {/* Right Summary & Marker List */}
        <div className="lg:col-span-3 space-y-4">
          <div className="ceramic-panel rounded-2xl p-4 space-y-3">
            <h2 className="font-display text-sm font-bold text-[#1A1C30]">
              Scouted Markers ({scoutReport.markers.length})
            </h2>
            <div className="max-h-[250px] overflow-y-auto space-y-1.5 pr-1">
              {scoutReport.markers.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMarker(m.id)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors flex items-center justify-between ${
                    m.id === selectedMarkerId
                      ? 'bg-[#1A1C30] text-[#F6EFE4]'
                      : 'bg-[#FAF4EA] hover:bg-[#EFE3D0] text-[#1A1C30]'
                  }`}
                >
                  <span className="font-semibold truncate">{m.type}</span>
                  <span className="font-mono text-[11px] opacity-75 tabular-nums">
                    {m.x.toFixed(2)}, {m.y.toFixed(2)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="ceramic-panel rounded-2xl p-4 space-y-2.5 text-xs">
            <h3 className="font-display font-bold text-[#1A1C30]">Hawk Notes</h3>
            {scoutReport.weakSides.length > 0 && (
              <div>
                <div className="font-semibold text-[#147A74]">Potential Weak Sides</div>
                <ul className="list-disc pl-4 text-[#59473A] mt-0.5 space-y-0.5">
                  {scoutReport.weakSides.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
            {scoutReport.unclearAreas.length > 0 && (
              <div>
                <div className="font-semibold text-[#B45D09]">Unclear Areas (Honesty Note)</div>
                <ul className="list-disc pl-4 text-[#59473A] mt-0.5 space-y-0.5">
                  {scoutReport.unclearAreas.map((u, i) => (
                    <li key={i}>{u}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
