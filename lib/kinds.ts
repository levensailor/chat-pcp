import type { EntityKind } from "@/lib/types"

export type KindMeta = {
  label: string
  prompt: string
  color: string
}

export const KIND_META: Record<EntityKind, KindMeta> = {
  text: { label: "text", prompt: "a line", color: "#8ea2d4" },
  clip: { label: "clip", prompt: "a link", color: "#e2a84a" },
  audio: { label: "audio", prompt: "a song idea", color: "#b39af2" },
  emotion: { label: "emotion", prompt: "a feeling", color: "#e07a9a" },
  about: { label: "about", prompt: "what is it about", color: "#7dcaa0" },
  irony: { label: "irony", prompt: "how it turns", color: "#e39a62" },
  audience: { label: "audience", prompt: "how it hits", color: "#6ec9d6" },
  vibe: { label: "vibe", prompt: "the marketable vibe", color: "#e4c56a" },
}

export const EMOTION_COLORS = [
  "#e07a9a",
  "#e08a4f",
  "#e4c56a",
  "#7dcaa0",
  "#6ec9d6",
  "#8ea2d4",
  "#b39af2",
  "#f4f1ea",
]

export const LINE_COLOR = "#d5dce8"
export const LINE_HOT = "#f7f9fc"
