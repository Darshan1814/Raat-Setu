import { useEffect, useRef } from 'react'
import {
  X,
  Bookmark,
  ArrowUpRight,
  Moon,
  Sun,
  MapPin,
  Settings2,
  ChevronDown,
} from 'lucide-react'
import { code, metric, reportDate, DETAILS } from '../lib/dusib.mjs'
export function Dialog({ title, close, children }) {
  const ref = useRef()
  useEffect(() => {
    const d = ref.current
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="inside">
        <div className="between">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon" onClick={close} aria-label="Close / बंद करें">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Select({ label, value, onChange, values, icon: Icon, css = '' }) {
  return (
    <label className={'select ' + css}>
      {Icon && <Icon size={18} />}
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {values.map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <ChevronDown size={16} />
    </label>
  )
}
export function Shift({ hi, night, setNight }) {
  return (
    <div className="switch">
      {[true, false].map((n) => (
        <button key={String(n)} aria-pressed={n === night} onClick={() => setNight(n)}>
          {n ? <Moon size={15} /> : <Sun size={15} />}
          {n ? (hi ? 'रात' : 'Night') : hi ? 'दिन' : 'Day'}
        </button>
      ))}
    </div>
  )
}
export function Flag({ on, click, T }) {
  return (
    <button
      type="button"
      className={'icon save ' + (on ? 'on' : '')}
      aria-pressed={on}
      title={on ? T('Remove from saved', 'हटाएँ') : T('Save shelter', 'सहेजें')}
      aria-label={on ? T('Remove from saved', 'हटाएँ') : T('Save shelter', 'सहेजें')}
      onClick={click}
    >
      <Bookmark size={19} fill={on ? 'currentColor' : 'none'} />
    </button>
  )
}
export function History({ record, night, dates, hi }) {
  const block = dates
    .slice(-7)
    .map((day, i, array) => ({
      day,
      value: record.history[(dates.length - array.length + i) * 2 + (night ? 1 : 0)],
    }))
  const max = Math.max(1, ...block.map((d) => d.value || 0))
  return (
    <div className="history">
      {block.map(({ day, value }, idx) => (
        <div className="column" key={day} title={reportDate(day, hi) + ' · ' + (value ?? '—')}>
          <span>{value ?? '—'}</span>
          <div className="columnSpace">
            <i
              className={(value == null ? 'unknown ' : '') + (idx === block.length - 1 ? 'last' : '')}
              style={{ height: value == null ? '100%' : Math.max(2, (value * 100) / max) + '%' }}
            />
          </div>
          <small>{reportDate(day, hi)}</small>
        </div>
      ))}
    </div>
  )
}
export function AreaName({ s, label }) {
  return (
    <div className="place">
      <MapPin size={15} />
      {label(s.district)}
      <span>·</span>
      {label(s.type)}
    </div>
  )
}
export function Source({ s, T }) {
  return (
    <a href={DETAILS + s.id} target="_blank" rel="noreferrer">
      {T('Official shelter record', 'आधिकारिक विवरण')} <ArrowUpRight size={15} />
    </a>
  )
}
