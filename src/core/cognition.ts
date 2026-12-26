/**
 * 知育5領域（端末ローカル専用・外部送信は一切しない）。
 * おうちの方への「バランスと声かけのヒント」や、終了画面の「おやこトーク」に使う。
 */
import type { GameId } from '../shell/games'
import { t } from '../i18n'

export type CognitivePillar = 'number' | 'spatial' | 'memory' | 'focus' | 'social'

export interface PillarMeta {
  id: CognitivePillar
  label: string
  desc: string
  tip: string
}

export const PILLAR_ORDER: CognitivePillar[] = ['number', 'spatial', 'memory', 'focus', 'social']

export const PILLARS: Record<CognitivePillar, PillarMeta> = {
  number: {
    id: 'number',
    label: t('かず・つりあい'),
    desc: t('ぱっと みる かずや、重さの つりあいを ためす 力'),
    tip: t('「どの ボールを のせたら まっすぐ になった？」と 聞いてみよう。'),
  },
  spatial: {
    id: 'spatial',
    label: t('かたち・くうかん'),
    desc: t('はねかえる むきや、コートの 広さを おもいえがく 力'),
    tip: t('「かべに あてたら どっちへ とぶかな？」と 予想してから 打ってみよう。'),
  },
  memory: {
    id: 'memory',
    label: t('おぼえる・じゅんばん'),
    desc: t('見た じゅんばんや 音を おぼえて、ぎゃくに 並べる 力'),
    tip: t('「ぎゃくから おすとき、なにを つぶやいて おぼえた？」と 聞いてみよう。'),
  },
  focus: {
    id: 'focus',
    label: t('がまん・きりかえ'),
    desc: t('手を 止める ブレーキや、ルールが かわったときの 切り替え'),
    tip: t('「さわらずに がまんできた とき、どうやったの？」と ほめてみよう。'),
  },
  social: {
    id: 'social',
    label: t('はなす・いっしょに'),
    desc: t('あいての 気持ちを よみあったり、言葉や 体で つたえる 力'),
    tip: t('「どうして その こたえに したの？」と 楽しそうに 話してみよう。'),
  },
}

/** 厳選20ゲームを主な知育領域へ対応づけ */
export const GAME_PILLAR: Record<GameId, CognitivePillar> = {
  tenbin: 'number',
  melody: 'memory',
  bank: 'spatial',
  abekobe: 'focus',
  rally: 'spatial',
  tug: 'focus',
  air: 'spatial',
  dink: 'social',
  quiz: 'social',
  sagasu2: 'spatial',
  jump: 'focus',
  lift: 'spatial',
  catch: 'number',
  target: 'spatial',
  pikuru: 'spatial',
  sagasu: 'spatial',
  linestop: 'number',
  reaction: 'focus',
  stop10: 'number',
  nise: 'social',
}

/** 終了後「おやこトーク」1行タネ（会話で学びと発見を深める） */
export const TALK_PROMPT: Partial<Record<GameId, string>> = {
  tenbin: t('おやこトーク：「どれを のせたとき、いちばん まっすぐに ちかづいた？」'),
  melody: t('おやこトーク：「ぎゃくから おぼえるとき、どうやって あたまの なかに しまった？」'),
  bank: t('おやこトーク：「かべに あてると、つぎは どっちの むきに とぶと おもった？」'),
  abekobe: t('おやこトーク：「いちばん まちがえそうに なった がまん ボールは どれ？」'),
  sagasu: t('おやこトーク：「ほんものの ピクルくんを みつける コツは どこだった？」'),
  dink: t('おやこトーク：「つづいた とき、ふたりで どんな タイミングで うちあった？」'),
  quiz: t('おやこトーク：「きょうの クイズで いちばん おどろいた ルールは どれ？」'),
  catch: t('おやこトーク：「ピックルボールを みわける とき、どこを いちばん 見ていた？」'),
}

export interface PillarSummary {
  id: CognitivePillar
  label: string
  desc: string
  tip: string
  count: number
  ratio: number
}

/** ローカルの plays（ゲーム別回数）から5領域のバランスを計算 */
export function summarizePillars(plays: Record<string, number>): PillarSummary[] {
  const counts: Record<CognitivePillar, number> = {
    number: 0,
    spatial: 0,
    memory: 0,
    focus: 0,
    social: 0,
  }
  for (const [id, n] of Object.entries(plays)) {
    const p = GAME_PILLAR[id as GameId]
    if (p && typeof n === 'number' && n > 0) counts[p] += n
  }
  const max = Math.max(1, ...Object.values(counts))
  return PILLAR_ORDER.map((id) => ({
    ...PILLARS[id],
    count: counts[id],
    ratio: counts[id] / max,
  }))
}
