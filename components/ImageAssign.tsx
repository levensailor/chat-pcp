"use client"

import { useEffect, useRef, useState } from "react"
import { useBoard } from "@/components/Board"
import { IMAGE_ASSIGN, IMAGE_FILE_LABEL, IMAGE_REJECT } from "@/lib/copy"
import { KIND_META } from "@/lib/kinds"

const MENU_MARGIN = 160

function clampMenu(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

async function fileIsImage(file: File): Promise<boolean> {
  if (typeof createImageBitmap !== "function") return file.type.startsWith("image/")
  try {
    const bitmap = await createImageBitmap(file)
    bitmap.close()
    return true
  } catch {
    return false
  }
}

export function ImageAssign() {
  const { assign, entities, closeAssign, assignImage } = useBoard()
  const [note, setNote] = useState<string | null>(null)
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 760px)").matches)
  const openedAt = useRef(0)
  const seen = useRef<string | null>(null)
  const entity = assign ? entities.find((item) => item.id === assign.id) : undefined

  useEffect(() => {
    const media = window.matchMedia("(min-width: 760px)")
    const apply = () => setWide(media.matches)
    apply()
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [])

  useEffect(() => {
    setNote(null)
  }, [assign])

  if (assign && seen.current !== assign.id) {
    seen.current = assign.id
    openedAt.current = performance.now()
  }
  if (!assign) seen.current = null
  if (!assign || !entity) return null

  const here = assign
  const x = clampMenu(here.x, MENU_MARGIN, window.innerWidth - MENU_MARGIN)
  const y = clampMenu(here.y, MENU_MARGIN, window.innerHeight - MENU_MARGIN)

  async function onFile(file: File | undefined) {
    if (!file || !assign) return
    const image = await fileIsImage(file)
    if (!image) {
      setNote(IMAGE_REJECT)
      return
    }
    await assignImage(assign.id, file)
  }

  return (
    <>
      <div
        className="scrim"
        onClick={() => {
          if (performance.now() - openedAt.current < 280) return
          closeAssign()
        }}
      />
      <div className={wide ? "menu-origin" : "menu-origin stack"} style={wide ? { left: x, top: y } : undefined}>
        <div className="card">
          <p className="card-kind">{KIND_META[entity.kind].label}</p>
          <p className="assign-title">{entity.title}</p>
          <p className="quiet">{note ?? IMAGE_ASSIGN}</p>
          <label className="file">
            {IMAGE_FILE_LABEL}
            <input
              type="file"
              accept="image/*"
              onChange={(event) => void onFile(event.target.files?.[0])}
            />
          </label>
        </div>
      </div>
    </>
  )
}
