import type { RubberFace } from './rubber-face-model'
import { traceRubberOval } from './rubber-face-renderer'

export function drawRubberDemo(canvas: HTMLCanvasElement): RubberFace {
  canvas.width = canvas.height = 640
  const context = canvas.getContext('2d')!
  context.setTransform(640, 0, 0, 640, 0, 0)
  const outline = [
    { x: .50, y: .205 }, { x: .625, y: .228 }, { x: .715, y: .30 }, { x: .759, y: .423 },
    { x: .752, y: .556 }, { x: .698, y: .667 }, { x: .610, y: .741 }, { x: .50, y: .769 },
    { x: .39, y: .741 }, { x: .302, y: .667 }, { x: .248, y: .556 }, { x: .241, y: .423 },
    { x: .285, y: .30 }, { x: .375, y: .228 },
  ]
  const ellipse = (x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient) => {
    context.beginPath(); context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    context.fillStyle = fill; context.fill()
  }
  const shadow = context.createRadialGradient(.5, .79, 0, .5, .79, .24)
  shadow.addColorStop(0, '#08091e88'); shadow.addColorStop(1, '#08091e00')
  ellipse(.50, .80, .246, .055, shadow)
  const skin = context.createRadialGradient(.43, .339, .045, .5, .49, .28)
  skin.addColorStop(0, '#fff0c7'); skin.addColorStop(.63, '#ffbd93'); skin.addColorStop(1, '#e98172')
  traceRubberOval(context, outline); context.fillStyle = skin; context.fill()
  for (const x of [.367, .633]) {
    const blush = context.createRadialGradient(x, .53, .004, x, .53, .074)
    blush.addColorStop(0, '#ed746cba'); blush.addColorStop(1, '#ed746c00')
    ellipse(x, .53, .075, .047, blush)
  }
  for (const x of [.415, .585]) {
    ellipse(x, .455, .035, .048, '#fff5df')
    ellipse(x + .006, .461, .020, .026, '#38253a')
    ellipse(x + .012, .45, .006, .007, '#fff9ec')
  }
  const line = (x1: number, y1: number, x2: number, y2: number, cx: number, cy: number, width: number, color: string) => {
    context.beginPath(); context.moveTo(x1, y1); context.quadraticCurveTo(cx, cy, x2, y2)
    context.lineWidth = width; context.strokeStyle = color; context.lineCap = 'round'; context.stroke()
  }
  line(.379, .382, .448, .376, .41, .35, .011, '#824356')
  line(.551, .376, .621, .382, .588, .35, .011, '#824356')
  ellipse(.50, .526, .025, .016, '#f69d80')
  line(.445, .589, .555, .589, .50, .671, .015, '#783c50')
  return { outline, pose: { origin: { x: .5, y: .48 }, axis: { x: .518, y: 0 } } }
}
