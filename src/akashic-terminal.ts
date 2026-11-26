import { akashicBuild } from './akashic-model'

const prelude = '$ node forest.mjs\n\nconst input =\n  camera.hands(2);\nconst tree =\n  new AsciiTree();\n\nawait input.typing();\n'
const stages = [
  { start: 0, end: .4, code: '\n// roots -> crown\nfor (let y = 1;\n     y >= 0;\n     y -= 0.016) {\n  tree.branch(y);\n  await frame();\n}\n' },
  { start: .4, end: .6, code: '\n// wrap the tree\ntree.ribbon({\n  chars: "~=@#",\n  turns: 3.6\n});\n' },
  { start: .6, end: .79, code: '\n// add lights\ntree.lights(88);\ntree.ornaments({\n  count: 32,\n  depth: true\n});\n' },
  { start: .79, end: .86, code: '\n// crown\nconst star =\n  ascii.star();\ntree.top(star);\n' },
  { start: .86, end: 1, code: '\n// presents\nfor (let i = 0;\n     i < 4; i++) {\n  tree.gift(i);\n  await pop();\n}\n' },
]
const running = '\n// live scene\nscene.add(tree);\nscene.orbit({\n  axis: "y",\n  angle: 360\n});\n\nrequestFrame(draw);\n'

/** Scripted display only: its typing is driven by the actual scene progress. */
export function akashicTerminalSource(progress: number | null, reduced = false, elapsed = 0) {
  if (progress === null) return prelude.slice(0, 2 + Math.floor((prelude.length - 2) * Math.min(1, elapsed / 3000)))
  let text = prelude
  for (const stage of stages) {
    const amount = Math.max(0, Math.min(1, (progress - stage.start) / (stage.end - stage.start)))
    text += stage.code.slice(0, reduced && amount > 0 ? stage.code.length : Math.floor(stage.code.length * Math.min(1, amount / .85)))
  }
  if(progress < 1)return text
  const count=Math.floor(Math.max(0,elapsed-10000)/400)
  const live=Array.from({length:Math.min(16,count)},(_,i)=>`frame.draw(${count-Math.min(16,count)+i+1});`).join('\n')
  return text + running + (live ? '\n// key stream\n'+live+'\n' : '')
}

export function createAkashicTerminal(root: HTMLElement) {
  root.innerHTML = '<header class="akashic-code-title"><i aria-hidden="true"></i><span>terminal</span></header><div class="akashic-code-scroll" tabindex="0" aria-label="트리 생성 코드 미리보기"><pre><code></code><span class="akashic-code-cursor" aria-hidden="true">▊</span></pre></div><footer class="akashic-code-state"><span>READY</span><output>--</output></footer>'
  const scroll = root.querySelector<HTMLElement>('.akashic-code-scroll')!, code = root.querySelector('code')!
  const state = root.querySelector('.akashic-code-state span')!, output = root.querySelector('output')!
  let previous = '', previousStage = ''
  const highlight = (text: string) => {
    const fragment = document.createDocumentFragment()
    for (const token of text.split(/(\/\/[^\n]*|\$[^\n]*|"[^"]*"|\b(?:const|new|await|for|let|true)\b|\b\d+(?:\.\d+)?\b)/g)) {
      const span = document.createElement('span'); span.textContent = token
      span.className = token.startsWith('//') ? 'code-comment' : token.startsWith('$') ? 'code-shell' : token.startsWith('"') ? 'code-string' : /^(const|new|await|for|let|true)$/.test(token) ? 'code-keyword' : /^\d/.test(token) ? 'code-number' : 'code-text'
      fragment.append(span)
    }
    code.replaceChildren(fragment)
  }
  return {
    update(progress: number | null, drawing: boolean, reduced: boolean, elapsed = 0) {
      const source = akashicTerminalSource(progress, reduced, elapsed)
      if (source !== previous) {
        const reset = source.length < previous.length, follow = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 24
        previous = source; highlight(source)
        if (reset) scroll.scrollTop = 0
        else if (follow) scroll.scrollTop = scroll.scrollHeight
      }
      const phase = progress === null ? drawing ? 'typing' : elapsed > 0 ? 'paused' : 'ready' : akashicBuild(progress).phase
      if (phase !== previousStage) { previousStage = phase; root.dataset.stage = phase; state.textContent = phase === 'complete' ? 'LIVE' : phase.toUpperCase() }
      root.dataset.typing = String(drawing)
      const percent = `${Math.min(10,elapsed/1000).toFixed(1)}s`
      if (output.textContent !== percent) output.textContent = percent
    },
  }
}
