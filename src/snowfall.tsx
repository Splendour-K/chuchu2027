import { useEffect, useRef } from 'react'

type FlakeTone = 'white' | 'berry' | 'blush' | 'deepRose'

type Flake = {
  x: number
  y: number
  radius: number
  speedY: number
  speedX: number
  swayAmp: number
  swayFreq: number
  phase: number
  alpha: number
  rotation: number
  spin: number
  crystal: boolean
  tone: FlakeTone
}

const CRYSTAL_COLORS: Record<FlakeTone, string> = {
  white: 'rgba(186, 212, 238, 0.92)',
  berry: 'rgba(214, 26, 105, 0.78)',
  blush: 'rgba(232, 134, 178, 0.88)',
  deepRose: 'rgba(166, 16, 81, 0.74)',
}

const HALO_COLORS: Record<FlakeTone, { mid: string; edge: string }> = {
  white: {
    mid: 'rgba(212, 228, 245, 0.78)',
    edge: 'rgba(212, 228, 245, 0)',
  },
  berry: {
    mid: 'rgba(214, 26, 105, 0.62)',
    edge: 'rgba(214, 26, 105, 0)',
  },
  blush: {
    mid: 'rgba(238, 164, 198, 0.76)',
    edge: 'rgba(238, 164, 198, 0)',
  },
  deepRose: {
    mid: 'rgba(166, 16, 81, 0.56)',
    edge: 'rgba(166, 16, 81, 0)',
  },
}

function pickTone(): FlakeTone {
  const r = Math.random()
  if (r < 0.52) return 'white'
  if (r < 0.74) return 'berry'
  if (r < 0.9) return 'blush'
  return 'deepRose'
}

export function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motionQuery.matches) return

    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let rafId = 0
    let lastTime = performance.now()
    let stopped = false

    const targetCount = () => {
      if (width < 640) return 26
      if (width < 1024) return 38
      return 56
    }

    const makeFlake = (randomY: boolean): Flake => {
      const crystal = Math.random() < 0.26
      const radius = crystal ? 3.4 + Math.random() * 2.8 : 1.6 + Math.random() * 2.4
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -14 - Math.random() * 40,
        radius,
        speedY: (crystal ? 17 : 21) + Math.random() * 25,
        speedX: -6 + Math.random() * 12,
        swayAmp: 8 + Math.random() * 16,
        swayFreq: 0.45 + Math.random() * 0.75,
        phase: Math.random() * Math.PI * 2,
        alpha: crystal ? 0.48 + Math.random() * 0.28 : 0.42 + Math.random() * 0.36,
        rotation: Math.random() * Math.PI * 2,
        spin: (-0.4 + Math.random() * 0.8) * 0.65,
        crystal,
        tone: pickTone(),
      }
    }

    let flakes: Flake[] = []

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const desired = targetCount()
      if (flakes.length < desired) {
        while (flakes.length < desired) flakes.push(makeFlake(true))
      } else if (flakes.length > desired) {
        flakes = flakes.slice(0, desired)
      }
    }

    const drawCrystal = (f: Flake, drawX: number) => {
      ctx.save()
      ctx.translate(drawX, f.y)
      ctx.rotate(f.rotation)
      ctx.globalAlpha = f.alpha
      ctx.strokeStyle = CRYSTAL_COLORS[f.tone]
      ctx.lineWidth = 1.1
      ctx.lineCap = 'round'

      const r = f.radius
      const branchPos = r * 0.62
      const branchLen = r * 0.28

      for (let i = 0; i < 6; i++) {
        ctx.save()
        ctx.rotate((Math.PI / 3) * i)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(0, -r)
        ctx.moveTo(0, -branchPos)
        ctx.lineTo(-branchLen * 0.65, -(branchPos + branchLen))
        ctx.moveTo(0, -branchPos)
        ctx.lineTo(branchLen * 0.65, -(branchPos + branchLen))
        ctx.stroke()
        ctx.restore()
      }

      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)'
      ctx.beginPath()
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    const drawFlake = (f: Flake, elapsedSec: number) => {
      const sway = Math.sin(elapsedSec * f.swayFreq + f.phase) * f.swayAmp
      const drawX = (((f.x + sway) % (width + 24)) + (width + 24)) % (width + 24) - 12

      if (f.crystal) {
        drawCrystal(f, drawX)
        return
      }

      const halo = HALO_COLORS[f.tone]
      ctx.save()
      ctx.globalAlpha = f.alpha
      const outer = f.radius * 1.45
      const grad = ctx.createRadialGradient(drawX, f.y, 0, drawX, f.y, outer)
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)')
      grad.addColorStop(0.5, halo.mid)
      grad.addColorStop(1, halo.edge)
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(drawX, f.y, outer, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    const tick = (now: number) => {
      if (stopped) return
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000))
      lastTime = now
      const elapsedSec = now / 1000

      ctx.clearRect(0, 0, width, height)

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i]
        f.y += f.speedY * dt
        f.x += f.speedX * dt
        f.rotation += f.spin * dt

        if (f.y > height + 14) {
          flakes[i] = makeFlake(false)
        } else {
          drawFlake(f, elapsedSec)
        }
      }

      rafId = window.requestAnimationFrame(tick)
    }

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafId) window.cancelAnimationFrame(rafId)
        rafId = 0
      } else if (!stopped && !rafId) {
        lastTime = performance.now()
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const handleMotionChange = () => {
      if (motionQuery.matches) {
        stopped = true
        if (rafId) window.cancelAnimationFrame(rafId)
        ctx.clearRect(0, 0, width, height)
      }
    }

    resize()
    lastTime = performance.now()
    if (!document.hidden) {
      rafId = window.requestAnimationFrame(tick)
    }

    window.addEventListener('resize', resize, { passive: true })
    document.addEventListener('visibilitychange', handleVisibility)
    motionQuery.addEventListener('change', handleMotionChange)

    return () => {
      stopped = true
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', handleVisibility)
      motionQuery.removeEventListener('change', handleMotionChange)
    }
  }, [])

  return <canvas ref={canvasRef} className="snowfall-canvas" aria-hidden="true" />
}
