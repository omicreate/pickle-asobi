/**
 * ピタッと 10びょう（ひとり・ハイスコア）の画面。手に持って遊ぶので画面は回さない。
 * タップでピクルくんが ロブを打ち上げる。時計は とちゅうで消える。10秒ちょうどだと思ったらタップでキャッチ。
 */
import { useEffect, useMemo, useState } from 'react'
import { useFrame } from '../../core/loop'
import { LEVEL_INFO } from '../../core/players'
import type { Level } from '../../core/players'
import { sfx, unlockAudio } from '../../core/sound'
import { speak } from '../../core/speak'
import { load, save } from '../../core/storage'
import { PHRASES } from '../../core/voiceLines'
import { usePlay } from '../../shell/playContext'
import { Result } from '../../ui/GameUI'
import { PikuruCut } from '../../ui/pikuruArt'
import { best, clock, createS10, HIDE_AT, stepS10, tapS10, TRIES, visible } from './stop10'
import type { S10Event, S10State } from './stop10'
import '../reaction/reaction.css'
import './stop10.css'
import { t } from '../../i18n'

interface Props {
  levels: [Level, Level]
  paused: boolean
  onRestart: () => void
}

const bestKey = (lv: Level) => `stop10-best-${lv}`
const diffText = (ms: number) => t('ずれ {0}びょう', [(ms / 1000).toFixed(2)])

function s10Grade(diff: number): { label: string; tier: 'perfect' | 'near' | 'nice' } | null {
  if (diff <= 50) return { label: t('ピタリ賞！'), tier: 'perfect' }
  if (diff <= 180) return { label: t('ニアピン！'), tier: 'near' }
  if (diff <= 450) return { label: t('ナイス キャッチ！'), tier: 'nice' }
  return null
}

export function Stop10Game({ levels, paused, onRestart }: Props) {
  const play = usePlay()
  const contest = play.contest
  const level = levels[0]
  const game = useMemo<S10State>(() => createS10(level), [level])
  const [, setTick] = useState(0)
  const [over, setOver] = useState<{ best: number; record: number } | null>(null)

  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __s10?: S10State }).__s10 = game
  }, [game])

  const handle = (events: S10Event[]) => {
    for (const ev of events) {
      if (ev.type === 'start') sfx.pop(0.6)
      else if (ev.type === 'stop') {
        sfx.haptic(12)
        if (ev.diff <= 100) sfx.chord()
        else if (ev.diff <= 300) sfx.pop(0.5)
        else sfx.bounce()
      } else if (ev.type === 'over') {
        sfx.fanfare()
        play.finish({ value: ev.best })
        if (contest) {
          setOver({ best: ev.best, record: 0 })
          continue
        }
        const prev = load<number | null>(bestKey(level), null)
        const record = prev === null ? ev.best : Math.min(prev, ev.best)
        save(bestKey(level), record)
        if (prev === null || ev.best < prev) speak(PHRASES.great)
        setOver({ best: ev.best, record })
      }
    }
  }

  useFrame((dt) => {
    if (paused || over) return
    handle(stepS10(game, dt))
    setTick((n) => (n + 1) % 1000)
  })

  const onTap = () => {
    unlockAudio()
    if (paused || over) return
    const ev: S10Event[] = []
    tapS10(game, ev)
    handle(ev)
  }

  const running = game.phase === 'run'
  const show = visible(game)
  // ボールは時計が消えるまでに空の上へ消えていく（ボールの高さで時間が分からないように）
  const height = running && show ? Math.min(1, game.t / HIDE_AT[level]) : 0
  const face = game.phase === 'shown' && game.last ? (game.last.diff <= 100 ? 'ok' : game.last.diff <= 500 ? 'eh' : 'oops') : running ? 'think' : 'ok'

  return (
    <div className="s10" onPointerDown={onTap} data-testid="s10-area" data-phase={game.phase}>
      <div className="s10-hud">
        <span className="rx-count">
          {Math.min(game.results.length + (game.phase === 'over' ? 0 : 1), TRIES)}/{TRIES}
        </span>
      </div>
      <div className="s10-clock" data-hidden={!show || undefined} aria-live="off">
        {game.phase === 'idle' ? clock(0) : show ? clock(game.t) : '？？.？？'}
        <small>{t('びょう')}</small>
      </div>
      <div className="s10-sky">
        <svg className="s10-clouds" viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <g className="s10-cloud-a" fill="rgba(255,255,255,0.85)">
            <ellipse cx="82" cy="48" rx="38" ry="16" />
            <ellipse cx="64" cy="42" rx="22" ry="15" />
            <ellipse cx="102" cy="44" rx="20" ry="13" />
          </g>
          <g className="s10-cloud-b" fill="rgba(255,255,255,0.78)">
            <ellipse cx="305" cy="96" rx="44" ry="17" />
            <ellipse cx="284" cy="90" rx="24" ry="16" />
            <ellipse cx="326" cy="92" rx="22" ry="14" />
          </g>
          {/* ロブの軌道ガイド点線 */}
          <path d="M 200 176 Q 200 40 200 12" fill="none" stroke="rgba(27,27,58,0.16)" strokeWidth="3" strokeDasharray="6 8" />
        </svg>
        {running && !show && (
          <div className="s10-mystery" aria-hidden="true">
            <span className="s10-pulse-ring" />
            <span className="s10-q">？</span>
          </div>
        )}
        {running && show && <div className="s10-ball" style={{ bottom: `${8 + height * 86}%`, opacity: 1 - height * 0.55 }} />}
        {game.phase === 'shown' && game.last && (
          <div className="s10-caught">
            <div className="s10-ball s10-ball-caught" />
            {s10Grade(game.last.diff) && (
              <span className="s10-grade" data-tier={s10Grade(game.last.diff)!.tier}>
                {s10Grade(game.last.diff)!.label}
              </span>
            )}
          </div>
        )}
      </div>
      <div className="s10-pikuru">
        <PikuruCut art={face} height={110} />
      </div>
      <p className="s10-msg">
        {game.phase === 'idle' && t('タップで ロブを うちあげる')}
        {running && (show ? t('10びょうで おちてくるよ') : t('いまだ！と おもったら タップ'))}
        {game.phase === 'shown' && game.last && t('{0}びょう（{1}）', [clock(game.last.at), diffText(game.last.diff)])}
      </p>
      <ol className="rx-list">
        {Array.from({ length: TRIES }, (_, i) => (
          <li key={i} data-kind={game.results[i] !== undefined && game.results[i] > 500 ? 'bad' : undefined}>
            {game.results[i] === undefined ? '－' : diffText(game.results[i])}
          </li>
        ))}
      </ol>
      {over && !contest && (
        <Result
          single
          title={() => (over.best <= 30 ? t('ピタッ！ すごい！') : diffText(over.best))}
          sub={() => (over.best <= over.record ? t('さいこう きろく！') : t('さいこうは {0}（{1}）', [diffText(over.record), LEVEL_INFO[level].label]))}
          face={() => (over.best <= over.record ? 'ok' : 'eh')}
          onAgain={onRestart}
        />
      )}
      <span className="sr-only">{best(game)}</span>
    </div>
  )
}
