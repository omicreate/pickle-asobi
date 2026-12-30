/**
 * リアクション ボレー（ひとり・ハイスコア）の画面。手に持って遊ぶので画面は回さない。
 * ピクルマシンから球が飛んできたら、画面のどこでもタップ。オレンジの球（フェイント）はさわらない。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '../../core/loop'
import { LEVEL_INFO } from '../../core/players'
import type { Level } from '../../core/players'
import { mulberry32 } from '../../core/rng'
import { sfx, unlockAudio } from '../../core/sound'
import { speak } from '../../core/speak'
import { load, save } from '../../core/storage'
import { PHRASES } from '../../core/voiceLines'
import { usePlay } from '../../shell/playContext'
import { Result } from '../../ui/GameUI'
import { PikuruCut } from '../../ui/pikuruArt'
import { createRx, secText, stepRx, tapRx, totals, TRIES } from './reaction'
import type { RxEvent, RxState } from './reaction'
import './reaction.css'
import { t as tr } from '../../i18n'

interface Props {
  levels: [Level, Level]
  paused: boolean
  onRestart: () => void
}

const bestKey = (lv: Level) => `reaction-best-${lv}`

function rxRank(ms: number): { label: string; tier: 'god' | 'pro' | 'nice' | 'good' } {
  if (ms < 240) return { label: tr('神ボレー！'), tier: 'god' }
  if (ms < 330) return { label: tr('プロ級！'), tier: 'pro' }
  if (ms < 480) return { label: tr('ナイス ボレー！'), tier: 'nice' }
  return { label: tr('グッド！'), tier: 'good' }
}

/** イラストSVGのピクルマシン（球発射機） */
function PickleMachine({ phase }: { phase: RxState['phase'] }) {
  const ledColor = phase === 'go' ? '#d8ff2e' : phase === 'fake' ? '#ff8a3d' : phase === 'wait' ? '#ffd23f' : '#5b8def'
  return (
    <div className="rx-machine" data-phase={phase} aria-label={tr('ピクルマシン')}>
      <svg viewBox="0 0 180 86" width="176" height="84" aria-hidden="true" className="rx-machine-svg">
        {/* ホッパーに入ったボール */}
        <circle cx="72" cy="18" r="10" fill="#d8ff2e" stroke="#2e5a1c" strokeWidth="2.5" />
        <circle cx="90" cy="14" r="10" fill="#d8ff2e" stroke="#2e5a1c" strokeWidth="2.5" />
        <circle cx="108" cy="18" r="10" fill="#d8ff2e" stroke="#2e5a1c" strokeWidth="2.5" />
        {/* ホッパー台形 */}
        <path d="M56 18 H124 L112 40 H68 Z" fill="#eaf3ff" stroke="#1b1b3a" strokeWidth="3.5" strokeLinejoin="round" />
        {/* 本体 */}
        <rect x="44" y="38" width="92" height="36" rx="14" fill="#6bb33f" stroke="#1b1b3a" strokeWidth="3.5" />
        <rect x="52" y="44" width="76" height="8" rx="4" fill="#8fd65d" opacity="0.7" />
        {/* 発射ノズル */}
        <rect x="74" y="66" width="32" height="14" rx="5" fill="#1b1b3a" />
        <ellipse cx="90" cy="80" rx="14" ry="4" fill="#2d3a55" />
        {/* 状態LED */}
        <circle cx="64" cy="58" r="6" fill={ledColor} stroke="#1b1b3a" strokeWidth="2" />
        {/* サイドのタイヤ飾り */}
        <circle cx="38" cy="56" r="10" fill="#1b1b3a" />
        <circle cx="142" cy="56" r="10" fill="#1b1b3a" />
        <circle cx="38" cy="56" r="4" fill="#5b8def" />
        <circle cx="142" cy="56" r="4" fill="#5b8def" />
      </svg>
      <span className="rx-machine-tag">{tr('ピクルマシン')}</span>
    </div>
  )
}

export function ReactionGame({ levels, paused, onRestart }: Props) {
  const play = usePlay()
  const contest = play.contest
  const level = levels[0]
  const rand = useMemo(() => (contest ? mulberry32(contest.seed) : Math.random), [contest])
  const game = useMemo<RxState>(() => createRx(level, rand), [level, rand])
  const [, setTick] = useState(0)
  const [over, setOver] = useState<{ avg: number; score: number; best: number } | null>(null)
  const [rippleKey, setRippleKey] = useState(0)
  const shownAt = useRef(0)

  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __rx?: RxState }).__rx = game
  }, [game])

  const handle = (events: RxEvent[]) => {
    for (const ev of events) {
      switch (ev.type) {
        case 'ball':
          shownAt.current = performance.now()
          break
        case 'hit':
          sfx.pop(0.8)
          sfx.haptic(12)
          setRippleKey((k) => k + 1)
          break
        case 'foul':
          sfx.ng()
          break
        case 'slow':
          sfx.bounce()
          break
        case 'over': {
          sfx.fanfare()
          play.finish({ value: ev.score })
          if (contest) {
            setOver({ ...ev, best: 0 })
            break
          }
          const prev = load<number>(bestKey(level), 0)
          const best = prev ? Math.min(prev, ev.score) : ev.score
          save(bestKey(level), best)
          if (!prev || ev.score < prev) speak(PHRASES.great)
          setOver({ ...ev, best })
          break
        }
      }
    }
  }

  useFrame((dt) => {
    if (paused || over) return
    const before = game.phase
    handle(stepRx(game, dt, rand))
    if (before !== game.phase || game.phase === 'go') setTick((n) => (n + 1) % 1000)
  })

  const onTap = () => {
    unlockAudio()
    if (paused || over) return
    // 反応の時間は、画面のフレームではなくタップした瞬間の時刻で測る（16ms のずれをなくす）
    if (game.phase === 'go' && shownAt.current) game.t = (performance.now() - shownAt.current) / 1000
    const ev: RxEvent[] = []
    tapRx(game, ev, rand)
    handle(ev)
    setTick((n) => (n + 1) % 1000)
  }

  const t = totals(game)
  const face = game.phase === 'go' ? 'eh' : game.last?.kind === 'foul' ? 'oops' : game.last?.kind === 'ok' ? 'ok' : 'think'

  return (
    <div className="rx" onPointerDown={onTap} data-testid="rx-area" data-phase={game.phase}>
      <div className="rx-hud">
        <PikuruCut art={face} height={52} />
        <span className="rx-count">
          {Math.min(game.results.length + (game.phase === 'over' ? 0 : 1), TRIES)}/{TRIES}
        </span>
      </div>
      <PickleMachine phase={game.phase} />
      <div className="rx-center">
        {game.phase === 'ready' && <p className="rx-msg">{tr('ボールが きたら すぐ タップ！')}</p>}
        {game.phase === 'wait' && <p className="rx-msg rx-dim">{tr('まだだよ…')}</p>}
        {game.phase === 'fake' && <div className="rx-ball rx-fake" aria-label={tr('フェイント')} />}
        {game.phase === 'go' && (
          <div className="rx-go-wrap">
            <div className="rx-muzzle-flash" aria-hidden="true" />
            <div className="rx-ball" aria-label={tr('ボール')} />
          </div>
        )}
        {game.phase === 'shown' && game.last && (
          <div className="rx-result-pop">
            {rippleKey > 0 && game.last.kind === 'ok' && <div key={rippleKey} className="rx-ripple" aria-hidden="true" />}
            <p className="rx-last" data-kind={game.last.kind}>
              {game.last.kind === 'foul' ? tr('フライング！') : game.last.kind === 'slow' ? tr('おそい！') : secText(game.last.ms)}
            </p>
            {game.last.kind === 'ok' && (
              <span className="rx-rank-badge" data-tier={rxRank(game.last.ms).tier}>
                {rxRank(game.last.ms).label}
              </span>
            )}
          </div>
        )}
      </div>
      <ol className="rx-list">
        {Array.from({ length: TRIES }, (_, i) => (
          <li key={i} data-kind={game.results[i] === undefined ? undefined : game.results[i] >= 1000 ? 'bad' : 'ok'}>
            {game.results[i] === undefined ? '－' : secText(game.results[i])}
          </li>
        ))}
      </ol>
      {over && !contest && (
        <Result
          single
          title={() => tr('へいきん {0}', [secText(over.avg)])}
          sub={() =>
            (LEVEL_INFO[level].pressDelay ? tr('ハンデこみ {0}。', [secText(over.score)]) : '') +
            (over.score <= over.best ? tr('さいこう きろく！') : tr('さいこうは {0}（{1}）', [secText(over.best), LEVEL_INFO[level].label]))
          }
          face={() => (over.score <= over.best ? 'ok' : 'eh')}
          onAgain={onRestart}
        />
      )}
      <span className="sr-only" aria-live="polite">
        {t.avg ? tr('へいきん {0}', [secText(t.avg)]) : ''}
      </span>
    </div>
  )
}
