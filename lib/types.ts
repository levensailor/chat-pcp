export const ENTITY_KINDS = [
  "text",
  "clip",
  "audio",
  "emotion",
  "about",
  "irony",
  "audience",
  "vibe",
] as const

export type EntityKind = (typeof ENTITY_KINDS)[number]

export type ClipType = "image" | "link" | "video"

export type Entity = {
  id: string
  kind: EntityKind
  theta: number
  phi: number
  scale: number
  title: string
  body?: string
  clipType?: ClipType
  blobId?: string
  imageId?: string
  color?: string
}

export type Edge = {
  id: string
  a: string
  b: string
}

export type Board = {
  entities: Entity[]
  edges: Edge[]
}
