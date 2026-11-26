import { publicAsset } from './public-asset'
import { pick } from './forest-planet-world'
import type { Animal, Feature } from './forest-planet-world'
import type { Accessory } from './forest-planet-look'

export async function readPortrait(
  frame: HTMLCanvasElement,
): Promise<{ animal: Animal; feature: Feature; accessories: Accessory[]; recognized: boolean }> {
  const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision')
  const files = await FilesetResolver.forVisionTasks(publicAsset('vision/wasm'), false)
  const model = await FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: publicAsset('vision/models/face_landmarker.task'), delegate: 'CPU' },
    runningMode: 'IMAGE',
    numFaces: 1,
  })
  try {
    const p = model.detect(frame).faceLandmarks[0]
    if (!p) throw Error('얼굴을 찾지 못했어요. 정면을 보고 다시 찍어 주세요.')
    const dist = (a: number, b: number) =>
      Math.hypot((p[a].x - p[b].x) * frame.width, (p[a].y - p[b].y) * frame.height)
    const width = dist(234, 454),
      eye = (dist(159, 145) / dist(33, 133) + dist(386, 374) / dist(263, 362)) / 2
    const rgba = frame.getContext('2d')!.getImageData(0, 0, frame.width, frame.height).data
    function luminance(x: number, y: number) {
      const i =
        (Math.max(0, Math.min(frame.height - 1, Math.round(y))) * frame.width +
          Math.max(0, Math.min(frame.width - 1, Math.round(x)))) *
        4
      return rgba[i] * 0.3 + rgba[i + 1] * 0.59 + rgba[i + 2] * 0.11
    }
    // Look for dark lower frame rims on both sides, relative to nearby skin.
    function rim(a: number, b: number) {
      const span = dist(a, b),
        cx = ((p[a].x + p[b].x) * frame.width) / 2,
        cy = ((p[a].y + p[b].y) * frame.height) / 2
      let best = 0
      for (const dy of [0.32, 0.44, 0.56, 0.68]) {
        let contrast = 0
        for (const dx of [-0.45, -0.3, 0, 0.3, 0.45]) {
          const x = cx + span * dx,
            y = cy + span * dy
          contrast += Math.max(
            0,
            Math.min(luminance(x, y - span * 0.1), luminance(x, y + span * 0.12)) - luminance(x, y),
          )
        }
        best = Math.max(best, contrast / 5)
      }
      return best
    }
    const cues: { feature: Feature; score: number; animals: Animal[] }[] = [
      { feature: '동그란 눈', score: eye / 0.34, animals: ['양', '토끼', '강아지'] },
      { feature: '날렵한 눈', score: 0.24 / Math.max(0.05, eye), animals: ['고양이'] },
      { feature: '통통한 볼', score: width / dist(10, 152) / 0.86, animals: ['햄스터'] },
      {
        feature: '도톰한 입술',
        score: (dist(0, 17) - dist(13, 14)) / width / 0.095,
        animals: ['강아지', '너구리', '양'],
      },
    ]
    const cue = cues.sort((a, b) => b.score - a.score)[0]
    const glassesRim = Math.min(rim(33, 133), rim(263, 362))
    let accessories: Accessory[] = glassesRim >= 26 ? ['안경'] : [],
      recognized = false
    try {
      const { recognizeAccessories } = await import('./forest-planet-accessory-camera')
      accessories = await recognizeAccessories(frame, p, glassesRim)
      recognized = true
    } catch (error) {
      console.warn('액세서리 인식 모델을 열 수 없습니다.', error)
    }
    return { animal: pick(cue.animals), feature: cue.feature, accessories, recognized }
  } finally {
    model.close()
  }
}
