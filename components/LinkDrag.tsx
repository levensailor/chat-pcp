"use client"

import { useEffect, useMemo, useRef, type Ref } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { useBoard } from "@/components/Board"
import { LINE_COLOR, LINE_HOT } from "@/lib/kinds"
import {
  entityCenter,
  liftMid,
  rimToward,
  scaleRadius,
  type Vec3,
} from "@/lib/sphere"
import type { Entity } from "@/lib/types"

function Tube({
  start,
  end,
  radius,
  color,
  opacity,
  materialRef,
}: {
  start: Vec3
  end: Vec3
  radius: number
  color: string
  opacity: number
  materialRef?: Ref<THREE.MeshBasicMaterial>
}) {
  const [sx, sy, sz] = start
  const [ex, ey, ez] = end
  const geometry = useMemo(() => {
    const a = new THREE.Vector3(sx, sy, sz)
    const b = new THREE.Vector3(ex, ey, ez)
    if (a.distanceTo(b) < 0.025) return null
    const mid = new THREE.Vector3(...liftMid([sx, sy, sz], [ex, ey, ez]))
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b)
    return new THREE.TubeGeometry(curve, 24, radius, 5, false)
  }, [sx, sy, sz, ex, ey, ez, radius])

  useEffect(() => () => geometry?.dispose(), [geometry])
  if (!geometry) return null

  return (
    <mesh geometry={geometry} renderOrder={1}>
      <meshBasicMaterial
        ref={materialRef}
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
      />
    </mesh>
  )
}

function endpoints(from: Entity, to: Entity): { start: Vec3; end: Vec3 } {
  const a = entityCenter(from.theta, from.phi)
  const b = entityCenter(to.theta, to.phi)
  return {
    start: rimToward(a, b, scaleRadius(from.scale)),
    end: rimToward(b, a, scaleRadius(to.scale)),
  }
}

export function Connections() {
  const { edges, entities } = useBoard()
  return (
    <>
      {edges.map((edge) => {
        const from = entities.find((entity) => entity.id === edge.a)
        const to = entities.find((entity) => entity.id === edge.b)
        if (!from || !to) return null
        const { start, end } = endpoints(from, to)
        return <Tube key={edge.id} start={start} end={end} radius={0.007} color={LINE_COLOR} opacity={0.82} />
      })}
    </>
  )
}

export function LinkDrag() {
  const { link, entities } = useBoard()
  if (!link) return null
  const from = entities.find((entity) => entity.id === link.fromId)
  if (!from) return null
  const fromCenter = entityCenter(from.theta, from.phi)
  const target = link.snappedId
    ? entities.find((entity) => entity.id === link.snappedId)
    : undefined
  const end = target
    ? rimToward(entityCenter(target.theta, target.phi), fromCenter, scaleRadius(target.scale))
    : link.end
  const start = rimToward(fromCenter, end, scaleRadius(from.scale))
  return (
    <Tube
      start={start}
      end={end}
      radius={target ? 0.011 : 0.007}
      color={target ? LINE_HOT : LINE_COLOR}
      opacity={target ? 1 : 0.7}
    />
  )
}

export function GhostLink() {
  const { ghost, clearGhost } = useBoard()
  const material = useRef<THREE.MeshBasicMaterial>(null)
  const cleared = useRef(false)

  useEffect(() => {
    cleared.current = false
  }, [ghost?.born])

  useEffect(() => {
    if (!ghost) return
    const handle = window.setTimeout(() => clearGhost(), 230)
    return () => window.clearTimeout(handle)
  }, [ghost, clearGhost])

  useFrame(() => {
    if (!ghost || !material.current || cleared.current) return
    const opacity = 1 - (performance.now() - ghost.born) / 180
    if (opacity <= 0) {
      material.current.opacity = 0
      cleared.current = true
      clearGhost()
      return
    }
    material.current.opacity = opacity
  })

  if (!ghost) return null
  return (
    <Tube
      start={ghost.start}
      end={ghost.end}
      radius={0.007}
      color={LINE_COLOR}
      opacity={1}
      materialRef={material}
    />
  )
}
