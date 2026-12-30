/**
 * ピクルくんクイズ早押し。上下それぞれに、その人のレベルの問題が同時に出る（同じレベルなら同じ問題）。
 * 先に正しく押した人が1点（押した時刻にレベルごとの遅れを足して比べる）。5点先取。
 */
import { useEffect, useRef, useState } from 'react'
import { decide } from '../../core/buzzer'
import type { Press } from '../../core/buzzer'
import { useFrame } from '../../core/loop'
import { LEVEL_INFO, other } from '../../core/players'
import type { Level, Side } from '../../core/players'
import { sfx, unlockAudio } from '../../core/sound'
import { speak, stopSpeaking } from '../../core/speak'
import { PHRASES } from '../../core/voiceLines'
import { Half } from '../../core/Stage'
import { Notice, Result, Scores } from '../../ui/GameUI'
import type { NoticeData } from '../../ui/GameUI'
import { PikuruCut } from '../../ui/pikuruArt'
import { SpeakIcon } from '../../ui/UiIcons'
import { usePlay } from '../../shell/playContext'
import { Pic } from './pics'
import { pickRound } from './pick'
import type { Asked } from './pick'
import './quiz.css'
import { t as tr } from '../../i18n'

const TARGET = 5
const MAX_ROUNDS = 10
const TIMEOUT = 25000

type Phase = 'intro' | 'go' | 'result' | 'over'

interface Props {
  levels: [Level, Level]
  solo?: boolean
  paused: boolean
  onRestart: () => void
}

/** 1人モード：ピクルくん CPU の回答時間（秒）と正解率 */
const QUIZ_CPU: Record<Level, { min: number; max: number; acc: number }> = {
  chibi: { min: 7.5, max: 10.5, acc: 0.7 },
  kids: { min: 5.5, max: 8.0, acc: 0.78 },
  otona: { min: 3.6, max: 5.6, acc: 0.85 },
  senshu: { min: 2.2, max: 3.8, acc: 0.92 },
}

/** 読み上げる文（問題と、並んでいる順の選択肢） */
const speech = (a: Asked) => [a.q.prompt, ...a.choices.map((c) => c.text)]

/** 出した問題（アプリを開いているあいだ覚えておき、「もういちど」でも同じ問題が続かないように） */
const ASKED = new Set<string>()

export function Quiz({ levels, solo = false, paused, onRestart }: Props) {
  const play = usePlay()
  const delays: [number, number] = [LEVEL_INFO[levels[0]].pressDelay, LEVEL_INFO[levels[1]].pressDelay]
  const used = useRef(ASKED)
  const [roundNo, setRoundNo] = useState(1)
  const [asked, setAsked] = useState<[Asked, Asked]>(() => pickRound(levels, used.current))
  const [phase, setPhase] = useState<Phase>('intro')
  const [presses, setPresses] = useState<Press[]>([])
  const [score, setScore] = useState<[number, number]>([0, 0])
  const [notice, setNotice] = useState<NoticeData | null>({ title: tr('だい 1もん'), big: false, face: 'think' })
  const [roundWinner, setRoundWinner] = useState<Side | null>(null)
  const timerBarRef = useRef<HTMLDivElement>(null)
  const pressRef = useRef<Press[]>([])
  const cpuPlanRef = useRef<{ atMs: number; correct: boolean; choiceId: string } | null>(null)
  const t = useRef(0)
  const goAt = useRef(0)

  // こども向けの問題は読み上げる（同じ問題なら1回だけ）
  useEffect(() => {
    if (phase !== 'go') return
    const kids = asked.filter((a) => a.q.level === 'kids')
    if (kids.length) speak(speech(kids[0]))
    return () => stopSpeaking()
  }, [phase, asked])

  const next = () => {
    if (phase !== 'result') return
    const over = Math.max(...score) >= TARGET || roundNo >= MAX_ROUNDS
    if (over) {
      setPhase('over')
      play.finish({ winner: score[0] === score[1] ? null : score[0] > score[1] ? 0 : 1 })
      sfx.fanfare()
      speak(score[0] === score[1] ? PHRASES.draw : score[0] > score[1] ? PHRASES.win0 : PHRASES.win1)
      return
    }
    setRoundNo((n) => n + 1)
    setAsked(pickRound(levels, used.current))
    pressRef.current = []
    cpuPlanRef.current = null
    setPresses([])
    setRoundWinner(null)
    if (timerBarRef.current) timerBarRef.current.style.transform = 'scaleX(1)'
    setNotice({ title: tr('だい {0}もん', [roundNo + 1]), face: 'think' })
    t.current = 0
    setPhase('intro')
  }

  useFrame((dt, now) => {
    // 止めている間は、出題からの時間を進めない
    if (paused) {
      goAt.current += dt * 1000
      return
    }
    t.current += dt
    if (phase === 'intro' && t.current > 1.1) {
      setNotice(null)
      goAt.current = now
      if (solo) {
        const cfg = QUIZ_CPU[levels[1]]
        const correct = Math.random() < cfg.acc
        const a1 = asked[1]
        const wrong = a1.choices.find((c) => c.id !== a1.q.answerId)
        const choiceId = correct || !wrong ? a1.q.answerId : wrong.id
        cpuPlanRef.current = { atMs: (cfg.min + Math.random() * (cfg.max - cfg.min)) * 1000, correct, choiceId }
        if (timerBarRef.current) timerBarRef.current.style.transform = 'scaleX(1)'
      }
      setPhase('go')
    } else if (phase === 'go') {
      const elapsed = now - goAt.current
      if (solo) {
        if (timerBarRef.current) {
          timerBarRef.current.style.transform = `scaleX(${Math.max(0, 1 - elapsed / TIMEOUT).toFixed(4)})`
        }
        const plan = cpuPlanRef.current
        if (plan && elapsed >= plan.atMs && !pressRef.current.some((p) => p.side === 1)) {
          pressRef.current = [...pressRef.current, { side: 1, at: elapsed, correct: plan.correct, choiceId: plan.choiceId }]
          setPresses(pressRef.current)
        }
      }
      const d = decide(pressRef.current, elapsed, delays, TIMEOUT)
      if (d.done) finish(d.winner)
    } else if (phase === 'result' && t.current > 6) {
      next()
    }
  })

  const finish = (w: Side | null) => {
    t.current = 0
    setRoundWinner(w)
    setPhase('result')
    stopSpeaking()
    // こども向けの問題なら、答えの説明も読み上げる
    const kidsSide = ([0, 1] as Side[]).find((s) => asked[s].q.level === 'kids')
    if (kidsSide !== undefined) speak([w === kidsSide ? PHRASES.correct : PHRASES.miss, asked[kidsSide].q.explain])
    if (w === null) {
      sfx.ng()
      return
    }
    sfx.ok()
    setScore((s) => {
      const n: [number, number] = [s[0], s[1]]
      n[w] += 1
      return n
    })
  }

  const answer = (side: Side, choiceId: string) => {
    unlockAudio()
    if (phase !== 'go' || pressRef.current.some((p) => p.side === side)) return
    const correct = choiceId === asked[side].q.answerId
    if (!correct) sfx.ng()
    else sfx.pop(0.6)
    pressRef.current = [...pressRef.current, { side, at: performance.now() - goAt.current, correct, choiceId }]
    // 1人モード：自分が先に答えたら、ピクルくんの待ち時間を短くしてテンポよく結果へ
    if (solo && side === 0 && cpuPlanRef.current) {
      const quickAt = performance.now() - goAt.current + 650
      if (cpuPlanRef.current.atMs > quickAt) cpuPlanRef.current.atMs = quickAt
    }
    setPresses(pressRef.current)
  }

  const winner = score[0] === score[1] ? null : score[0] > score[1] ? 0 : 1

  if (solo) {
    const a = asked[0]
    const mine = presses.find((p) => p.side === 0)
    const cpuPressed = presses.some((p) => p.side === 1)
    const reveal = phase === 'result'
    const kids = a.q.level === 'kids'
    return (
      <div className="quiz quiz-solo" data-testid="quiz-solo">
        <div className="quiz-solo-hud">
          <span className="quiz-solo-pill quiz-solo-you">
            {tr('あなた')} <b>{score[0]}</b>
          </span>
          <span className="quiz-solo-round">
            {roundNo}/{MAX_ROUNDS}
          </span>
          <span className="quiz-solo-pill quiz-solo-cpu">
            {tr('ピクルくん')} <b>{score[1]}</b>
          </span>
        </div>
        <div className="quiz-timer" aria-hidden="true">
          <div ref={timerBarRef} className="quiz-timer-bar" style={{ transform: `scaleX(${phase === 'intro' ? 1 : phase === 'go' ? 1 : 0})` }} />
        </div>
        <div className="quiz-solo-body">
          <div className="quiz-card" data-kids={kids || undefined}>
            <div className="quiz-prompt">
              <PikuruCut art={reveal ? (roundWinner === 0 ? 'ok' : 'oops') : 'think'} height={64} className="quiz-host" />
              <button className="quiz-speak" aria-label={tr('もんだいを よみあげる')} onClick={() => speak(speech(a))}>
                <SpeakIcon size={20} />
              </button>
              <span>{phase === 'intro' ? '…' : a.q.prompt}</span>
            </div>
            {phase === 'go' && cpuPressed && !mine && <div className="quiz-cpu-flag">{tr('ピクルくんが おした！')}</div>}
            <div className={`quiz-choices ${kids ? 'quiz-choices-pics' : ''}`} data-count={a.choices.length}>
              {a.choices.map((c) => {
                const isAnswer = c.id === a.q.answerId
                const state = reveal && isAnswer ? 'answer' : mine?.choiceId === c.id ? (mine.correct ? 'right' : 'wrong') : undefined
                return (
                  <button
                    key={c.id}
                    className="quiz-choice"
                    data-state={state}
                    disabled={phase !== 'go' || !!mine}
                    onPointerDown={() => answer(0, c.id)}
                  >
                    {c.pic && <Pic id={c.pic} />}
                    <span className="quiz-choice-text">{c.text}</span>
                  </button>
                )
              })}
            </div>
            {reveal && (
              <div className="quiz-explain">
                <PikuruCut art={roundWinner === 0 ? 'ok' : mine && !mine.correct ? 'oops' : 'eh'} height={64} />
                <div>
                  <div className="quiz-explain-head">
                    {roundWinner === 0
                      ? tr('せいかい！ 1てん')
                      : roundWinner === null
                        ? tr('こんどは ひきわけ')
                        : mine?.correct
                          ? tr('ピクルくんの ほうが はやかった！')
                          : tr('ざんねん')}
                  </div>
                  <div className="quiz-explain-body">{a.q.explain}</div>
                </div>
                <button className="btn btn-small btn-go" onClick={next}>
                  {tr('つぎへ')}
                </button>
              </div>
            )}
          </div>
        </div>
        {phase === 'intro' && <Notice data={notice} single />}
        {phase === 'over' && (
          <Result
            single
            title={() => (winner === null ? tr('ひきわけ！') : winner === 0 ? tr('かち！ ものしりだね') : tr('おしい！'))}
            sub={() => `${tr('あなた')} ${score[0]} - ${score[1]} ${tr('ピクルくん')}`}
            face={() => (winner === null || winner === 0 ? 'ok' : 'oops')}
            onAgain={onRestart}
          />
        )}
      </div>
    )
  }

  return (
    <div className="quiz">
      {([1, 0] as Side[]).map((side) => {
        const a = asked[side]
        const mine = presses.find((p) => p.side === side)
        const reveal = phase === 'result'
        const kids = a.q.level === 'kids'
        return (
          <Half key={side} side={side} className={`quiz-half quiz-side-${side}`}>
            <div className="quiz-card" data-kids={kids || undefined}>
              <div className="quiz-prompt">
                <PikuruCut art={reveal ? (roundWinner === side ? 'ok' : 'oops') : 'think'} height={58} className="quiz-host" />
                {kids && (
                  <button className="quiz-speak" aria-label={tr('もんだいを よみあげる')} onClick={() => speak(speech(a))}>
                    <SpeakIcon size={20} />
                  </button>
                )}
                <span>{phase === 'intro' ? '…' : a.q.prompt}</span>
              </div>
              <div className={`quiz-choices ${kids ? 'quiz-choices-pics' : ''}`} data-count={a.choices.length}>
                {a.choices.map((c) => {
                  const isAnswer = c.id === a.q.answerId
                  const state = reveal && isAnswer ? 'answer' : mine?.choiceId === c.id ? (mine.correct ? 'right' : 'wrong') : undefined
                  return (
                    <button
                      key={c.id}
                      className="quiz-choice"
                      data-state={state}
                      disabled={phase !== 'go' || !!mine}
                      onPointerDown={() => answer(side, c.id)}
                    >
                      {c.pic && <Pic id={c.pic} />}
                      <span className="quiz-choice-text">{c.text}</span>
                    </button>
                  )
                })}
              </div>
              {reveal && (
                <div className="quiz-explain">
                  <PikuruCut art={roundWinner === side ? 'ok' : mine && !mine.correct ? 'oops' : 'eh'} height={64} />
                  <div>
                    <div className="quiz-explain-head">{roundWinner === side ? tr('せいかい！ 1てん') : roundWinner === null ? tr('こんどは ひきわけ') : mine?.correct ? tr('せいかい！ でも おしい') : tr('ざんねん')}</div>
                    <div className="quiz-explain-body">{a.q.explain}</div>
                  </div>
                  <button className="btn btn-small btn-go" onClick={next}>
                    {tr('つぎへ')}
                  </button>
                </div>
              )}
            </div>
          </Half>
        )
      })}
      <Scores score={score} />
      {phase === 'intro' && <Notice data={notice} />}
      {phase === 'over' && (
        <Result
          title={(side) => (winner === null ? tr('ひきわけ！') : side === winner ? tr('かち！ ものしりだね') : tr('おしい！'))}
          sub={(side) => tr('{0} たい {1}', [score[side], score[other(side)]])}
          face={(side) => (winner === null || side === winner ? 'ok' : 'oops')}
          onAgain={onRestart}
        />
      )}
    </div>
  )
}
