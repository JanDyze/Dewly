import { Link, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../lib/store'
import { clock, longDate } from '../lib/dates'
import { ANGLES, levelWord, METRICS, overallWord, tag } from '../lib/skin'
import { isDone, SLOTS, due } from '../lib/routine'
import { Icon } from '../components/Icon'
import { Meter, MiniWings } from '../components/Scale'
import { PhotoView } from '../components/Photo'
import { AiLookCard } from '../components/AiLookCard'
import { TopBar, useConfirm, useToast } from '../components/Ui'

/** One day in the journal: its photos, what was recorded, and the routine that day. */
export function DayPage() {
  const { day = '' } = useParams()
  const { data, deleteCheckin } = useStore()
  const go = useNavigate()
  const confirm = useConfirm()
  const toast = useToast()
  const c = data.checkins.find((x) => x.day === day)
  const photos = c ? ANGLES.map((a) => data.photos.find((p) => p.checkin_id === c.id && p.angle === a.key)).filter((p) => p != null) : []

  if (!c)
    return (
      <div className="page plain">
        <TopBar title={longDate(day)} back={() => go(-1)} />
        <div className="empty">
          <p>Nothing was recorded on this day.</p>
          <Link className="btn" to={`/check-in/${day}`}>Add a check-in for this day</Link>
        </div>
      </div>
    )

  return (
    <div className="page plain">
      <TopBar
        title={longDate(day)}
        back={() => go(-1)}
        right={
          <Link className="icon-btn" to={`/check-in/${day}`} aria-label="Edit this check-in">
            <Icon name="edit" />
          </Link>
        }
      />
      <p className="small muted" style={{ marginTop: -10 }}>
        Checked in at {clock(c.logged_at)}{c.lighting ? ` · ${c.lighting === 'daylight' ? 'daylight' : c.lighting === 'indoor' ? 'indoor light' : 'mixed light'}` : ''}
      </p>

      {photos.length > 0 && (
        <div className={photos.length === 1 ? '' : 'pair'}>
          {photos.map((p) => (
            <PhotoView key={p.id} path={p.path} tag={ANGLES.find((a) => a.key === p.angle)!.label} style={{ aspectRatio: '4 / 5' }} />
          ))}
        </div>
      )}

      <section className="card">
        <div className="card-head">
          <h2>What you recorded</h2>
          <span className="recorded"><Icon name="edit" size={13} />Your own observations</span>
        </div>
        <div className="deltas">
          <div className="delta">
            <MiniWings open={0.35 + ((c.overall ?? 3) - 1) * 0.16} size={28} />
            <span style={{ fontWeight: 700 }}>Overall</span>
            <span className="small">{overallWord(c.overall)}</span>
          </div>
          {METRICS.filter((m) => c[m.key] != null).map((m) => (
            <div className="delta" key={m.key}>
              <Icon name={m.icon} size={22} />
              <span style={{ fontWeight: 700 }}>{m.label}</span>
              <span className="row small" style={{ gap: 8 }}>{levelWord(c[m.key])}<Meter value={c[m.key]} /></span>
            </div>
          ))}
        </div>
        {c.tags.length > 0 && (
          <div className="chips" style={{ marginTop: 12 }}>
            {c.tags.map((t) => tag(t) && <span key={t} className="pill"><Icon name={tag(t)!.icon} size={14} />{tag(t)!.label}</span>)}
          </div>
        )}
        {c.note && <p style={{ marginTop: 12, whiteSpace: 'pre-wrap' }}>{c.note}</p>}
      </section>

      <AiLookCard req={{ kind: 'day', day }} blocked={photos.length ? undefined : 'Add a photo to this day and the AI can look at it.'} />

      {SLOTS.map((s) => {
        const list = due(data.steps, day, s.key)
        if (!list.length) return null
        return (
          <section className="card tight" key={s.key}>
            <div className="slot-head"><Icon name={s.icon} size={20} />{s.label} routine</div>
            <div className="chips">
              {list.map((st) => {
                const on = isDone(data.logs, st.id, day)
                return <span key={st.id} className={`pill${on ? ' better' : ''}`}>{on && <Icon name="check" size={13} />}{st.label}</span>
              })}
            </div>
          </section>
        )
      })}

      <div className="row">
        <Link className="btn soft grow" to={`/compare?b=${day}`}><Icon name="compare" size={20} />Compare this day</Link>
      </div>
      <button
        className="btn danger"
        onClick={async () => {
          if (!(await confirm({ title: 'Delete this check-in?', body: 'Its photos are deleted too. This can’t be undone.', yes: 'Delete', danger: true }))) return
          try {
            await deleteCheckin(c.id)
            toast('Check-in deleted')
            go('/journal', { replace: true })
          } catch (e) {
            toast(e instanceof Error ? e.message : 'Couldn’t delete that')
          }
        }}
      >
        <Icon name="trash" size={18} />Delete this check-in
      </button>
    </div>
  )
}
