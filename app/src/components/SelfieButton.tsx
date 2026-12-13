import { useRef, useState, type ChangeEvent } from 'react'
import { useStore } from '../lib/store'
import { shrink } from '../lib/photos'
import { today } from '../lib/dates'
import { Icon } from './Icon'
import { SelfieCamera } from './SelfieCamera'
import { useToast } from './Ui'

/** Take (with the in-app camera and its face guide) or choose today's progress selfie, then save it privately. */
export function SelfieButton({ label, soft = false, choose = false }: { label: string; soft?: boolean; choose?: boolean }) {
  const { data, addSelfie } = useStore()
  const toast = useToast()
  const camera = useRef<HTMLInputElement>(null)
  const library = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  // the last selfie before today, to line the new one up with
  const now = today()
  const ghost = [...data.selfies].reverse().find((x) => x.day < now)?.path ?? null

  async function save(photo: Blob) {
    try {
      await addSelfie(photo)
      toast('Selfie saved', 'mirror')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Couldn’t save that picture')
      throw err
    }
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      await save(await shrink(file))
    } catch {
      // already shown
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="row wrap" style={{ gap: 8 }}>
      <input ref={camera} type="file" accept="image/*" capture="user" hidden onChange={onFile} data-testid="selfie-camera" />
      <input ref={library} type="file" accept="image/*" hidden onChange={onFile} />
      <button className={`btn grow${soft ? ' soft' : ''}`} onClick={() => setOpen(true)} disabled={busy}>
        <Icon name="camera" size={20} />{busy ? 'Saving…' : label}
      </button>
      {open && <SelfieCamera ghost={ghost} onTaken={save} onClose={() => setOpen(false)} onFallback={() => camera.current?.click()} />}
      {choose && <button className="btn soft" onClick={() => library.current?.click()} disabled={busy}><Icon name="image" size={20} />Choose</button>}
    </div>
  )
}
