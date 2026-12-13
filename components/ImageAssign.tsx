"use client"

import { useEffect, useRef, useState } from "react"
import { useBoard } from "@/components/Board"
import { imageForBubble } from "@/lib/bubbleImage"
import { IMAGE_ASSIGN, IMAGE_REJECT } from "@/lib/copy"
import { KIND_META } from "@/lib/kinds"

const MENU_MARGIN = 160

function clampMenu(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function ImageAssign() {
  const { assign, entities, closeAssign, assignImage, registerFileInput } = useBoard()
  const [note, setNote] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const targetId = useRef<string | null>(null)
  const entity = assign ? entities.find((item) => item.id === assign.id) : undefined
  if (assign) targetId.current = assign.id

  useEffect(() => {
    const input = inputRef.current
    registerFileInput(input)
    const onCancel = () => closeAssign()
    input?.addEventListener("cancel", onCancel)
    return () => {
      input?.removeEventListener("cancel", onCancel)
      registerFileInput(null)
    }
  }, [registerFileInput, closeAssign])

  useEffect(() => {
    setNote(null)
  }, [assign])

  async function onFile(file: File | undefined) {
    const id = targetId.current
    if (!id) return
    if (!file) {
      closeAssign()
      return
    }
    const fitted = await imageForBubble(file)
    if (!fitted) {
      setNote(IMAGE_REJECT)
      return
    }
    await assignImage(id, fitted)
  }

  const x = assign ? clampMenu(assign.x, MENU_MARGIN, window.innerWidth - MENU_MARGIN) : 0
  const y = assign ? clampMenu(assign.y, MENU_MARGIN, window.innerHeight - MENU_MARGIN) : 0

  return (
    <>
      <input
        ref={inputRef}
        className="file-prompt"
        type="file"
        accept="image/*"
        aria-label={IMAGE_ASSIGN}
        onChange={(event) => void onFile(event.target.files?.[0])}
      />
      {note && assign && entity ? (
        <>
          <div className="scrim" onClick={closeAssign} />
          <div className="menu-origin" style={{ left: x, top: y }}>
            <div className="card">
              <p className="card-kind">{KIND_META[entity.kind].label}</p>
              <p className="assign-title">{entity.title}</p>
              <p className="quiet">{note}</p>
            </div>
          </div>
        </>
      ) : null}
    </>
  )
}
