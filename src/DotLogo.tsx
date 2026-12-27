import { useEffect, useRef } from 'react'
import { LOGO, LOGO_SIZE, WHITE, YELLOW } from './logo'

/** Distance between neighbouring dots, in logo units: wider on a phone, so fewer dots. */
const PITCH = 10.4
const PHONE_PITCH = 14
/** Keep in step with the phone rule in index.css. */
const PHONE = '(max-width: 600px), (max-height: 500px)'
const MAX_DELAY = 1100
const MIN_FLIGHT = 1300
const MAX_FLIGHT = 2100

/** How far from the pointer dots feel it, in logo units. */
const REACH = 190
/** The spring that brings a dot home; the drag makes it drift, not bounce. */
const SPRING = 30
const DRAG = 13
/** Push at the pointer itself: above 1 it beats the spring and opens a hole. */
const PUSH = 3

interface Dot {
  /** Resting place, in logo units. */
  x: number
  y: number
  color: string
  /** Where it flies in from: a direction, and a distance in screen diagonals. */
  angle: number
  distance: number
  /** How far the path curls on the way in, in radians. */
  curl: number
  delay: number
  flight: number
  /** Displacement by the pointer and its speed, in CSS pixels. */
  dx: number
  dy: number
  vx: number
  vy: number
}

const between = (min: number, max: number) => min + Math.random() * (max - min)

/** Fills every circle of the logo with its own centred grid of dots. */
function createDots(pitch: number): Dot[] {
  return LOGO.flatMap(({ x, y, r, color }) => {
    const reach = r / pitch - 0.3
    const steps = Math.floor(reach)
    const dots: Dot[] = []
    for (let row = -steps; row <= steps; row++) {
      for (let col = -steps; col <= steps; col++) {
        if (Math.hypot(col, row) > reach) continue
        dots.push({
          x: x + col * pitch,
          y: y + row * pitch,
          color,
          angle: between(0, Math.PI * 2),
          distance: between(0.45, 0.8),
          curl: between(0.6, 1.6),
          delay: between(0, MAX_DELAY),
          flight: between(MIN_FLIGHT, MAX_FLIGHT),
          dx: 0,
          dy: 0,
          vx: 0,
          vy: 0,
        })
      }
    }
    return dots
  })
}

/** One glowing dot, drawn once and then stamped for every dot of its colour. */
function createSprite(color: string): HTMLCanvasElement {
  const size = 64
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = size
  const ctx = sprite.getContext('2d')!
  const glow = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  glow.addColorStop(0, color)
  glow.addColorStop(0.16, color)
  glow.addColorStop(0.24, `${color}1c`)
  glow.addColorStop(1, `${color}00`)
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, size, size)
  return sprite
}

/**
 * The logo as glowing dots. `.logo` reserves its place in the layout; the
 * canvas covers the whole page so dots can fly in from beyond the edges.
 */
export function DotLogo() {
  const slotRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const slot = slotRef.current!
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const phone = matchMedia(PHONE)
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
    let pitch = phone.matches ? PHONE_PITCH : PITCH
    let dots = createDots(pitch)
    const sprites = new Map([WHITE, YELLOW].map((c) => [c, createSprite(c)]))

    let frame = 0
    let startedAt: number | null = null
    let elapsed = reducedMotion.matches ? Infinity : 0
    let previous: number | null = null
    let pointer: { x: number; y: number } | null = null

    /** Moves the dots on by `dt` seconds and paints them; true while any still move. */
    const draw = (dt: number): boolean => {
      const page = canvas.getBoundingClientRect()
      const box = slot.getBoundingClientRect()
      const ratio = Math.min(devicePixelRatio, 2)
      const width = Math.round(page.width * ratio)
      const height = Math.round(page.height * ratio)
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, page.width, page.height)
      ctx.globalCompositeOperation = 'lighter'

      const scale = box.width / LOGO_SIZE
      const left = box.left - page.left
      const top = box.top - page.top
      const diagonal = Math.hypot(page.width, page.height)
      const restingSize = pitch * scale * 3
      const reach = REACH * scale
      let moving = elapsed < MAX_DELAY + MAX_FLIGHT

      for (const dot of dots) {
        const progress = Math.min(Math.max((elapsed - dot.delay) / dot.flight, 0), 1)
        if (progress === 0) continue
        const away = (1 - progress) ** 4
        const angle = dot.angle + dot.curl * away
        const offset = dot.distance * diagonal * away
        const homeX = left + dot.x * scale + Math.cos(angle) * offset
        const homeY = top + dot.y * scale + Math.sin(angle) * offset

        if (dt > 0) {
          let ax = -SPRING * dot.dx - DRAG * dot.vx
          let ay = -SPRING * dot.dy - DRAG * dot.vy
          if (pointer) {
            const fromX = homeX + dot.dx - (pointer.x - page.left)
            const fromY = homeY + dot.dy - (pointer.y - page.top)
            const distance = Math.hypot(fromX, fromY)
            if (distance < reach) {
              const push = SPRING * PUSH * (reach - distance)
              // A dot exactly under the pointer has no "away", so it uses its own angle.
              ax += push * (distance > 0 ? fromX / distance : Math.cos(dot.angle))
              ay += push * (distance > 0 ? fromY / distance : Math.sin(dot.angle))
            }
          }
          dot.vx += ax * dt
          dot.vy += ay * dt
          dot.dx += dot.vx * dt
          dot.dy += dot.vy * dt
          if (Math.hypot(dot.vx, dot.vy) > 0.5 || Math.hypot(ax, ay) > 3) moving = true
        }

        const x = homeX + dot.dx
        const y = homeY + dot.dy
        // Bigger and brighter in flight, shrinking to a crisp point as it lands.
        const size = restingSize * (1 + away * 1.5)
        ctx.globalAlpha = Math.min(progress * 2.5, 1)
        ctx.drawImage(sprites.get(dot.color)!, x - size / 2, y - size / 2, size, size)
      }
      return moving
    }

    const tick = (now: number) => {
      startedAt ??= now
      // Infinity means the fly-in was skipped, and it stays skipped.
      if (elapsed !== Infinity) elapsed = now - startedAt
      const dt = Math.min((now - (previous ?? now - 16)) / 1000, 1 / 30)
      previous = now
      frame = draw(dt) ? requestAnimationFrame(tick) : 0
    }

    /** Starts the loop again after it stopped with every dot at rest. */
    const wake = () => {
      if (frame || reducedMotion.matches) return
      previous = null
      frame = requestAnimationFrame(tick)
    }

    const onMove = (event: PointerEvent) => {
      pointer = { x: event.clientX, y: event.clientY }
      wake()
    }
    const onLeave = () => {
      pointer = null
      wake()
    }
    // A finger that lifts is gone; a mouse button that lifts is still there.
    const onUp = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') onLeave()
    }

    // Also fires once on observe, which paints the still version.
    const observer = new ResizeObserver(() => {
      draw(0)
      wake()
    })
    observer.observe(canvas)
    observer.observe(slot)

    const onPhoneChange = () => {
      pitch = phone.matches ? PHONE_PITCH : PITCH
      dots = createDots(pitch)
      draw(0)
      wake()
    }
    const onMotionChange = () => {
      if (!reducedMotion.matches) return
      cancelAnimationFrame(frame)
      frame = 0
      elapsed = Infinity
      for (const dot of dots) dot.dx = dot.dy = dot.vx = dot.vy = 0
      draw(0)
    }

    const listeners = new AbortController()
    const { signal } = listeners
    window.addEventListener('pointermove', onMove, { signal })
    window.addEventListener('pointerdown', onMove, { signal })
    window.addEventListener('pointerup', onUp, { signal })
    window.addEventListener('pointercancel', onLeave, { signal })
    document.documentElement.addEventListener('pointerleave', onLeave, { signal })
    phone.addEventListener('change', onPhoneChange, { signal })
    reducedMotion.addEventListener('change', onMotionChange, { signal })
    wake()

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      listeners.abort()
    }
  }, [])

  return (
    <>
      <canvas ref={canvasRef} className="dots" aria-hidden="true" />
      <div ref={slotRef} className="logo" />
    </>
  )
}
