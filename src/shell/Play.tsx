/** ゲームの画面の外枠：舞台・画面を消さない・一時停止・さいしょから・記録（ミッション）・きねんカード */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { countFinish, countGame } from '../core/counter'
import { __setPlayed, breakDue, oneMore, tookBreak } from '../core/playtime'
import { medalFor, MEDAL_RULES, pikuruValue } from '../core/records'
import type { Level } from '../core/players'
import { getProgress, recordPlay, recordStart } from '../core/progress'
import type { Reward } from '../core/progress'
import { useSettings } from '../core/settings'
import { stopSpeaking } from '../core/speak'
import { Stage } from '../core/Stage'
import { usePlayClock } from '../core/usePlayClock'
import { useWakeLock } from '../core/wakelock'
import { BreakSheet } from '../ui/BreakSheet'
import { GameMenu } from '../ui/GameUI'
import { HowToSheet } from '../ui/HowToSheet'
import { ShareSheet } from '../ui/ShareSheet'
import type { CardData } from '../ui/shareCard'
import { gameById } from './games'
import type { GameId } from './games'
import { PlayContext } from './playContext'
import type { GameResult, PlayContextValue, ShareRequest } from './playContext'

const AirGame = lazy(() => import('../games/air/AirGame').then((m) => ({ default: m.AirGame })))
const CatchGame = lazy(() => import('../games/catch/CatchGame').then((m) => ({ default: m.CatchGame })))
const JumpGame = lazy(() => import('../games/jump/JumpGame').then((m) => ({ default: m.JumpGame })))
const LiftGame = lazy(() => import('../games/lift/LiftGame').then((m) => ({ default: m.LiftGame })))
const Quiz = lazy(() => import('../games/quiz/Quiz').then((m) => ({ default: m.Quiz })))
const RallyGame = lazy(() => import('../games/rally/RallyGame').then((m) => ({ default: m.RallyGame })))
const SagasuDuel = lazy(() => import('../games/sagasu/SagasuDuel').then((m) => ({ default: m.SagasuDuel })))
const SagasuGame = lazy(() => import('../games/sagasu/SagasuGame').then((m) => ({ default: m.SagasuGame })))
const TugGame = lazy(() => import('../games/tug/TugGame').then((m) => ({ default: m.TugGame })))
const LineStopGame = lazy(() => import('../games/linestop/LineStopGame').then((m) => ({ default: m.LineStopGame })))
const ReactionGame = lazy(() => import('../games/reaction/ReactionGame').then((m) => ({ default: m.ReactionGame })))
const Stop10Game = lazy(() => import('../games/stop10/Stop10Game').then((m) => ({ default: m.Stop10Game })))
const TenbinGame = lazy(() => import('../games/tenbin/TenbinGame').then((m) => ({ default: m.TenbinGame })))
const MelodyGame = lazy(() => import('../games/melody/MelodyGame').then((m) => ({ default: m.MelodyGame })))
const BankGame = lazy(() => import('../games/bank/BankGame').then((m) => ({ default: m.BankGame })))
const AbekobeGame = lazy(() => import('../games/abekobe/AbekobeGame').then((m) => ({ default: m.AbekobeGame })))

export interface GameProps {
  levels: [Level, Level]
  paused: boolean
  onRestart: () => void
}

// 開発中だけ：遊んだ時間を入れかえる（「きゅうけい しよう」の確かめに使う）
if (import.meta.env.DEV) (window as unknown as { __setPlayed?: (s: number) => void }).__setPlayed = __setPlayed

/** 手に持って遊ぶゲーム（画面を回さない） */
export const HANDHELD: GameId[] = ['jump', 'lift', 'catch', 'reaction', 'stop10', 'sagasu', 'tenbin', 'melody', 'bank']

/** ゲームの中身だけ（じゅんばんモードからも使う） */
export function GameView({ game, round, props }: { game: GameId; round: number; props: GameProps }) {
  const settings = useSettings()
  return (
    <Suspense fallback={null}>
      {game === 'rally' && <RallyGame key={round} kind="versus" mode={settings.rallyRules} target={settings.rallyTarget} scoring={settings.rallyScoring} {...props} />}
      {game === 'dink' && <RallyGame key={round} kind="dink" mode="easy" target={0} {...props} />}
      {game === 'quiz' && <Quiz key={round} solo={settings.quizSolo} {...props} />}
      {game === 'tug' && <TugGame key={round} {...props} />}
      {game === 'air' && <AirGame key={round} solo={settings.airSolo} {...props} />}
      {game === 'jump' && <JumpGame key={round} {...props} />}
      {game === 'lift' && <LiftGame key={round} {...props} />}
      {game === 'catch' && <CatchGame key={round} {...props} />}
      {game === 'target' && <RallyGame key={round} kind="target" mode="easy" target={0} {...props} />}
      {game === 'linestop' && <LineStopGame key={round} {...props} />}
      {game === 'reaction' && <ReactionGame key={round} {...props} />}
      {game === 'stop10' && <Stop10Game key={round} {...props} />}
      {game === 'sagasu' && <SagasuGame key={round} {...props} />}
      {game === 'sagasu2' && <SagasuDuel key={round} {...props} />}
      {game === 'tenbin' && <TenbinGame key={round} {...props} />}
      {game === 'melody' && <MelodyGame key={round} {...props} />}
      {game === 'bank' && <BankGame key={round} {...props} />}
      {game === 'abekobe' && <AbekobeGame key={round} solo={settings.abekobeSolo} {...props} />}
      {game === 'pikuru' && (
        <RallyGame key={round} kind="versus" cpu cpuStyle={settings.pikuruStyle} mode={settings.rallyRules} target={settings.rallyTarget} scoring={settings.rallyScoring} {...props} />
      )}
    </Suspense>
  )
}

export function Play({ game }: { game: GameId }) {
  useWakeLock()
  const settings = useSettings()
  const info = gameById(game)
  const [menu, setMenu] = useState(false)
  const [help, setHelp] = useState(false)
  const [round, setRound] = useState(0)
  const [rewards, setRewards] = useState<Reward[]>([])
  const [share, setShare] = useState<ShareRequest | null>(null)
  /** つづけて遊んだので「きゅうけい しよう」を出している */
  const [rest, setRest] = useState(false)
  /** さいごの記録（きねんカードで「この きろくに ちょうせん」を そえるか） */
  const [lastValue, setLastValue] = useState<number | undefined>(undefined)
  const solo = info?.players === 1
  const soloVariant =
    (game === 'abekobe' && settings.abekobeSolo) ||
    (game === 'air' && settings.airSolo) ||
    (game === 'quiz' && settings.quizSolo)
  // レベルはゲームの途中で変わらないように、始めたときの値で固定する（ひとりのときは自分とピクルくんが同じレベル）
  const [levels] = useState<[Level, Level]>(() =>
    solo ? [settings.soloLevel, settings.soloLevel] : soloVariant ? [settings.levels[0], settings.levels[0]] : [settings.levels[0], settings.levels[1]],
  )
  // 手に持って遊ぶゲームは画面を回さない（1人版あべこべ・エアピックル・クイズも含む）
  const [handheld] = useState(() => HANDHELD.includes(game) || soloVariant)

  // はじめた回数とスタンプ（StrictMode で2回呼ばれても1回だけ数える）
  const started = useRef(-1)
  useEffect(() => {
    if (started.current === round) return
    started.current = round
    recordStart(game)
    countGame(game)
  }, [game, round])

  const restart = () => {
    stopSpeaking()
    setMenu(false)
    setRewards([])
    setShare(null)
    setLastValue(undefined)
    setRound((r) => r + 1)
    clock.current = 0
  }
  const paused = menu || help || !!share || rest
  const props: GameProps = { levels, paused, onRestart: restart }

  // 遊んだ時間をはかる（一時停止中・画面を見ていないときは数えない）。1回ごとの秒数は集計にも送る
  const clock = usePlayClock(paused)
  const openHelp = () => {
    stopSpeaking()
    setMenu(false)
    setHelp(true)
  }

  const ctx = useMemo<PlayContextValue>(
    () => ({
      game,
      paddles: settings.paddles,
      rewards,
      finish: (r: GameResult) => {
        // ピクルくんと ラリー：かったときの レベルを記録にする（メダルの目安）
        const value = game === 'pikuru' ? (r.winner === 0 ? pikuruValue(levels[0]) : undefined) : r.value
        // じこベスト・メダルに数えるのは、ひとりで遊んだときと、ふたりで協力する ディンク
        const record = (solo || game === 'dink') && !!MEDAL_RULES[game]
        setRewards(recordPlay({ type: 'finish', game, value, two: !(solo || soloVariant), record }))
        setLastValue(value)
        countFinish(game)
        clock.current = 0
        if (breakDue()) setRest(true)
      },
      share: setShare,
    }),
    [game, settings.paddles, rewards, solo, soloVariant, levels, clock],
  )

  const progress = getProgress()
  const card: CardData | null = share
    ? {
        game,
        challenge: solo && lastValue !== undefined && game !== 'pikuru',
        gameTitle: info?.title ?? '',
        title: share.title,
        sub: share.sub,
        face: share.face,
        wear: progress.wear,
        look: settings.paddles[share.side],
        medal: solo || game === 'dink' ? medalFor(game, progress.best[game]) : 0,
      }
    : null

  return (
    <PlayContext.Provider value={ctx}>
      <Stage rotate={!handheld}>
        <GameView game={game} round={round} props={props} />
        <GameMenu open={menu} onOpen={() => setMenu(true)} onClose={() => setMenu(false)} onRestart={restart} onHelp={openHelp} corner={handheld} />
        {help && <HowToSheet game={game} onClose={() => setHelp(false)} canFlip={!solo} />}
        {card && share && <ShareSheet card={card} flipped={share.side === 1} onClose={() => setShare(null)} />}
        {rest && (
          <BreakSheet
            single={handheld}
            onRest={tookBreak}
            onMore={() => {
              oneMore()
              setRest(false)
            }}
          />
        )}
      </Stage>
    </PlayContext.Provider>
  )
}
