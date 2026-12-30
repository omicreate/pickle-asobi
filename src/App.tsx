import { lazy, Suspense, useEffect } from 'react'
import { stopSpeaking } from './core/speak'
import { gameById, LEGACY_GAME_REDIRECT } from './shell/games'
import { Home } from './shell/Home'
import { PrivacyNotice } from './shell/PrivacyNotice'
import { href, useRoute } from './shell/route'
import { Setup } from './shell/Setup'
import { SoloSetup } from './shell/SoloSetup'

const NiseGame = lazy(() => import('./games/nise/NiseGame').then((m) => ({ default: m.NiseGame })))
const Collection = lazy(() => import('./shell/Collection').then((m) => ({ default: m.Collection })))
const Records = lazy(() => import('./shell/Records').then((m) => ({ default: m.Records })))
const Parents = lazy(() => import('./shell/Parents').then((m) => ({ default: m.Parents })))
const Install = lazy(() => import('./shell/Install').then((m) => ({ default: m.Install })))
const Party = lazy(() => import('./shell/party/Party').then((m) => ({ default: m.Party })))
const Play = lazy(() => import('./shell/Play').then((m) => ({ default: m.Play })))

// 開発用の確認ページ（本番のビルドには入らない）
const DevWear = import.meta.env.DEV ? lazy(() => import('./shell/DevWear')) : null
const DevGuide = import.meta.env.DEV ? lazy(() => import('./shell/DevGuide')) : null

export default function App() {
  const [page, id] = useRoute()
  const redirectId = id && (page === 'setup' || page === 'play' || page === 'party') ? LEGACY_GAME_REDIRECT[id] : undefined
  const activeId = redirectId ?? id
  const game = gameById(activeId)

  // 旧URLを統合先の現役ゲームへ安全にリダイレクト（リンク切れゼロ）
  useEffect(() => {
    if (redirectId && (page === 'setup' || page === 'play' || page === 'party')) {
      location.replace(href(page, redirectId))
    }
  }, [page, redirectId])

  // 画面が変わったら読み上げを止める
  useEffect(() => stopSpeaking, [page, activeId])

  // みんなで遊ぶゲームは、準備から結果まで1つの画面
  if ((page === 'setup' || page === 'play') && game?.id === 'nise') {
    return (
      <Suspense fallback={null}>
        <NiseGame />
      </Suspense>
    )
  }
  if (page === 'setup' && game) return game.players === 1 ? <SoloSetup key={game.id} game={game} /> : <Setup key={game.id} game={game} />
  if (page === 'play' && game) {
    return (
      <Suspense fallback={null}>
        <Play key={game.id} game={game.id} />
      </Suspense>
    )
  }
  if (page === 'collection') {
    return (
      <Suspense fallback={null}>
        <Collection />
      </Suspense>
    )
  }
  if (page === 'records') {
    return (
      <Suspense fallback={null}>
        <Records />
      </Suspense>
    )
  }
  if (page === 'parents') {
    return (
      <Suspense fallback={null}>
        <Parents />
      </Suspense>
    )
  }
  if (page === 'install') {
    return (
      <Suspense fallback={null}>
        <Install />
      </Suspense>
    )
  }
  if (page === 'party') {
    return (
      <Suspense fallback={null}>
        <Party key={activeId ?? ''} fixed={game?.party ? game.id : undefined} />
      </Suspense>
    )
  }
  if (DevGuide && page === 'dev' && id === 'guide')
    return (
      <Suspense>
        <DevGuide />
      </Suspense>
    )
  if (DevWear && page === 'dev')
    return (
      <Suspense>
        <DevWear />
      </Suspense>
    )
  return (
    <>
      <Home />
      <PrivacyNotice />
    </>
  )
}
