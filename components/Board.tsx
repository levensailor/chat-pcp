"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react"
import { pulse } from "@/lib/haptic"
import {
  clampPhi,
  clampScale,
  entityCenter,
  length,
  rimToward,
  samePair,
  scaleRadius,
  sub,
  type Vec3,
} from "@/lib/sphere"
import { deleteBlob, getBlob, loadBoard, putBlob, saveBoard } from "@/lib/store"
import type { Edge, Entity } from "@/lib/types"

export type Placement = {
  theta: number
  phi: number
  x: number
  y: number
}

export type LinkDraft = {
  fromId: string
  snappedId: string | null
  end: Vec3
}

export type Ghost = {
  start: Vec3
  end: Vec3
  born: number
}

type BoardContextValue = {
  ready: boolean
  entities: Entity[]
  edges: Edge[]
  media: Record<string, string>
  selectedId: string | null
  hoveredId: string | null
  hotRimId: string | null
  grabbing: boolean
  placement: Placement | null
  link: LinkDraft | null
  ghost: Ghost | null
  hoveredRef: MutableRefObject<string | null>
  selectedRef: MutableRefObject<string | null>
  entitiesRef: MutableRefObject<Entity[]>
  select: (id: string) => void
  setHover: (id: string | null, rimId: string | null) => void
  setGrabbing: (grabbing: boolean) => void
  clickEmpty: (theta: number, phi: number, x: number, y: number) => void
  closePlacement: () => void
  moveTo: (id: string, theta: number, phi: number) => void
  resize: (id: string, delta: number) => void
  beginLink: (fromId: string, end: Vec3) => void
  updateLink: (snappedId: string | null, end: Vec3) => void
  endLink: () => void
  clearGhost: () => void
  removeSelected: () => void
  addEntity: (entity: Entity, blob?: Blob) => Promise<void>
}

const BoardContext = createContext<BoardContextValue | null>(null)

export function useBoard(): BoardContextValue {
  const value = useContext(BoardContext)
  if (!value) throw new Error("useBoard must be used inside BoardProvider")
  return value
}

export function BoardProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [entities, setEntities] = useState<Entity[]>([])
  const [edges, setEdges] = useState<Edge[]>([])
  const [media, setMedia] = useState<Record<string, string>>({})
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [hotRimId, setHotRimId] = useState<string | null>(null)
  const [grabbing, setGrabbingState] = useState(false)
  const [placement, setPlacement] = useState<Placement | null>(null)
  const [link, setLink] = useState<LinkDraft | null>(null)
  const [ghost, setGhost] = useState<Ghost | null>(null)

  const hoveredRef = useRef<string | null>(null)
  const selectedRef = useRef<string | null>(null)
  const entitiesRef = useRef(entities)
  const edgesRef = useRef(edges)
  const linkRef = useRef<LinkDraft | null>(null)
  const placementRef = useRef<Placement | null>(null)
  const mediaRef = useRef(media)

  entitiesRef.current = entities
  edgesRef.current = edges
  placementRef.current = placement
  selectedRef.current = selectedId
  mediaRef.current = media

  useEffect(() => {
    let cancel = false
    const created: string[] = []
    void (async () => {
      const board = await loadBoard()
      const urls: Record<string, string> = {}
      for (const entity of board.entities) {
        if (!entity.blobId) continue
        const blob = await getBlob(entity.blobId)
        if (!blob) continue
        const url = URL.createObjectURL(blob)
        urls[entity.blobId] = url
        created.push(url)
      }
      if (cancel) {
        created.forEach((url) => URL.revokeObjectURL(url))
        return
      }
      setMedia(urls)
      setEntities(board.entities)
      setEdges(board.edges)
      setReady(true)
    })()
    return () => {
      cancel = true
    }
  }, [])

  useEffect(() => {
    const urls = mediaRef
    return () => {
      Object.values(urls.current).forEach((url) => URL.revokeObjectURL(url))
    }
  }, [])

  useEffect(() => {
    if (!ready) return
    const handle = window.setTimeout(() => {
      void saveBoard({ entities, edges })
    }, 220)
    return () => window.clearTimeout(handle)
  }, [ready, entities, edges])

  const select = useCallback((id: string) => {
    setSelectedId(id)
  }, [])

  const setHover = useCallback((id: string | null, rimId: string | null) => {
    if (hoveredRef.current !== id) {
      hoveredRef.current = id
      setHoveredId(id)
    }
    setHotRimId((prev) => (prev === rimId ? prev : rimId))
  }, [])

  const setGrabbing = useCallback((next: boolean) => {
    setGrabbingState((prev) => (prev === next ? prev : next))
  }, [])

  const closePlacement = useCallback(() => {
    setPlacement(null)
  }, [])

  const clickEmpty = useCallback((theta: number, phi: number, x: number, y: number) => {
    if (placementRef.current) {
      setPlacement(null)
      return
    }
    setSelectedId(null)
    setPlacement({ theta, phi: clampPhi(phi), x, y })
  }, [])

  const moveTo = useCallback((id: string, theta: number, phi: number) => {
    const nextPhi = clampPhi(phi)
    setEntities((list) =>
      list.map((entity) => (entity.id === id ? { ...entity, theta, phi: nextPhi } : entity)),
    )
  }, [])

  const resize = useCallback((id: string, delta: number) => {
    setEntities((list) =>
      list.map((entity) =>
        entity.id === id ? { ...entity, scale: clampScale(entity.scale + delta) } : entity,
      ),
    )
  }, [])

  const beginLink = useCallback((fromId: string, end: Vec3) => {
    const draft: LinkDraft = { fromId, snappedId: null, end }
    linkRef.current = draft
    setLink(draft)
    setPlacement(null)
  }, [])

  const updateLink = useCallback((snappedId: string | null, end: Vec3) => {
    const prev = linkRef.current
    if (!prev) return
    if (snappedId && snappedId !== prev.snappedId) pulse()
    const next = { ...prev, snappedId, end }
    linkRef.current = next
    setLink(next)
  }, [])

  const endLink = useCallback(() => {
    const draft = linkRef.current
    linkRef.current = null
    setLink(null)
    if (!draft) return
    const from = entitiesRef.current.find((entity) => entity.id === draft.fromId)
    if (!from) return
    const fromCenter = entityCenter(from.theta, from.phi)
    const snappedId = draft.snappedId
    const target = snappedId
      ? entitiesRef.current.find((entity) => entity.id === snappedId)
      : undefined
    const end = target
      ? rimToward(entityCenter(target.theta, target.phi), fromCenter, scaleRadius(target.scale))
      : draft.end
    const start = rimToward(fromCenter, end, scaleRadius(from.scale))
    const duplicate =
      !!snappedId &&
      edgesRef.current.some((edge) => samePair(edge.a, edge.b, draft.fromId, snappedId))
    if (snappedId && snappedId !== draft.fromId && target && !duplicate) {
      const id = crypto.randomUUID()
      setEdges((list) => [...list, { id, a: draft.fromId, b: snappedId }])
      return
    }
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduce || length(sub(start, end)) < 0.03) return
    setGhost({ start, end, born: performance.now() })
  }, [])

  const clearGhost = useCallback(() => {
    setGhost(null)
  }, [])

  const removeSelected = useCallback(() => {
    const id = selectedRef.current
    if (!id) return
    const entity = entitiesRef.current.find((item) => item.id === id)
    setEntities((list) => list.filter((item) => item.id !== id))
    setEdges((list) => list.filter((edge) => edge.a !== id && edge.b !== id))
    setSelectedId(null)
    if (!entity?.blobId) return
    const blobId = entity.blobId
    const stillUsed = entitiesRef.current.some((item) => item.id !== id && item.blobId === blobId)
    if (stillUsed) return
    void deleteBlob(blobId)
    setMedia((current) => {
      const url = current[blobId]
      if (url) URL.revokeObjectURL(url)
      const next = { ...current }
      delete next[blobId]
      return next
    })
  }, [])

  const addEntity = useCallback(async (entity: Entity, blob?: Blob) => {
    if (blob && entity.blobId) {
      try {
        await putBlob(entity.blobId, blob)
      } catch {
        /* the idea still appears for this session */
      }
      const url = URL.createObjectURL(blob)
      setMedia((current) => ({ ...current, [entity.blobId!]: url }))
    }
    setEntities((list) => [...list, entity])
    setSelectedId(entity.id)
    setPlacement(null)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPlacement(null)
        return
      }
      if (event.key !== "Backspace" && event.key !== "Delete") return
      const target = event.target as HTMLElement | null
      if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable) {
        return
      }
      event.preventDefault()
      removeSelected()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [removeSelected])

  const value = useMemo<BoardContextValue>(
    () => ({
      ready,
      entities,
      edges,
      media,
      selectedId,
      hoveredId,
      hotRimId,
      grabbing,
      placement,
      link,
      ghost,
      hoveredRef,
      selectedRef,
      entitiesRef,
      select,
      setHover,
      setGrabbing,
      clickEmpty,
      closePlacement,
      moveTo,
      resize,
      beginLink,
      updateLink,
      endLink,
      clearGhost,
      removeSelected,
      addEntity,
    }),
    [
      ready,
      entities,
      edges,
      media,
      selectedId,
      hoveredId,
      hotRimId,
      grabbing,
      placement,
      link,
      ghost,
      select,
      setHover,
      setGrabbing,
      clickEmpty,
      closePlacement,
      moveTo,
      resize,
      beginLink,
      updateLink,
      endLink,
      clearGhost,
      removeSelected,
      addEntity,
    ],
  )

  return <BoardContext.Provider value={value}>{children}</BoardContext.Provider>
}
