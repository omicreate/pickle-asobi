/**
 * きねんカード（SNS に のせる画像）を作る。1080×1080 の正方形。
 * のせるもの：ゲームの名前・結果・日付・ピクルくん（つけている小物ごと）・パドル。
 * 名前や顔写真など、遊んだ人が分かるものは入れない。
 */
import { onPublicSite, PUBLIC_URL } from '../core/counter'
import type { Wear } from './accessories'
import { drawPaddleArt } from './paddleArt'
import type { PaddleLook } from './paddleArt'
import { drawPikuruArt, loadPikuru } from './pikuruArt'
import type { CutArt } from './pikuruArt'
import { t } from '../i18n'

export interface CardData {
  /** ゲームの id（共有のリンクで、そのゲームの じゅんびの画面を開く）。じゅんばんモードは 'party' */
  game?: string
  /** ひとりで遊んだ記録（「この きろくに ちょうせんしてね」をそえる） */
  challenge?: boolean
  gameTitle: string
  title: string
  sub?: string
  face: CutArt
  wear: Wear
  look?: PaddleLook
  /** とくべつなメダル（0=なし / 1=どう / 2=ぎん / 3=きん） */
  medal?: 0 | 1 | 2 | 3
  date?: Date
}

const SIZE = 1080
const FONT = "'Zen Maru Gothic', 'Hiragino Maru Gothic ProN', sans-serif"

export const HASHTAGS = t('#ピクルくんとあそぼ #ピックルボール')

/**
 * 共有のリンク：受け取った人が そのゲームを すぐ遊べるように、じゅんびの画面を開く。
 * ?src=share は「共有から来た」ことを数えるための印（アプリが読んだらアドレスから消す）。
 */
export function shareLink(game?: string): string {
  const hash = game === 'party' ? '#/party' : game ? `#/setup/${game}` : ''
  return `${PUBLIC_URL}?src=share${hash}`
}

/** 共有するときの文（公開URLで開いているときだけ URL をつける） */
export function shareText(d: Pick<CardData, 'gameTitle' | 'title' | 'game' | 'challenge'>): string {
  const dare = d.challenge ? t(' この きろくに ちょうせんしてね！') : ''
  return t('「{0}」で {1}{2} {3}{4}', [d.gameTitle, d.title, dare, HASHTAGS, onPublicSite() ? `\n${shareLink(d.game)}` : ''])
}

/** 分かち書き（スペース）のところで折り返す */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/(\s+)/)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const next = line + w
    if (ctx.measureText(next.trim()).width > maxW && line.trim()) {
      lines.push(line.trim())
      line = w.trimStart()
    } else line = next
  }
  if (line.trim()) lines.push(line.trim())
  return lines
}

/** 入りきる大きさまで字を小さくして、折り返して書く。書いた高さを返す */
function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, minSize: number, maxLines: number): number {
  let s = size
  let lines: string[] = []
  for (; s >= minSize; s -= 4) {
    ctx.font = `900 ${s}px ${FONT}`
    lines = wrap(ctx, text, maxW)
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxW)) break
  }
  const lh = s * 1.22
  lines.slice(0, maxLines).forEach((l, i) => ctx.fillText(l, x, y + i * lh))
  return lines.slice(0, maxLines).length * lh
}

export async function makeCard(d: CardData): Promise<Blob> {
  await Promise.all([
    document.fonts?.load(`900 64px 'Zen Maru Gothic'`).catch(() => undefined),
    document.fonts?.load(`700 32px 'Zen Maru Gothic'`).catch(() => undefined),
    loadPikuru(d.face),
  ])
  const c = document.createElement('canvas')
  c.width = SIZE
  c.height = SIZE
  const ctx = c.getContext('2d')!

  // 地（2027 PLAY LAB コートペーパー × 微細ドットグリッド × 上部カラー帯）
  ctx.fillStyle = '#f5f7fb'
  ctx.fillRect(0, 0, SIZE, SIZE)
  ctx.fillStyle = 'rgba(27, 27, 58, 0.08)'
  for (let gx = 28; gx < SIZE; gx += 44) {
    for (let gy = 48; gy < SIZE; gy += 44) {
      ctx.beginPath()
      ctx.arc(gx, gy, 3.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.fillStyle = '#1b1b3a'
  ctx.fillRect(0, 0, SIZE * 0.4, 18)
  ctx.fillStyle = '#1f4fff'
  ctx.fillRect(SIZE * 0.4, 0, SIZE * 0.4, 18)
  ctx.fillStyle = '#d8ff2e'
  ctx.fillRect(SIZE * 0.8, 0, SIZE * 0.2, 18)

  // 上：アプリの名前と日付
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.font = `900 50px ${FONT}`
  const nameW = ctx.measureText(t('ピクルくんとあそぼ')).width
  ctx.beginPath()
  ctx.roundRect(56, 56, nameW + 64, 92, 46)
  ctx.fillStyle = '#d8ff2e'
  ctx.fill()
  ctx.lineWidth = 6
  ctx.strokeStyle = '#1b1b3a'
  ctx.stroke()
  ctx.fillStyle = '#1b1b3a'
  ctx.fillText(t('ピクルくんとあそぼ'), 88, 120)
  const date = d.date ?? new Date()
  ctx.textAlign = 'right'
  ctx.fillStyle = '#525d70'
  ctx.font = `700 38px ${FONT}`
  ctx.fillText(`${date.getFullYear()}.${date.getMonth() + 1}.${date.getDate()}`, SIZE - 60, 116)

  // まんなか：コートの色の板に、ゲームの名前と結果
  const px = 56
  const py = 186
  const pw = SIZE - 112
  const ph = 556
  ctx.beginPath()
  ctx.roundRect(px, py, pw, ph, 36)
  ctx.fillStyle = '#1f4fff'
  ctx.fill()
  ctx.lineWidth = 8
  ctx.strokeStyle = '#1b1b3a'
  ctx.stroke()
  // キッチンの帯（スカイブルー）
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(px + 4, py + 4, pw - 8, ph - 8, 32)
  ctx.clip()
  ctx.fillStyle = '#5b8def'
  ctx.fillRect(px, py + ph - 150, pw, 150)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(px, py + ph - 156, pw, 8)
  ctx.restore()

  const headMaxW = d.medal && d.medal > 0 ? pw - 260 : pw - 104
  ctx.textAlign = 'left'
  ctx.fillStyle = '#d8ff2e'
  const tx = px + 52
  let ty = py + 100
  ty += fitText(ctx, d.gameTitle, tx, ty, headMaxW, 58, 38, 1) + 34
  ctx.fillStyle = '#ffffff'
  const titleH = fitText(ctx, d.title, tx, ty + 30, headMaxW, 104, 56, 2)
  ty += titleH + 46
  if (d.sub) {
    ctx.fillStyle = '#f5f7fb'
    ctx.font = `700 40px ${FONT}`
    // 右下のピクルくんに かからない幅で
    fitText(ctx, d.sub, tx, ty, 560, 40, 28, 2)
  }

  // 右上のメダルバッジ（銅・銀・金）
  if (d.medal && d.medal > 0) {
    const label = d.medal === 3 ? t('きんメダル') : d.medal === 2 ? t('ぎんメダル') : t('どうメダル')
    const fill = d.medal === 3 ? '#ffd23f' : d.medal === 2 ? '#e2e8f0' : '#f0a26c'
    const mx = px + pw - 118
    const my = py + 114
    // リボン
    ctx.fillStyle = '#1b1b3a'
    ctx.beginPath()
    ctx.moveTo(mx - 26, my + 24)
    ctx.lineTo(mx - 42, my + 98)
    ctx.lineTo(mx - 16, my + 84)
    ctx.lineTo(mx - 6, my + 98)
    ctx.lineTo(mx - 2, my + 24)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(mx + 26, my + 24)
    ctx.lineTo(mx + 42, my + 98)
    ctx.lineTo(mx + 16, my + 84)
    ctx.lineTo(mx + 6, my + 98)
    ctx.lineTo(mx + 2, my + 24)
    ctx.closePath()
    ctx.fill()
    // メダル円
    ctx.beginPath()
    ctx.arc(mx, my, 62, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
    ctx.lineWidth = 7
    ctx.strokeStyle = '#1b1b3a'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(mx, my, 46, 0, Math.PI * 2)
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgba(27, 27, 58, 0.35)'
    ctx.stroke()
    ctx.fillStyle = '#1b1b3a'
    ctx.textAlign = 'center'
    ctx.font = `900 22px ${FONT}`
    ctx.fillText(label, mx, my + 8, 96)
    ctx.textAlign = 'left'
  }

  // パドル（左下）とピクルくん（右下）
  drawPaddleArt(ctx, { x: 200, y: 800, faceLen: 190, angle: -Math.PI / 2 - 0.45, look: d.look, color: '#ff8a3d' })
  // 球
  const bx = 380
  const by = 860
  ctx.beginPath()
  ctx.arc(bx, by, 38, 0, Math.PI * 2)
  ctx.fillStyle = '#d8ff2e'
  ctx.fill()
  ctx.lineWidth = 6
  ctx.strokeStyle = '#1b1b3a'
  ctx.stroke()
  ctx.fillStyle = '#1b1b3a'
  for (const [dx, dy] of [
    [-13, -9],
    [11, -11],
    [2, 14],
  ]) {
    ctx.beginPath()
    ctx.arc(bx + dx, by + dy, 6, 0, Math.PI * 2)
    ctx.fill()
  }
  drawPikuruArt(ctx, d.face, 840, 1030, 400, 0, false, d.wear)

  // 下：ハッシュタグ（公開URLで開いているときは URL も）
  ctx.textAlign = 'left'
  if (onPublicSite()) {
    ctx.font = `700 28px ${FONT}`
    ctx.fillStyle = '#4f6a5f'
    ctx.fillText(PUBLIC_URL.replace(/^https:\/\//, ''), 60, 1004)
  }
  ctx.fillStyle = '#1b1b3a'
  ctx.font = `700 34px ${FONT}`
  ctx.fillText(HASHTAGS, 60, 1050)

  return new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'))
}
