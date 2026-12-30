/**
 * ひとりで遊ぶ前の準備。手に持って遊ぶので、画面は回さずふつうの向き。
 * レベルを選ぶ（ピクルくんとラリーでは、ピクルくんも同じレベルの強さになる）。
 */
import { useEffect, useState } from 'react'
import { LEVELS, LEVEL_INFO } from '../core/players'
import { setSettings, useSettings } from '../core/settings'
import { sfx, unlockAudio } from '../core/sound'
import { speak } from '../core/speak'
import { HowToSheet } from '../ui/HowToSheet'
import { PaddleIcon, PaddlePicker } from '../ui/PaddleIcon'
import { MiniDemo } from '../ui/MiniDemo'
import { LevelIcon, PeopleIcon, SpeakIcon } from '../ui/UiIcons'
import type { GameInfo } from './games'
import { href } from './route'
import { STAGE_MAX_KEY, stageLimit } from '../games/sagasu/SagasuGame'
import { STAGES } from '../games/sagasu/sagasu'
import { load } from '../core/storage'
import './setup.css'
import { t } from '../i18n'

/** 何点先取か（3点でサクッと勝負も可） */
const TARGETS = [3, 5, 7, 11]

export function SoloSetup({ game }: { game: GameInfo }) {
  const settings = useSettings()
  const [help, setHelp] = useState(false)
  const [picker, setPicker] = useState(false)
  // 自分のパドルが画面に出るゲームだけ（ジャンプ・キャッチ・リアクション・ピタッと では出さない）
  // ピクルくん さがしの ステージは レベルの かわりに ステージを えらぶ
  const stageMode = game.id === 'sagasu' && settings.sagasuMode === 'stage'
  const limit = stageLimit()
  const cleared = load<number>(STAGE_MAX_KEY, 0)
  const stageStart = Math.max(1, Math.min(limit, settings.sagasuStage || 1))
  const usesPaddle = (['lift', 'target', 'pikuru', 'bank'] as string[]).includes(game.id)

  useEffect(() => {
    speak(game.howto)
  }, [game])

  return (
    <main className="solo-setup">
      <header className="solo-head">
        <a className="btn btn-small" href="#/" aria-label={t('もどる')}>
          ←
        </a>
        <span className="side-chip side-chip-0">{t('ひとりで')}</span>
        <h1 className="solo-title">{game.title}</h1>
      </header>

      <div className="solo-intro">
        <MiniDemo game={game.id} />
        <p>{game.howto}</p>
        <button className="btn btn-small" aria-label={t('せつめいを よみあげる')} onClick={() => speak(game.howto)}>
          <SpeakIcon size={18} />
        </button>
      </div>

      <h2 className="solo-label" hidden={stageMode}>
        {game.id === 'pikuru' ? t('レベル（ピクルくんも おなじ つよさ）') : t('レベル')}
      </h2>
      <div className="level-grid" role="radiogroup" aria-label={t('レベル')} hidden={stageMode}>
        {LEVELS.map((lv) => (
          <button
            key={lv}
            className="level-btn"
            role="radio"
            aria-checked={settings.soloLevel === lv}
            data-level={lv}
            onClick={() => {
              unlockAudio()
              sfx.tick()
              setSettings({ soloLevel: lv })
            }}
          >
            <span className="level-mark" aria-hidden="true">
              <LevelIcon level={lv} size={28} />
            </span>
            <span className="level-label">{LEVEL_INFO[lv].label}</span>
            <span className="level-hint">{LEVEL_INFO[lv].hint}</span>
          </button>
        ))}
      </div>

      {game.id === 'sagasu' && (
        <div className="solo-options">
          <div className="seg" role="radiogroup" aria-label={t('あそびかた')}>
            {(['wally', 'diff', 'stage'] as const).map((m) => (
              <button key={m} role="radio" aria-checked={settings.sagasuMode === m} onClick={() => setSettings({ sagasuMode: m })} data-testid={`sagasu-mode-${m}`}>
                {m === 'wally' ? t('さがせ！ピクルくん') : m === 'diff' ? t('まちがいさがし') : t('ステージ')}
              </button>
            ))}
          </div>
          {stageMode && (
            <div className="sagasu-stage-pick">
              <p>{t('だんだん ひとが ふえて、ちいさく、こまかく なるよ。ゆびで ひろげると おおきく みえる。')}</p>
              <div className="sagasu-stage-step" role="group" aria-label={t('ステージ')}>
                <button className="btn btn-small" aria-label={t('まえの ステージ')} disabled={stageStart <= 1} onClick={() => setSettings({ sagasuStage: stageStart - 1 })}>
                  －
                </button>
                <b data-testid="sagasu-stage-start">{t('ステージ {0}', [stageStart])}</b>
                <button className="btn btn-small" aria-label={t('つぎの ステージ')} disabled={stageStart >= limit} onClick={() => setSettings({ sagasuStage: stageStart + 1 })}>
                  ＋
                </button>
              </div>
              <small>{t('クリアした ステージ：{0} / {1}', [cleared, STAGES])}</small>
            </div>
          )}
        </div>
      )}

      <a className="btn btn-go solo-start" href={href('play', game.id)} data-testid="solo-start" onClick={unlockAudio}>
        {t('はじめる！')}
      </a>

      {game.id === 'pikuru' && (
        <div className="solo-options">
          <div className="seg" role="radiogroup" aria-label={t('ピクルくんの タイプ')}>
            {([
              ['balance', t('バランス')],
              ['dink', t('キッチン名人')],
              ['attack', t('ハードヒッター')],
            ] as const).map(([style, label]) => (
              <button key={style} role="radio" aria-checked={settings.pikuruStyle === style} data-testid={`pikuru-style-${style}`} onClick={() => setSettings({ pikuruStyle: style })}>
                {label}
              </button>
            ))}
          </div>
          <div className="seg" role="radiogroup" aria-label={t('ルール')}>
            {(['easy', 'real'] as const).map((m) => (
              <button key={m} role="radio" aria-checked={settings.rallyRules === m} onClick={() => setSettings({ rallyRules: m })}>
                {m === 'easy' ? t('かんたん') : t('ほんかく')}
              </button>
            ))}
          </div>
          {settings.rallyRules === 'real' && (
            <div className="seg" role="radiogroup" aria-label={t('てんの かぞえかた')}>
              {(['sideout', 'rally'] as const).map((m) => (
                <button key={m} role="radio" aria-checked={settings.rallyScoring === m} onClick={() => setSettings({ rallyScoring: m })}>
                  {m === 'sideout' ? t('サイドアウト') : t('ラリー')}
                </button>
              ))}
            </div>
          )}
          <button
            className="btn btn-small target-btn"
            aria-label={t('{0}てん とったら かち（おすと かわる）', [settings.rallyTarget])}
            onClick={() => setSettings({ rallyTarget: TARGETS[(TARGETS.indexOf(settings.rallyTarget) + 1) % TARGETS.length] })}
          >
            {t('{0}てん', [settings.rallyTarget])}
          </button>
        </div>
      )}

      {usesPaddle && (
        <button className="solo-paddle" onClick={() => setPicker(true)} data-testid="solo-paddle">
          <PaddleIcon look={settings.paddles[0]} size={48} />
          <span>{t('じぶんの パドル')}</span>
          <span className="solo-paddle-change">{t('かえる')}</span>
        </button>
      )}
      <button className="btn solo-help" onClick={() => setHelp(true)}>
        {t('？ あそびかた・ルールを みる')}
      </button>
      {game.party && (
        <a className="btn solo-party" href={href('party', game.id)} data-testid="solo-party" onClick={unlockAudio}>
          <span><PeopleIcon size={18} /> {t('みんなで じゅんばんに しょうぶ')}</span>
          <small>{t('1だいを まわして、この ゲームの きろくで くらべる')}</small>
        </a>
      )}
      {help && <HowToSheet game={game.id} onClose={() => setHelp(false)} fixed />}
      {picker && (
        <div className="picker-fixed" onClick={() => setPicker(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <PaddlePicker value={settings.paddles[0]} onChange={(look) => setSettings({ paddles: [look, settings.paddles[1]] })} onClose={() => setPicker(false)} />
          </div>
        </div>
      )}
    </main>
  )
}
