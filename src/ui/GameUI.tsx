/** ゲーム画面で共通に使う部品（知らせ・点数・結果・メニュー） */
import type { ReactNode } from 'react'
import type { Reward } from '../core/progress'
import { TALK_PROMPT } from '../core/cognition'
import { MEDAL_MARK, MEDAL_NAME } from '../core/records'
import { gameById } from '../shell/games'
import { Both, Half } from '../core/Stage'
import type { Side } from '../core/players'
import { usePlay } from '../shell/playContext'
import type { Face } from './Pikuru'
import { PikuruCut } from './pikuruArt'
import { CameraIcon, GiftIcon, MedalBadgeIcon, PauseIcon, StarIcon } from './UiIcons'
import { t } from '../i18n'

export interface NoticeData {
  title: string
  sub?: string
  face?: Face
  /** 下の人・上の人で表情を変えるとき（得点した側は喜ぶ、とられた側はドンマイ） */
  faces?: [Face | undefined, Face | undefined]
  /** 片方にだけ出すとき */
  only?: Side
  /** 数字（カウントダウン）を大きく出す */
  big?: boolean
}

/** 知らせを上下両方の向きに出す（only を指定すると片方だけ。single＝手に持つ画面で1つだけ） */
export function Notice({ data, single = false }: { data: NoticeData | null; single?: boolean }) {
  if (!data) return null
  const body = (side: Side) => {
    const face = data.faces?.[side] ?? data.face
    return (
      <div className="notice">
        {data.big ? (
          <div className="notice-big">{data.title}</div>
        ) : (
          <div className="notice-card">
            {face && <PikuruCut art={face} height={72} />}
            <div>
              <div className="notice-title">{data.title}</div>
              {data.sub && <div className="notice-sub">{data.sub}</div>}
            </div>
          </div>
        )}
      </div>
    )
  }
  if (single) return body(0)
  if (data.only !== undefined) {
    return (
      <Half side={data.only} interactive={false}>
        {body(data.only)}
      </Half>
    )
  }
  return <Both>{body}</Both>
}

export function Scores({ score }: { score: [number, number] }) {
  return (
    <Both>
      {(side) => (
        <div className="score-pill" data-side={side} aria-label={t('{0} {1}てん', [side === 0 ? t('オレンジ') : t('あお'), score[side]])}>
          {score[side]}
        </div>
      )}
    </Both>
  )
}

/** ごほうびの知らせの文 */
export function rewardText(r: Reward): string {
  switch (r.type) {
    case 'mission':
      return t('⭐+{0} ミッション クリア！', [r.stars])
    case 'bonus':
      return t('⭐+{0} きょうの ミッション ぜんぶ クリア！', [r.stars])
    case 'item':
      return t('🎁 「{0}」を もらった！', [r.item.label])
    case 'welcome':
      return t('🎁 はじめての プレゼント ⭐{0}', [r.stars])
    case 'medal':
      return t('{0} {1}で {2}メダル！ ⭐+{3}', [MEDAL_MARK[r.medal], gameById(r.game)?.title ?? '', MEDAL_NAME[r.medal], r.stars])
  }
}

export function RewardList({ rewards }: { rewards: Reward[] }) {
  if (!rewards.length) return null
  return (
    <ul className="rewards" data-testid="rewards">
      {rewards.map((r, i) => (
        <li key={i}>
          {r.type === 'item' || r.type === 'welcome' ? (
            <GiftIcon size={16} />
          ) : r.type === 'medal' ? (
            <MedalBadgeIcon rank={r.medal as 0 | 1 | 2 | 3} size={16} />
          ) : (
            <StarIcon size={15} />
          )}{' '}
          {rewardText(r).replace(/[⭐🎁🥉🥈🥇]/g, '').replace(/\s{2,}/g, ' ').trim()}
        </li>
      ))}
    </ul>
  )
}

/** 終わりの画面。勝った人・負けた人それぞれの向きに出す。もらった ごほうびと、きねんカードのボタンもここに出す */
export function Result({
  title,
  sub,
  face,
  onAgain,
  extra,
  single = false,
}: {
  title: (side: Side) => string
  sub?: (side: Side) => string
  face: (side: Side) => Face
  onAgain: () => void
  extra?: ReactNode
  /** ひとりで遊ぶとき：画面いっぱいに1つだけ（向きを回さない） */
  single?: boolean
}) {
  const play = usePlay()
  const talkPrompt = TALK_PROMPT[play.game]
  const talkChip = talkPrompt ? (
    <p className="result-talk" data-testid="result-talk">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style={{ flex: 'none' }}>
        <path d="M4 5h16v11H9l-5 4V5Z" fill="var(--sunny)" stroke="var(--ink)" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
      <span>{talkPrompt}</span>
    </p>
  ) : null
  const card = (side: Side) =>
    play.share && (
      <button
        className="btn result-share"
        aria-label={t('きねんカード（おうちの人と いっしょに）')}
        data-testid="share-btn"
        onClick={() => play.share?.({ side, title: title(side), sub: sub?.(side), face: face(side) })}
      >
        <CameraIcon size={22} />
      </button>
    )
  const celebrate = play.rewards.some((r) => r.type === 'medal' || r.type === 'item')
  const starburst = celebrate ? (
    <svg className="result-burst" viewBox="0 0 220 220" width="220" height="220" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6
        return <polygon key={i} points="110,110 100,12 120,12" fill={i % 2 === 0 ? 'rgba(216,255,46,0.45)' : 'rgba(255,210,63,0.35)'} transform={`rotate(${(a * 180) / Math.PI} 110 110)`} />
      })}
    </svg>
  ) : null
  if (single) {
    return (
      <div className="result result-single">
        <div className="result-hero">
          {starburst}
          <PikuruCut art={face(0)} height={150} className="pikuru-cheer" />
        </div>
        <div className="result-title">{title(0)}</div>
        {sub && <div className="result-sub">{sub(0)}</div>}
        {extra}
        {talkChip}
        <RewardList rewards={play.rewards} />
        <div className="result-actions">
          <button className="btn btn-go" onClick={onAgain}>
            {t('もういちど')}
          </button>
          <a className="btn" href="#/">
            {t('おわる')}
          </a>
          {card(0)}
        </div>
      </div>
    )
  }
  return (
    <Both interactive>
      {(side) => (
        <div className="result">
          <PikuruCut art={face(side)} height={play.rewards.length || extra ? 72 : 120} className="pikuru-cheer" />
          <div className="result-title">{title(side)}</div>
          {sub && <div className="result-sub">{sub(side)}</div>}
          {extra}
          <RewardList rewards={play.rewards} />
          <div className="result-actions">
            <button className="btn btn-go" onClick={onAgain}>
              {t('もういちど')}
            </button>
            <a className="btn" href="#/">
              {t('おわる')}
            </a>
            {card(side)}
          </div>
        </div>
      )}
    </Both>
  )
}

/** まんなかの小さなボタンから開くメニュー（一時停止） */
export function GameMenu({
  open,
  onOpen,
  onClose,
  onRestart,
  onHelp,
  corner = false,
}: {
  open: boolean
  onOpen: () => void
  onClose: () => void
  /** 無いときは「さいしょから」を出さない（じゅんばんモード） */
  onRestart?: () => void
  /** 「あそびかた・ルール」を開く（ゲームは止まる） */
  onHelp: () => void
  /** 手に持って遊ぶゲーム：まんなかではなく右上に置く（流れてくる物と重ならないように） */
  corner?: boolean
}) {
  return (
    <>
      <div className={`game-buttons ${corner ? 'game-buttons-corner' : ''}`}>
        <button className="mid-btn mid-btn-help" onClick={onHelp} aria-label={t('あそびかた・ルール（いちじていし）')} data-testid="help-btn">
          ？
        </button>
        <button className="mid-btn" onClick={onOpen} aria-label={t('メニュー（いちじていし）')}>
          <PauseIcon size={20} />
        </button>
      </div>
      {open && (
        <div className="menu-backdrop" onClick={onClose}>
          <div className="menu-card" onClick={(e) => e.stopPropagation()}>
            <button className="btn btn-go" onClick={onClose}>
              {t('つづける')}
            </button>
            <button className="btn" onClick={onHelp}>
              {t('？ あそびかた・ルール')}
            </button>
            {onRestart && (
              <button className="btn" onClick={onRestart}>
                {t('さいしょから')}
              </button>
            )}
            <a className="btn" href="#/">
              {t('ホームへ')}
            </a>
          </div>
        </div>
      )}
    </>
  )
}
