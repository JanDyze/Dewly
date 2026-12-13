import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../lib/store'
import { shortDate } from '../lib/dates'
import { categoryLabel, CATEGORIES } from '../lib/products'
import { Icon } from '../components/Icon'
import { ProductThumb } from '../components/ProductThumb'
import type { Category, Product } from '../lib/types'

/** Everything you have: in use, not opened yet, and finished. */
export function ShelfPage() {
  const { data } = useStore()
  const [kind, setKind] = useState<Category | 'all'>('all')
  const [q, setQ] = useState('')
  const kinds = CATEGORIES.filter((c) => data.products.some((p) => p.category === c.key))
  const find = q.trim().toLowerCase()
  const shown = data.products.filter(
    (p) => (kind === 'all' || p.category === kind) && (!find || `${p.name} ${p.brand ?? ''}`.toLowerCase().includes(find)),
  )
  const groups: { title: string; list: Product[] }[] = [
    { title: 'In use', list: shown.filter((p) => p.started_on && !p.stopped_on) },
    { title: 'Not opened yet', list: shown.filter((p) => !p.started_on && !p.stopped_on) },
    { title: 'Finished', list: shown.filter((p) => p.stopped_on) },
  ]

  return (
    <div className="page">
      <div className="topbar">
        <h1>Shelf</h1>
        <span className="small muted">{data.products.filter((p) => !p.stopped_on).length} products</span>
      </div>
      <Link className="btn block" to="/products/new"><Icon name="camera" size={20} />Add a product</Link>

      {data.products.length === 0 ? (
        <div className="empty">
          <Icon name="shelf" size={44} play />
          <p>Snap a photo of a product and Dewly fills in the details.</p>
        </div>
      ) : (
        <>
          {data.products.length > 6 && (
            <input className="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your shelf" aria-label="Search your shelf" />
          )}
          {kinds.length > 1 && (
            <div className="chips scroll-x">
              <button className="chip" aria-pressed={kind === 'all'} onClick={() => setKind('all')}>All</button>
              {kinds.map((c) => (
                <button key={c.key} className="chip" aria-pressed={kind === c.key} onClick={() => setKind(kind === c.key ? 'all' : c.key)}>
                  <Icon name={c.key} size={18} />{c.label}
                </button>
              ))}
            </div>
          )}
          {groups.map((g) =>
            g.list.length ? (
              <section key={g.title}>
                <p className="month-head">{g.title} · {g.list.length}</p>
                <div className="shelf-grid">
                  {g.list.map((p) => (
                    <Link key={p.id} to={`/products/${p.id}`} className={`shelf-item${p.stopped_on ? ' stopped' : ''}`}>
                      <ProductThumb product={p} size={96} />
                      <span className="shelf-name">{p.name}</span>
                      <span className="shelf-sub">{[p.brand, categoryLabel(p.category)].filter(Boolean).join(' · ')}</span>
                      {p.stopped_on ? <span className="shelf-sub">finished {shortDate(p.stopped_on)}</span> : p.started_on ? <span className="shelf-sub">opened {shortDate(p.started_on)}</span> : null}
                    </Link>
                  ))}
                </div>
              </section>
            ) : null,
          )}
          {!shown.length && <p className="small muted center">Nothing matches.</p>}
        </>
      )}
    </div>
  )
}
