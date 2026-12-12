"use client"

import { useEffect, useRef, useState } from "react"
import { Billboard, Html } from "@react-three/drei"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { useBoard } from "@/components/Board"
import { KIND_META } from "@/lib/kinds"
import { DISC_RADIUS, entityCenter, facing } from "@/lib/sphere"
import type { Entity } from "@/lib/types"

function ImageFill({ url, fallback }: { url: string; fallback: string }) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null)

  useEffect(() => {
    let alive = true
    const loader = new THREE.TextureLoader()
    loader.load(
      url,
      (next) => {
        if (!alive) {
          next.dispose()
          return
        }
        next.colorSpace = THREE.SRGBColorSpace
        setTexture(next)
      },
      undefined,
      () => {
        if (alive) setTexture(null)
      },
    )
    return () => {
      alive = false
    }
  }, [url])

  useEffect(() => () => texture?.dispose(), [texture])

  if (!texture) return <meshBasicMaterial color={fallback} depthTest={false} />
  return <meshBasicMaterial map={texture} toneMapped={false} depthTest={false} />
}

export function EntityNode({ entity }: { entity: Entity }) {
  const { media, selectedId, hotRimId, link } = useBoard()
  const group = useRef<THREE.Group>(null)
  const shownRef = useRef(true)
  const [shown, setShown] = useState(true)
  const center = entityCenter(entity.theta, entity.phi)
  const color = entity.kind === "emotion" && entity.color ? entity.color : KIND_META[entity.kind].color
  const url = entity.blobId ? media[entity.blobId] : undefined
  const selected = selectedId === entity.id
  const hot = hotRimId === entity.id || link?.snappedId === entity.id || link?.fromId === entity.id
  const labelY = -(DISC_RADIUS * entity.scale + 0.34)

  useFrame(({ camera }) => {
    const next = facing(center, [camera.position.x, camera.position.y, camera.position.z])
    if (group.current) group.current.visible = next
    if (next !== shownRef.current) {
      shownRef.current = next
      setShown(next)
    }
  })

  return (
    <group ref={group} position={center}>
      <Billboard>
        <group scale={entity.scale}>
          <mesh userData={{ pick: "body", id: entity.id }} renderOrder={2}>
            <circleGeometry args={[DISC_RADIUS, 56]} />
            {url && entity.clipType === "image" ? (
              <ImageFill url={url} fallback={color} />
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
        {shown ? (
          <Html
            center
            position={[0, labelY, 0]}
            zIndexRange={[4, 0]}
            style={{ pointerEvents: "none" }}
          >
            <div className="node-copy" title={entity.body ?? entity.title}>
              <span className="node-kind">{KIND_META[entity.kind].label}</span>
              <span className="node-title">{entity.title}</span>
            </div>
          </Html>
        ) : null}
        {shown && selected && url && entity.kind === "audio" ? (
          <Html
            center
            position={[0, labelY - 0.34, 0]}
            zIndexRange={[4, 0]}
            style={{ pointerEvents: "auto" }}
          >
            <audio className="node-media" src={url} controls preload="metadata" />
          </Html>
        ) : null}
        {shown && selected && url && entity.clipType === "video" ? (
          <Html
            center
            position={[0, labelY - 0.55, 0]}
            zIndexRange={[4, 0]}
            style={{ pointerEvents: "auto" }}
          >
            <video className="node-media video" src={url} controls playsInline preload="metadata" />
          </Html>
        ) : null}
      </Billboard>
    </group>
  )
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
