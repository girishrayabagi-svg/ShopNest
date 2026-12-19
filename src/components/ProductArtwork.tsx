import { useState } from 'react';
import { sanitizeImageUrl } from '../../shared/store';

interface ProductArtworkProps {
  artworkKey: string;
  imageUrl?: string;
  alt: string;
  className?: string;
}

const STUDIO_BG: Record<string, string> = {
  smartphone: 'from-[#e9eff8] via-[#f4f7fc] to-[#dde6f5]',
  earbuds: 'from-[#eef1f6] via-[#f8fafc] to-[#e1e7f0]',
  laptop: 'from-[#e7edf7] via-[#f4f7fb] to-[#d9e2f0]',
  shirt: 'from-[#f0f3f7] via-[#f8fafc] to-[#e4e9f2]',
  mixer: 'from-[#f5f1ec] via-[#faf8f5] to-[#e9e2d8]',
  serum: 'from-[#f8f1e6] via-[#fcf9f3] to-[#f1e1c8]',
  smartwatch: 'from-[#e8edf5] via-[#f4f7fb] to-[#dde4ef]',
  shoes: 'from-[#eef2f6] via-[#f8fafc] to-[#e2e8f0]',
  dumbbells: 'from-[#eceff3] via-[#f5f7f9] to-[#dfe4ea]',
  diffuser: 'from-[#f4efe9] via-[#faf7f3] to-[#e8dfd4]',
  dress: 'from-[#f7eff1] via-[#fcf8f9] to-[#eedde2]',
  watch: 'from-[#efede9] via-[#f8f7f4] to-[#e2ded7]',
  speaker: 'from-[#e9edf2] via-[#f4f6f9] to-[#dce2ea]',
  rice: 'from-[#f4f2e8] via-[#faf9f4] to-[#e7e2cd]',
  yogamat: 'from-[#eaf3ef] via-[#f4f9f7] to-[#d7e8e0]',
  chair: 'from-[#edf0f4] via-[#f6f8fa] to-[#e0e5ec]',
  sunglasses: 'from-[#f3efe8] via-[#faf8f4] to-[#e7dfd1]',
  band: 'from-[#eaedf4] via-[#f4f6fa] to-[#dce2ee]',
};

function renderVector(key: string) {
  switch (key) {
    case 'smartphone':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="sp-screen" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0f2964" />
              <stop offset="55%" stopColor="#1d65ea" />
              <stop offset="100%" stopColor="#56a7ff" />
            </linearGradient>
            <linearGradient id="sp-body" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="50%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          <ellipse cx="120" cy="204" rx="54" ry="9" fill="#0f172a" opacity="0.14" />
          <g transform="rotate(-6 120 120)">
            <rect x="78" y="34" width="84" height="164" rx="16" fill="url(#sp-body)" />
            <rect x="83" y="40" width="74" height="152" rx="12" fill="url(#sp-screen)" />
            <circle cx="120" cy="49" r="3" fill="#0f172a" />
            <path d="M83 130 C110 105, 134 150, 157 116 L157 180 C157 187, 152 192, 145 192 L95 192 C88 192, 83 187, 83 180 Z" fill="#fff" opacity="0.16" />
            <circle cx="110" cy="96" r="16" fill="#fff" opacity="0.22" />
            <rect x="94" y="152" width="52" height="5" rx="2.5" fill="#fff" opacity="0.85" />
            <rect x="104" y="163" width="32" height="4" rx="2" fill="#fff" opacity="0.55" />
          </g>
        </svg>
      );
    case 'earbuds':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="198" rx="64" ry="10" fill="#0f172a" opacity="0.12" />
          <rect x="64" y="114" width="112" height="76" rx="34" fill="#ffffff" stroke="#d4dce8" strokeWidth="2.5" />
          <path d="M64 140 Q120 152 176 140" fill="none" stroke="#cbd5e1" strokeWidth="2" />
          <rect x="108" y="150" width="24" height="4" rx="2" fill="#165ee0" />
          <circle cx="120" cy="166" r="3" fill="#10b981" />
          <g transform="translate(0,-6)">
            <ellipse cx="92" cy="84" rx="20" ry="16" fill="#1e293b" />
            <rect x="85" y="92" width="14" height="36" rx="7" fill="#334155" />
            <ellipse cx="83" cy="84" rx="6" ry="7" fill="#475569" />
            <ellipse cx="148" cy="84" rx="20" ry="16" fill="#1e293b" />
            <rect x="141" y="92" width="14" height="36" rx="7" fill="#334155" />
            <ellipse cx="157" cy="84" rx="6" ry="7" fill="#475569" />
          </g>
        </svg>
      );
    case 'laptop':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="lp-scr" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#102559" />
              <stop offset="100%" stopColor="#2f80ff" />
            </linearGradient>
          </defs>
          <ellipse cx="120" cy="186" rx="88" ry="10" fill="#0f172a" opacity="0.14" />
          <rect x="46" y="64" width="148" height="100" rx="9" fill="#1e293b" />
          <rect x="52" y="70" width="136" height="86" rx="5" fill="url(#lp-scr)" />
          <circle cx="120" cy="67" r="1.8" fill="#64748b" />
          <rect x="66" y="88" width="48" height="44" rx="5" fill="#fff" opacity="0.18" />
          <rect x="122" y="88" width="52" height="10" rx="3" fill="#fff" opacity="0.28" />
          <rect x="122" y="106" width="38" height="8" rx="3" fill="#fff" opacity="0.2" />
          <rect x="122" y="122" width="46" height="10" rx="3" fill="#ff9433" opacity="0.85" />
          <path d="M28 164 L212 164 L204 176 Q120 180 36 176 Z" fill="#cbd5e1" />
          <rect x="98" y="164" width="44" height="4" rx="2" fill="#94a3b8" />
        </svg>
      );
    case 'shirt':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="204" rx="62" ry="8" fill="#0f172a" opacity="0.1" />
          <path d="M84 52 L100 44 Q120 56 140 44 L156 52 L192 86 L168 112 L156 98 L156 190 Q120 196 84 190 L84 98 L72 112 L48 86 Z" fill="#315c9e" />
          <path d="M100 44 L120 74 L106 78 L92 50 Z" fill="#e2e8f0" />
          <path d="M140 44 L120 74 L134 78 L148 50 Z" fill="#f8fafc" />
          <line x1="120" y1="74" x2="120" y2="192" stroke="#22457a" strokeWidth="2.5" />
          {[92, 114, 136, 158, 178].map((y) => (
            <circle key={y} cx="120" cy={y} r="2.6" fill="#f8fafc" />
          ))}
          <path d="M132 98 h20 v18 q-10 5 -20 0 z" fill="#294e87" opacity="0.85" />
        </svg>
      );
    case 'mixer':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="204" rx="62" ry="9" fill="#0f172a" opacity="0.12" />
          <rect x="86" y="42" width="68" height="10" rx="5" fill="#1e293b" />
          <path d="M90 52 L150 52 L144 128 L96 128 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2" />
          <path d="M150 64 L168 64 Q176 64 176 74 L176 102 Q176 112 166 112 L146 112" fill="none" stroke="#1e293b" strokeWidth="7" strokeLinecap="round" />
          <rect x="82" y="128" width="76" height="64" rx="14" fill="#c2410c" />
          <rect x="82" y="160" width="76" height="32" rx="12" fill="#9a3412" />
          <circle cx="120" cy="156" r="14" fill="#f8fafc" />
          <line x1="120" y1="156" x2="128" y2="148" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
          <rect x="74" y="190" width="92" height="8" rx="4" fill="#1e293b" />
        </svg>
      );
    case 'serum':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="sr-gl" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#b45309" />
              <stop offset="40%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
          </defs>
          <ellipse cx="120" cy="204" rx="42" ry="8" fill="#78350f" opacity="0.16" />
          <rect x="108" y="34" width="24" height="24" rx="12" fill="#1e293b" />
          <rect x="98" y="56" width="44" height="16" rx="4" fill="#334155" />
          <rect x="84" y="80" width="72" height="118" rx="16" fill="url(#sr-gl)" />
          <path d="M96 80 Q120 66 144 80" fill="#d97706" />
          <rect x="89" y="106" width="62" height="68" rx="4" fill="#fffdf8" opacity="0.94" />
          <text x="120" y="133" textAnchor="middle" fontSize="14" fontWeight="700" fill="#0f172a" fontFamily="Plus Jakarta Sans, sans-serif">VIT C</text>
          <rect x="100" y="142" width="40" height="3" rx="1.5" fill="#d97706" />
          <text x="120" y="158" textAnchor="middle" fontSize="9" fill="#64748b" fontFamily="DM Sans, sans-serif">15% SERUM</text>
          <rect x="94" y="88" width="6" height="96" rx="3" fill="#fff" opacity="0.28" />
        </svg>
      );
    case 'smartwatch':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="208" rx="38" ry="7" fill="#0f172a" opacity="0.14" />
          <rect x="100" y="28" width="40" height="58" rx="10" fill="#334155" />
          <rect x="100" y="154" width="40" height="52" rx="10" fill="#334155" />
          <circle cx="120" cy="120" r="52" fill="#1e293b" />
          <circle cx="120" cy="120" r="44" fill="#090f1d" />
          <circle cx="120" cy="120" r="37" fill="none" stroke="#165ee0" strokeWidth="4" strokeDasharray="175 60" strokeLinecap="round" transform="rotate(-90 120 120)" />
          <text x="120" y="120" textAnchor="middle" fontSize="22" fontWeight="700" fill="#ffffff" fontFamily="JetBrains Mono, monospace">10:09</text>
          <text x="120" y="138" textAnchor="middle" fontSize="10" fill="#38bdf8" fontFamily="DM Sans, sans-serif">8,420 STEPS</text>
          <rect x="170" y="106" width="8" height="22" rx="3" fill="#64748b" />
        </svg>
      );
    case 'shoes':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="184" rx="84" ry="9" fill="#0f172a" opacity="0.14" />
          <g transform="translate(0,8)">
            <path d="M36 146 L48 94 L82 94 L118 118 L178 128 Q206 132 206 154 L36 154 Z" fill="#165ee0" />
            <path d="M84 94 L106 112 L118 106 L96 88 Z" fill="#e2e8f0" />
            <path d="M32 152 L208 152 Q210 166 198 168 L40 168 Q28 166 32 152 Z" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
            <path d="M40 168 L198 168 L194 174 L44 174 Z" fill="#f26c0c" />
            <line x1="88" y1="104" x2="108" y2="122" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="100" y1="98" x2="120" y2="116" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="112" y1="96" x2="130" y2="114" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M62 138 Q112 126 148 140" fill="none" stroke="#ff9433" strokeWidth="5" strokeLinecap="round" />
          </g>
        </svg>
      );
    case 'dumbbells':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="184" rx="84" ry="10" fill="#0f172a" opacity="0.14" />
          <g transform="rotate(-12 120 120)">
            <rect x="64" y="112" width="112" height="16" rx="4" fill="#94a3b8" />
            <rect x="44" y="72" width="24" height="96" rx="7" fill="#1e293b" />
            <rect x="28" y="86" width="18" height="68" rx="6" fill="#334155" />
            <rect x="172" y="72" width="24" height="96" rx="7" fill="#1e293b" />
            <rect x="194" y="86" width="18" height="68" rx="6" fill="#334155" />
            <rect x="88" y="109" width="64" height="22" rx="4" fill="#475569" />
            <rect x="44" y="116" width="24" height="6" fill="#f26c0c" />
            <rect x="172" y="116" width="24" height="6" fill="#f26c0c" />
          </g>
        </svg>
      );
    case 'diffuser':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="198" rx="54" ry="8" fill="#451a03" opacity="0.12" />
          <path d="M112 68 Q104 54 114 42 Q122 32 114 22" fill="none" stroke="#94a3b8" strokeWidth="3.5" strokeLinecap="round" opacity="0.55" />
          <path d="M128 66 Q136 52 126 42 Q118 32 128 24" fill="none" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" opacity="0.4" />
          <path d="M108 78 L132 78 L166 154 Q176 184 148 192 L92 192 Q64 184 74 154 Z" fill="#fffdf9" stroke="#d6ccc2" strokeWidth="2" />
          <path d="M74 158 L166 158 Q170 176 154 188 L86 188 Q70 176 74 158 Z" fill="#fde68a" opacity="0.85" />
          <rect x="78" y="154" width="84" height="8" rx="4" fill="#b45309" opacity="0.7" />
        </svg>
      );
    case 'dress':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="208" rx="56" ry="7" fill="#0f172a" opacity="0.1" />
          <path d="M98 42 L106 42 L110 68 L130 68 L134 42 L142 42 L148 88 L136 96 L168 198 Q120 208 72 198 L104 96 L92 88 Z" fill="#be185d" opacity="0.88" />
          <path d="M100 94 L140 94 L138 102 L102 102 Z" fill="#9d174d" />
          <circle cx="96" cy="144" r="6" fill="#fbcfe8" />
          <circle cx="132" cy="132" r="5" fill="#fde68a" />
          <circle cx="116" cy="172" r="7" fill="#fbcfe8" />
          <circle cx="144" cy="166" r="5" fill="#fde68a" />
          <circle cx="88" cy="178" r="5" fill="#ffffff" opacity="0.85" />
        </svg>
      );
    case 'watch':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="208" rx="34" ry="7" fill="#0f172a" opacity="0.14" />
          <rect x="102" y="28" width="36" height="58" rx="6" fill="#7c2d12" />
          <rect x="102" y="154" width="36" height="54" rx="6" fill="#7c2d12" />
          <circle cx="120" cy="120" r="50" fill="#94a3b8" />
          <circle cx="120" cy="120" r="44" fill="#0f172a" />
          <circle cx="120" cy="120" r="40" fill="#f8fafc" />
          <circle cx="104" cy="120" r="9" fill="none" stroke="#cbd5e1" strokeWidth="1.5" />
          <circle cx="136" cy="120" r="9" fill="none" stroke="#cbd5e1" strokeWidth="1.5" />
          <line x1="120" y1="120" x2="120" y2="92" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="120" y1="120" x2="142" y2="126" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="120" y1="120" x2="104" y2="140" stroke="#dc2626" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="120" cy="120" r="3.5" fill="#0f172a" />
        </svg>
      );
    case 'speaker':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="204" rx="52" ry="9" fill="#0f172a" opacity="0.14" />
          <rect x="76" y="42" width="88" height="154" rx="34" fill="#1e293b" />
          <ellipse cx="120" cy="58" rx="38" ry="12" fill="#334155" />
          <circle cx="120" cy="108" r="24" fill="#0f172a" stroke="#475569" strokeWidth="3" />
          <circle cx="120" cy="108" r="10" fill="#165ee0" />
          <circle cx="120" cy="158" r="18" fill="#0f172a" stroke="#475569" strokeWidth="2.5" />
          <circle cx="120" cy="158" r="7" fill="#334155" />
          <rect x="108" y="68" width="24" height="4" rx="2" fill="#f26c0c" />
        </svg>
      );
    case 'rice':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="204" rx="58" ry="8" fill="#422006" opacity="0.12" />
          <path d="M72 52 L168 52 L176 190 Q120 202 64 190 Z" fill="#fefce8" stroke="#d4c9a8" strokeWidth="2.5" />
          <rect x="72" y="52" width="96" height="22" rx="3" fill="#166534" />
          <rect x="76" y="96" width="88" height="72" rx="8" fill="#dcfce7" />
          <text x="120" y="128" textAnchor="middle" fontSize="14" fontWeight="700" fill="#14532d" fontFamily="Plus Jakarta Sans, sans-serif">BASMATI</text>
          <text x="120" y="148" textAnchor="middle" fontSize="10" fontWeight="600" fill="#166534" fontFamily="DM Sans, sans-serif">ORGANIC · 5 KG</text>
        </svg>
      );
    case 'yogamat':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="186" rx="76" ry="10" fill="#064e3b" opacity="0.12" />
          <g transform="rotate(-14 120 120)">
            <rect x="46" y="88" width="148" height="64" rx="32" fill="#0f766e" />
            <ellipse cx="162" cy="120" rx="22" ry="31" fill="#14b8a6" />
            <ellipse cx="162" cy="120" rx="14" ry="20" fill="#0d9488" />
            <ellipse cx="162" cy="120" rx="6" ry="9" fill="#0f766e" />
            <rect x="92" y="86" width="8" height="68" rx="3" fill="#1e293b" />
            <rect x="122" y="86" width="8" height="68" rx="3" fill="#1e293b" />
          </g>
        </svg>
      );
    case 'chair':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="208" rx="58" ry="8" fill="#0f172a" opacity="0.12" />
          <rect x="86" y="36" width="68" height="86" rx="18" fill="#1e293b" />
          <rect x="94" y="44" width="52" height="70" rx="12" fill="#334155" />
          <rect x="96" y="96" width="48" height="10" rx="5" fill="#165ee0" />
          <rect x="74" y="128" width="92" height="18" rx="9" fill="#1e293b" />
          <path d="M68 98 L68 128 L78 128" fill="none" stroke="#475569" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M172 98 L172 128 L162 128" fill="none" stroke="#475569" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="115" y="146" width="10" height="44" fill="#64748b" />
          <path d="M74 198 L120 184 L166 198" fill="none" stroke="#334155" strokeWidth="7" strokeLinecap="round" />
          <circle cx="74" cy="200" r="6" fill="#0f172a" />
          <circle cx="120" cy="198" r="6" fill="#0f172a" />
          <circle cx="166" cy="200" r="6" fill="#0f172a" />
        </svg>
      );
    case 'sunglasses':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="170" rx="76" ry="8" fill="#0f172a" opacity="0.12" />
          <path d="M38 100 Q46 150 84 146 Q112 142 114 108 L114 96 Q74 90 38 100 Z" fill="#1e293b" stroke="#b45309" strokeWidth="4" />
          <path d="M202 100 Q194 150 156 146 Q128 142 126 108 L126 96 Q166 90 202 100 Z" fill="#1e293b" stroke="#b45309" strokeWidth="4" />
          <line x1="112" y1="98" x2="128" y2="98" stroke="#b45309" strokeWidth="4" />
          <line x1="112" y1="108" x2="128" y2="108" stroke="#b45309" strokeWidth="2.5" />
          <path d="M52 104 L68 134" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.24" />
          <path d="M142 104 L158 134" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.24" />
        </svg>
      );
    case 'band':
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="204" rx="30" ry="7" fill="#0f172a" opacity="0.14" />
          <rect x="105" y="28" width="30" height="184" rx="15" fill="#1e293b" />
          <rect x="101" y="72" width="38" height="96" rx="19" fill="#090f1d" stroke="#334155" strokeWidth="3" />
          <text x="120" y="114" textAnchor="middle" fontSize="14" fontWeight="700" fill="#ffffff" fontFamily="JetBrains Mono, monospace">12</text>
          <text x="120" y="132" textAnchor="middle" fontSize="14" fontWeight="700" fill="#ff9433" fontFamily="JetBrains Mono, monospace">45</text>
          <rect x="111" y="146" width="18" height="3" rx="1.5" fill="#10b981" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 240 240" className="h-full w-full" aria-hidden="true">
          <ellipse cx="120" cy="196" rx="58" ry="8" fill="#0f172a" opacity="0.1" />
          <rect x="66" y="78" width="108" height="108" rx="16" fill="#165ee0" opacity="0.9" />
          <path d="M92 78 L92 64 Q120 42 148 64 L148 78" fill="none" stroke="#165ee0" strokeWidth="8" strokeLinecap="round" />
          <circle cx="120" cy="132" r="20" fill="#ffffff" opacity="0.22" />
        </svg>
      );
  }
}

export function ProductArtwork({ artworkKey, imageUrl, alt, className = '' }: ProductArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const safeUrl = sanitizeImageUrl(imageUrl);
  const bg = STUDIO_BG[artworkKey] || 'from-[#eef2f7] via-[#f8fafc] to-[#e2e8f0]';

  if (safeUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
        <img
          src={safeUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br ${bg} p-4 ${className}`}
      role="img"
      aria-label={alt}
    >
      {renderVector(artworkKey)}
    </div>
  );
}
