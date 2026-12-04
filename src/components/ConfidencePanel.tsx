import React from 'react';
import { CheckCircle2, Compass, AlertTriangle, BookOpen } from 'lucide-react';
import { AGENTS } from '../data/agents';
import type { ConfidenceClaim, ConfidenceLevel } from '../types/warCouncil';

interface ConfidencePanelProps {
  claims: ConfidenceClaim[];
  onClickClaim?: (claim: ConfidenceClaim) => void;
  onOpenCitation?: (entryId: string) => void;
  title?: string;
}

const GROUPS: Array<{
  level: ConfidenceLevel;
  label: string;
  color: string;
  bg: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  {
    level: 'Verified',
    label: 'Verified',
    color: '#147A74',
    bg: '#E6F7F5',
    Icon: CheckCircle2,
  },
  {
    level: 'Estimated',
    label: 'Estimated',
    color: '#B45D09',
    bg: '#FEF3C7',
    Icon: Compass,
  },
  {
    level: 'Unsure',
    label: 'Unsure',
    color: '#B93829',
    bg: '#FEE2E2',
    Icon: AlertTriangle,
  },
];

export const ConfidencePanel: React.FC<ConfidencePanelProps> = ({
  claims,
  onClickClaim,
  onOpenCitation,
  title = 'Confidence Panel',
}) => {
  const counts = {
    Verified: claims.filter((c) => c.level === 'Verified').length,
    Estimated: claims.filter((c) => c.level === 'Estimated').length,
    Unsure: claims.filter((c) => c.level === 'Unsure').length,
  };

  return (
    <section className="ceramic-panel rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5D7C3]">
        <div>
          <h3 className="font-display text-base font-bold text-[#1A1C30]">
            {title}
          </h3>
          <p className="text-xs text-[#6B5A4C]">
            Honest verification breakdown — counts only, never a promised star or win chance.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-semibold tabular-nums">
          <span className="text-[#147A74]">Verified: {counts.Verified}</span>
          <span className="text-[#B45D09]">Estimated: {counts.Estimated}</span>
          <span className="text-[#B93829]">Unsure: {counts.Unsure}</span>
        </div>
      </div>

      {claims.length === 0 ? (
        <p className="text-sm text-[#6B5A4C] py-4">
          Run the council to populate verified, estimated, and unsure claims.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3">
          {GROUPS.map(({ level, label, color, bg, Icon }) => {
            const list = claims.filter((c) => c.level === level);
            return (
              <div key={level} className="space-y-2">
                <div
                  className="flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold"
                  style={{ backgroundColor: bg, color }}
                >
                  <span className="flex items-center gap-1.5">
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </span>
                  <span className="tabular-nums">{list.length}</span>
                </div>

                {list.length === 0 ? (
                  <p className="text-xs text-[#857363] px-1">None</p>
                ) : (
                  <div className="space-y-2">
                    {list.map((claim) => {
                      const agent = AGENTS[claim.agentId];
                      return (
                        <div
                          key={claim.id}
                          onClick={() => onClickClaim?.(claim)}
                          className={`p-2.5 rounded-xl bg-[#FAF4EA] border border-[#E5D7C3] text-xs space-y-1 transition-colors ${
                            onClickClaim ? 'cursor-pointer hover:border-[#1A8885]' : ''
                          }`}
                        >
                          <p className="font-semibold text-[#1A1C30]">
                            {claim.statement}
                          </p>
                          <p className="text-[#59473A] leading-snug">
                            {claim.reason}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#6B5A4C]">
                            <span>Agent: {agent?.name ?? claim.agentId}</span>
                            {claim.sourceEntryId && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenCitation?.(claim.sourceEntryId!);
                                }}
                                className="inline-flex items-center gap-1 font-mono text-[#1A8885] hover:underline"
                              >
                                <BookOpen className="w-3 h-3" />
                                {claim.sourceEntryId}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
