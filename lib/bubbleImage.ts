const BUBBLE_PX = 512

export async function imageForBubble(file: Blob): Promise<Blob | null> {
  if (typeof createImageBitmap !== "function") return null
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    return null
  }
  if (bitmap.width < 1 || bitmap.height < 1) {
    bitmap.close()
    return null
  }
  const canvas = document.createElement("canvas")
  canvas.width = BUBBLE_PX
  canvas.height = BUBBLE_PX
  const context = canvas.getContext("2d")
  if (!context) {
    bitmap.close()
    return null
  }
  const scale = Math.max(BUBBLE_PX / bitmap.width, BUBBLE_PX / bitmap.height)
  const width = bitmap.width * scale
  const height = bitmap.height * scale
  context.clearRect(0, 0, BUBBLE_PX, BUBBLE_PX)
  context.beginPath()
  context.arc(BUBBLE_PX / 2, BUBBLE_PX / 2, BUBBLE_PX / 2, 0, Math.PI * 2)
  context.clip()
  context.drawImage(bitmap, (BUBBLE_PX - width) / 2, (BUBBLE_PX - height) / 2, width, height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"))
  return blob
}
