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
