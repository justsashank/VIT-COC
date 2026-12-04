import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ImagePlus, Radar, RefreshCw, Replace, Trash2, Upload } from 'lucide-react';
import type { KnowledgeEntry, PlayerData, ScoutReport } from '../types/warCouncil';
import { retrieveKnowledgeForAgent, validateCitations } from '../utils/retrieval';
import { scoutBaseWithHawk } from '../utils/api';
import { warAudio } from '../utils/audio';

interface HomeUploadProps {
  playerData: PlayerData;
  knowledgeBase: KnowledgeEntry[];
  scoutReport: ScoutReport | null;
  onScoutComplete: (report: ScoutReport) => void;
  isDemoMode: boolean;
}

export const HomeUpload: React.FC<HomeUploadProps> = ({
  playerData,
  knowledgeBase,
  scoutReport,
  onScoutComplete,
  isDemoMode,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState(scoutReport?.imageDataUrl || '');
  const [imgDims, setImgDims] = useState({
    w: scoutReport?.imageWidth || 1200,
    h: scoutReport?.imageHeight || 900,
  });
  const [dragging, setDragging] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (scoutReport?.imageDataUrl) setPreviewUrl(scoutReport.imageDataUrl);
  }, [scoutReport]);

  const loadFile = (file?: File) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      warAudio.playSfx('error');
      setError('Choose a PNG, JPG or WebP screenshot.');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        setImgDims({ w: img.naturalWidth || 1200, h: img.naturalHeight || 900 });
        setPreviewUrl(dataUrl);
        warAudio.playSfx('upload');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const removeImage = () => {
    warAudio.playSfx('click');
    setPreviewUrl('');
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const runScout = async () => {
    if (!previewUrl) {
      warAudio.playSfx('error');
      setError('Upload an enemy base screenshot first.');
      return;
    }
    warAudio.playSfx('analysis');
    setScanning(true);
    setError(null);
    try {
      const hawkEntries = retrieveKnowledgeForAgent({
        agentId: 'hawk',
        query: 'Scattershot Inferno Tower Air Defense Eagle Artillery Monolith Clan Castle',
        entries: knowledgeBase,
        townHall: playerData.townHall,
        isDemoMode,
        limit: 8,
      });
      const result = await scoutBaseWithHawk({
        imageDataUrl: previewUrl,
        townHall: playerData.townHall,
        knowledgeEntries: hawkEntries,
      });
      const { valid: validCitations } = validateCitations(result.citations ?? [], hawkEntries);
      const cleanedMarkers = (result.markers ?? []).map((marker, index) => ({
        id: marker.id || `hawk-${index + 1}`,
        type: marker.type || 'Other Defence',
        x: Math.max(0.02, Math.min(0.98, Number(marker.x) || 0.5)),
        y: Math.max(0.02, Math.min(0.98, Number(marker.y) || 0.5)),
        confidence: marker.confidence === 'Unsure' ? ('Unsure' as const) : ('Estimated' as const),
        note: marker.note || '',
      }));
      warAudio.playApprove();
      onScoutComplete({
        imageDataUrl: previewUrl,
        imageWidth: imgDims.w,
        imageHeight: imgDims.h,
        markers: cleanedMarkers,
        weakSides: result.weakSides ?? [],
        unclearAreas: result.unclearAreas ?? [],
        citations: validCitations,
        confirmedByUser: false,
      });
    } catch (caught) {
      warAudio.playReject();
      setError(caught instanceof Error ? caught.message : 'Hawk Scout could not analyze this screenshot.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="w-full">
      <div
        className={`home-upload relative min-h-[290px] sm:min-h-[330px] rounded-[22px] border-2 border-dashed transition-all ${
          dragging ? 'home-upload-dragging' : ''
        } ${previewUrl ? 'home-upload-preview' : ''}`}
        onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          loadFile(event.dataTransfer.files?.[0]);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => loadFile(event.target.files?.[0])}
        />

        {previewUrl ? (
          <>
            <img src={previewUrl} alt="Uploaded enemy village" className="absolute inset-0 h-full w-full object-contain" />
            <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-2 p-3 bg-white/95 border-t border-[#E5E7E2]">
              <span className="text-xs font-medium text-[#737B70]">{imgDims.w} x {imgDims.h} px</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => inputRef.current?.click()} className="home-icon-button">
                  <Replace className="w-4 h-4" /> Replace
                </button>
                <button type="button" onClick={removeImage} className="home-icon-button home-icon-button-danger">
                  <Trash2 className="w-4 h-4" /> Remove
                </button>
              </div>
            </div>
            {scanning && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#24364B]/45">
                <div className="absolute left-0 right-0 h-16 animate-scan-line bg-gradient-to-b from-transparent via-[#76B82A]/70 to-transparent" />
                <div className="relative rounded-lg border border-[#E5E7E2] bg-white px-4 py-2.5 text-sm font-semibold text-[#24364B] flex items-center gap-2 shadow-sm">
                  <Radar className="w-4 h-4 animate-spin text-[#315D24]" />
                  Analysing screenshot…
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <div className="upload-icon mb-4">
              <Upload className="w-5 h-5" />
            </div>
            <h2 className="font-display text-xl sm:text-[22px] font-bold tracking-[-0.02em] text-[#24364B]">Begin Reconnaissance</h2>
            <p className="mt-2 text-sm text-[#737B70]">Bring an enemy village into the war room.</p>
            <p className="mt-1 text-xs font-medium text-[#737B70]">Drop your screenshot or browse files</p>
            <p className="mt-1 text-xs font-medium uppercase tracking-wide text-[#737B70]">PNG · JPG · WEBP</p>
            <button type="button" onClick={() => inputRef.current?.click()} className="mt-5 home-browse-button">
              <ImagePlus className="w-4 h-4" /> Browse files
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#B93829]/25 bg-[#FEE2E2] px-3 py-2.5 text-sm text-[#9F3025]">
          <AlertTriangle className="mt-0.5 w-4 h-4 shrink-0" />
          <div className="flex-1">{error}</div>
          {previewUrl && (
            <button type="button" onClick={runScout} className="flex items-center gap-1 font-bold underline">
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          )}
        </div>
      )}

      {previewUrl && (
        <button
          type="button"
          disabled={scanning}
          onClick={runScout}
          className="mt-4 w-full home-primary-button"
        >
          <Radar className="w-5 h-5" />
          {scanning ? 'Analysing Screenshot…' : 'Analyse Screenshot'}
        </button>
      )}
    </div>
  );
};
