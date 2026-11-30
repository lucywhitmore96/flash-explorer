export const RELEASE = 'audited-2026-11-25'
export const COLORS = ['#3b8fb5', '#f3b322', '#45af89', '#ed6b58', '#8074b7', '#718096']
export const num = value => value === null || value === undefined || String(value).trim() === '' || !Number.isFinite(Number(value)) ? null : Number(value)
export const fmt = (value, digits = 2) => num(value) === null ? '—' : Math.abs(Number(value)) > 0 && Math.abs(Number(value)) < 10 ** -digits ? Number(value).toExponential(2) : Number(value).toLocaleString('en-US', { maximumFractionDigits: digits })
export const percent = (value, digits = 1) => num(value) === null ? '—' : `${(Number(value) * 100).toFixed(digits)}%`
export const unique = (rows, field) => [...new Set(rows.map(r => r[field]).filter(v => v !== undefined && v !== null && v !== ''))].sort()
export const pubs = rows => unique(rows, 'publication_id').length
export const fields = {
  total_dose_Gy: 'Total dose (Gy)', dose_per_fraction_Gy: 'Dose per fraction (Gy)',
  flash_avg_dose_rate_Gy_s: 'Average dose rate (Gy/s)', flash_dose_per_pulse_Gy: 'Dose per pulse (Gy)',
  flash_inst_dose_rate_Gy_s: 'Intrapulse dose rate (Gy/s)', flash_prf_Hz: 'Pulse repetition frequency (Hz)',
  flash_pulse_width_us: 'Pulse width (µs)', flash_num_pulses: 'Pulse count', flash_irradiation_time_s: 'Exposure duration (s)',
  field_cm2: 'Field area (cm²)', conv_avg_dose_rate_Gy_s: 'CONV average dose rate (Gy/s)',
  conv_dose_per_pulse_Gy: 'CONV dose per pulse (Gy)', conv_total_dose_Gy: 'CONV total dose (Gy)',
  record_id: 'Record ID', publication_id: 'Publication ID', study_id: 'Study ID', study_group: 'Validation group',
  citation_title: 'Publication', particle_group: 'Beam', regimen: 'Schedule', nts: 'Normal-tissue sparing',
  site: 'Tissue', endpoint_domain: 'Endpoint', followup_time: 'Follow-up', timing_window: 'Assessment window',
  functional_toxicity_severity_flash: 'FLASH severity category', functional_toxicity_severity_conv: 'CONV severity category',
}
export const label = key => fields[key] || key.replaceAll('_', ' ').replace(/^./, s => s.toUpperCase())
export const outcome = r => r.nts === true ? 'Sparing' : r.nts === false ? 'No observed sparing' : 'Outside binary analysis'
export function selectRows(data, unit = 'conditions') {
  return unit === 'conditions' ? data.conditions : unit === 'endpoints' ? data.records.filter(r => r.binary_eligible) : unit === 'archive' ? data.records.filter(r => !r.active) : data.records.filter(r => r.active)
}
export function filterRows(rows, filter) {
  return rows.filter(r => {
    for (const key of ['site', 'particle_group', 'regimen', 'sex', 'endpoint_domain', 'timing_window']) {
      if (filter[key] && r[key] !== filter[key]) return false
    }
    if (filter.outcome && (filter.outcome === 'mixed' ? r.mixed_outcomes !== 'True' : outcome(r) !== filter.outcome)) return false
    if (filter.query && !Object.values(r).join(' ').toLowerCase().includes(filter.query.toLowerCase())) return false
    if (filter.rangeField && (filter.min !== '' || filter.max !== '')) {
      const value = num(r[filter.rangeField])
      if (value === null) return false
      if (filter.min !== '' && value < Number(filter.min)) return false
      if (filter.max !== '' && value > Number(filter.max)) return false
    }
    return true
  })
}
export function aggregate(rows, key) {
  const groups = new Map()
  for (const r of rows) {
    if (r.nts === null || r.nts === undefined) continue
    const name = r[key] || 'Unreported'
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name).push(r)
  }
  return [...groups].map(([name, items]) => ({ name, n: items.length, yes: items.filter(r => r.nts).length,
    percent: 100 * items.filter(r => r.nts).length / items.length, publications: pubs(items) })).sort((a, b) => b.n - a.n)
}
export function thresholdRule(row, unit = '') {
  if (row.model === 'Dose window') return `${row.lower_Gy === '-inf' ? '−∞' : fmt(row.lower_Gy, 3)}–${row.upper_Gy === 'inf' ? '∞' : fmt(row.upper_Gy, 3)} Gy`
  return `${row.direction === 'high' ? '≥' : '≤'} ${fmt(row.cutoff, 3)}${unit ? ` ${unit}` : ''}`
}
export const parameterUnits = { DPP: 'Gy/pulse', 'Average dose rate': 'Gy/s', 'Dose per fraction': 'Gy', 'Exposure duration': 's', 'Pulse width': 'µs', 'Pulse count': 'pulses', 'Pulse repetition frequency': 'Hz', 'Intrapulse dose rate': 'Gy/s' }
