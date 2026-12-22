import { Application, Container, Graphics, Text, type FederatedPointerEvent } from 'pixi.js'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { avatarTone, initials } from '@/components/ui/avatarTone'
import type { Player, Reaction, WorldModel } from '../types'
import type { Geometry } from '../world/geometry'
import { REACTION_MS } from '../world/WorldConnection'
import { AVATAR_FILLS, MAP_COLORS, ROOM_FLOORS, STATUS_COLORS } from '../world/palette'

export interface OfficeCanvasProps {
  world: WorldModel
  geometry: Geometry
  players: Player[]
  you: string | null
  /** Changes to put the camera back on you at normal zoom ("Reset view"). */
  resetKey: number
  onTileClick: (x: number, y: number) => void
  label: string
  /** People talking right now in your conversation (green ring). */
  speaking?: ReadonlySet<string>
  /** Emoji floating over people right now. */
  reactions?: Reaction[]
}

const NOBODY: ReadonlySet<string> = new Set()
const NO_REACTIONS: Reaction[] = []

/** Pixels per tile on screen at zoom 1 (independent of the map's own tile size). */
const TILE = 32
const MIN_ZOOM = 0.5
const MAX_ZOOM = 2.5
/** Avatars glide between tiles (ms per tile), a bit faster than the walking rhythm. */
const GLIDE_MS = 120

interface Avatar {
  root: Container
  status: Graphics
  ring: Graphics | null
  voice: Graphics
  hand: Text
  x: number
  y: number
}

interface Scene {
  app: Application
  camera: Container
  map: Container
  avatars: Container
  sprites: Map<string, Avatar>
  /** Reactions on the map, by their key. */
  floating: Map<number, { text: Text; player: string; age: number }>
  view: { zoom: number; panX: number; panY: number }
  /** Where the camera looks when you aren't on the map (not connected yet, left, replaced). */
  mapCenter: { x: number; y: number }
}

/**
 * The office drawn with PixiJS (WebGL / WebGPU): floor, walls, rooms with their names, furniture and
 * avatars. The camera follows you; drag to look around, scroll to zoom, click the floor to walk there.
 */
export default function OfficeCanvas({ world, geometry, players, you, resetKey, onTileClick, label, speaking = NOBODY, reactions = NO_REACTIONS }: OfficeCanvasProps) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene | null>(null)
  const latest = useRef({ players, you, onTileClick, speaking })
  useLayoutEffect(() => {
    latest.current = { players, you, onTileClick, speaking }
  })

  // Create the renderer once.
  useEffect(() => {
    const element = host.current
    if (!element) return
    let cancelled = false
    const app = new Application()
    // PixiJS itself only follows the window; the office can change size on its own.
    const size = new ResizeObserver(() => scene.current?.app === app && app.resize())

    void app
      .init({ resizeTo: element, background: MAP_COLORS.background, antialias: true, autoDensity: true, resolution: window.devicePixelRatio || 1 })
      .then(() => {
        if (cancelled) {
          app.destroy(true, { children: true })
          return
        }
        app.canvas.setAttribute('aria-hidden', 'true')
        element.appendChild(app.canvas)
        size.observe(element)

        const camera = new Container()
        const map = new Container()
        const avatars = new Container()
        avatars.sortableChildren = true
        camera.addChild(map, avatars)
        app.stage.addChild(camera)
        const current: Scene = { app, camera, map, avatars, sprites: new Map(), floating: new Map(), view: { zoom: 1, panX: 0, panY: 0 }, mapCenter: { x: 0, y: 0 } }
        scene.current = current

        bindCamera(current, (x, y) => latest.current.onTileClick(x, y))
        app.ticker.add((ticker) => animate(current, latest.current.you, ticker.deltaMS))
        drawMap(current, world, geometry)
        syncAvatars(current, latest.current.players, latest.current.you, latest.current.speaking)
      })

    return () => {
      cancelled = true
      size.disconnect()
      if (scene.current?.app === app) {
        scene.current = null
        app.destroy(true, { children: true })
      }
    }
    // The map and avatars are drawn by the effects below; this one only owns the renderer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (scene.current) drawMap(scene.current, world, geometry)
  }, [world, geometry])

  useEffect(() => {
    if (scene.current) syncAvatars(scene.current, players, you, speaking)
  }, [players, you, speaking])

  useEffect(() => {
    if (scene.current) syncReactions(scene.current, reactions)
  }, [reactions])

  useEffect(() => {
    if (scene.current) scene.current.view = { zoom: 1, panX: 0, panY: 0 }
  }, [resetKey])

  return <div ref={host} role="img" aria-label={label} className="absolute inset-0 cursor-pointer touch-none" data-testid="office-canvas" />
}

// --- Map --------------------------------------------------------------------------------------------

function drawMap(scene: Scene, world: WorldModel, geometry: Geometry) {
  scene.mapCenter = { x: (world.width * TILE) / 2, y: (world.height * TILE) / 2 }
  scene.map.removeChildren().forEach((child) => child.destroy({ children: true }))
  const floor = new Graphics()
  const walls = new Graphics()

  for (let y = 0; y < world.height; y++) {
    for (let x = 0; x < world.width; x++) {
      if (!geometry.isBlocked(x, y) || isFurniture(world, x, y)) {
        const room = geometry.roomAt(x, y)
        const color = room ? ROOM_FLOORS[room.color] : (x + y) % 2 === 0 ? MAP_COLORS.hall : MAP_COLORS.hallAlt
        floor.rect(x * TILE, y * TILE, TILE, TILE).fill(color)
      } else if (touchesFloor(geometry, x, y)) {
        // A wall: solid top, a darker face toward the floor below (a little depth), crisp edges on the
        // sides that touch the floor only, so long walls read as one block.
        const px = x * TILE
        const py = y * TILE
        walls.rect(px, py, TILE, TILE).fill(MAP_COLORS.wallTop)
        if (isFloor(geometry, x, y + 1)) walls.rect(px, py + TILE * 0.6, TILE, TILE * 0.4).fill(MAP_COLORS.wallFace)
        if (isFloor(geometry, x, y + 1)) walls.rect(px, py + TILE - 2, TILE, 2).fill(MAP_COLORS.wallEdge)
        if (isFloor(geometry, x, y - 1)) walls.rect(px, py, TILE, 2).fill(MAP_COLORS.wallEdge)
        if (isFloor(geometry, x - 1, y)) walls.rect(px, py, 2, TILE).fill(MAP_COLORS.wallEdge)
        if (isFloor(geometry, x + 1, y)) walls.rect(px + TILE - 2, py, 2, TILE).fill(MAP_COLORS.wallEdge)
      }
    }
  }

  // Subtle floor grid.
  const grid = new Graphics()
  for (let x = 0; x <= world.width; x++) grid.moveTo(x * TILE, 0).lineTo(x * TILE, world.height * TILE)
  for (let y = 0; y <= world.height; y++) grid.moveTo(0, y * TILE).lineTo(world.width * TILE, y * TILE)
  grid.stroke({ width: 1, color: 0x6d5fd6, alpha: 0.06 })

  const furniture = new Graphics()
  for (const item of world.furniture) drawFurniture(furniture, item.kind, item.x * TILE, item.y * TILE, item.width * TILE, item.height * TILE)

  const labels = new Container()
  const locks = new Graphics()
  for (const room of world.rooms) {
    const { x, y, width, height } = room.area
    if (!room.can_enter) {
      locks.rect(x * TILE, y * TILE, width * TILE, height * TILE).fill({ color: MAP_COLORS.lockedTint, alpha: 0.28 })
      drawLock(locks, (x + width / 2) * TILE, (y + height / 2) * TILE)
    }
    const text = new Text({ text: room.name, style: { fontFamily: 'Inter, system-ui, sans-serif', fontSize: 12, fontWeight: '600', fill: MAP_COLORS.label } })
    text.position.set(x * TILE + 6, y * TILE + 4)
    labels.addChild(text)
  }

  scene.map.addChild(floor, grid, walls, furniture, locks, labels)
}

/** Walkable floor or furniture standing on it (both are "inside"). */
const isFloor = (geometry: Geometry, x: number, y: number) => !geometry.isBlocked(x, y) || isFurniture(geometry.world, x, y)

const isFurniture = (world: WorldModel, x: number, y: number) =>
  world.furniture.some((item) => x >= item.x && y >= item.y && x < item.x + item.width && y < item.y + item.height)

function touchesFloor(geometry: Geometry, x: number, y: number) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dy) && isFloor(geometry, x + dx, y + dy)) return true
    }
  }
  return false
}

function drawFurniture(g: Graphics, kind: string, x: number, y: number, w: number, h: number) {
  const pad = 4
  switch (kind) {
    case 'desk':
      g.roundRect(x + 2, y + pad, w - 4, h - pad * 2, 4).fill(MAP_COLORS.wood)
      g.roundRect(x + w / 2 - 9, y + pad + 2, 18, 9, 2).fill(MAP_COLORS.screen)
      return
    case 'table':
      g.roundRect(x + pad, y + pad, w - pad * 2, h - pad * 2, 10).fill(MAP_COLORS.wood)
      g.roundRect(x + pad, y + h - pad - 4, w - pad * 2, 4, 2).fill(MAP_COLORS.woodDark)
      return
    case 'sofa':
      g.roundRect(x + 2, y + pad, w - 4, h - pad * 2, 8).fill(MAP_COLORS.sofa)
      g.roundRect(x + 2, y + pad, w - 4, 7, 4).fill(MAP_COLORS.sofaDark)
      return
    case 'plant':
      g.roundRect(x + w / 2 - 7, y + h - 13, 14, 10, 3).fill(MAP_COLORS.pot)
      g.circle(x + w / 2, y + h / 2 - 3, 10).fill(MAP_COLORS.leaf)
      g.circle(x + w / 2 + 4, y + h / 2 - 6, 5).fill(MAP_COLORS.leafDark)
      return
    case 'logo': {
      const cx = x + w / 2
      const cy = y + h / 2
      g.circle(cx, cy, Math.min(w, h) / 2 + 4).fill({ color: MAP_COLORS.logoGlow, alpha: 0.35 })
      g.circle(cx, cy, Math.min(w, h) / 2 - 4).fill(MAP_COLORS.logo)
      const r = Math.min(w, h) / 4
      g.moveTo(cx + r * Math.cos(Math.PI * 0.25), cy + r * Math.sin(Math.PI * 0.25))
        .arc(cx, cy, r, Math.PI * 0.25, Math.PI * 1.75)
        .stroke({ width: 6, color: 0xffffff, cap: 'round' })
      return
    }
  }
}

function drawLock(g: Graphics, cx: number, cy: number) {
  g.circle(cx, cy, 18).fill({ color: 0xffffff, alpha: 0.9 })
  g.roundRect(cx - 8, cy - 2, 16, 12, 3).fill(0xe11d48)
  g.moveTo(cx - 5, cy - 2)
    .arc(cx, cy - 2, 5, Math.PI, 0)
    .stroke({ width: 3, color: 0xe11d48 })
}

// --- Avatars ----------------------------------------------------------------------------------------

function syncAvatars(scene: Scene, players: Player[], you: string | null, speaking: ReadonlySet<string>) {
  const seen = new Set<string>()
  for (const player of players) {
    seen.add(player.id)
    let avatar = scene.sprites.get(player.id)
    if (!avatar) {
      avatar = createAvatar(player, player.id === you)
      scene.sprites.set(player.id, avatar)
      scene.avatars.addChild(avatar.root)
      avatar.root.position.set(center(player.x), center(player.y))
    }
    avatar.x = center(player.x)
    avatar.y = center(player.y)
    avatar.voice.visible = speaking.has(player.id)
    avatar.hand.visible = !!player.hand
    avatar.status.clear().circle(9, -10, 5).fill(player.idle ? STATUS_COLORS.idle : STATUS_COLORS[player.status]).stroke({ width: 2, color: 0xffffff })
  }
  for (const [id, avatar] of scene.sprites) {
    if (!seen.has(id)) {
      avatar.root.destroy({ children: true })
      scene.sprites.delete(id)
    }
  }
}

/** New reactions start over their person's head; `animate` lets them rise. */
function syncReactions(scene: Scene, reactions: Reaction[]) {
  const shown = new Set(reactions.map((reaction) => reaction.key))
  for (const [key, { text }] of scene.floating) {
    if (shown.has(key)) continue
    text.destroy()
    scene.floating.delete(key)
  }
  for (const { key, player, emoji } of reactions) {
    if (scene.floating.has(key)) continue
    const text = emojiText(emoji, 24)
    text.zIndex = Number.MAX_SAFE_INTEGER
    text.visible = false
    scene.avatars.addChild(text)
    scene.floating.set(key, { text, player, age: 0 })
  }
}

function emojiText(emoji: string, fontSize: number) {
  const text = new Text({ text: emoji, style: { fontFamily: '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif', fontSize } })
  text.anchor.set(0.5)
  return text
}

const center = (tile: number) => tile * TILE + TILE / 2

function createAvatar(player: Player, mine: boolean): Avatar {
  const root = new Container()
  const ring = mine ? new Graphics().circle(0, 0, 17).stroke({ width: 3, color: 0x6366f1 }) : null
  const voice = new Graphics().circle(0, 0, 20).stroke({ width: 3, color: 0x4ade80 })
  voice.visible = false
  const body = new Graphics()
  body.ellipse(0, 12, 11, 4).fill({ color: 0x000000, alpha: 0.18 })
  body.circle(0, 0, 13).fill(AVATAR_FILLS[avatarTone(player.name, AVATAR_FILLS.length)]!).stroke({ width: 2, color: 0xffffff })
  const letters = new Text({ text: initials(player.name), style: { fontFamily: 'Inter, system-ui, sans-serif', fontSize: 10, fontWeight: '700', fill: 0xffffff } })
  letters.anchor.set(0.5)

  // First name only: neighbours' labels would overlap (the full name is in the online list).
  const name = new Text({ text: player.name.split(' ')[0] || player.name, style: { fontFamily: 'Inter, system-ui, sans-serif', fontSize: 10, fontWeight: '600', fill: 0xffffff } })
  name.anchor.set(0.5, 0)
  name.position.set(0, 18)
  const pill = new Graphics().roundRect(-name.width / 2 - 5, 16, name.width + 10, 15, 7).fill({ color: 0x111827, alpha: 0.72 })

  const status = new Graphics()
  const hand = emojiText('✋', 18)
  hand.position.set(-13, -15)
  hand.visible = false
  root.addChild(voice, ...(ring ? [ring] : []), body, letters, pill, name, status, hand)
  return { root, status, ring, voice, hand, x: 0, y: 0 }
}

// --- Camera & animation -----------------------------------------------------------------------------

function animate(scene: Scene, you: string | null, deltaMs: number) {
  const step = (TILE * deltaMs) / GLIDE_MS
  for (const avatar of scene.sprites.values()) {
    const { root } = avatar
    const dx = avatar.x - root.x
    const dy = avatar.y - root.y
    const distance = Math.hypot(dx, dy)
    // Far jumps (map change, reconnect) snap; normal steps glide.
    if (distance > TILE * 3 || distance <= step) root.position.set(avatar.x, avatar.y)
    else root.position.set(root.x + (dx / distance) * step, root.y + (dy / distance) * step)
    root.zIndex = root.y
    if (avatar.ring) avatar.ring.alpha = 0.55 + 0.45 * Math.sin(performance.now() / 300)
    if (avatar.voice.visible) avatar.voice.scale.set(1 + 0.08 * Math.sin(performance.now() / 120))
  }

  for (const floating of scene.floating.values()) {
    const avatar = scene.sprites.get(floating.player)
    floating.text.visible = !!avatar
    if (!avatar) continue
    floating.age += deltaMs
    const progress = Math.min(1, floating.age / REACTION_MS)
    floating.text.position.set(avatar.root.x + 5 * Math.sin(progress * 9), avatar.root.y - 28 - 34 * progress)
    floating.text.alpha = progress < 0.75 ? 1 : (1 - progress) * 4
  }

  const me = you ? scene.sprites.get(you) : undefined
  const { zoom } = scene.view
  const focusX = me ? me.root.x : scene.mapCenter.x
  const focusY = me ? me.root.y : scene.mapCenter.y
  // The middle of the screen stays over the map, so it can't be dragged out of sight (easy to do on a phone).
  const panX = clamp(scene.view.panX, (focusX - scene.mapCenter.x * 2) * zoom, focusX * zoom)
  const panY = clamp(scene.view.panY, (focusY - scene.mapCenter.y * 2) * zoom, focusY * zoom)
  scene.view = { zoom, panX, panY }
  scene.camera.scale.set(zoom)
  scene.camera.position.set(scene.app.screen.width / 2 - focusX * zoom + panX, scene.app.screen.height / 2 - focusY * zoom + panY)
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function bindCamera(scene: Scene, onTileClick: (x: number, y: number) => void) {
  const { app } = scene
  app.stage.eventMode = 'static'
  app.stage.hitArea = app.screen
  let drag: { x: number; y: number; panX: number; panY: number; moved: boolean } | null = null

  app.stage.on('pointerdown', (event: FederatedPointerEvent) => {
    drag = { x: event.global.x, y: event.global.y, panX: scene.view.panX, panY: scene.view.panY, moved: false }
  })
  app.stage.on('pointermove', (event: FederatedPointerEvent) => {
    if (!drag) return
    const dx = event.global.x - drag.x
    const dy = event.global.y - drag.y
    if (Math.hypot(dx, dy) > 4) drag.moved = true
    if (drag.moved) scene.view = { ...scene.view, panX: drag.panX + dx, panY: drag.panY + dy }
  })
  const end = (event: FederatedPointerEvent) => {
    if (drag && !drag.moved) {
      const local = scene.camera.toLocal(event.global)
      onTileClick(Math.floor(local.x / TILE), Math.floor(local.y / TILE))
    }
    drag = null
  }
  app.stage.on('pointerup', end)
  app.stage.on('pointerupoutside', () => {
    drag = null
  })

  app.canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault()
      // Proportional to the scroll distance: smooth on touchpads, ~15% per mouse-wheel notch.
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scene.view.zoom * Math.exp(-event.deltaY * 0.0015)))
      scene.view = { ...scene.view, zoom }
    },
    { passive: false },
  )
}
