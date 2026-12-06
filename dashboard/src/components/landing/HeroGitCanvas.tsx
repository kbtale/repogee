import { onSettled } from 'solid-js'
import type { ThemeMode } from '../../types'

interface HeroGitCanvasProps {
  theme: ThemeMode
  pulseCount: number
}

interface PulsePacket {
  lane: number
  x: number
  speed: number
  color: string
  radius: number
  tail: number
}

export function HeroGitCanvas(props: HeroGitCanvasProps) {
  let canvasRef: HTMLCanvasElement | undefined
  let lastSeenPulse = 0
  const packets: PulsePacket[] = []

  const spawnPacket = (burst: boolean) => {
    const lane = Math.floor(Math.random() * 5)
    const isCoral = burst || Math.random() > 0.35
    packets.push({
      lane,
      x: burst ? Math.random() * 0.25 : -0.05,
      speed: burst ? 0.008 + Math.random() * 0.006 : 0.0022 + Math.random() * 0.0024,
      color: isCoral ? '#FE5F55' : '#7FA8D9',
      radius: burst ? 3.2 : 2.1,
      tail: burst ? 110 : 68,
    })
  }

  onSettled(() => {
    const canvas = canvasRef
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let width = 0
    let height = 0
    let frameId = 0

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    const laneY = (lane: number) => {
      const ratios = [0.16, 0.34, 0.52, 0.72, 0.88]
      return height * (ratios[lane] ?? 0.5)
    }

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height)
      const isLight = props.theme === 'light'
      const lineColor = isLight ? 'rgba(73, 88, 103, 0.11)' : 'rgba(189, 213, 234, 0.08)'
      const nodeColor = isLight ? 'rgba(73, 88, 103, 0.22)' : 'rgba(189, 213, 234, 0.16)'

      if (props.pulseCount > lastSeenPulse) {
        lastSeenPulse = props.pulseCount
        for (let i = 0; i < 4; i += 1) {
          spawnPacket(true)
        }
      }

      if (!reducedMotion && packets.length < 7 && Math.random() < 0.035) {
        spawnPacket(false)
      }

      ctx.lineWidth = 1
      ctx.strokeStyle = lineColor

      for (let lane = 0; lane < 5; lane += 1) {
        const y = laneY(lane)
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
        ctx.stroke()

        const step = Math.max(120, Math.floor(width / 8))
        for (let x = ((lane * 67) % step) + 40; x < width; x += step) {
          ctx.beginPath()
          ctx.arc(x, y, 2.5, 0, Math.PI * 2)
          ctx.fillStyle = nodeColor
          ctx.fill()

          if (lane < 4 && (x + lane * 31) % 3 === 0) {
            const nextY = laneY(lane + 1)
            ctx.beginPath()
            ctx.moveTo(x, y)
            ctx.bezierCurveTo(x + 48, y, x + 48, nextY, x + 96, nextY)
            ctx.stroke()
          }
        }
      }

      if (!reducedMotion) {
        for (let i = packets.length - 1; i >= 0; i -= 1) {
          const p = packets[i]
          p.x += p.speed
          const px = p.x * width
          const py = laneY(p.lane)

          const grad = ctx.createLinearGradient(px - p.tail, py, px, py)
          grad.addColorStop(0, 'rgba(254, 95, 85, 0)')
          grad.addColorStop(1, p.color)

          ctx.beginPath()
          ctx.strokeStyle = grad
          ctx.lineWidth = p.radius * 0.85
          ctx.moveTo(px - p.tail, py)
          ctx.lineTo(px, py)
          ctx.stroke()

          ctx.beginPath()
          ctx.fillStyle = p.color
          ctx.arc(px, py, p.radius, 0, Math.PI * 2)
          ctx.fill()

          if (px - p.tail > width + 40) {
            packets.splice(i, 1)
          }
        }

        frameId = window.requestAnimationFrame(drawFrame)
      }
    }

    drawFrame()

    return () => {
      observer.disconnect()
      if (frameId) window.cancelAnimationFrame(frameId)
    }
  })

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      class="absolute inset-0 w-full h-full pointer-events-none select-none"
    />
  )
}
