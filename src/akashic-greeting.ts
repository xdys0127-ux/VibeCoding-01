const MESSAGE = 'Merry Christmas'
const COLORS = ['#ff8290', '#a0edb4', '#f6d786', '#a8e4ed', '#f6eed4']
const LETTER_INTERVAL = 190

/** A completion flourish with its own clock, independent of further typing. */
export function createAkashicGreeting(root: HTMLElement) {
  root.className = 'forest-greeting'
  root.setAttribute('role', 'img')
  root.setAttribute('aria-label', MESSAGE)
  root.hidden = true
  const letters = Array.from(MESSAGE, (character, index) => {
    const letter = document.createElement('span'), ink = document.createElement('span')
    letter.className = 'forest-greeting-letter'; letter.hidden = true
    letter.setAttribute('aria-hidden', 'true')
    letter.style.setProperty('--letter', String(index))
    letter.style.setProperty('--letter-color', COLORS[index % COLORS.length]!)
    ink.className = 'forest-greeting-ink'; ink.textContent = character
    letter.append(ink); root.append(letter)
    return letter
  })
  // Reuse the locally bundled font from the typing example before completion.
  void document.fonts.load('32px "Mona12"', MESSAGE).catch(() => {})
  let elapsed = 0, previous: number | null = null, shown = 0
  return {
    reset() {
      elapsed = 0; previous = null; shown = 0; root.hidden = true
      for (const letter of letters) letter.hidden = true
    },
    pause() { previous = null; root.dataset.paused = 'true' },
    update(complete: boolean, now: number) {
      if (!complete) return
      if (previous !== null) elapsed += Math.max(0, now - previous)
      previous = now; root.hidden = false; root.dataset.paused = 'false'
      const count = Math.min(letters.length, 1 + Math.floor(elapsed / LETTER_INTERVAL))
      while (shown < count) letters[shown++]!.hidden = false
    },
  }
}
