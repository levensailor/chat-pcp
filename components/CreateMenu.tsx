"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { useBoard, type Placement } from "@/components/Board"
import { hostOf, isVideoUrl, parseHttpUrl, readClipboard } from "@/lib/clipboard"
import {
  AUDIO_FILE_LABEL,
  CLIP_FALLBACK,
  CLIP_FILE_LABEL,
  CLIP_READING,
  IMAGE_TITLE,
  PLACE_LABEL,
  VIDEO_TITLE,
} from "@/lib/copy"
import { EMOTION_COLORS, KIND_META } from "@/lib/kinds"
import { RING_RADIUS } from "@/lib/sphere"
import { ENTITY_KINDS, type Entity, type EntityKind } from "@/lib/types"

const MENU_MARGIN = 230

function clampMenu(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function CreateMenu() {
  const { placement, closePlacement, addEntity } = useBoard()
  const [kind, setKind] = useState<EntityKind | null>(null)
  const [clipNote, setClipNote] = useState<string | null>(null)
  const [text, setText] = useState("")
  const [color, setColor] = useState(EMOTION_COLORS[0])
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 760px)").matches)
  const inputRef = useRef<HTMLInputElement>(null)
  const openedAt = useRef(0)
  const seen = useRef<Placement | null>(null)
  const generation = useRef(0)

  useEffect(() => {
    const media = window.matchMedia("(min-width: 760px)")
    const apply = () => setWide(media.matches)
    apply()
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [])

  useEffect(() => {
    generation.current += 1
    setKind(null)
    setClipNote(null)
    setText("")
    setColor(EMOTION_COLORS[0])
  }, [placement])

  useEffect(() => {
    if (kind && clipNote !== CLIP_READING) inputRef.current?.focus()
  }, [kind, clipNote])

  if (placement && placement !== seen.current) {
    seen.current = placement
    openedAt.current = performance.now()
  }
  if (!placement) seen.current = null
  if (!placement) return null

  const here = placement

  function anchor(): Pick<Entity, "id" | "theta" | "phi" | "scale"> {
    return {
      id: crypto.randomUUID(),
      theta: here.theta,
      phi: here.phi,
      scale: 1,
    }
  }

  async function choose(next: EntityKind) {
    const generationAtStart = generation.current
    const theta = here.theta
    const phi = here.phi
    setKind(next)
    if (next !== "clip") return
    setClipNote(CLIP_READING)
    const result = await readClipboard()
    if (generationAtStart !== generation.current) return
    if (result.status === "image" || result.status === "video") {
      await addEntity(
        {
          id: crypto.randomUUID(),
          kind: "clip",
          theta,
          phi,
          scale: 1,
          title: result.status === "image" ? IMAGE_TITLE : VIDEO_TITLE,
          clipType: result.status === "image" ? "image" : "video",
          blobId: crypto.randomUUID(),
        },
        result.blob,
      )
      return
    }
    if (result.status === "url") {
      await addEntity({
        id: crypto.randomUUID(),
        kind: "clip",
        theta,
        phi,
        scale: 1,
        title: hostOf(result.url),
        body: result.url,
        clipType: result.clipType,
      })
      return
    }
    setClipNote(CLIP_FALLBACK)
  }

  function submitText(event: FormEvent) {
    event.preventDefault()
    if (!kind) return
    const title = text.trim()
    if (!title) return
    if (kind === "clip") {
      const url = parseHttpUrl(title)
      if (!url) return
      void addEntity({
        ...anchor(),
        kind: "clip",
        title: hostOf(url),
        body: url,
        clipType: isVideoUrl(url) ? "video" : "link",
      })
      return
    }
    void addEntity({
      ...anchor(),
      kind,
      title,
      color: kind === "emotion" ? color : undefined,
    })
  }

  function onFile(file: File | undefined) {
    if (!file || !kind) return
    if (kind === "audio" || file.type.startsWith("audio/")) {
      void addEntity(
        {
          ...anchor(),
          kind: "audio",
          title: text.trim() || file.name,
          blobId: crypto.randomUUID(),
        },
        file,
      )
      return
    }
    const clipType = file.type.startsWith("video/") ? "video" : "image"
    void addEntity(
      {
        ...anchor(),
        kind: "clip",
        title: file.name,
        clipType,
        blobId: crypto.randomUUID(),
      },
      file,
    )
  }

  const reading = kind === "clip" && clipNote === CLIP_READING
  const canPlace = kind === "clip" ? !!parseHttpUrl(text) : !!text.trim()
  const x = clampMenu(here.x, MENU_MARGIN, window.innerWidth - MENU_MARGIN)
  const y = clampMenu(here.y, MENU_MARGIN, window.innerHeight - MENU_MARGIN)

  return (
    <>
      <div
        className="scrim"
        onClick={() => {
          if (performance.now() - openedAt.current < 280) return
          closePlacement()
        }}
      />
      <div className={wide ? "menu-origin" : "menu-origin stack"} style={wide ? { left: x, top: y } : undefined}>
        {!kind ? (
          <div className="ring">
            {ENTITY_KINDS.map((item, index) => {
              const angle = (index / ENTITY_KINDS.length) * Math.PI * 2 - Math.PI / 2
              const px = Math.cos(angle) * RING_RADIUS
              const py = Math.sin(angle) * RING_RADIUS
              return (
                <button
                  key={item}
                  type="button"
                  className="seed"
                  style={{
                    ...(wide
                      ? { transform: `translate(-50%, -50%) translate(${px}px, ${py}px)` }
                      : undefined),
                    ["--seed" as string]: KIND_META[item].color,
                  }}
                  onClick={() => void choose(item)}
                >
                  <i style={{ background: KIND_META[item].color }} />
                  {KIND_META[item].label}
                </button>
              )
            })}
          </div>
        ) : null}
        {reading ? (
          <div className="card">
            <p className="card-kind">{KIND_META.clip.label}</p>
            <p className="quiet">{CLIP_READING}</p>
          </div>
        ) : null}
        {kind && !reading ? (
          <form className="card" onSubmit={submitText}>
            <p className="card-kind">{KIND_META[kind].label}</p>
            {kind === "clip" ? <p className="quiet">{CLIP_FALLBACK}</p> : null}
            <input
              ref={inputRef}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={KIND_META[kind].prompt}
              autoComplete="off"
              aria-label={KIND_META[kind].prompt}
            />
            {kind === "emotion" ? (
              <div className="swatches">
                {EMOTION_COLORS.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    className={swatch === color ? "swatch on" : "swatch"}
                    style={{ background: swatch }}
                    aria-label={swatch}
                    onClick={() => setColor(swatch)}
                  />
                ))}
              </div>
            ) : null}
            {kind === "audio" || kind === "clip" ? (
              <label className="file">
                {kind === "audio" ? AUDIO_FILE_LABEL : CLIP_FILE_LABEL}
                <input
                  type="file"
                  accept={kind === "audio" ? "audio/*" : "image/*,video/*"}
                  onChange={(event) => onFile(event.target.files?.[0])}
                />
              </label>
            ) : null}
            <button className="place" type="submit" disabled={!canPlace}>
              {PLACE_LABEL}
            </button>
          </form>
        ) : null}
      </div>
    </>
  )
}
