"use client"

import { Component, type ReactNode } from "react"
import { BoardProvider, useBoard } from "@/components/Board"
import { CreateMenu } from "@/components/CreateMenu"
import { ImageAssign } from "@/components/ImageAssign"
import { Globe } from "@/components/Globe"
import { APP_NAME, HINT, WEBGL_MESSAGE } from "@/lib/copy"

type BoundaryState = { failed: boolean }

class GlobeError extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { failed: false }

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true }
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="stage">
          <p className="wordmark">{APP_NAME}</p>
          <p className="hint">{WEBGL_MESSAGE}</p>
        </main>
      )
    }
    return this.props.children
  }
}

function Frame() {
  const { grabbing, ready, entities, placement } = useBoard()
  const showHint = ready && entities.length === 0 && !placement
  return (
    <main className={grabbing ? "stage grabbing" : "stage"}>
      <p className="wordmark">{APP_NAME}</p>
      <Globe />
      <div className="vignette" />
      {showHint ? <p className="hint">{HINT}</p> : null}
      <CreateMenu />
      <ImageAssign />
    </main>
  )
}

export default function Stage() {
  return (
    <GlobeError>
      <BoardProvider>
        <Frame />
      </BoardProvider>
    </GlobeError>
  )
}
