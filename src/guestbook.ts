import './guestbook.css'
import { createGarden } from './guestbook-garden'
import { guestbookReady, meadowSize, plantFlower, readMeadow } from './guestbook-api'
import type { Cursor, Flower } from './guestbook-api'

export function createGuestbook(panel: HTMLElement) {
  panel.innerHTML = `
    <main class="guestbook">
      <section class="garden-scene" aria-label="방명록 꽃밭">
        <div class="garden-plants"></div>
        <svg class="garden-leaders" aria-hidden="true"></svg>
        <div class="garden-stories"></div>
        <nav class="garden-pages" aria-label="언덕 이동" hidden>
          <button type="button" data-prev aria-label="이전 언덕">‹</button>
          <span></span>
          <button type="button" data-next aria-label="다음 언덕">›</button>
        </nav>
      </section>
      <div class="garden-compose">
        <button type="button" class="garden-write-tab" aria-expanded="false" aria-controls="garden-paper"><span aria-hidden="true">✿</span>방명록 쓰기</button>
        <form class="garden-form" id="garden-paper" aria-label="방명록 쓰기" hidden>
          <label>이름<input name="name" placeholder="이름 또는 별명" maxlength="24" required autocomplete="nickname"></label>
          <label>하고 싶은 말<textarea name="message" placeholder="꽃에 담아둘 한마디를 적어주세요" maxlength="200" rows="3" required></textarea></label>
          <button type="submit"><span aria-hidden="true">✿</span> 작성하기</button>
        </form>
      </div>
      <div class="garden-feedback"><span role="status" aria-live="polite"></span><button type="button" hidden>다시 불러오기</button></div>
    </main>`
  const scene = panel.querySelector<HTMLElement>('.garden-scene')!
  const garden = createGarden(scene)
  const form = panel.querySelector('form')!
  const tab = panel.querySelector<HTMLButtonElement>('.garden-write-tab')!
  const name = form.querySelector('input')!, message = form.querySelector('textarea')!
  const submit = form.querySelector('button')!
  const status = panel.querySelector<HTMLElement>('[role=status]')!
  const retry = panel.querySelector<HTMLButtonElement>('.garden-feedback button')!
  const pages = panel.querySelector('nav')!
  const prev = pages.querySelector<HTMLButtonElement>('[data-prev]')!, next = pages.querySelector<HTMLButtonElement>('[data-next]')!
  let cursors: (Cursor | null)[] = [null]
  let page = 0, revision = 0
  let rows: Flower[] = [], hasMore = false, loading = false, saving = false, active = false
  let attempt: { id: string; name: string; message: string } | undefined

  function showForm(open: boolean) {
    const restoreFocus = !open && form.contains(document.activeElement)
    form.hidden = !open
    tab.setAttribute('aria-expanded', String(open))
    if (open) {
      garden.clear()
      name.focus({ preventScroll: true })
    } else if (restoreFocus && active) tab.focus({ preventScroll: true })
  }
  tab.addEventListener('click', () => showForm(form.hasAttribute('hidden')))
  scene.addEventListener('pointerdown', () => { if (!form.hidden) showForm(false) })
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !form.hidden) showForm(false)
  })

  function controls() {
    submit.disabled = !guestbookReady || saving || loading
    name.readOnly = message.readOnly = saving
    prev.disabled = loading || saving || page === 0
    next.disabled = loading || saving || !hasMore
    pages.hidden = !page && !hasMore
    pages.querySelector('span')!.textContent = `${page + 1}번째 언덕`
  }

  let retryRead: () => void
  async function load(target: number, destinations: (Cursor | null)[], planted?: Flower) {
    const token = ++revision
    loading = true
    retry.hidden = true
    status.textContent = planted ? '꽃을 심었어요.' : '언덕의 꽃을 불러오는 중…'
    controls()
    try {
      // Anchor a newly planted meadow at the confirmed row even during simultaneous submissions.
      const result = await readMeadow(planted ?? destinations[target], Boolean(planted))
      if (token !== revision) return
      page = target
      cursors = destinations
      hasMore = result.length > meadowSize
      const confirmed = result.slice(0, meadowSize)
      const alreadyShown = planted && confirmed.length === rows.length && confirmed.every((row, i) => row.id === rows[i].id)
      rows = confirmed
      if (!alreadyShown) garden.render(rows, planted?.id)
      status.textContent = planted ? '꽃을 심었어요.' : rows.length ? '' : '이 언덕에 첫 번째 꽃을 심어주세요.'
    } catch {
      if (token !== revision) return
      status.textContent = planted ? '꽃을 심었어요. 다른 꽃을 다시 불러주세요.' : '방명록을 불러오지 못했어요.'
      retryRead = () => { void load(target, destinations, planted) }
      retry.hidden = false
    } finally {
      if (token === revision) { loading = false; controls() }
    }
  }
  retry.addEventListener('click', () => retryRead())
  prev.addEventListener('click', () => { void load(page - 1, cursors) })
  next.addEventListener('click', () => { void load(page + 1, [...cursors.slice(0, page + 1), rows[rows.length - 1]]) })

  form.addEventListener('input', () => { name.setCustomValidity(''); message.setCustomValidity('') })
  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (!guestbookReady || saving || loading) return
    const author = name.value.trim(), text = message.value.trim()
    if (!author || !text) {
      const field = !author ? name : message
      field.setCustomValidity('공백 이외의 글자를 입력해주세요.')
      field.reportValidity()
      return
    }
    saving = true
    retry.hidden = true
    controls()
    status.textContent = '꽃을 심는 중…'
    try {
      if (attempt?.name !== author || attempt.message !== text) attempt = { id: crypto.randomUUID(), name: author, message: text }
      const planted = await plantFlower(attempt.id, author, text)
      attempt = undefined
      form.reset()
      if (active) {
        showForm(false)
        hasMore = page > 0 || hasMore || rows.length >= meadowSize
        rows = [planted, ...(page === 0 ? rows.filter(row => row.id !== planted.id) : [])].slice(0, meadowSize)
        page = 0
        cursors = [null]
        garden.render(rows, planted.id)
        await load(0, [null], planted)
      }
    } catch {
      if (active) status.textContent = '저장을 확인하지 못했어요. 작성하기를 다시 눌러주세요.'
    } finally {
      saving = false
      controls()
    }
  })

  return {
    setActive(value: boolean) {
      active = value
      ++revision
      loading = false
      garden.clear()
      if (!active) { showForm(false); return }
      controls()
      if (guestbookReady) void load(0, [null])
      else status.textContent = '방명록 연결을 준비하고 있어요.'
    },
  }
}
