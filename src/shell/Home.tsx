import { useEffect, useState } from 'react'
import { inAppName, isStandalone } from '../core/browser'
import { WELCOME_STARS } from '../core/items'
import { medalCount, takeWelcome, useProgress } from '../core/progress'
import { MEDAL_RULES, recordText } from '../core/records'
import { setSettings, useSettings } from '../core/settings'
import { unlockAudio } from '../core/sound'
import { speak } from '../core/speak'
import { PHRASES } from '../core/voiceLines'
import { Pikuru } from '../ui/Pikuru'
import { GameIcon } from '../ui/GameIcon'
import { PikuruCut } from '../ui/pikuruArt'
import { GlobeIcon, MedalBadgeIcon, SoundIcon, SpeakIcon, StarIcon } from '../ui/UiIcons'
import { gameById, gameCategory, GAMES } from './games'
import type { GameInfo } from './games'
import { MissionCard } from './MissionCard'
import { href } from './route'
import './home.css'
import './install.css'
import { isEn, setLang, t } from '../i18n'

/** ゲーム名：単語の途中で折り返さないよう、区切ってよい所（| の所）でだけ折り返す */
function CardTitle({ g }: { g: GameInfo }) {
  const parts = (g.wrap ?? g.title).split('|')
  return (
    <span className="game-title">
      {parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < parts.length - 1 && <wbr />}
        </span>
      ))}
    </span>
  )
}

/** 小さなSVGアイコン（OS絵文字の代わりに使うシャープなピクルポップ図形） */
function NavIcon({ kind }: { kind: 'shirt' | 'medal' | 'target' }) {
  if (kind === 'shirt') {
    return (
      <svg className="ui-ico" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 4 4 7l2 4 2-1v10h8V10l2 1 2-4-4-3c-.8 1.4-2.2 2.2-4 2.2S8.8 5.4 8 4Z" fill="var(--sunny)" stroke="var(--ink)" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
    )
  }
  if (kind === 'medal') {
    return (
      <svg className="ui-ico" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 3h8l-2 6h-4L8 3Z" fill="var(--pool)" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="12" cy="15" r="5.5" fill="var(--sunny)" stroke="var(--ink)" strokeWidth="2.2" />
      </svg>
    )
  }
  return (
    <svg className="ui-ico" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="3" fill="var(--cherry)" stroke="var(--ink)" strokeWidth="1.8" />
    </svg>
  )
}

/** ゲームのカード（絵・なかま分け・名前・ひとこと・じこベスト） */
function GameCard({ g, best, medal, tag, className = '' }: { g: GameInfo; best?: number; medal: number; tag: string; className?: string }) {
  const rule = MEDAL_RULES[g.id]
  return (
    <a className={`game-card ${className}`} href={href('setup', g.id)} data-game={g.id} data-cat={gameCategory(g)} onClick={unlockAudio}>
      <span className="game-card-top">
        <GameIcon game={g.id} size={64} />
        <span className="game-tag">{tag}</span>
      </span>
      <span className="game-text">
        <CardTitle g={g} />
        <span className="game-desc">{g.desc}</span>
        {rule && best !== undefined && (
          <span className="game-best" data-testid={`best-${g.id}`}>
            {medal > 0 ? <MedalBadgeIcon rank={medal as 1 | 2 | 3} size={16} /> : <NavIcon kind="target" />} {recordText(g.id, best)}
          </span>
        )}
      </span>
    </a>
  )
}

type FilterId = 'all' | 'edu' | 'pair' | 'solo' | 'adult' | 'group'

const EDU_EXTRAS = new Set(['sagasu', 'sagasu2', 'quiz', 'dink', 'stop10', 'nise'])

export function Home() {
  const settings = useSettings()
  const progress = useProgress()
  const recent = progress.recent.map((id) => gameById(id)).filter((g): g is GameInfo => !!g)
  const [welcome, setWelcome] = useState(false)
  const [filter, setFilter] = useState<FilterId>('all')
  // インスタなどのアプリの中で開いているときは、ふつうのブラウザで開きなおす案内（おうちの方向け）
  const [inApp] = useState(() => (isStandalone() ? null : inAppName()))

  useEffect(() => {
    if (takeWelcome()) setWelcome(true)
  }, [])

  const show = (id: Exclude<FilterId, 'all'>) => filter === 'all' || filter === id
  const FILTERS: { id: FilterId; label: string }[] = [
    { id: 'all', label: t('すべて') },
    { id: 'edu', label: t('ちいく') },
    { id: 'pair', label: t('ふたりで') },
    { id: 'solo', label: t('ひとりで') },
    { id: 'adult', label: t('おとなも') },
    { id: 'group', label: t('みんなで') },
  ]

  return (
    <main className="home">
      <header className="home-hero">
        <a className="home-pikuru" href="#/collection" aria-label={t('ピクルくんの きせかえ')}>
          <PikuruCut art="full" height={150} className="pikuru-alive" />
        </a>
        <div>
          <h1 className="home-title">
            {t('ピクルくんと|あそぼ')
              .split('|')
              .map((s, i) => (
                <span key={i}>
                  {i > 0 && <br />}
                  {s}
                </span>
              ))}
          </h1>
          <p className="home-lead">{t('ひとりでも ふたりでも みんなでも あそべるよ')}</p>
          <div className="home-hero-btns">
            <a className="btn btn-small home-dress" href="#/collection" onClick={unlockAudio}>
              <NavIcon kind="shirt" /> {t('きせかえ')}
            </a>
            <a className="btn btn-small home-dress" href="#/records" onClick={unlockAudio} data-testid="records-link">
              <NavIcon kind="medal" /> {t('きろく {0}', [medalCount(progress) > 0 ? medalCount(progress) : '']).trim()}
            </a>
          </div>
        </div>
      </header>

      {inApp && (
        <div className="inapp-banner" data-testid="inapp-banner">
          <p>
            {t('おうちの方へ：いま {0} の中で開いています。ホーム画面に入れるには、Safari・Chrome で開きなおしてください。', [t(inApp)])}
          </p>
          <a className="btn btn-small" href="#/install">
            {t('ほうほう')}
          </a>
        </div>
      )}

      <MissionCard />

      <nav className="mode-filter" aria-label={t('あそびかたで えらぶ')}>
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className="filter-pill"
            aria-pressed={filter === f.id}
            data-filter={f.id}
            onClick={() => {
              unlockAudio()
              setFilter(f.id)
            }}
          >
            {f.label}
          </button>
        ))}
      </nav>

      {recent.length > 0 && (
        <section className="home-recent" aria-labelledby="games-recent">
          <h2 id="games-recent" className="game-section-title">
            {t('また あそぶ')}
          </h2>
          <ul className="recent-list">
            {recent.map((g) => (
              <li key={g.id}>
                <a className="recent-chip" href={href('setup', g.id)} data-recent={g.id} onClick={unlockAudio}>
                  <GameIcon game={g.id} size={44} />
                  <span>{g.title}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(filter === 'all' || filter === 'edu') && (
        <section className="game-section" aria-labelledby="games-edu">
          <h2 id="games-edu" className="game-section-title">
            {t('ちいく・ひらめき')}
          </h2>
          <p className="game-section-lead">{t('あそびながら かず・かたち・きおく・きりかえが そだつよ')}</p>
          <ul className="game-list">
            {GAMES.filter((g) => g.eduFeatured || (filter === 'edu' && EDU_EXTRAS.has(g.id))).map((g) => (
              <li key={g.id}>
                <GameCard g={g} tag={g.tag} best={progress.best[g.id]} medal={progress.medals[g.id] ?? 0} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {([1, 2] as const).map((n) => (
        show(n === 2 ? 'pair' : 'solo') && (
        <section key={n} className="game-section" aria-labelledby={`games-${n}`}>
          <h2 id={`games-${n}`} className="game-section-title">
            {n === 2 ? t('ふたりで あそぶ') : t('ひとりで あそぶ')}
          </h2>
          <ul className="game-list">
            {GAMES.filter((g) => g.players === n && !g.adult && (filter !== 'all' || !g.eduFeatured)).map((g) => (
              <li key={g.id}>
                <GameCard g={g} tag={g.tag} best={progress.best[g.id]} medal={progress.medals[g.id] ?? 0} />
              </li>
            ))}
          </ul>
        </section>
        )
      ))}

      {show('adult') && (
      <section className="game-section" aria-labelledby="games-adult">
        <h2 id="games-adult" className="game-section-title">
          {t('おとなも むちゅう')}
        </h2>
        <p className="game-section-lead">{t('サッと あそべて、けっかで もりあがる しょうぶ')}</p>
        <ul className="game-list">
          {GAMES.filter((g) => g.adult).map((g) => (
            <li key={g.id}>
              <GameCard
                g={g}
                className="game-card-adult"
                tag={g.players === 2 ? t('ふたり・{0}', [g.tag]) : g.tag}
                best={progress.best[g.id]}
                medal={progress.medals[g.id] ?? 0}
              />
            </li>
          ))}
        </ul>
      </section>
      )}

      {show('group') && (
      <section className="game-section" aria-labelledby="games-party">
        <h2 id="games-party" className="game-section-title">
          {t('みんなで あそぶ')}
        </h2>
        <p className="game-section-lead">{t('1だいを じゅんばんに てわたし して あそぶよ')}</p>
        <ul className="game-list game-list-group">
          {GAMES.filter((g) => g.players === 'group').map((g) => (
            <li key={g.id}>
              <GameCard g={g} className="game-card-group" tag={g.sizes ? t('{0}にん', [g.sizes.join(t('・'))]) : g.range ? t('{0}〜{1}にん', [g.range[0], g.range[1]]) : g.tag} medal={0} />
            </li>
          ))}
        </ul>
        <a className="game-card game-card-party" href="#/party" data-game="party" onClick={unlockAudio}>
          <Pikuru face="ok" size={72} />
          <span className="game-text">
            <span className="game-tag">{t('2〜6にん')}</span>
            <span className="game-title">{t('じゅんばんモード')}</span>
            <span className="game-desc">{t('1だいを じゅんばんに まわして、きろくで しょうぶ！')}</span>
          </span>
        </a>
      </section>
      )}

      <section className="home-toggles" aria-label={t('せってい')}>
        <button className="toggle" aria-pressed={settings.sound} onClick={() => setSettings({ sound: !settings.sound })}>
          <SoundIcon off={!settings.sound} />{' '}{t('おと')}{' '}{settings.sound ? t('あり') : t('なし')}
        </button>
        <button className="toggle" aria-pressed={settings.speak} onClick={() => setSettings({ speak: !settings.speak })}>
          <SpeakIcon off={!settings.speak} />{' '}{t('よみあげ')}{' '}{settings.speak ? t('あり') : t('なし')}
        </button>
        <button className="toggle" lang={isEn ? 'ja' : 'en'} onClick={() => setLang(isEn ? 'ja' : 'en')} data-testid="lang-toggle">
          <GlobeIcon /> {isEn ? 'にほんご' : 'English'}
        </button>
      </section>

      <a className="home-parents" href="#/parents" data-testid="parents-link">
        {t('おうちの方へ（記録・プライバシーと計測・共有・あそびかた）')}
      </a>

      {welcome && (
        <div className="welcome-backdrop" onClick={() => setWelcome(false)}>
          <div className="welcome" role="dialog" aria-label={t('はじめての プレゼント')} onClick={(e) => e.stopPropagation()}>
            <PikuruCut art="ok" height={120} className="pikuru-cheer" />
            <p className="welcome-title">{t('はじめての プレゼント！')}</p>
            <p className="welcome-stars"><StarIcon size={28} /> × {WELCOME_STARS}</p>
            <p className="welcome-sub">{t('ほしで ピクルくんの こものや パドルと こうかん できるよ')}</p>
            <div className="welcome-actions">
              <button
                className="btn btn-small"
                aria-label={t('よみあげる')}
                onClick={() => {
                  unlockAudio()
                  speak(PHRASES.welcome)
                }}
              >
                <SpeakIcon size={20} />
              </button>
              <button className="btn btn-go" onClick={() => setWelcome(false)}>
                {t('ありがとう！')}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
