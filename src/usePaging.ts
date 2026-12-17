import { ref, type Ref } from 'vue'

// Keep the moving strip under the pointer. Touch-action lets the browser own
// vertical scrolling and pinch zoom. Button navigation uses the same page index.
export function usePaging(pages: Readonly<Ref<number>>) {
  const page = ref(0)
  let drag:
    | { id: number; x: number; y: number; width: number; start: number; target: HTMLElement }
    | undefined

  function clear() {
    if (!drag) return
    drag.target.classList.remove('dragging')
    drag.target.style.removeProperty('--drag')
    drag = undefined
  }
  function go(index: number) {
    clear()
    page.value = Math.max(0, Math.min(index, pages.value - 1))
  }
  function start(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0 || pages.value < 2) return
    const target = e.currentTarget as HTMLElement
    target.setPointerCapture(e.pointerId)
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      width: target.clientWidth,
      start: e.timeStamp,
      target,
    }
  }
  function move(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (!drag.target.classList.contains('dragging')) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return
      if (Math.abs(dx) <= Math.abs(dy)) return clear()
      drag.target.classList.add('dragging')
    }
    const edge = (dx > 0 && page.value === 0) || (dx < 0 && page.value === pages.value - 1)
    const offset = Math.min(drag.width, Math.max(-drag.width, dx))
    drag.target.style.setProperty('--drag', (edge ? offset * 0.16 : offset) + 'px')
  }
  function release(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return
    const dx = e.clientX - drag.x
    const speed = Math.abs(dx) / Math.max(e.timeStamp - drag.start, 1)
    const far = Math.abs(dx) > drag.width * 0.2
    const flick = Math.abs(dx) > 24 && speed > 0.45
    if (drag.target.classList.contains('dragging') && (far || flick)) go(page.value - Math.sign(dx))
    else clear()
  }
  function cancel(e: PointerEvent) {
    if (drag?.id === e.pointerId) clear()
  }
  return { page, go, start, move, release, cancel }
}
