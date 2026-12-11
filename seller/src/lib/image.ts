/** Downscales a photo to a JPEG small enough to upload and serve quickly. */
export function compressImage(file: File, maxSide = 1600, quality = 0.82): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    const fail = () => reject(new Error("Unreadable image"))
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
      const canvas = document.createElement("canvas")
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      const context = canvas.getContext("2d")!
      // JPEG has no transparency; paint white so transparent PNGs don't turn black.
      context.fillStyle = "#fff"
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      canvas.toBlob((blob) => (blob ? resolve(blob) : fail()), "image/jpeg", quality)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      fail()
    }
    img.src = url
  })
}
