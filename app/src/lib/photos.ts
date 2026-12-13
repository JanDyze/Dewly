// Skin photos: shrunk on the phone before upload, stored privately, shown through short-lived signed links.

import { useEffect, useState } from 'react'
import { BUCKET, supabase } from './supabase'

const MAX = 1440

/** A smaller JPEG of the picture (about 1440px on the long side), with the camera's rotation applied. */
export async function shrink(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read that picture'))), 'image/jpeg', 0.86))
}

// signed links last an hour; keep them for 50 minutes so a page never shows an expired one
const cache = new Map<string, { url: string; until: number }>()
const pending = new Map<string, Promise<string | null>>()

/** Paths that are already links (sample data, photos waiting to upload) are used as they are. */
const isLink = (path: string) => /^(data|blob|https?):/.test(path)

export async function photoUrl(path: string): Promise<string | null> {
  if (isLink(path)) return path
  const hit = cache.get(path)
  if (hit && hit.until > Date.now()) return hit.url
  if (!pending.has(path)) {
    pending.set(
      path,
      supabase.storage
        .from(BUCKET)
        .createSignedUrl(path, 3600)
        .then(({ data }) => {
          pending.delete(path)
          if (!data?.signedUrl) return null
          cache.set(path, { url: data.signedUrl, until: Date.now() + 50 * 60_000 })
          return data.signedUrl
        }),
    )
  }
  return pending.get(path)!
}

/** Signs many at once (the journal's grid), so each photo doesn't make its own request. */
export async function warm(paths: string[]) {
  const need = paths.filter((p) => !isLink(p) && !((cache.get(p)?.until ?? 0) > Date.now()))
  if (!need.length) return
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(need, 3600)
  for (const row of data ?? []) if (row.path && row.signedUrl) cache.set(row.path, { url: row.signedUrl, until: Date.now() + 50 * 60_000 })
}

export function usePhotoUrl(path: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(() => (path && isLink(path) ? path : path ? (cache.get(path)?.url ?? null) : null))
  useEffect(() => {
    let live = true
    if (!path) {
      setUrl(null)
      return
    }
    photoUrl(path).then((u) => live && setUrl(u))
    return () => {
      live = false
    }
  }, [path])
  return url
}
