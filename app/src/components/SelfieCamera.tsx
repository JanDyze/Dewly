import { useCallback, useEffect, useRef, useState } from 'react'
import { usePhotoUrl } from '../lib/photos'
import { Icon } from './Icon'

const OUT = 1440 // longest side of the saved photo
const RATIO = 4 / 5 // width / height, the same frame the selfies are shown in

/**
 * A live camera with an oval face guide. What's inside the frame is exactly what's saved: the middle of the
 * picture, cropped to 4:5, mirrored like the preview for the front camera. "Line up" lays the last selfie faintly
 * over the preview so each photo matches the one before. If the camera can't open, `onFallback` hands over to the
 * phone's own camera.
 */
export function SelfieCamera({ ghost, onTaken, onClose, onFallback }: { ghost?: string | null; onTaken: (photo: Blob) => Promise<void> | void; onClose: () => void; onFallback: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [facing, setFacing] = useState<'user' | 'environment'>('user')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null)
  const [overlay, setOverlay] = useState(!!ghost)
  const [saving, setSaving] = useState(false)
  const ghostUrl = usePhotoUrl(ghost ?? null)
  const mirrored = facing === 'user'

  // open the camera (again when flipped); close it on the way out
  useEffect(() => {
    let stream: MediaStream | null = null
    let live = true
    setReady(false)
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('This browser can’t open the camera here.')
      return
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1920 } }, audio: false })
      .then((s) => {
        if (!live) return s.getTracks().forEach((t) => t.stop())
        stream = s
        const v = video.current
        if (v) {
          v.srcObject = s
          void v.play().catch(() => {})
        }
      })
      .catch((e: unknown) => {
        const name = e instanceof DOMException ? e.name : ''
        setError(name === 'NotAllowedError' || name === 'SecurityError'
          ? 'Dewly isn’t allowed to use the camera. Allow it in your browser’s site settings, or use the phone’s camera instead.'
          : 'Couldn’t open the camera.')
      })
    return () => {
      live = false
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [facing])

  // no scrolling behind; Escape closes
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', key)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', key)
    }
  }, [onClose])

  useEffect(() => () => {
    if (shot) URL.revokeObjectURL(shot.url)
  }, [shot])

  const capture = useCallback(() => {
    const v = video.current
    if (!v || !v.videoWidth) return
    const vw = v.videoWidth
    const vh = v.videoHeight
    // the centre of the picture at 4:5, as the preview shows it (object-fit: cover)
    const [cw, ch] = vw / vh > RATIO ? [vh * RATIO, vh] : [vw, vw / RATIO]
    const scale = Math.min(1, OUT / ch)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(cw * scale)
    canvas.height = Math.round(ch * scale)
    const ctx = canvas.getContext('2d')!
    if (mirrored) {
      ctx.translate(canvas.width, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(v, (vw - cw) / 2, (vh - ch) / 2, cw, ch, 0, 0, canvas.width, canvas.height)
    canvas.toBlob((b) => b && setShot({ blob: b, url: URL.createObjectURL(b) }), 'image/jpeg', 0.88)
  }, [mirrored])

  async function use() {
    if (!shot) return
    setSaving(true)
    try {
      await onTaken(shot.blob)
      onClose()
    } catch {
      // the message is already shown; stay open to try again
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="cam" role="dialog" aria-modal="true" aria-label="Take a selfie">
      <div className="cam-top">
        <button className="cam-round" onClick={onClose} aria-label="Close"><Icon name="close" size={22} /></button>
        <span className="cam-title">{shot ? 'Keep this one?' : 'Fit your face in the oval'}</span>
        {ghostUrl && !shot ? (
          <button className="cam-chip" aria-pressed={overlay} onClick={() => setOverlay((o) => !o)}>Line up</button>
        ) : <span style={{ width: 44 }} />}
      </div>

      <div className="cam-frame">
        {shot ? (
          <img src={shot.url} alt="Your selfie" />
        ) : (
          <>
            <video ref={video} playsInline muted autoPlay onPlaying={() => setReady(true)} style={{ transform: mirrored ? 'scaleX(-1)' : undefined }} />
            {overlay && ghostUrl && <img className="cam-ghost" src={ghostUrl} alt="" />}
            {/* the face guide: dimmed outside the oval, a soft dashed ring around it */}
            <svg className="cam-guide" viewBox="0 0 400 500" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <mask id="cam-hole">
                  <rect width="400" height="500" fill="#fff" />
                  <ellipse cx="200" cy="225" rx="125" ry="165" fill="#000" />
                </mask>
              </defs>
              <rect width="400" height="500" fill="rgba(20, 12, 8, 0.45)" mask="url(#cam-hole)" />
              <ellipse cx="200" cy="225" rx="125" ry="165" fill="none" stroke="#fffaf5" strokeWidth="3" strokeDasharray="10 8" strokeLinecap="round" />
              <path d="M78 500c8-64 52-92 122-96s114 32 122 96" fill="none" stroke="#fffaf5" strokeOpacity=".45" strokeWidth="2.5" strokeDasharray="8 8" />
            </svg>
            {!ready && !error && <p className="cam-msg">Opening the camera…</p>}
            {error && (
              <div className="cam-msg">
                <p>{error}</p>
                <button className="btn" onClick={() => { onClose(); onFallback() }}><Icon name="camera" size={20} />Use the phone’s camera</button>
              </div>
            )}
          </>
        )}
      </div>

      <div className="cam-bar">
        {shot ? (
          <>
            <button className="btn soft grow" onClick={() => setShot(null)} disabled={saving}>Retake</button>
            <button className="btn grow" onClick={use} disabled={saving}>{saving ? 'Saving…' : 'Use photo'}</button>
          </>
        ) : (
          <>
            <span className="cam-tip">Even light, no filter, straight on</span>
            <button className="cam-shutter" onClick={capture} disabled={!ready} aria-label="Take the photo" />
            <button className="cam-round" onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))} disabled={!!error} aria-label="Switch camera">
              <Icon name="cycle" size={22} />
            </button>
          </>
        )}
      </div>
    </div>
  )
}
