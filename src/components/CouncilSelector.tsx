import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check, Users } from 'lucide-react';
import { AGENT_ORDER, AGENTS } from '../data/agents';
import type { AgentId } from '../types/warCouncil';
import { AgentAvatar } from './AgentAvatar';

interface CouncilSelectorProps {
  value: AgentId | 'full';
  onChange: (value: AgentId | 'full') => void;
}

export const CouncilSelector: React.FC<CouncilSelectorProps> = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const selectedName = value === 'full' ? 'Full War Council' : AGENTS[value].name;

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="council-trigger"
      >
        {value === 'full' ? <Users className="w-4 h-4 text-[#315D24]" /> : <AgentAvatar agentId={value} size={28} />}
        <span>{selectedName}</span>
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="listbox" className="council-menu">
          <button
            type="button"
            role="option"
            aria-selected={value === 'full'}
            onClick={() => { onChange('full'); setOpen(false); }}
            className={`council-option ${value === 'full' ? 'council-option-selected' : ''}`}
          >
            <div className="council-option-icon"><Users className="w-5 h-5" /></div>
            <div className="min-w-0"><div className="font-bold">Full War Council</div><div className="text-xs opacity-75">All 10 specialist agents</div></div>
            {value === 'full' && <Check className="council-option-check" />}
          </button>
          {AGENT_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              role="option"
              aria-selected={value === id}
              onClick={() => { onChange(id); setOpen(false); }}
              className={`council-option ${value === id ? 'council-option-selected' : ''}`}
            >
              <AgentAvatar agentId={id} size={36} />
              <div className="min-w-0">
                <div className="font-bold">{AGENTS[id].name}</div>
                <div className="text-xs opacity-75 truncate">{AGENTS[id].roleSummary}</div>
              </div>
              {value === id && <Check className="council-option-check" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
