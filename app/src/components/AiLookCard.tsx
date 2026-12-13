import { useState } from 'react'
import { useStore } from '../lib/store'
import { mock } from '../lib/mock'
import { clock, iso, shortDate } from '../lib/dates'
import { metric } from '../lib/skin'
import { latestLook, LOOK_TONE, modelName, type LookRequest } from '../lib/ai'
import { Icon } from './Icon'
import { useConfirm, useToast } from './Ui'

const CONSENT = 'dewly.aiConsent'

/**
 * The AI look for a day or a comparison, kept apart from what the person recorded: its own tinted card, its own
 * label, and a plain "not medical advice". Nothing is sent until they tap, and the first time they're told what
 * is sent and to whom.
 */
export function AiLookCard({ req, blocked }: { req: LookRequest; blocked?: string }) {
  const { data, aiUsage, lookWithAi, deleteLook } = useStore()
  const confirm = useConfirm()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const look = blocked ? null : latestLook(data.assessments, req)
  const what = req.kind === 'day' ? 'this day' : 'these two days'

  async function run() {
    if (!mock && localStorage.getItem(CONSENT) !== 'yes') {
      const ok = await confirm({
        title: 'Look with AI?',
        body: `The photos and what you recorded for ${what} are sent to Claude, an AI by Anthropic, to describe what it sees. The answer is saved in your journal, apart from your own notes. Nothing is sent unless you tap.`,
        yes: 'Look with AI',
      })
      if (!ok) return
      localStorage.setItem(CONSENT, 'yes')
    }
    setBusy(true)
    setProblem(null)
    try {
      await lookWithAi(req)
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'The AI couldn’t look just now.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!look) return
    if (!(await confirm({ title: 'Remove this AI look?', body: 'Your photos and notes stay as they are.', yes: 'Remove', danger: true }))) return
    try {
      await deleteLook(look.id)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t remove that')
    }
  }

  const r = look?.result
  return (
    <section className={`card ai-card${busy ? ' ai-busy' : ''}`} aria-busy={busy}>
      <div className="card-head">
        <h2 className="row" style={{ gap: 8 }}><Icon name="sparkle" size={20} play={busy} />AI look</h2>
        <span className="ai-badge">{look?.model === 'sample' ? 'Sample · not medical advice' : 'Not medical advice'}</span>
      </div>

      {r ? (
        <>
          <p style={{ fontWeight: 650 }}>{r.summary}</p>
          {r.observations.length > 0 && (
            <div className="deltas" style={{ marginTop: 10 }}>
              {r.observations.map((o) => (
                <div className="delta ai-obs" key={o.topic}>
                  <Icon name={o.topic === 'overall' ? 'overall' : metric(o.topic).icon} size={22} />
                  <div>
                    <div style={{ fontWeight: 700 }}>{o.topic === 'overall' ? 'Overall' : metric(o.topic).label}</div>
                    <div className="small">{o.note}</div>
                  </div>
                  <span className={`pill ${LOOK_TONE[o.look]}`}>{o.look}</span>
                </div>
              ))}
            </div>
          )}
          {r.your_notes && (
            <p className="small" style={{ marginTop: 12 }}><b>Beside your notes: </b>{r.your_notes}</p>
          )}
          {r.photo_quality && (
            <p className="small muted row" style={{ marginTop: 8, gap: 6, alignItems: 'flex-start' }}><Icon name="light" size={16} />{r.photo_quality}</p>
          )}
          {r.tips.length > 0 && (
            <div className="tip" style={{ marginTop: 12 }}>
              <Icon name="leaf" size={18} />
              <div>{r.tips.map((t) => <div key={t}>{t}</div>)}</div>
            </div>
          )}
          <div className="row between tiny muted" style={{ marginTop: 12, gap: 8, flexWrap: 'wrap' }}>
            <span>{modelName(look.model)} · {shortDate(iso(new Date(look.created_at)))}, {clock(look.created_at)}</span>
            <span className="row" style={{ gap: 4 }}>
              <button className="link-btn" onClick={run} disabled={busy || !!blocked}>{busy ? 'Looking…' : 'Look again'}</button>
              ·
              <button className="link-btn" onClick={remove} disabled={busy}>Remove</button>
            </span>
          </div>
        </>
      ) : (
        <>
          <p className="small muted">
            {blocked ?? `Ask Claude to describe what it sees in the photos from ${what}, beside what you recorded. Photos are only sent when you tap.`}
          </p>
          <button className="btn ai-btn" style={{ marginTop: 12 }} onClick={run} disabled={busy || !!blocked}>
            <Icon name="sparkle" size={20} />
            {busy ? 'Looking closely…' : 'Look with AI'}
          </button>
        </>
      )}

      {problem && <p className="error" role="alert" style={{ marginTop: 10 }}>{problem}</p>}
      {aiUsage?.limit != null && <p className="tiny muted" style={{ marginTop: 8 }}>{aiUsage.used} of {aiUsage.limit} AI looks used this month.</p>}
      <p className="tiny muted" style={{ marginTop: 8 }}>An AI’s reading of photos, which light and angle can change. It can be wrong. For anything that worries you, ask a dermatologist.</p>
    </section>
  )
}
