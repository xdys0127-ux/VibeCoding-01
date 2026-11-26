export function createPaperPhotoCapture(page: HTMLElement, art: HTMLCanvasElement) {
  const shutter = page.querySelector<HTMLButtonElement>('.paper-shutter')!
  const timer = page.querySelector<HTMLButtonElement>('.paper-timer')!
  const countdown = page.querySelector<HTMLElement>('.paper-countdown')!
  const dialog = page.querySelector<HTMLDialogElement>('.paper-photo')!
  const image = dialog.querySelector('img')!
  const link = dialog.querySelector('a')!
  const hint = dialog.querySelector('p')!
  let generation = 0, hasFrame = false, sharing = false
  let photoUrl = ''
  let countdownTask = 0

  function cancelCountdown() {
    window.clearTimeout(countdownTask)
    countdownTask = 0
    countdown.textContent = ''
    timer.setAttribute('aria-pressed', 'false')
    timer.title = '4초 타이머 촬영'
  }

  function releasePhoto() {
    if (photoUrl) URL.revokeObjectURL(photoUrl)
    photoUrl = ''
    image.removeAttribute('src')
    link.removeAttribute('href')
  }
  dialog.querySelector('button')!.addEventListener('click', () => dialog.close())
  dialog.addEventListener('close', () => {
    if (dialog.open) return
    releasePhoto()
    if (hasFrame && page.dataset.mode !== 'entry') shutter.focus({ preventScroll: true })
  })

  async function capture(timed: boolean) {
    cancelCountdown()
    if (shutter.disabled || !hasFrame || page.dataset.mode === 'entry' || document.hidden || dialog.open) return
    const ticket = generation
    shutter.disabled = timer.disabled = true
    try {
      // Encode the current artwork when the shutter fires. The countdown is a DOM overlay.
      const blob = await new Promise<Blob | null>(resolve => art.toBlob(resolve, 'image/jpeg', .94))
      if (generation !== ticket || document.hidden) return
      if (blob?.type !== 'image/jpeg') throw new Error('JPEG encoding failed')
      const stamp = new Date().toISOString().replace(/[:.]/g, '-')
      const name = `페이퍼펀치-${stamp}.jpg`
      if (page.dataset.spread === 'side') {
        const download = document.createElement('a')
        const url = URL.createObjectURL(blob)
        download.href = url
        download.download = name
        page.append(download)
        download.click()
        download.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
        return
      }

      const file = new File([blob], name, { type: blob.type })
      let dismissed = false
      try {
        if (navigator.share && navigator.canShare?.({ files: [file] }) && navigator.userActivation?.isActive !== false) {
          sharing = true
          await navigator.share({ files: [file] })
          return
        }
      } catch (error) {
        dismissed = error instanceof DOMException && error.name === 'AbortError'
      } finally {
        if (ticket === generation) sharing = false
      }
      if (ticket !== generation) return
      releasePhoto()
      photoUrl = URL.createObjectURL(file)
      image.src = link.href = photoUrl
      link.download = name
      image.hidden = link.hidden = false
      hint.textContent = '사진을 길게 눌러 이미지 저장을 선택하거나 JPG를 다운로드하세요.'
      dialog.showModal()
      if (timed && !dismissed) link.click()
    } catch {
      if (ticket !== generation) return
      image.hidden = link.hidden = true
      hint.textContent = '사진을 만들지 못했어요. 닫고 다시 촬영해 주세요.'
      dialog.showModal()
    } finally {
      if (ticket === generation) shutter.disabled = timer.disabled = false
    }
  }

  shutter.addEventListener('click', () => { void capture(false) })
  timer.addEventListener('click', () => {
    if (countdownTask) { cancelCountdown(); return }
    if (!hasFrame || timer.disabled) return
    const deadline = performance.now() + 4000
    timer.setAttribute('aria-pressed', 'true')
    timer.title = '타이머 취소'
    function tick() {
      if (document.hidden || document.querySelector('dialog[open]')) { cancelCountdown(); return }
      const remaining = deadline - performance.now()
      const seconds = Math.ceil(remaining / 1000)
      if (seconds <= 0) { void capture(true); return }
      countdown.textContent = String(seconds)
      countdownTask = window.setTimeout(tick, Math.ceil(remaining - (seconds - 1) * 1000))
    }
    tick()
  })
  document.addEventListener('visibilitychange', () => { if (document.hidden && countdownTask) cancelCountdown() })
  window.addEventListener('pagehide', cancelCountdown)

  return {
    frameReady() {
      if (hasFrame) return
      hasFrame = true
      shutter.disabled = timer.disabled = false
    },
    get sharing() { return sharing },
    reset() {
      generation++
      cancelCountdown()
      sharing = hasFrame = false
      shutter.disabled = timer.disabled = true
      if (dialog.open) dialog.close()
      releasePhoto()
    },
  }
}
