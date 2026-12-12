import type { ClipType } from "@/lib/types"

export type ClipRead =
  | { status: "image"; blob: Blob }
  | { status: "video"; blob: Blob }
  | { status: "url"; url: string; clipType: ClipType }
  | { status: "fallback" }

const VIDEO_HOST = /(^|\.)((youtube\.com)|(youtu\.be)|(vimeo\.com)|(tiktok\.com)|(dailymotion\.com)|(twitch\.tv))$/i
const VIDEO_FILE = /\.(mp4|webm|mov|ogv)(\?|#|$)/i

export function parseHttpUrl(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed || /\s/.test(trimmed)) return null
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(withProtocol)
    if (url.protocol !== "http:" && url.protocol !== "https:") return null
    if (!url.hostname.includes(".")) return null
    return url.toString()
  } catch {
    return null
  }
}

export function isVideoUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return VIDEO_HOST.test(parsed.hostname) || VIDEO_FILE.test(parsed.pathname)
  } catch {
    return false
  }
}

export function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "")
  } catch {
    return url
  }
}

export async function readClipboard(): Promise<ClipRead> {
  try {
    if (navigator.clipboard?.read) {
      const items = await navigator.clipboard.read()
      for (const item of items) {
        const imageType = item.types.find((type) => type.startsWith("image/"))
        if (imageType) return { status: "image", blob: await item.getType(imageType) }
        const videoType = item.types.find((type) => type.startsWith("video/"))
        if (videoType) return { status: "video", blob: await item.getType(videoType) }
      }
      for (const item of items) {
        if (!item.types.includes("text/plain")) continue
        const text = (await (await item.getType("text/plain")).text()).trim()
        const url = parseHttpUrl(text)
        if (url) return { status: "url", url, clipType: isVideoUrl(url) ? "video" : "link" }
      }
      return { status: "fallback" }
    }
  } catch {
    /* read() is denied in some browsers; readText is the next try */
  }

  try {
    const text = (await navigator.clipboard.readText()).trim()
    const url = parseHttpUrl(text)
    if (url) return { status: "url", url, clipType: isVideoUrl(url) ? "video" : "link" }
  } catch {
    /* clipboard permission denied or empty */
  }

  return { status: "fallback" }
}
