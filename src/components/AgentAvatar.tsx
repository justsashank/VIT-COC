import React from 'react';
import { AGENTS } from '../data/agents';
import type { AgentId, AgentStatus } from '../types/warCouncil';

interface AgentAvatarProps {
  agentId: AgentId;
  status?: AgentStatus;
  size?: number;
  bristling?: boolean;
  className?: string;
}

/**
 * Original Canyon Kingdom geometric cartoon-fantasy animal totems for all 10 generals.
 * Zero external assets; expressive state reactions (Speaking, Thinking, Objects/Bristling).
 */
export const AgentAvatar: React.FC<AgentAvatarProps> = ({
  agentId,
  status = 'Waiting',
  size = 48,
  bristling = false,
  className = '',
}) => {
  const profile = AGENTS[agentId];
  const isSpeaking = status === 'Speaking';
  const isObjecting = status === 'Objects' || bristling;

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 select-none transition-transform duration-200 ${
        isSpeaking ? 'scale-105' : ''
      } ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: profile.bgTint,
        border: `2.5px solid ${isObjecting ? '#B93829' : profile.color}`,
        boxShadow: isSpeaking
          ? `0 0 0 3px ${profile.color}44, 0 3px 8px rgba(26,28,48,0.18)`
          : '0 2px 0 rgba(26,28,48,0.12)',
      }}
      aria-label={`${profile.name} (${profile.title})`}
    >
      <svg
        viewBox="0 0 64 64"
        width={size * 0.86}
        height={size * 0.86}
        className="overflow-visible"
      >
        {agentId === 'hawk' && (
          <g>
            {/* Desert Hawk crest & beak */}
            <polygon points="14,34 32,10 50,34 44,50 20,50" fill="#D97706" stroke="#1A1C30" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="22,22 32,14 42,22 38,34 26,34" fill="#FFFBF4" />
            <polygon points="28,31 36,31 32,45" fill="#F2B154" stroke="#1A1C30" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="24" cy="27" r="2.8" fill="#1A1C30" />
            <circle cx="40" cy="27" r="2.8" fill="#1A1C30" />
            <path d="M18 22 L28 25 M46 22 L36 25" stroke="#1A1C30" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}

        {agentId === 'jackal' && (
          <g>
            {/* Canyon Jackal tall ears & sharp tactical mask */}
            <polygon points="14,30 18,6 28,24" fill="#C8553D" stroke="#1A1C30" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="50,30 46,6 36,24" fill="#C8553D" stroke="#1A1C30" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="16,28 32,20 48,28 42,50 32,54 22,50" fill="#C8553D" stroke="#1A1C30" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="24,38 32,34 40,38 32,52" fill="#F6EFE4" />
            <circle cx="25" cy="32" r="2.6" fill="#1A1C30" />
            <circle cx="39" cy="32" r="2.6" fill="#1A1C30" />
            <polygon points="29,44 35,44 32,48" fill="#1A1C30" />
          </g>
        )}

        {agentId === 'fox' && (
          <g>
            {/* Red Canyon Fox wide ears & white cheeks */}
            <polygon points="10,28 16,10 29,23" fill="#E87A35" stroke="#1A1C30" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="54,28 48,10 35,23" fill="#E87A35" stroke="#1A1C30" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="12,32 32,20 52,32 32,54" fill="#E87A35" stroke="#1A1C30" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="14,34 26,38 32,52 20,46" fill="#FFFBF4" />
            <polygon points="50,34 38,38 32,52 44,46" fill="#FFFBF4" />
            <circle cx="24" cy="32" r="2.5" fill="#1A1C30" />
            <circle cx="40" cy="32" r="2.5" fill="#1A1C30" />
            <circle cx="32" cy="48" r="3" fill="#1A1C30" />
          </g>
        )}

        {agentId === 'owl' && (
          <g>
            {/* Mesa Owl spectacles & ear tufts */}
            <polygon points="16,22 14,10 26,18" fill="#5B4B9E" stroke="#1A1C30" strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="48,22 50,10 38,18" fill="#5B4B9E" stroke="#1A1C30" strokeWidth="2.2" strokeLinejoin="round" />
            <ellipse cx="32" cy="36" rx="19" ry="18" fill="#5B4B9E" stroke="#1A1C30" strokeWidth="2.4" />
            <circle cx="24" cy="33" r="7.5" fill="#FFFBF4" stroke="#1A1C30" strokeWidth="2" />
            <circle cx="40" cy="33" r="7.5" fill="#FFFBF4" stroke="#1A1C30" strokeWidth="2" />
            <circle cx="24" cy="33" r="3.2" fill="#1A1C30" />
            <circle cx="40" cy="33" r="3.2" fill="#1A1C30" />
            <polygon points="29,39 35,39 32,46" fill="#F2B154" stroke="#1A1C30" strokeWidth="1.8" />
          </g>
        )}

        {agentId === 'lion' && (
          <g>
            {/* Sunmane Lion radial mane */}
            <polygon
              points="32,6 40,12 50,12 52,22 58,32 52,42 50,52 40,52 32,58 24,52 14,52 12,42 6,32 12,22 14,12 24,12"
              fill="#B45309"
              stroke="#1A1C30"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="33" r="14" fill="#F4A259" stroke="#1A1C30" strokeWidth="2.2" />
            <circle cx="26" cy="30" r="2.5" fill="#1A1C30" />
            <circle cx="38" cy="30" r="2.5" fill="#1A1C30" />
            <polygon points="28,36 36,36 32,41" fill="#1A1C30" />
            <path d="M26 43 Q32 46 38 43" fill="none" stroke="#1A1C30" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}

        {agentId === 'porcupine' && (
          <g>
            {/* Quill Porcupine — quills flare dramatically when objecting/bristling */}
            <g
              style={{
                transformOrigin: '32px 32px',
                transform: isObjecting ? 'scale(1.22)' : 'scale(1)',
                transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <line x1="32" y1="30" x2="10" y2="10" stroke="#1A1C30" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="32" y1="30" x2="22" y2="5" stroke="#B93829" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="32" y1="30" x2="32" y2="4" stroke="#1A1C30" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="32" y1="30" x2="42" y2="5" stroke="#B93829" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="32" y1="30" x2="54" y2="10" stroke="#1A1C30" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="32" y1="32" x2="6" y2="24" stroke="#B93829" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="32" y1="32" x2="58" y2="24" stroke="#B93829" strokeWidth="3.5" strokeLinecap="round" />
            </g>
            <ellipse cx="32" cy="38" rx="16" ry="14" fill="#9D3B27" stroke="#1A1C30" strokeWidth="2.4" />
            <ellipse cx="32" cy="43" rx="9" ry="7" fill="#F6EFE4" />
            <circle cx="25" cy="35" r="2.5" fill="#1A1C30" />
            <circle cx="39" cy="35" r="2.5" fill="#1A1C30" />
            <path d="M21 30 L28 33 M43 30 L36 33" stroke="#1A1C30" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="32" cy="42" r="3" fill="#1A1C30" />
          </g>
        )}

        {agentId === 'tortoise' && (
          <g>
            {/* Ironback Tortoise turquoise ceramic shell crown & calm glasses */}
            <path d="M12 42 C12 20, 52 20, 52 42 Z" fill="#1A8885" stroke="#1A1C30" strokeWidth="2.4" />
            <polygon points="24,26 40,26 44,36 20,36" fill="#2BB3A9" stroke="#1A1C30" strokeWidth="1.6" />
            <circle cx="32" cy="43" r="11" fill="#84A98C" stroke="#1A1C30" strokeWidth="2.4" />
            <rect x="22" y="38" width="8" height="6" rx="2" fill="#FFFBF4" stroke="#1A1C30" strokeWidth="1.8" />
            <rect x="34" y="38" width="8" height="6" rx="2" fill="#FFFBF4" stroke="#1A1C30" strokeWidth="1.8" />
            <line x1="30" y1="41" x2="34" y2="41" stroke="#1A1C30" strokeWidth="1.8" />
            <circle cx="26" cy="41" r="1.6" fill="#1A1C30" />
            <circle cx="38" cy="41" r="1.6" fill="#1A1C30" />
            <path d="M27 49 Q32 51 37 49" fill="none" stroke="#1A1C30" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}

        {agentId === 'camel' && (
          <g>
            {/* Caravan Camel warm gold trader */}
            <ellipse cx="17" cy="24" rx="5" ry="4" fill="#D4A359" stroke="#1A1C30" strokeWidth="2.2" />
            <ellipse cx="47" cy="24" rx="5" ry="4" fill="#D4A359" stroke="#1A1C30" strokeWidth="2.2" />
            <rect x="20" y="18" width="24" height="34" rx="11" fill="#E3B263" stroke="#1A1C30" strokeWidth="2.4" />
            <path d="M20 24 L44 24" stroke="#1A8885" strokeWidth="4" />
            <circle cx="26" cy="31" r="2.4" fill="#1A1C30" />
            <circle cx="38" cy="31" r="2.4" fill="#1A1C30" />
            <ellipse cx="32" cy="43" rx="9" ry="6" fill="#F6EFE4" stroke="#1A1C30" strokeWidth="1.8" />
            <circle cx="29" cy="42" r="1.4" fill="#1A1C30" />
            <circle cx="35" cy="42" r="1.4" fill="#1A1C30" />
          </g>
        )}

        {agentId === 'wolf' && (
          <g>
            {/* Ridge Wolf slate tactician */}
            <polygon points="15,29 19,8 29,22" fill="#4B5563" stroke="#1A1C30" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="49,29 45,8 35,22" fill="#4B5563" stroke="#1A1C30" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="14,32 32,18 50,32 44,50 32,54 20,50" fill="#6B7280" stroke="#1A1C30" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="22,38 32,34 42,38 32,52" fill="#F3F4F6" />
            <circle cx="25" cy="31" r="2.5" fill="#F2B154" stroke="#1A1C30" strokeWidth="1.2" />
            <circle cx="39" cy="31" r="2.5" fill="#F2B154" stroke="#1A1C30" strokeWidth="1.2" />
            <polygon points="29,44 35,44 32,48" fill="#1A1C30" />
          </g>
        )}

        {agentId === 'falcon' && (
          <g>
            {/* Peregrine Falcon streamlined teal aviator */}
            <polygon points="12,32 32,10 52,32 44,50 20,50" fill="#0F766E" stroke="#1A1C30" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="20,26 32,16 44,26 39,40 25,40" fill="#FFFBF4" />
            <path d="M18 32 L26 38 M46 32 L38 38" stroke="#1A1C30" strokeWidth="3" strokeLinecap="round" />
            <circle cx="25" cy="28" r="2.6" fill="#1A1C30" />
            <circle cx="39" cy="28" r="2.6" fill="#1A1C30" />
            <polygon points="28,33 36,33 32,45" fill="#E87A35" stroke="#1A1C30" strokeWidth="2" strokeLinejoin="round" />
          </g>
        )}
      </svg>
    </div>
  );
};
