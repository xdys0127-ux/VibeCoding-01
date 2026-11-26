import cards from './assets/tarot-cards.json'
import { publicAsset } from './public-asset'

/** A thumbnail-only local catalog, populated on its first open. */
export function createTarotCatalog(root: HTMLElement, onClose: () => void) {
  const button = root.querySelector<HTMLButtonElement>('.tarot-catalog-open')!
  const dialog = document.createElement('dialog')
  dialog.id = 'tarot-catalog'
  dialog.className = 'tarot-catalog'
  dialog.setAttribute('aria-labelledby', 'tarot-catalog-title')
  dialog.innerHTML = `
    <header class="tarot-catalog-header">
      <h2 id="tarot-catalog-title">카드 도감 <span>${cards.length}</span></h2>
      <button class="tarot-catalog-close" type="button" aria-label="카드 도감 닫기"><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m6 6 8 8M14 6l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
    </header>
    <div class="tarot-catalog-grid" tabindex="0" role="region" aria-label="전체 카드 64장 썸네일"></div>`
  root.append(dialog)
  let populated = false
  button.addEventListener('click', () => {
    if (!populated) {
      const grid = dialog.querySelector('.tarot-catalog-grid')!
      grid.innerHTML = cards.map(card => `<img src="${publicAsset(`tarot/thumbnails/${String(card.id).padStart(2, '0')}.webp`)}" width="120" height="188" loading="lazy" decoding="async" alt="${String(card.id).padStart(2, '0')} · ${card.name}" title="${card.name}" draggable="false">`).join('')
      populated = true
    }
    dialog.showModal()
    button.setAttribute('aria-expanded', 'true')
  })
  dialog.querySelector('.tarot-catalog-close')!.addEventListener('click', () => dialog.close())
  dialog.addEventListener('close', () => { button.setAttribute('aria-expanded', 'false'); onClose() })
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close()
  })
  return { get isOpen() { return dialog.open }, close() { if (dialog.open) dialog.close() } }
}
