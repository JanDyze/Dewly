import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon'

// Toasts, confirms and bottom sheets: the small pieces every page shares.

type Toast = { text: string; icon?: string; id: number }
type Ask = { title: string; body?: string; yes: string; danger?: boolean; resolve: (ok: boolean) => void }

const ToastCtx = createContext<(text: string, icon?: string) => void>(() => {})
const ConfirmCtx = createContext<(o: Omit<Ask, 'resolve'>) => Promise<boolean>>(async () => false)

export function UiProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null)
  const [ask, setAsk] = useState<Ask | null>(null)
  const timer = useRef(0)

  const show = useCallback((text: string, icon?: string) => {
    window.clearTimeout(timer.current)
    setToast({ text, icon, id: Date.now() })
    timer.current = window.setTimeout(() => setToast(null), 2600)
  }, [])
  const confirm = useCallback((o: Omit<Ask, 'resolve'>) => new Promise<boolean>((resolve) => setAsk({ ...o, resolve })), [])
  const answer = (ok: boolean) => {
    ask?.resolve(ok)
    setAsk(null)
  }

  return (
    <ToastCtx.Provider value={show}>
      <ConfirmCtx.Provider value={confirm}>
        {children}
        {toast && (
          <div className="toast" role="status" key={toast.id}>
            {toast.icon && <Icon name={toast.icon} size={20} play />}
            {toast.text}
          </div>
        )}
        {ask && (
          <Sheet onClose={() => answer(false)} label={ask.title}>
            <h2>{ask.title}</h2>
            {ask.body && <p className="muted">{ask.body}</p>}
            <div className="row">
              <button className="btn soft grow" onClick={() => answer(false)}>Cancel</button>
              <button className={`btn grow${ask.danger ? ' danger' : ''}`} style={ask.danger ? { background: 'var(--peach-2)' } : undefined} onClick={() => answer(true)}>
                {ask.yes}
              </button>
            </div>
          </Sheet>
        )}
      </ConfirmCtx.Provider>
    </ToastCtx.Provider>
  )
}

export const useToast = () => useContext(ToastCtx)
export const useConfirm = () => useContext(ConfirmCtx)

/** A panel rising from the bottom. Escape or a tap outside closes it. */
export function Sheet({ children, onClose, label }: { children: ReactNode; onClose: () => void; label: string }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onClose])
  return (
    <>
      <div className="sheet-backdrop" role="presentation" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label}>
        <div className="sheet-grab" />
        {children}
      </div>
    </>
  )
}

/** The page's top row: back, title, and whatever goes on the right. */
export function TopBar({ title, back, right }: { title: string; back?: () => void; right?: ReactNode }) {
  return (
    <div className="topbar">
      {back && (
        <button className="icon-btn" onClick={back} aria-label="Back">
          <Icon name="back" />
        </button>
      )}
      <h1>{title}</h1>
      {right}
    </div>
  )
}
