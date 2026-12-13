import { useRef, useState, type ChangeEvent } from 'react'
import { useStore } from '../lib/store'
import { shrink } from '../lib/photos'
import { Icon } from './Icon'
import { useToast } from './Ui'

/** Take (or choose) today's progress selfie. It's shrunk on the phone, then saved privately. */
export function SelfieButton({ label, soft = false, choose = false }: { label: string; soft?: boolean; choose?: boolean }) {
  const { addSelfie } = useStore()
  const toast = useToast()
  const camera = useRef<HTMLInputElement>(null)
  const library = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      await addSelfie(await shrink(file))
      toast('Selfie saved', 'mirror')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Couldn’t save that picture')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="row wrap" style={{ gap: 8 }}>
      <input ref={camera} type="file" accept="image/*" capture="user" hidden onChange={onFile} data-testid="selfie-camera" />
      <input ref={library} type="file" accept="image/*" hidden onChange={onFile} />
      <button className={`btn grow${soft ? ' soft' : ''}`} onClick={() => camera.current?.click()} disabled={busy}>
        <Icon name="camera" size={20} />{busy ? 'Saving…' : label}
      </button>
      {choose && <button className="btn soft" onClick={() => library.current?.click()} disabled={busy}><Icon name="image" size={20} />Choose</button>}
    </div>
  )
}
