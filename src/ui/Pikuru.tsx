import { t } from '../i18n'
import { PikuruCut } from './pikuruArt'
/** ピクルくんの4表情（ピクルくん仕様：出題「？」・正解「！」・えっ！？・ドンマイ） */
export type Face = 'think' | 'ok' | 'eh' | 'oops'

const ALT: Record<Face, string> = {
  think: t('かんがえる ピクルくん'),
  ok: t('よろこぶ ピクルくん'),
  eh: t('おどろく ピクルくん'),
  oops: t('ドンマイの ピクルくん'),
}

export function Pikuru({ face, size = 80, className }: { face: Face; size?: number; className?: string }) {
  return (
    <span className={className} role="img" aria-label={ALT[face]} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
      <PikuruCut art={face} height={size} />
    </span>
  )
}
