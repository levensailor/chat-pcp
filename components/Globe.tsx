"use client"

import { useEffect, useMemo, useRef, type RefObject } from "react"
import { OrbitControls } from "@react-three/drei"
import { Canvas, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { useBoard } from "@/components/Board"
import { Entities, Labels } from "@/components/EntityNode"
import { Connections, GhostLink, LinkDrag } from "@/components/LinkDrag"
import {
  CLICK_THRESHOLD_PX,
  SNAP_SLOP_PX,
  SPHERE_RADIUS,
  SURFACE_LIFT,
  entityCenter,
  facing,
  scaleRadius,
  toSpherical,
  type Vec3,
} from "@/lib/sphere"

type Gesture =
  | { type: "sphere"; x: number; y: number; moved: boolean }
  | { type: "body"; id: string; x: number; y: number; moved: boolean }
  | { type: "rim"; id: string; x: number; y: number; moved: boolean }

type Hit =
  | { type: "sphere"; theta: number; phi: number }
  | { type: "body" | "rim"; id: string }

const globeVertex = `
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const globeFragment = `
  uniform vec3 uBase;
  uniform vec3 uRim;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.15);
    float body = pow(max(dot(normal, normalize(vec3(-0.25, 0.75, 0.35))), 0.0), 1.6);
    vec3 color = uBase + vec3(0.035, 0.04, 0.055) * body;
    color = mix(color, uRim, fres * 0.78);
    gl_FragColor = vec4(color, 1.0);
  }
`

function shown(object: THREE.Object3D): boolean {
  let current: THREE.Object3D | null = object
  while (current) {
    if (!current.visible) return false
    current = current.parent
  }
  return true
}

function GlobeSurface() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uBase: { value: new THREE.Color("#0c0e14") },
          uRim: { value: new THREE.Color("#9aadc8") },
        },
        vertexShader: globeVertex,
        fragmentShader: globeFragment,
      }),
    [],
  )

  useEffect(() => () => material.dispose(), [material])

  return (
    <mesh userData={{ pick: "sphere" }} material={material}>
      <sphereGeometry args={[SPHERE_RADIUS, 96, 96]} />
    </mesh>
  )
}

function Interaction({
  controlsRef,
}: {
  controlsRef: RefObject<{ enabled: boolean } | null>
}) {
  const { camera, gl, scene } = useThree()
  const board = useBoard()
  const boardRef = useRef(board)
  boardRef.current = board
  const gesture = useRef<Gesture | null>(null)

  useEffect(() => {
    const el = gl.domElement
    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    const sphere = new THREE.Sphere(new THREE.Vector3(), SPHERE_RADIUS)
    const shell = SPHERE_RADIUS + SURFACE_LIFT

    const aim = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect()
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
    }

    const spherePoint = (event: PointerEvent): THREE.Vector3 | null => {
      aim(event)
      const hit = raycaster.ray.intersectSphere(sphere, new THREE.Vector3())
      if (!hit) return null
      return hit.normalize().multiplyScalar(shell)
    }

    const pick = (event: PointerEvent): Hit | null => {
      aim(event)
      scene.updateMatrixWorld(true)
      const targets: THREE.Object3D[] = []
      scene.traverse((object) => {
        if (object.userData.pick && shown(object)) targets.push(object)
      })
      const hits = raycaster.intersectObjects(targets, false)
      const first = hits[0]
      if (!first) return null
      const kind = String(first.object.userData.pick)
      if (kind === "sphere") {
        const spherical = toSpherical(first.point.x, first.point.y, first.point.z)
        return { type: "sphere", theta: spherical.theta, phi: spherical.phi }
      }
      if (kind === "body" || kind === "rim") return { type: kind, id: String(first.object.userData.id) }
      return null
    }

    const project = (pos: THREE.Vector3, rect: DOMRect) => {
      const projected = pos.clone().project(camera)
      if (projected.z > 1) return null
      return {
        x: rect.left + ((projected.x + 1) / 2) * rect.width,
        y: rect.top + ((1 - projected.y) / 2) * rect.height,
      }
    }

    const snapTarget = (event: PointerEvent, fromId: string): string | null => {
      const rect = el.getBoundingClientRect()
      const cameraPos: Vec3 = [camera.position.x, camera.position.y, camera.position.z]
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).normalize()
      let best: { id: string; dist: number } | null = null
      for (const entity of boardRef.current.entitiesRef.current) {
        if (entity.id === fromId) continue
        const center = entityCenter(entity.theta, entity.phi)
        if (!facing(center, cameraPos)) continue
        const world = new THREE.Vector3(...center)
        const screen = project(world, rect)
        if (!screen) continue
        const edge = project(world.clone().add(right.clone().multiplyScalar(scaleRadius(entity.scale))), rect)
        const radius = edge ? Math.hypot(edge.x - screen.x, edge.y - screen.y) : 28
        const dist = Math.hypot(event.clientX - screen.x, event.clientY - screen.y)
        if (dist <= radius + SNAP_SLOP_PX && (!best || dist < best.dist)) {
          best = { id: entity.id, dist }
        }
      }
      return best?.id ?? null
    }

    const endFor = (event: PointerEvent, fromId: string): Vec3 => {
      const point = spherePoint(event)
      if (point) return [point.x, point.y, point.z]
      const entity = boardRef.current.entitiesRef.current.find((item) => item.id === fromId)
      if (entity) return entityCenter(entity.theta, entity.phi)
      return [0, shell, 0]
    }

    const onDown = (event: PointerEvent) => {
      if (!boardRef.current.ready || event.button !== 0) return
      const hit = pick(event)
      if (!hit) return
      if (hit.type === "body" || hit.type === "rim") {
        event.preventDefault()
        event.stopPropagation()
        if (controlsRef.current) controlsRef.current.enabled = false
        gesture.current = { type: hit.type, id: hit.id, x: event.clientX, y: event.clientY, moved: false }
        return
      }
      gesture.current = { type: "sphere", x: event.clientX, y: event.clientY, moved: false }
    }

    const onMove = (event: PointerEvent) => {
      const current = gesture.current
      if (!current) {
        if (event.target !== el) {
          boardRef.current.setHover(null, null)
          return
        }
        const hit = pick(event)
        if (hit?.type === "body") boardRef.current.setHover(hit.id, null)
        else if (hit?.type === "rim") boardRef.current.setHover(hit.id, hit.id)
        else boardRef.current.setHover(null, null)
        return
      }

      const travel = Math.hypot(event.clientX - current.x, event.clientY - current.y)
      if (current.type === "sphere") {
        if (travel > CLICK_THRESHOLD_PX) current.moved = true
        return
      }
      if (current.type === "body") {
        if (travel <= CLICK_THRESHOLD_PX) return
        current.moved = true
        boardRef.current.setGrabbing(true)
        const point = spherePoint(event)
        if (!point) return
        const spherical = toSpherical(point.x, point.y, point.z)
        boardRef.current.moveTo(current.id, spherical.theta, spherical.phi)
        return
      }

      if (travel <= CLICK_THRESHOLD_PX) return
      const end = endFor(event, current.id)
      if (!current.moved) {
        current.moved = true
        boardRef.current.beginLink(current.id, end)
      }
      boardRef.current.updateLink(snapTarget(event, current.id), end)
    }

    const onUp = (event: PointerEvent) => {
      const current = gesture.current
      gesture.current = null
      if (controlsRef.current) controlsRef.current.enabled = true
      boardRef.current.setGrabbing(false)
      if (!current) return
      if (current.type === "sphere" && !current.moved) {
        const point = spherePoint(event)
        if (!point) return
        const spherical = toSpherical(point.x, point.y, point.z)
        boardRef.current.clickEmpty(spherical.theta, spherical.phi, event.clientX, event.clientY)
        return
      }
      if (current.type === "body" && !current.moved) {
        boardRef.current.openAssign(current.id, event.clientX, event.clientY)
        return
      }
      if (current.type === "rim") {
        if (current.moved) boardRef.current.endLink()
        else boardRef.current.openAssign(current.id, event.clientX, event.clientY)
      }
    }

    let pinch = 0
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const id = boardRef.current.hoveredRef.current ?? boardRef.current.selectedRef.current
      if (!id) return
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 120 : 1
      const delta = Math.max(-80, Math.min(80, event.deltaY * unit))
      boardRef.current.resize(id, -delta * 0.004)
    }
    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 2 && controlsRef.current) controlsRef.current.enabled = false
    }
    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 2) return
      event.preventDefault()
      const dist = Math.hypot(
        event.touches[0].clientX - event.touches[1].clientX,
        event.touches[0].clientY - event.touches[1].clientY,
      )
      if (pinch) {
        const id = boardRef.current.hoveredRef.current ?? boardRef.current.selectedRef.current
        if (id) boardRef.current.resize(id, (dist - pinch) * 0.0045)
      }
      pinch = dist
    }
    const onTouchEnd = (event: TouchEvent) => {
      pinch = 0
      if (event.touches.length < 2 && controlsRef.current && !gesture.current) {
        controlsRef.current.enabled = true
      }
    }

    el.addEventListener("pointerdown", onDown, true)
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onUp)
    el.addEventListener("wheel", onWheel, { passive: false })
    el.addEventListener("touchstart", onTouchStart, { passive: true })
    el.addEventListener("touchmove", onTouchMove, { passive: false })
    el.addEventListener("touchend", onTouchEnd)
    el.addEventListener("touchcancel", onTouchEnd)

    return () => {
      el.removeEventListener("pointerdown", onDown, true)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
      el.removeEventListener("wheel", onWheel)
      el.removeEventListener("touchstart", onTouchStart)
      el.removeEventListener("touchmove", onTouchMove)
      el.removeEventListener("touchend", onTouchEnd)
      el.removeEventListener("touchcancel", onTouchEnd)
    }
  }, [camera, controlsRef, gl, scene])

  return null
}

export function Globe() {
  const controlsRef = useRef<{ enabled: boolean } | null>(null)

  return (
    <div className="globe">
      <Canvas
        camera={{ position: [0, 0.7, 7.4], fov: 42, near: 0.1, far: 50 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: false }}
        onCreated={({ gl }) => {
          gl.setClearColor("#07080c")
          gl.outputColorSpace = THREE.SRGBColorSpace
          gl.toneMapping = THREE.NoToneMapping
          gl.domElement.style.cursor = "pointer"
        }}
      >
        <GlobeSurface />
        <Entities />
        <Labels />
        <Connections />
        <LinkDrag />
        <GhostLink />
        <OrbitControls
          ref={(instance) => {
            controlsRef.current = instance
          }}
          enablePan={false}
          enableZoom={false}
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.5}
          makeDefault
        />
        <Interaction controlsRef={controlsRef} />
      </Canvas>
    </div>
  )
}
