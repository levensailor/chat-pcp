"use client"

import { useEffect, useRef, useState } from "react"
import { Billboard } from "@react-three/drei"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { useBoard } from "@/components/Board"
import { KIND_META } from "@/lib/kinds"
import { DISC_RADIUS, entityCenter, facing } from "@/lib/sphere"
import type { Entity } from "@/lib/types"

function ImageFill({ url, fallback }: { url: string; fallback: string }) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null)

  useEffect(() => {
    let alive = true
    let current: THREE.Texture | null = null
    const image = new Image()
    image.onload = () => {
      if (!alive) return
      const next = new THREE.Texture(image)
      next.colorSpace = THREE.SRGBColorSpace
      next.needsUpdate = true
      current = next
      setTexture(next)
    }
    image.onerror = () => {
      if (alive) setTexture(null)
    }
    image.src = url
    return () => {
      alive = false
      current?.dispose()
      setTexture(null)
    }
  }, [url])

  if (!texture) return <meshBasicMaterial color={fallback} depthTest={false} />
  return (
    <meshBasicMaterial
      key={texture.uuid}
      map={texture}
      color="#ffffff"
      toneMapped={false}
      depthTest={false}
    />
  )
}

export function EntityNode({ entity }: { entity: Entity }) {
  const { media, selectedId, hotRimId, link } = useBoard()
  const group = useRef<THREE.Group>(null)
  const center = entityCenter(entity.theta, entity.phi)
  const color = entity.kind === "emotion" && entity.color ? entity.color : KIND_META[entity.kind].color
  const url = entity.blobId ? media[entity.blobId] : undefined
  const picture = (entity.imageId && media[entity.imageId]) || (entity.clipType === "image" ? url : undefined)
  const selected = selectedId === entity.id
  const hot = hotRimId === entity.id || link?.snappedId === entity.id || link?.fromId === entity.id
  useFrame(({ camera }) => {
    const next = facing(center, [camera.position.x, camera.position.y, camera.position.z])
    if (group.current) group.current.visible = next
  })

  return (
    <group ref={group} position={center}>
      <Billboard>
        <group scale={entity.scale}>
          <mesh userData={{ pick: "body", id: entity.id }} renderOrder={2}>
            <circleGeometry args={[DISC_RADIUS, 56]} />
            {picture ? (
              <ImageFill url={picture} fallback={color} />
            ) : (
              <meshBasicMaterial color={color} toneMapped={false} depthTest={false} />
            )}
          </mesh>
          <mesh raycast={() => null} position={[0, 0, 0.01]} renderOrder={3}>
            <ringGeometry args={[DISC_RADIUS, DISC_RADIUS + 0.02, 64]} />
            <meshBasicMaterial
              color={hot || selected ? "#f7f9fc" : "#d5dce8"}
              transparent
              opacity={hot ? 1 : selected ? 0.72 : 0.28}
              depthWrite={false}
              depthTest={false}
              toneMapped={false}
            />
          </mesh>
          <mesh userData={{ pick: "rim", id: entity.id }} position={[0, 0, 0.02]} renderOrder={3}>
            <ringGeometry args={[DISC_RADIUS * 0.72, DISC_RADIUS + 0.11, 64]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} depthTest={false} />
          </mesh>
        </group>
      </Billboard>
    </group>
  )
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    if (char === "&") return "&amp;"
    if (char === "<") return "&lt;"
    if (char === ">") return "&gt;"
    if (char === '"') return "&quot;"
    return "&#39;"
  })
}

export function Labels() {
  const { entities, media, selectedId } = useBoard()
  const { camera, gl, size } = useThree()
  const host = useRef<HTMLDivElement | null>(null)
  const scratch = useRef(new THREE.Vector3())

  useEffect(() => {
    const el = document.createElement("div")
    el.className = "labels"
    gl.domElement.parentElement?.appendChild(el)
    host.current = el
    return () => el.remove()
  }, [gl])

  useFrame(() => {
    const el = host.current
    if (!el) return
    const perspective = camera as THREE.PerspectiveCamera
    const fov = ((perspective.fov ?? 42) * Math.PI) / 360
    while (el.childElementCount < entities.length) {
      const node = document.createElement("div")
      node.className = "node-copy"
      el.appendChild(node)
    }
    while (el.childElementCount > entities.length) el.lastElementChild?.remove()

    entities.forEach((entity, index) => {
      const node = el.children[index] as HTMLDivElement
      const center = entityCenter(entity.theta, entity.phi)
      const visible = facing(center, [camera.position.x, camera.position.y, camera.position.z])
      scratch.current.set(center[0], center[1], center[2]).project(perspective)
      const x = (scratch.current.x * 0.5 + 0.5) * size.width
      const y = (-scratch.current.y * 0.5 + 0.5) * size.height
      const distance = Math.hypot(
        camera.position.x - center[0],
        camera.position.y - center[1],
        camera.position.z - center[2],
      )
      const radiusPx = (DISC_RADIUS * entity.scale * size.height) / (2 * Math.max(distance, 0.001) * Math.tan(fov))
      node.style.transform = `translate(-50%, 0) translate(${x}px, ${y + radiusPx + 8}px)`
      node.style.visibility = visible && scratch.current.z < 1 ? "visible" : "hidden"
      const kind = KIND_META[entity.kind].label
      const title = entity.title
      const mediaUrl = (entity.blobId && media[entity.blobId]) || ""
      const mediaKind =
        selectedId === entity.id && mediaUrl && entity.kind === "audio"
          ? "audio"
          : selectedId === entity.id && mediaUrl && entity.clipType === "video"
            ? "video"
            : ""
      if (node.dataset.kind !== kind || node.dataset.title !== title || node.dataset.media !== mediaKind) {
        node.dataset.kind = kind
        node.dataset.title = title
        node.dataset.media = mediaKind
        node.title = entity.body ?? entity.title
        node.innerHTML = `<span class="node-kind">${escapeHtml(kind)}</span><span class="node-title">${escapeHtml(title)}</span>`
        if (mediaKind === "audio") {
          const audio = document.createElement("audio")
          audio.className = "node-media"
          audio.controls = true
          audio.preload = "metadata"
          audio.src = mediaUrl
          node.appendChild(audio)
        } else if (mediaKind === "video") {
          const video = document.createElement("video")
          video.className = "node-media video"
          video.controls = true
          video.preload = "metadata"
          video.playsInline = true
          video.src = mediaUrl
          node.appendChild(video)
        }
      }
    })
  })

  return null
}

export function Entities() {
  const { entities } = useBoard()
  return (
    <>
      {entities.map((entity) => (
        <EntityNode key={entity.id} entity={entity} />
      ))}
    </>
  )
}
