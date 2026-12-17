// Score the language of the selected monthly text. A sentence may express
// both an opportunity and a caution, with at most one vote for each.
const opening = /\b(opportunit\w*|reward\w*|success\w*|support\w*|growth|progress|prosper\w*|confiden\w*|promising|optimis\w*|encourag\w*|positiv\w*|hopeful|strengthen\w*|favo[u]?rable)\b/gi
const caution = /\b(challeng\w*|conflict\w*|stress\w*|difficult\w*|uncertain\w*|obstacle\w*|tension\w*|overwhelm\w*|caution\w*|struggle\w*|setback\w*|pressure\w*|risk\w*|exhaust\w*|worr(?:y|ies|ied))\b/gi

function hasSignal(sentence: string, pattern: RegExp) {
  return [...sentence.matchAll(pattern)].some(match => {
    const before = sentence.slice(0, match.index).replace(/’/g, "'")
    return !/\b(?:no|never|not|without|hardly|isn't|aren't|won't|can't)(?:\s+(?:any|very|much|more|many|enough|particularly|feel|feeling|be|a|major|real|need to))?\s+$/i.test(before)
  })
}

export function scoreMonthly(text: string) {
  const sentences = text.split(/[.!?]+/).filter(sentence => sentence.trim())
  const opportunities = sentences.filter(sentence => hasSignal(sentence, opening)).length
  const cautions = sentences.filter(sentence => hasSignal(sentence, caution)).length
  // Two neutral votes keep a single cue from implying a guaranteed outcome.
  const score = Math.round(100 * (opportunities + 1) / (opportunities + cautions + 2))
  let outlook = '새로운 기회와 신경 써야 할 일이 고르게 나타나는 달로 읽혀요.'
  if (!opportunities && !cautions) outlook = '이번 원문에는 점수에 반영할 표현이 적어 중립으로 읽었어요.'
  else if (opportunities > cautions) outlook = '이번 달 운세에는 힘을 얻거나 한 걸음 나아갈 기회가 자주 등장해요.'
  else if (cautions > opportunities) outlook = '이번 달 운세에는 미리 살피면 좋을 부담과 변수가 자주 등장해요.'
  return { score, opportunities, cautions, outlook }
}
