export const SPHERE_RADIUS = 2.15
export const DISC_RADIUS = 0.17
export const SURFACE_LIFT = 0.045
export const MIN_SCALE = 0.55
export const MAX_SCALE = 2.4
export const CLICK_THRESHOLD_PX = 5
export const SNAP_SLOP_PX = 28
export const PHI_MARGIN = 0.06
export const RING_RADIUS = 168

export type Vec3 = [number, number, number]

export function toCartesian(theta: number, phi: number, radius: number): Vec3 {
  const sinPhi = Math.sin(phi)
  return [
    radius * sinPhi * Math.cos(theta),
    radius * Math.cos(phi),
    radius * sinPhi * Math.sin(theta),
  ]
}

export function clampPhi(phi: number): number {
  return Math.min(Math.PI - PHI_MARGIN, Math.max(PHI_MARGIN, phi))
}

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale))
}

export function toSpherical(x: number, y: number, z: number): { theta: number; phi: number } {
  const radius = Math.hypot(x, y, z) || 1
  return {
    theta: Math.atan2(z, x),
    phi: clampPhi(Math.acos(Math.min(1, Math.max(-1, y / radius)))),
  }
}

export function entityCenter(theta: number, phi: number): Vec3 {
  return toCartesian(theta, phi, SPHERE_RADIUS + SURFACE_LIFT)
}

export function scaleRadius(scale: number): number {
  return DISC_RADIUS * scale
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}

export function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

export function mul(a: Vec3, scalar: number): Vec3 {
  return [a[0] * scalar, a[1] * scalar, a[2] * scalar]
}

export function length(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2])
}

export function normalize(a: Vec3): Vec3 {
  const span = length(a) || 1
  return mul(a, 1 / span)
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

export function facing(center: Vec3, camera: Vec3): boolean {
  return dot(normalize(center), normalize(sub(camera, center))) > 0.08
}

export function rimToward(from: Vec3, to: Vec3, radius: number): Vec3 {
  return add(from, mul(normalize(sub(to, from)), radius))
}

export function liftMid(a: Vec3, b: Vec3): Vec3 {
  const mid = mul(add(a, b), 0.5)
  const lift = 0.16 + length(sub(a, b)) * 0.07
  const outward: Vec3 = length(mid) > 0.35 ? normalize(mid) : [0, 1, 0]
  return add(mid, mul(outward, lift))
}

export function samePair(a: string, b: string, c: string, d: string): boolean {
  return (a === c && b === d) || (a === d && b === c)
}
