import type { Animal, Feature, Mood } from './forest-planet-world'
const coats: Record<Animal, string> = {
  양: '#fff5dc',
  강아지: '#efbf85',
  고양이: '#eee6d8',
  토끼: '#fff1e4',
  너구리: '#c59a7d',
  햄스터: '#edb775',
}
const inks = '#483d50'
export function portrait(
  canvas: HTMLCanvasElement,
  animal: Animal,
  feature: Feature,
  mood: Mood,
  t: number,
  talking = false,
  heading = 1,
  shirt = '#73af97',
) {
  const c = canvas.getContext('2d')!
  c.clearRect(0, 0, 64, 72)
  const wave = Math.sin(t * (mood === '화남' ? 13 : mood === '우울' || mood === '슬픔' ? 3 : 7))
  const stride = Math.round(wave * (talking ? 0 : mood === '화남' ? 4 : 2)),
    happy = mood === '기쁨',
    down = mood === '슬픔' || mood === '우울'
  function oval(x: number, y: number, rx: number, ry: number, color: string) {
    c.fillStyle = color
    for (let row = -ry; row <= ry; row++) {
      const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (row / ry) ** 2)))
      c.fillRect(Math.round(x) - span, Math.round(y) + row, span * 2 + 1, 1)
    }
  }
  function shape(points: number[][], color: string) {
    c.fillStyle = color
    c.beginPath()
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.closePath()
    c.fill()
  }
  const fur = coats[animal],
    shadow = '#b89783',
    accent = '#f1aba6'
  oval(32, 67, 16, 3, '#3b594e55')
  oval(26, 63 + stride, 4, 5, fur)
  oval(39, 63 - stride, 4, 5, fur)
  const arm = talking
    ? Math.round(Math.sin(t * 8) * 3)
    : happy
      ? stride * 2
      : mood === '화남'
        ? Math.round(wave * 7)
        : stride
  oval(20, 53 + arm, 4, 6, fur)
  oval(44, 53 + (mood === '화남' ? arm : -arm), 4, 6, fur)
  oval(32, 52, 12, 10, shirt)
  shape(
    [
      [24, 45],
      [32, 48],
      [39, 45],
      [36, 52],
      [31, 49],
      [27, 52],
    ],
    '#fff2c8',
  )
  c.save()
  c.translate(0, down ? 8 : happy ? -Math.abs(stride) : 0)
  if (down) c.scale(1, 0.88)
  if (animal === '토끼') {
    for (const x of [23, 39]) {
      oval(x, 17, 5, 14, fur)
      oval(x, 15, 2, 9, accent)
    }
  } else if (animal === '고양이') {
    for (const x of [15, 36]) {
      shape(
        [
          [x, 30],
          [x + 1, 11],
          [x + 15, 23],
        ],
        fur,
      )
      shape(
        [
          [x + 4, 23],
          [x + 4, 16],
          [x + 11, 23],
        ],
        accent,
      )
    }
  } else if (animal !== '강아지') {
    for (const x of [18, 45]) {
      oval(x, 22, 7, 7, animal === '너구리' ? inks : fur)
      oval(x, 22, 4, 4, accent)
    }
  }
  oval(32, 35, feature === '통통한 볼' ? 21 : 19, 16, shadow)
  oval(32, 34, feature === '통통한 볼' ? 21 : 19, 16, fur)
  if (animal === '양')
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (1 + i / 6)
      oval(32 + Math.cos(a) * 16, 31 + Math.sin(a) * 11, 6, 6, '#fff8e9')
    }
  if (animal === '강아지') {
    oval(14, 32, 5, 12, '#ae785b')
    oval(50, 32, 5, 12, '#ae785b')
  }
  if (animal === '햄스터') oval(32, 42, 13, 7, '#fff1c9')
  if (animal === '너구리') {
    oval(24, 34, 8, 6, '#74575a')
    oval(40, 34, 8, 6, '#74575a')
  }
  for (const x of [25, 39]) {
    oval(x + (x < 32 ? -5 : 5), 40, 3, 2, accent)
    if (happy && wave > -0.2) {
      shape(
        [
          [x - 3, 35],
          [x, 31],
          [x + 3, 35],
          [x, 34],
        ],
        inks,
      )
    } else {
      oval(x + heading, 34, feature === '동그란 눈' ? 4 : 3, feature === '날렵한 눈' ? 2 : 4, inks)
      c.fillStyle = '#fff9e9'
      c.fillRect(x + heading - 1, 31, 2, 2)
    }
    if (mood === '화남' || down)
      shape(
        [
          [x - 3, 29],
          [x + 3, 29 + (x < 32 ? 2 : -2) * (down ? -1 : 1)],
          [x + 3, 31],
          [x - 3, 30],
        ],
        inks,
      )
    if (feature === '안경') {
      c.strokeStyle = inks
      c.lineWidth = 1.7
      c.strokeRect(x - 5, 28, 10, 10)
      c.fillStyle = inks
      c.fillRect(30, 32, 4, 1)
    }
  }
  oval(32 + heading, 39, 2, 1, inks)
  oval(
    32 + heading,
    43,
    feature === '도톰한 입술' ? 4 : 2,
    happy || talking ? 2 : 1,
    feature === '도톰한 입술' ? '#c97972' : inks,
  )
  if (mood === '슬픔') oval(23, 40 + (Math.round(t * 4) % 4), 1, 2, '#7ec9ed')
  c.restore()
  if (mood !== '보통' || talking) {
    c.font = 'bold 13px monospace'
    c.fillStyle = talking ? '#fff7e7' : happy ? '#ffcf53' : mood === '화남' ? '#df654e' : '#8698d7'
    c.fillText(talking ? '···' : happy ? '♫' : mood === '화남' ? '#' : '☁', 49, 16 + stride)
  }
}
