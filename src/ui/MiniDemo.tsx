/**
 * 準備画面の「見るだけで3秒で分かる動くミニ実演」（SVG＋CSSアニメ）。
 * 外部通信ゼロ・JSタイマーゼロ・prefers-reduced-motion 対応。
 */
import type { GameId } from '../shell/games'
import './miniDemo.css'

export function MiniDemo({ game, compact = false }: { game: GameId; compact?: boolean }) {
  return (
    <div className={`mini-demo ${compact ? 'is-compact' : ''}`} aria-hidden="true" data-demo={game}>
      {renderScene(game)}
    </div>
  )
}

function renderScene(game: GameId) {
  switch (game) {
    case 'rally':
    case 'pikuru':
    case 'dink':
    case 'target':
      return (
        <svg viewBox="0 0 120 76">
          <rect x="6" y="6" width="108" height="64" rx="8" fill="#1f4fff" stroke="#1b1b3a" strokeWidth="3" />
          <rect x="6" y="28" width="108" height="20" fill="#5b8def" />
          <line x1="6" y1="38" x2="114" y2="38" stroke="#ffffff" strokeWidth="2.5" strokeDasharray="4 3" />
          {game === 'target' && <rect x="74" y="10" width="32" height="14" rx="3" fill="rgba(216,255,46,0.45)" stroke="#d8ff2e" strokeWidth="2" />}
          <rect className="md-paddle-bot" x="42" y="57" width="36" height="8" rx="4" fill="#ff8a3d" stroke="#1b1b3a" strokeWidth="2" />
          {game !== 'target' && <rect className="md-paddle-top" x="42" y="11" width="36" height="8" rx="4" fill={game === 'pikuru' ? '#6bb33f' : '#3d9be9'} stroke="#1b1b3a" strokeWidth="2" />}
          <circle className={game === 'dink' ? 'md-ball-dink' : 'md-ball-rally'} cx="60" cy="48" r="6" fill="#d8ff2e" stroke="#2e5a1c" strokeWidth="2" />
        </svg>
      )
    case 'tenbin':
      return (
        <svg viewBox="0 0 120 76">
          <rect x="0" y="0" width="120" height="76" rx="10" fill="#eef3ff" />
          <polygon points="60,42 46,66 74,66" fill="#1f4fff" stroke="#1b1b3a" strokeWidth="2.5" strokeLinejoin="round" />
          <g className="md-beam">
            <rect x="14" y="37" width="92" height="8" rx="4" fill="#1b1b3a" />
            <rect x="16" y="21" width="26" height="16" rx="4" fill="#dce9ff" stroke="#1b1b3a" strokeWidth="2" />
            <circle cx="29" cy="29" r="6" fill="#d8ff2e" stroke="#1b1b3a" strokeWidth="1.8" />
            <rect x="78" y="21" width="26" height="16" rx="4" fill="#ffe8d6" stroke="#1b1b3a" strokeWidth="2" />
            <circle className="md-drop-tok" cx="91" cy="29" r="6" fill="#ffd43b" stroke="#1b1b3a" strokeWidth="1.8" />
          </g>
        </svg>
      )
    case 'melody':
      return (
        <svg viewBox="0 0 120 76">
          <rect x="0" y="0" width="120" height="76" rx="10" fill="#eef3ff" />
          <rect className="md-pad md-pad-1" x="18" y="10" width="38" height="25" rx="6" fill="#ffd43b" stroke="#1b1b3a" strokeWidth="2.5" />
          <rect className="md-pad md-pad-2" x="64" y="10" width="38" height="25" rx="6" fill="#5b8def" stroke="#1b1b3a" strokeWidth="2.5" />
          <rect className="md-pad md-pad-3" x="18" y="41" width="38" height="25" rx="6" fill="#ff9cc2" stroke="#1b1b3a" strokeWidth="2.5" />
          <rect className="md-pad md-pad-4" x="64" y="41" width="38" height="25" rx="6" fill="#6bb33f" stroke="#1b1b3a" strokeWidth="2.5" />
          <circle cx="37" cy="22.5" r="5" fill="#fff" stroke="#1b1b3a" strokeWidth="2" />
          <polygon points="83,16 90,28 76,28" fill="#fff" stroke="#1b1b3a" strokeWidth="2" />
          <rect x="31" y="48" width="12" height="12" rx="2" fill="#fff" stroke="#1b1b3a" strokeWidth="2" />
          <circle cx="83" cy="53.5" r="5" fill="#fff" stroke="#1b1b3a" strokeWidth="2" />
        </svg>
      )
    case 'bank':
      return (
        <svg viewBox="0 0 120 76">
          <rect x="8" y="6" width="104" height="64" rx="8" fill="#1f4fff" stroke="#1b1b3a" strokeWidth="3" />
          <line x1="8" y1="6" x2="8" y2="70" stroke="#d8ff2e" strokeWidth="4" />
          <line x1="112" y1="6" x2="112" y2="70" stroke="#d8ff2e" strokeWidth="4" />
          <polyline className="md-bank-path" points="60,62 14,34 78,16" fill="none" stroke="#ffd43b" strokeWidth="3" strokeDasharray="5 4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="52" cy="36" r="8" fill="#ff5b5b" stroke="#1b1b3a" strokeWidth="2" />
          <circle cx="78" cy="16" r="8" fill="#ffd43b" stroke="#1b1b3a" strokeWidth="2" />
          <circle cx="78" cy="16" r="3" fill="#ff5b5b" />
          <circle className="md-bank-ball" cx="60" cy="62" r="5" fill="#d8ff2e" stroke="#1b1b3a" strokeWidth="2" />
        </svg>
      )
    case 'abekobe':
      return (
        <svg viewBox="0 0 120 76">
          <rect x="0" y="0" width="120" height="76" rx="10" fill="#eef3ff" />
          <g className="md-ab-go">
            <circle cx="34" cy="38" r="20" fill="#d8ff2e" stroke="#1b1b3a" strokeWidth="3" />
            <circle cx="34" cy="38" r="8" fill="none" stroke="#1b1b3a" strokeWidth="4" />
          </g>
          <g className="md-ab-stop">
            <polygon points="86,16 92,31 108,32 95,42 99,58 86,49 73,58 77,42 64,32 80,31" fill="#ffd43b" stroke="#1b1b3a" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M79 31 L93 45 M93 31 L79 45" stroke="#ff5b5b" strokeWidth="4" strokeLinecap="round" />
          </g>
        </svg>
      )
    case 'jump':
      return (
        <svg viewBox="0 0 120 76">
          <rect x="0" y="0" width="120" height="76" rx="10" fill="#eef3ff" />
          <rect x="0" y="54" width="120" height="22" fill="#1f4fff" />
          <rect x="0" y="54" width="120" height="4" fill="#5b8def" />
          <g className="md-jump-pk">
            <path d="M35 30 Q37 22 44 24" fill="none" stroke="#2e5a1c" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M35 30 Q37 22 44 24" fill="none" stroke="#6bb33f" strokeWidth="1.6" strokeLinecap="round" />
            <ellipse cx="31" cy="54" rx="4" ry="2.2" fill="#2e5a1c" />
            <ellipse cx="39" cy="54" rx="4" ry="2.2" fill="#2e5a1c" />
            <rect x="26" y="30" width="18" height="24" rx="9" fill="#6bb33f" stroke="#2e5a1c" strokeWidth="2.5" />
            <path d="M30 39 V46" stroke="rgba(255,255,255,0.45)" strokeWidth="2.2" strokeLinecap="round" />
            <polygon points="43,35 49,33 48,37" fill="#d8ff2e" stroke="#2e5a1c" strokeWidth="1" />
            <rect x="26" y="34" width="18" height="5" fill="#d8ff2e" stroke="#2e5a1c" strokeWidth="1.5" />
            <circle cx="32" cy="43" r="2.2" fill="#fff" />
            <circle cx="38" cy="43" r="2.2" fill="#fff" />
            <circle cx="32.4" cy="43.2" r="1.1" fill="#1b1b3a" />
            <circle cx="38.4" cy="43.2" r="1.1" fill="#1b1b3a" />
            <ellipse cx="29.5" cy="46.5" rx="2" ry="1.1" fill="#ff8a3d" opacity="0.8" />
            <ellipse cx="40.5" cy="46.5" rx="2" ry="1.1" fill="#ff8a3d" opacity="0.8" />
          </g>
          <circle className="md-jump-ball" cx="96" cy="48" r="6" fill="#d8ff2e" stroke="#2e5a1c" strokeWidth="2" />
        </svg>
      )
    case 'lift':
      return (
        <svg viewBox="0 0 120 76">
          <rect x="6" y="6" width="108" height="64" rx="8" fill="#1f4fff" stroke="#1b1b3a" strokeWidth="3" />
          <ellipse className="md-lift-shadow" cx="60" cy="54" rx="10" ry="5" fill="rgba(0,0,0,0.35)" />
          <rect x="42" y="52" width="36" height="8" rx="4" fill="#ff8a3d" stroke="#1b1b3a" strokeWidth="2" />
          <circle className="md-lift-ball" cx="60" cy="42" r="7" fill="#d8ff2e" stroke="#2e5a1c" strokeWidth="2" />
        </svg>
      )
    case 'catch':
      return (
        <svg viewBox="0 0 120 76">
          <rect x="0" y="0" width="120" height="76" rx="10" fill="#dce9ff" />
          <rect x="0" y="60" width="120" height="16" fill="#1f4fff" />
          <circle className="md-catch-ball" cx="60" cy="18" r="7" fill="#d8ff2e" stroke="#2e5a1c" strokeWidth="2" />
          <polygon className="md-catch-basket" points="42,50 78,50 73,64 47,64" fill="#5b8def" stroke="#1b1b3a" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      )
    case 'sagasu':
    case 'sagasu2':
      return (
        <svg viewBox="0 0 120 76">
          <rect x="0" y="0" width="120" height="76" rx="10" fill="#eef3ff" />
          <circle cx="28" cy="38" r="10" fill="#c5ccd9" stroke="#1b1b3a" strokeWidth="2" />
          <circle cx="60" cy="38" r="10" fill="#6bb33f" stroke="#2e5a1c" strokeWidth="2.5" />
          <rect x="51" y="31" width="18" height="4" fill="#d8ff2e" stroke="#2e5a1c" strokeWidth="1" />
          <circle cx="92" cy="38" r="10" fill="#c5ccd9" stroke="#1b1b3a" strokeWidth="2" />
          <g className="md-loupe">
            <circle cx="60" cy="38" r="17" fill="none" stroke="#ff5b5b" strokeWidth="3.5" />
            <line x1="72" y1="50" x2="84" y2="62" stroke="#1b1b3a" strokeWidth="5" strokeLinecap="round" />
          </g>
        </svg>
      )
    case 'tug':
      return (
        <svg viewBox="0 0 120 76">
          <rect x="0" y="0" width="120" height="38" fill="#dce9ff" />
          <rect x="0" y="38" width="120" height="38" fill="#ffe8d6" />
          <rect x="44" y="6" width="32" height="64" rx="8" fill="#1f4fff" stroke="#1b1b3a" strokeWidth="2.5" />
          <line x1="60" y1="6" x2="60" y2="70" stroke="#e8c48a" strokeWidth="5" />
          <circle className="md-tug-ball" cx="60" cy="38" r="9" fill="#d8ff2e" stroke="#2e5a1c" strokeWidth="2.5" />
        </svg>
      )
    case 'air':
      return (
        <svg viewBox="0 0 120 76">
          <rect x="6" y="6" width="108" height="64" rx="8" fill="#1f4fff" stroke="#1b1b3a" strokeWidth="3" />
          <rect x="38" y="4" width="44" height="5" fill="#3d9be9" />
          <rect x="38" y="67" width="44" height="5" fill="#ff8a3d" />
          <line x1="6" y1="38" x2="114" y2="38" stroke="#fff" strokeWidth="2" />
          <circle className="md-air-ball" cx="60" cy="38" r="6" fill="#d8ff2e" stroke="#2e5a1c" strokeWidth="2" />
        </svg>
      )
    case 'linestop':
      return (
        <svg viewBox="0 0 120 76">
          <rect x="0" y="0" width="120" height="76" rx="10" fill="#1f4fff" />
          <line x1="94" y1="8" x2="94" y2="68" stroke="#ff5b5b" strokeWidth="4" />
          <circle className="md-stop-ball" cx="28" cy="38" r="9" fill="#d8ff2e" stroke="#1b1b3a" strokeWidth="2.5" />
        </svg>
      )
    case 'reaction':
      return (
        <svg viewBox="0 0 120 76">
          <rect x="0" y="0" width="120" height="76" rx="10" fill="#1f4fff" />
          <circle className="md-rx-ring" cx="60" cy="38" r="22" fill="none" stroke="#d8ff2e" strokeWidth="3" />
          <circle className="md-rx-ball" cx="60" cy="38" r="12" fill="#d8ff2e" stroke="#2e5a1c" strokeWidth="2.5" />
        </svg>
      )
    case 'stop10':
      return (
        <svg viewBox="0 0 120 76">
          <rect x="0" y="0" width="120" height="76" rx="10" fill="#eef3ff" />
          <circle cx="60" cy="38" r="24" fill="#fff" stroke="#1b1b3a" strokeWidth="3" />
          <line className="md-clock-hand" x1="60" y1="38" x2="60" y2="20" stroke="#1f4fff" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="60" cy="38" r="3" fill="#1b1b3a" />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 120 76">
          <rect x="0" y="0" width="120" height="76" rx="10" fill="#eef3ff" />
          <rect x="14" y="16" width="40" height="44" rx="8" fill="#ff8a3d" stroke="#1b1b3a" strokeWidth="2.5" />
          <rect x="66" y="16" width="40" height="44" rx="8" fill="#3d9be9" stroke="#1b1b3a" strokeWidth="2.5" />
          <circle className="md-rx-ball" cx="34" cy="38" r="8" fill="#d8ff2e" stroke="#1b1b3a" strokeWidth="2" />
        </svg>
      )
  }
}
