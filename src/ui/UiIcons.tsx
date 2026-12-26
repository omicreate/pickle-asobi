/**
 * ピクルポップ統一 SVG アイコン集（OS絵文字をUIから排除し、全端末で同じ太縁ポップ品質にする）。
 * すべて aria-hidden="true" の装飾用。ボタン側には aria-label を付けること。
 */
export function HeartRow({ count, size = 18 }: { count: number; size?: number }) {
  const n = Math.max(0, count)
  return (
    <span className="ui-hearts" aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
      {Array.from({ length: n }).map((_, i) => (
        <svg key={i} viewBox="0 0 24 24" width={size} height={size} style={{ display: 'block', flex: 'none' }}>
          <path
            d="M12 20.5C6.2 16.3 3 13 3 8.8 3 6 5.2 4 7.8 4c1.7 0 3.2.8 4.2 2.2C13 4.8 14.5 4 16.2 4 18.8 4 21 6 21 8.8c0 4.2-3.2 7.5-9 11.7Z"
            fill="var(--cherry)"
            stroke="var(--ink)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="8" cy="8.2" r="1.4" fill="var(--surface-2)" opacity="0.8" />
        </svg>
      ))}
    </span>
  )
}

export function TimerIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <rect x="9" y="2" width="6" height="3" rx="1.2" fill="var(--ink)" />
      <circle cx="12" cy="13" r="8" fill="var(--sunny)" stroke="var(--ink)" strokeWidth="2.2" />
      <path d="M12 9v4.5l3 2" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function CameraIcon({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <path d="M4 8h3l1.5-2.5h7L17 8h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z" fill="var(--sunny)" stroke="var(--ink)" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="12" cy="13.5" r="3.6" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="2" />
      <circle cx="18" cy="11" r="1" fill="var(--ink)" />
    </svg>
  )
}

export function SoundIcon({ off = false, size = 18 }: { off?: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <path d="M4 9.5h4l5-4v13l-5-4H4v-5Z" fill={off ? 'var(--line)' : 'var(--sunny)'} stroke="var(--ink)" strokeWidth="2.1" strokeLinejoin="round" />
      {off ? (
        <path d="M17 9l4 6M21 9l-4 6" stroke="var(--cherry)" strokeWidth="2.4" strokeLinecap="round" />
      ) : (
        <path d="M16.5 9.2a4 4 0 0 1 0 5.6M19 6.8a7.4 7.4 0 0 1 0 10.4" fill="none" stroke="var(--ink)" strokeWidth="2.1" strokeLinecap="round" />
      )}
    </svg>
  )
}

export function SpeakIcon({ off = false, size = 18 }: { off?: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4 3.5V16H6a2 2 0 0 1-2-2V6Z" fill={off ? 'var(--line)' : 'var(--lime)'} stroke="var(--ink)" strokeWidth="2.1" strokeLinejoin="round" />
      {off ? (
        <path d="M9 8l6 4M15 8l-6 4" stroke="var(--cherry)" strokeWidth="2.2" strokeLinecap="round" />
      ) : (
        <path d="M9 9.5h6M9 12.5h4" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  )
}

export function GlobeIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <circle cx="12" cy="12" r="8.5" fill="var(--p1-tint)" stroke="var(--ink)" strokeWidth="2.1" />
      <ellipse cx="12" cy="12" rx="4" ry="8.5" fill="none" stroke="var(--ink)" strokeWidth="1.7" />
      <path d="M4 9.5h16M4 14.5h16" stroke="var(--ink)" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

export function ChatBubbleIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <path d="M4 5.5A2 2 0 0 1 6 3.5h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9.5L5 20v-3.5H6a2 2 0 0 1-2-2v-9Z" fill="var(--sunny)" stroke="var(--ink)" strokeWidth="2.1" strokeLinejoin="round" />
      <circle cx="9" cy="10" r="1.2" fill="var(--ink)" />
      <circle cx="12" cy="10" r="1.2" fill="var(--ink)" />
      <circle cx="15" cy="10" r="1.2" fill="var(--ink)" />
    </svg>
  )
}

export function MarkIcon({ ok, size = 18 }: { ok: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      {ok ? (
        <circle cx="12" cy="12" r="7.5" fill="none" stroke="var(--ok)" strokeWidth="3.8" />
      ) : (
        <line x1="6" y1="12" x2="18" y2="12" stroke="var(--mute)" strokeWidth="3.6" strokeLinecap="round" />
      )}
    </svg>
  )
}

export function StarIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <path
        d="M12 2.8l2.8 5.7 6.3.9-4.5 4.4 1.1 6.2L12 17l-5.7 3 1.1-6.2-4.5-4.4 6.3-.9L12 2.8Z"
        fill="var(--sunny)"
        stroke="var(--ink)"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function MedalBadgeIcon({ rank, size = 20 }: { rank: 0 | 1 | 2 | 3; size?: number }) {
  const fill = rank === 3 ? '#ffd23f' : rank === 2 ? '#d7e0eb' : rank === 1 ? '#e89d5d' : 'var(--line)'
  const ribbon = rank === 3 ? 'var(--cherry)' : rank === 2 ? 'var(--pool)' : rank === 1 ? 'var(--pk-body)' : 'var(--mute)'
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <path d="M8 2.5h8l-2 6h-4l-2-6Z" fill={ribbon} stroke="var(--ink)" strokeWidth="1.9" strokeLinejoin="round" />
      <circle cx="12" cy="14.8" r="6.2" fill={fill} stroke="var(--ink)" strokeWidth="2.1" />
      {rank > 0 && <circle cx="12" cy="14.8" r="2.6" fill="none" stroke="var(--ink)" strokeWidth="1.6" opacity="0.55" />}
    </svg>
  )
}

export function LockIcon({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <path d="M7.5 11V7.5a4.5 4.5 0 0 1 9 0V11" fill="none" stroke="var(--ink)" strokeWidth="2.3" strokeLinecap="round" />
      <rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="2.2" />
      <circle cx="12" cy="15.7" r="1.6" fill="var(--ink)" />
    </svg>
  )
}

export function GiftIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <rect x="3.5" y="9" width="17" height="11.5" rx="2" fill="var(--sunny)" stroke="var(--ink)" strokeWidth="2.1" />
      <rect x="2.5" y="6.5" width="19" height="4" rx="1.5" fill="var(--cherry)" stroke="var(--ink)" strokeWidth="2" />
      <line x1="12" y1="6.5" x2="12" y2="20.5" stroke="var(--ink)" strokeWidth="2.1" />
      <path d="M12 6.5c-1.8-3-5.2-3-5.2-.5 0 1.4 2.4 1 5.2.5Zm0 0c1.8-3 5.2-3 5.2-.5 0 1.4-2.4 1-5.2.5Z" fill="var(--lime)" stroke="var(--ink)" strokeWidth="1.9" strokeLinejoin="round" />
    </svg>
  )
}

export function PeopleIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <circle cx="9" cy="8.5" r="3.4" fill="var(--p0)" stroke="var(--ink)" strokeWidth="2" />
      <path d="M3.5 19c0-3 2.5-5.2 5.5-5.2s5.5 2.2 5.5 5.2" fill="var(--p0)" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="16.2" cy="9.5" r="2.8" fill="var(--p1)" stroke="var(--ink)" strokeWidth="1.9" />
      <path d="M14.5 14.5c2.8-.2 5.8 1.6 6 4.5" fill="var(--p1)" stroke="var(--ink)" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  )
}

export function FlipIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <path d="M4.5 12a7.5 7.5 0 0 1 13-5.2M19.5 12a7.5 7.5 0 0 1-13 5.2" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M15 3.5l3 3.3-3.6 1.2M9 20.5l-3-3.3 3.6-1.2" fill="none" stroke="var(--ink)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function InstallPhoneIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <rect x="6" y="2.8" width="12" height="18.4" rx="2.6" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="2.1" />
      <path d="M12 7v7.2M9.2 11.8l2.8 2.8 2.8-2.8" fill="none" stroke="var(--pool)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="18" r="1" fill="var(--ink)" />
    </svg>
  )
}

export function EyeIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <path d="M2.5 12s3.8-6 9.5-6 9.5 6 9.5 6-3.8 6-9.5 6-9.5-6-9.5-6Z" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="2.1" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="3" fill="var(--pool)" stroke="var(--ink)" strokeWidth="1.9" />
      <circle cx="11" cy="11" r="1" fill="#fff" />
    </svg>
  )
}

export function PointHandIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <path
        d="M5 13h6.5V5.5a2 2 0 1 1 4 0V11l3.6.7a2.2 2.2 0 0 1 1.7 2.4l-.6 4.2A2.5 2.5 0 0 1 17.7 20H9.2a3 3 0 0 1-2.8-2l-1.4-5Z"
        fill="var(--sunny)"
        stroke="var(--ink)"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function LevelIcon({ level, size = 28 }: { level: 'chibi' | 'kids' | 'otona' | 'senshu'; size?: number }) {
  if (level === 'chibi') {
    return (
      <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true" style={{ display: 'block' }}>
        <circle cx="14" cy="15" r="9" fill="var(--sunny)" stroke="var(--ink)" strokeWidth="2.2" />
        <circle cx="11" cy="14" r="1.4" fill="var(--ink)" />
        <circle cx="17" cy="14" r="1.4" fill="var(--ink)" />
        <path d="M11.5 17.5q2.5 2.2 5 0" fill="none" stroke="var(--ink)" strokeWidth="1.9" strokeLinecap="round" />
        <path d="M11 6.5c1.5-2.5 4.5-2.5 6 0" fill="var(--lime)" stroke="var(--ink)" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    )
  }
  if (level === 'kids') {
    return (
      <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true" style={{ display: 'block' }}>
        <circle cx="14" cy="14" r="9.5" fill="var(--lime)" stroke="var(--ink)" strokeWidth="2.2" />
        <circle cx="10.8" cy="11.8" r="1.5" fill="var(--ink)" />
        <circle cx="17.2" cy="12" r="1.5" fill="var(--ink)" />
        <circle cx="14" cy="17.2" r="1.5" fill="var(--ink)" />
      </svg>
    )
  }
  if (level === 'otona') {
    return (
      <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true" style={{ display: 'block' }}>
        <rect x="8.5" y="4" width="11" height="13.5" rx="4" fill="var(--pool)" stroke="var(--ink)" strokeWidth="2.2" />
        <rect x="12.2" y="17.5" width="3.6" height="6.8" rx="1.5" fill="var(--ink)" />
        <rect x="11" y="7" width="6" height="7.5" rx="2" fill="none" stroke="#fff" strokeWidth="1.6" opacity="0.7" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true" style={{ display: 'block' }}>
      <path d="M8 5h12v6.5a6 6 0 0 1-12 0V5Z" fill="var(--sunny)" stroke="var(--ink)" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M8 7H5.5a2 2 0 0 0 0 4H8M20 7h2.5a2 2 0 0 1 0 4H20" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
      <path d="M14 17.5v4M10 22h8" stroke="var(--ink)" strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  )
}

export function PauseIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <rect x="6" y="4.5" width="4.5" height="15" rx="1.4" fill="var(--ink)" />
      <rect x="13.5" y="4.5" width="4.5" height="15" rx="1.4" fill="var(--ink)" />
    </svg>
  )
}

export function PlayIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flex: 'none' }}>
      <path d="M7 5.2v13.6L19 12 7 5.2Z" fill="var(--ink)" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}
