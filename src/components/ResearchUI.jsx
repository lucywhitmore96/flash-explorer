import React, { useMemo, useState } from 'react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, ReferenceLine } from 'recharts'
import { COLORS, fmt, label, num, unique } from '../utils/auditedData'

export function Heading({ title, children }) {
  return <div className="mb-6"><h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">{title}</h2>{children && <p className="mt-2 text-slate-600 max-w-4xl leading-relaxed">{children}</p>}</div>
}
export function Select({ title, value, onChange, options }) {
  return <label className="control"><span>{title}</span><select aria-label={title} value={value} onChange={e => onChange(e.target.value)}>{options.map(o => <option key={typeof o === 'string' ? o : o.value} value={typeof o === 'string' ? o : o.value}>{typeof o === 'string' ? o : o.label}</option>)}</select></label>
}
export function UnitSelect({ value, onChange, records = false }) {
  return <Select title="Counting unit" value={value} onChange={onChange} options={[
    ...(records ? [{ value: 'records', label: 'All active records' }] : []),
    { value: 'conditions', label: 'Pooled irradiation conditions' }, { value: 'endpoints', label: 'Separate endpoint comparisons' },
    ...(records ? [{ value: 'archive', label: 'Excluded / archived records' }] : []),
  ]} />
}
export function Stats({ items }) {
  return <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">{items.map(([name, value, detail]) => <div className="stat-card" key={name}><span className="text-sm text-slate-600">{name}</span><strong className="text-3xl font-bold tracking-tight text-slate-900">{value}</strong>{detail && <span className="text-sm text-slate-500">{detail}</span>}</div>)}</div>
}
export function Note({ children }) { return <p className="text-sm leading-relaxed text-slate-600 rounded-lg bg-slate-100 px-4 py-3 my-4">{children}</p> }
export function CI({ row, field = 'BA', percent = false }) {
  const render = v => num(v) === null ? '—' : percent ? `${(Number(v) * 100).toFixed(1)}%` : Number(v).toFixed(3)
  return <span className="whitespace-nowrap"><b>{render(row[field])}</b><span className="block text-xs text-slate-500">{render(row[`${field}_low`])}–{render(row[`${field}_high`])}</span></span>
}
function display(value) {
  if (value === true) return 'Yes'
  if (value === false) return 'No'
  if (value === null || value === undefined || value === '') return '—'
  if (Array.isArray(value)) return value.join('; ')
  if (num(value) !== null) return String(value)
  return String(value)
}
export function Details({ row }) {
  return <dl className="details-grid">{Object.entries(row).filter(([, v]) => v !== '' && v !== null && v !== undefined).map(([key, value]) => <div key={key}><dt>{label(key)}</dt><dd>{display(value)}</dd></div>)}</dl>
}
export function DataTable({ rows, columns, searchable = true, detail = true, pageSize = 15, title = 'Search table', empty = 'No records match these filters.' }) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState(null)
  const selected = useMemo(() => rows.filter(r => !query || Object.values(r).join(' ').toLowerCase().includes(query.toLowerCase())), [rows, query])
  const pages = Math.ceil(selected.length / pageSize)
  const current = Math.min(page, Math.max(0, pages - 1))
  const cols = columns || Object.keys(rows[0] || {}).slice(0, 8).map(key => ({ key, title: label(key) }))
  return <div className="table-wrap">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-3">{searchable && <input aria-label={title} className="search-input" type="search" placeholder={title} value={query} onChange={e => { setQuery(e.target.value); setPage(0); setOpen(null) }} />}<span className="text-sm text-slate-500">{selected.length.toLocaleString()} rows{detail ? ' · expand for all fields' : ''}</span></div>
    <div className="overflow-x-auto rounded-lg border border-slate-200"><table className="research-table"><thead><tr>{detail && <th><span className="sr-only">Details</span></th>}{cols.map(c => <th key={c.key}>{c.title || label(c.key)}</th>)}</tr></thead><tbody>
      {selected.slice(current * pageSize, (current + 1) * pageSize).map((r, i) => {
        const id = current * pageSize + i
        return <React.Fragment key={id}><tr>{detail && <td><button className="detail-button" aria-label={`Details for ${r.record_id || r.study_id || r.model || id + 1}`} aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>{open === id ? '−' : '+'}</button></td>}{cols.map(c => <td key={c.key}>{c.render ? c.render(r) : display(r[c.key])}</td>)}</tr>{detail && open === id && <tr><td colSpan={cols.length + 1} className="bg-slate-50"><Details row={r} /></td></tr>}</React.Fragment>
      })}
      {!selected.length && <tr><td colSpan={cols.length + 1} className="py-8 text-center">{empty}</td></tr>}
    </tbody></table></div>
    {pages > 1 && <div className="flex items-center justify-end gap-3 mt-3 text-sm"><button className="btn-secondary" disabled={current === 0} onClick={() => { setPage(current - 1); setOpen(null) }}>Previous</button><span>{current + 1} / {pages}</span><button className="btn-secondary" disabled={current + 1 >= pages} onClick={() => { setPage(current + 1); setOpen(null) }}>Next</button></div>}
  </div>
}
export function Filters({ rows, value, onChange, extra = false }) {
  const update = (k, v) => onChange({ ...value, [k]: v })
  return <div className="filter-grid">
    {['site', 'particle_group', 'regimen', ...(extra ? ['sex', 'endpoint_domain', 'timing_window'] : [])].map(k => <Select key={k} title={label(k)} value={value[k] || ''} onChange={v => update(k, v)} options={[{ value: '', label: 'All' }, ...unique(rows, k)]} />)}
    <Select title="Outcome" value={value.outcome || ''} onChange={v => update('outcome', v)} options={[{ value: '', label: 'All' }, 'Sparing', 'No observed sparing', 'Outside binary analysis', { value: 'mixed', label: 'Mixed endpoint outcomes' }]} />
    <button className="btn-secondary self-end" onClick={() => onChange({})}>Reset filters</button>
  </div>
}
export function BarSummary({ rows, title, valueKey = 'percent', domain = [0, 100], showCI = false, color }) {
  const data = rows.map(r => ({ ...r, [valueKey]: Number(r[valueKey]), error: num(r.CI_low) !== null && num(r.CI_high) !== null ? [Number(r[valueKey]) - Number(r.CI_low), Number(r.CI_high) - Number(r[valueKey])] : undefined }))
  return <section className="card min-w-0"><h3 className="font-semibold text-lg mb-4">{title}</h3>{!data.length ? <p>No data in this selection.</p> : <ResponsiveContainer width="100%" height={Math.max(230, data.length * 45 + 45)}><BarChart data={data} layout="vertical" margin={{ left: 0, right: 28, bottom: 18, top: 5 }}><CartesianGrid horizontal={false} stroke="#e2e8f0" /><XAxis type="number" domain={domain} tick={{ fontSize: 12 }} label={{ value: valueKey === 'percent' ? 'Comparisons with sparing (%)' : valueKey, position: 'bottom', offset: 0, fontSize: 12 }} /><YAxis dataKey="name" type="category" width={135} tick={{ fontSize: 12 }} /><Tooltip content={({ active, payload }) => active && payload?.length ? <div className="chart-tooltip"><strong>{payload[0].payload.name}</strong><p>{fmt(payload[0].payload[valueKey], 1)}{valueKey === 'percent' ? '%' : ''}</p>{payload[0].payload.n !== undefined && <p>{payload[0].payload.yes ?? payload[0].payload.sparing} / {payload[0].payload.n}; {payload[0].payload.publications} publications</p>}{showCI && <p>95% CI: {fmt(payload[0].payload.CI_low)}–{fmt(payload[0].payload.CI_high)}</p>}</div> : null} /><Bar isAnimationActive={false} dataKey={valueKey} maxBarSize={28} radius={[0, 3, 3, 0]}>{data.map((r, i) => <Cell key={i} fill={color || COLORS[i % COLORS.length]} />)}</Bar>{showCI && data.filter(r => r.error).map(r => <ReferenceLine key={r.name} segment={[{ x: Number(r.CI_low), y: r.name }, { x: Number(r.CI_high), y: r.name }]} stroke="#334155" strokeWidth={2} />)}</BarChart></ResponsiveContainer>}</section>
}
