import { useLayoutEffect, type RefObject } from 'react'
import { animate, stagger, type AnimationPlaybackControls } from 'framer-motion'

const ease = [0.2, 0.75, 0.18, 1] as const
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

function openingAssets() {
  const images = Array.from(document.images).filter((image) => {
    if (image.matches('.swapper img + img')) return false
    const rect = image.getBoundingClientRect()
    return rect.width > 0 && rect.top < innerHeight && rect.bottom > 0
  })
  return Promise.allSettled([
    document.fonts.load('500 18px Archivo'),
    ...images.map((image) => {
      image.loading = 'eager'
      return image.decode()
    }),
  ])
}

// The clock is a short brand animation, independent of network progress.
function rollToNoon(intro: HTMLElement) {
  const [prefix, digit] = intro.querySelectorAll('.time span')
  const tick = 0.068
  return animate([
    [
      digit,
      { transform: Array.from({ length: 11 }, (_, i) => 'translateY(-' + i * 100 + '%)') },
      { duration: tick * 10, ease: [0.45, 0, 0.12, 1] },
    ],
    [
      prefix,
      { transform: ['translateY(0%)', 'translateY(-100%)'] },
      { at: tick * 9, duration: tick, ease: [0.45, 0, 0.12, 1] },
    ],
  ])
}

// Bring the actual loading mark to the measured masthead, including the mobile crop.
function landMark(intro: HTMLElement) {
  const mark = intro.querySelector('img')!
  const target = document.querySelector('.cover .wordmark')?.getBoundingClientRect()
  const from = mark.getBoundingClientRect()
  const clock = intro.querySelector('.clock')!
  animate(
    clock,
    { opacity: [1, 0], transform: ['translateY(0px)', 'translateY(-9px)'] },
    { duration: 0.28, ease: 'easeIn' },
  )
  if (!target || !from.width || !from.height || target.top < 0) {
    return animate(
      intro,
      { clipPath: ['inset(0% 0 0 0)', 'inset(100% 0 0 0)'] },
      { duration: 0.38, ease },
    )
  }
  const dx = target.left - from.left
  const dy = target.top - from.top
  const sx = target.width / from.width
  const sy = target.height / from.height
  return animate(
    mark,
    {
      transform: [
        'translate(0px,0px) scale(1,1)',
        'translate(0px,0px) scale(0.95,0.95)',
        'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ')',
      ],
    },
    { duration: 0.56, times: [0, 0.22, 1], ease: [[0.4, 0, 0.8, 1], ease] },
  )
}

function sequence() {
  const active = new Set<AnimationPlaybackControls>()
  const play = (control: AnimationPlaybackControls & { finished: Promise<unknown> }) => {
    active.add(control)
    control.finished.then(() => active.delete(control))
  }
  function rise(elements: Element[], delay = 0, interval = 0.048, distance = 16) {
    if (!elements.length) return
    play(
      animate(
        elements,
        {
          opacity: [0, 1],
          transform: ['translateY(' + distance + 'px)', 'translateY(0px)'],
        },
        { duration: 0.44, ease, delay: stagger(interval, { startDelay: delay }) },
      ),
    )
  }
  function wipe(elements: Element[], delay = 0, interval = 0.075) {
    if (!elements.length) return
    const mask = animate(
      elements,
      {
        clipPath: ['inset(0% 0% 100% 0%)', 'inset(0% 0% 0% 0%)'],
      },
      { duration: 0.62, delay: stagger(interval, { startDelay: delay }), ease },
    )
    play(mask)
    mask.finished.then(() =>
      elements.forEach((el) => {
        if (el instanceof HTMLElement) el.style.removeProperty('clip-path')
      }),
    )
  }
  const finish = () => {
    active.forEach((animation) => animation.complete())
    active.clear()
  }
  return { rise, wipe, finish }
}

function choreograph(opening: boolean) {
  const { rise, wipe, finish } = sequence()
  const all = (selector: string) => Array.from(document.querySelectorAll(selector))
  if (opening)
    rise(
      all('header > :not(nav), header nav > *').filter((el) => el.getClientRects().length),
      0,
      0.04,
      -10,
    )
  else wipe(all('.cover h1'))

  rise(all('.cover-intro span'), opening ? 0.035 : 0.11, 0.048, 10)
  wipe(all('.hero-product-card'), 0.16, 0.085)
  rise(all('.hero-product-label'), 0.47, 0.075, 16)
  rise(all('.caption > *'), 0.52, 0.043, 8)

  // Each element starts once, near its own viewport. Long lists stagger by row.
  const entrances = new Map<Element, () => void>()
  function scene(selector: string, start: (node: Element, index: number) => void) {
    all(selector).forEach((el, i) => entrances.set(el, () => start(el, i)))
  }
  function lines(selector: string, delay = 0, interval = 0.045) {
    scene(selector, (el) => rise(Array.from(el.children), delay, interval))
  }
  scene('.about h1,.book h1,.shop h1,.checkout h1,.empty h1', (el) => wipe([el]))
  scene('.book > .row p,.empty > a,.closing-link,.pull,.team figcaption', (el) => rise([el], 0.08))
  lines('.contents,.filters nav,.section-heading,.chapter-label,.pick-title', 0.04)
  scene('.filters label', (el) => rise([el], 0.12))
  scene('.card', (el, i) => {
    const columns = innerWidth <= 1000 ? 2 : el.parentElement!.classList.contains('trio') ? 3 : 4
    rise([el], 0.045 * (i % columns), 0, 22)
  })
  scene(
    '.film,.book > img,.spreads img:not(.triptych > img),.materials > img,.about figure img,.stage',
    (el) => wipe([el]),
  )
  scene('.gallery-nav', (el) => rise([el], 0.22))
  scene('.triptych', (el) => wipe(Array.from(el.children), 0, 0.065))
  scene('.spreads p,.spreads figcaption', (el) => rise([el], 0.075))
  lines('.poster-type,.accessories > div,.studio-intro > div,.pick-grid', 0.065, 0.06)
  lines(
    '.about-lead article,.product > section:not(.gallery),.checkout > div > div,.checkout article',
    0.05,
    0.036,
  )
  lines('.chapter-columns article,.cloth-notes article,.team-columns article')
  lines('.workbench article,.diary-title,.diary figcaption,.notes-heading')
  scene('.workbench figcaption,.notes-spread', (el) => rise([el], 0.1))
  lines('.foot-top,footer > .row')
  scene('footer .wordmark', (el) => wipe([el]))

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entrances.get(entry.target)?.()
        observer.unobserve(entry.target)
        entrances.delete(entry.target)
      }
    },
    { rootMargin: '0px 0px 4% 0px' },
  )

  // Start visible content before paint so the observer never flashes the finished layout.
  for (const [el, start] of entrances) {
    const rect = el.getBoundingClientRect()
    if (rect.top < innerHeight && rect.bottom > 0) start()
    else observer.observe(el)
  }
  return () => {
    observer.disconnect()
    entrances.clear()
    finish()
  }
}

export function useStorefrontMotion(path: string) {
  useLayoutEffect(() => {
    const intro = document.getElementById('intro')
    let dispose: (() => void) | undefined
    let clock: AnimationPlaybackControls | undefined
    let landing: AnimationPlaybackControls | undefined
    let cancelled = false
    let timeout: number | undefined
    const skip = () => {
      cancelled = true
      clearTimeout(timeout)
      landing?.cancel()
      intro?.remove()
      dispose?.()
    }
    if (reduced.matches || !('IntersectionObserver' in window)) {
      skip()
      return
    }
    if (!intro) dispose = choreograph(false)
    else {
      const open = async () => {
        clock = rollToNoon(intro)
        await Promise.race([
          Promise.all([openingAssets(), clock.finished]),
          new Promise((resolve) => {
            timeout = window.setTimeout(resolve, 3000)
          }),
        ])
        clearTimeout(timeout)
        if (cancelled || !intro.isConnected) return
        landing = landMark(intro)
        await landing.finished
        if (cancelled) return
        intro.remove()
        dispose = choreograph(true)
      }
      open().catch(skip)
    }
    reduced.addEventListener('change', skip)
    return () => {
      cancelled = true
      clearTimeout(timeout)
      clock?.cancel()
      landing?.cancel()
      dispose?.()
      reduced.removeEventListener('change', skip)
    }
  }, [path])
}

export function useDrawerMotion(
  ref: RefObject<HTMLDialogElement | null>,
  placement: 'right' | 'top' = 'right',
) {
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog || reduced.matches) return
    const { rise, finish } = sequence()
    const slide = animate(
      dialog,
      {
        transform:
          placement === 'top'
            ? ['translateY(-100%)', 'translateY(0%)']
            : ['translateX(100%)', 'translateX(0%)'],
      },
      { duration: 0.32, ease },
    )
    const content = dialog.querySelectorAll(
      '.drawer-title, .menu a, .drawer > input, .result, .information > *, .bag-empty > *, .bag-lines .line, .subtotal > *',
    )
    rise(Array.from(content).slice(0, 10), 0.06, 0.022, placement === 'top' ? -9 : 9)
    const complete = () => {
      slide.complete()
      finish()
    }
    reduced.addEventListener('change', complete)
    return () => {
      reduced.removeEventListener('change', complete)
      complete()
    }
  }, [ref, placement])
}
