/**
 * きろく と メダル。ゲームごとの じこベストと、どう・ぎん・きん の メダル、つぎの目標を見せる。
 * メダルを とると ほしが もらえる（どう・ぎん 1こ、きん 2こ）。
 */
import { medalCount, useProgress } from '../core/progress'
import { MEDAL_GAMES, MEDAL_NAME, MEDAL_RULES, MEDAL_STARS, nextGoal, recordText } from '../core/records'
import { GameIcon } from '../ui/GameIcon'
import { MedalBadgeIcon, StarIcon } from '../ui/UiIcons'
import { gameById } from './games'
import { href } from './route'
import './setup.css'
import './collection.css'
import './records.css'
import { t } from '../i18n'

export function Records() {
  const progress = useProgress()
  const total = medalCount(progress)
  return (
    <main className="records">
      <header className="col-head">
        <a className="btn btn-small" href="#/" aria-label={t('もどる')}>
          ←
        </a>
        <h1 className="col-title">{t('きろく と メダル')}</h1>
        <span className="star-pill" aria-label={t('メダル {0}', [total])} data-testid="medal-total">
          <MedalBadgeIcon rank={3} size={18} /> {total}
        </span>
      </header>
      <p className="rec-lead">
        {(() => {
          const parts = t('ひとりで あそぶ ゲーム（と ディンク）で、じぶんの きろくを のばそう。メダルを とると ほしが もらえるよ（どう・ぎん ⭐1、きん ⭐{0}）。', [MEDAL_STARS[3]]).split('⭐')
          return parts.map((p, i) => (
            <span key={i}>
              {i > 0 && <StarIcon size={14} />}
              {p}
            </span>
          ))
        })()}
      </p>
      <ul className="rec-list">
        {MEDAL_GAMES.map((id) => {
          const g = gameById(id)!
          const best = progress.best[id]
          const got = progress.medals[id] ?? 0
          const goal = nextGoal(id, best)
          const rule = MEDAL_RULES[id]!
          return (
            <li key={id}>
              <a className="rec-card" href={href('setup', id)} data-testid={`rec-${id}`}>
                <GameIcon game={id} size={60} />
                <span className="rec-text">
                  <span className="rec-title">{g.title}</span>
                  <span className="rec-best">{best === undefined ? t('まだ きろく なし') : t('さいこう：{0}', [recordText(id, best)])}</span>
                  <span className="rec-goal">
                    {goal ? t('つぎは {0}メダル：{1}{2}', [MEDAL_NAME[goal.medal], recordText(id, goal.need), rule.low ? t(' いない') : '']) : t('きんメダル たっせい！')}
                  </span>
                </span>
                <span className="rec-medals" aria-label={got ? t('{0}メダル', [MEDAL_NAME[got]]) : t('メダル なし')}>
                  {([1, 2, 3] as const).map((m) => (
                    <span key={m} className="rec-medal" data-on={got >= m || undefined}>
                      <MedalBadgeIcon rank={m} size={22} />
                    </span>
                  ))}
                </span>
              </a>
            </li>
          )
        })}
      </ul>
      <p className="rec-note">{t('メダルの きろくは レベルに かんけいなく おなじ。ちいさい こは やさしい レベルで めざそう。')}</p>
    </main>
  )
}
