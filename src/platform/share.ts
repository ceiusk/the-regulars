// Native share sheet when available, otherwise a download. Capacitor builds can swap this file.
export async function shareFile(blob: Blob, name: string, title: string): Promise<{ how: 'shared' | 'downloaded'; url: string }> {
  const file = new File([blob], name, { type: blob.type || 'image/png' })
  const url = URL.createObjectURL(blob)
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean }
  if (nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title }); return { how: 'shared', url } } catch (err) { if ((err as Error).name === 'AbortError') return { how: 'shared', url } }
  }
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  return { how: 'downloaded', url }
}
