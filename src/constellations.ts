export type Constellation = {
  id: string
  name: string
  english: string
  stars: [number, number][]
  strokes: number[][]
}

/**
 * Hand-drawn star-chart silhouettes in a 100 × 100 drawing space.
 * Each stroke is an independent pen-down path; shared stars form real branches.
 */
export const CONSTELLATIONS: Constellation[] = [
  {
    id: 'aries', name: '양자리', english: 'Aries',
    // The short, bent line from Hamal toward the close pair at the ram's nose.
    stars: [[83, 30], [59, 35], [28, 56], [19, 70]],
    strokes: [[0, 1, 2, 3]],
  },
  {
    id: 'taurus', name: '황소자리', english: 'Taurus',
    // Two long horns extend from the Hyades' unmistakable V-shaped face.
    stars: [[17, 15], [34, 43], [49, 64], [66, 46], [86, 17], [30, 75], [15, 84], [58, 81]],
    strokes: [[0, 1, 2, 3, 4], [2, 5, 6], [2, 7]],
  },
  {
    id: 'gemini', name: '쌍둥이자리', english: 'Gemini',
    // Castor and Pollux: two heads, joined arms, and two pairs of legs.
    stars: [[33, 14], [66, 20], [33, 32], [64, 38], [15, 43], [48, 41], [85, 48], [34, 55], [63, 59], [20, 85], [44, 83], [55, 86], [80, 80]],
    strokes: [[0, 2, 7, 9], [7, 10], [4, 2, 5, 3, 6], [1, 3, 8, 11], [8, 12]],
  },
  {
    id: 'cancer', name: '게자리', english: 'Cancer',
    // The central branching Y is the small crab's characteristic outline.
    stars: [[63, 14], [53, 34], [48, 48], [37, 65], [18, 85], [66, 63], [83, 80]],
    strokes: [[0, 1, 2, 3, 4], [2, 5, 6]],
  },
  {
    id: 'leo', name: '사자자리', english: 'Leo',
    // The curved sickle at the head joins the triangular body and tail.
    stars: [[38, 14], [21, 23], [15, 40], [34, 47], [39, 78], [66, 38], [86, 69], [65, 80]],
    strokes: [[0, 1, 2, 3, 4, 7, 6, 5, 3]],
  },
  {
    id: 'virgo', name: '처녀자리', english: 'Virgo',
    // An extended figure, with Spica low on the long central branch.
    stars: [[14, 27], [31, 35], [45, 51], [70, 68], [86, 80], [51, 31], [64, 14], [63, 47], [85, 38], [57, 86]],
    strokes: [[0, 1, 2, 3, 4], [2, 5, 6], [5, 7, 3], [7, 8], [3, 9]],
  },
  {
    id: 'libra', name: '천칭자리', english: 'Libra',
    // A kite-shaped balance with a hanging point at either side.
    stars: [[49, 14], [23, 39], [76, 42], [53, 59], [16, 82], [83, 84]],
    strokes: [[0, 1, 3, 2, 0], [1, 4], [2, 5]],
  },
  {
    id: 'scorpio', name: '전갈자리', english: 'Scorpio',
    // Claws at upper left, Antares in the body, and the hooked sting at right.
    stars: [[17, 14], [26, 29], [14, 43], [36, 37], [44, 47], [46, 63], [51, 77], [64, 86], [79, 81], [86, 67], [80, 55], [69, 61]],
    strokes: [[0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11], [1, 2]],
  },
  {
    id: 'sagittarius', name: '사수자리', english: 'Sagittarius',
    // The familiar teapot: pointed lid, spout to the left, handle to the right.
    stars: [[39, 41], [65, 34], [73, 62], [43, 69], [52, 16], [14, 52], [85, 42], [86, 64], [34, 85]],
    strokes: [[0, 1, 2, 3, 0], [0, 4, 1], [0, 5, 3], [1, 6, 7, 2], [3, 8]],
  },
  {
    id: 'capricorn', name: '염소자리', english: 'Capricorn',
    // A broad, folded triangular outline, with its lowest star at the pointed base.
    stars: [[15, 22], [25, 40], [34, 63], [53, 86], [70, 63], [86, 30], [76, 25], [55, 42]],
    strokes: [[0, 1, 2, 3, 4, 5, 6, 7, 1]],
  },
  {
    id: 'aquarius', name: '물병자리', english: 'Aquarius',
    // A small Y-shaped water jar sends a long zigzag stream down the right side.
    stars: [[13, 60], [24, 41], [42, 25], [57, 31], [68, 25], [66, 14], [82, 36], [72, 50], [86, 61], [70, 73], [78, 86]],
    strokes: [[0, 1, 2, 3, 4, 6, 7, 8, 9, 10], [4, 5]],
  },
  {
    id: 'pisces', name: '물고기자리', english: 'Pisces',
    // The western circlet and upright northern fish meet at the long cord's bend.
    stars: [[14, 52], [17, 39], [29, 34], [41, 43], [38, 56], [26, 63], [54, 67], [85, 85], [81, 62], [72, 42], [80, 24], [70, 14], [60, 27]],
    strokes: [[0, 1, 2, 3, 4, 5, 0], [4, 6, 7, 8, 9, 10, 11, 12, 9]],
  },
]

export function constellationSteps(value: number): { star: number; from: number | null }[] {
  const constellation = CONSTELLATIONS[value] ?? CONSTELLATIONS[0]!
  return constellation.strokes.flatMap(stroke => stroke.map((star, index) => ({
    star,
    from: index === 0 ? null : stroke[index - 1]!,
  })))
}
