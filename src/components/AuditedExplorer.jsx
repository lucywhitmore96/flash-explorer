import React, { useMemo, useState } from 'react'
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, ZAxis, CartesianGrid, Tooltip, Legend, ReferenceLine, BarChart, Bar, Cell, ErrorBar } from 'recharts'
import { aggregate, COLORS, fields, filterRows, fmt, label, num, outcome, parameterUnits, percent, pubs, selectRows, thresholdRule, unique } from '../utils/auditedData'
import { BarSummary, CI, DataTable, Filters, Heading, Note, Select, Stats, UnitSelect } from './ResearchUI'

const table = (data, key) => data.results[key]?.rows || []
const col = (...keys) => keys.map(key => ({ key, title: label(key) }))
const scopes = [{ value: 'SE', label: 'Single exposure' }, { value: 'SE+MD', label: 'Single exposure + multi-day' }]
const basicColumns = [
  ...col('record_id', 'citation_title', 'site', 'particle_group', 'regimen', 'dose_per_fraction_Gy'),
  { key: 'nts', title: 'Normal-tissue outcome', render: r => <span className={r.nts === true ? 'badge-yes' : r.nts === false ? 'badge-no' : 'badge-na'}>{outcome(r)}{r.mixed_outcomes === 'True' ? ' · mixed endpoints' : ''}</span> },
]

export function Overview({ data }) {
  const [unit, setUnit] = useState('conditions')
  const rows = selectRows(data, unit)
  const c = data.manifest.counts
  const yes = rows.filter(r => r.nts).length
  return <>
    <div className="hero mb-6"><div className="eyebrow">In vivo FLASH evidence</div><h2>Explore when sparing occurs.<br /><span>And how much protection is observed.</span></h2><p>Delivery, dose, fractionation and biological context across the audited literature through October 2026.</p></div>
    <Stats items={[[ 'Active records', c.activeRecords, `${c.activePublications} contributing publications` ], ['Endpoint comparisons', c.endpointComparisons, '79 publications with binary outcomes'], ['Pooled conditions', c.pooledConditions, 'Linked endpoints within one setting'], ['Publication catalogue', c.cataloguedPublications, 'Includes non-binary and archived evidence']]} />
    <div className="flex flex-wrap items-end gap-5 mb-5"><UnitSelect value={unit} onChange={setUnit} /><div className="pb-1"><strong className="text-2xl text-flash-700">{percent(yes / rows.length)}</strong><span className="ml-2 text-slate-600">{yes}/{rows.length} reporting sparing · {pubs(rows)} publications</span></div></div>
    <Note>{unit === 'conditions' ? 'A pooled condition is positive if any linked endpoint showed sparing. Of 383 conditions, 210 had sparing at all evaluable endpoints, 44 had mixed outcomes and 129 had no observed sparing.' : 'Separate endpoints preserve differences between tissues, tests and assessment times. Several endpoints can come from the same animals or irradiation setting.'} These percentages describe the literature; they are not prediction accuracy or the probability of protection in a new experiment.</Note>
    <div className="grid lg:grid-cols-2 gap-5"><BarSummary title="Sparing by tissue" rows={aggregate(rows.map(r => ({ ...r, overviewSite: ['GI', 'Skin', 'Brain/CNS', 'Lung'].includes(r.site) ? r.site : 'Other tissues / outcomes' })), 'overviewSite')} /><BarSummary title="Sparing by beam type" rows={aggregate(rows, 'particle_group')} /></div>
    <div className="card mt-5"><h3 className="text-lg font-semibold mb-2">What is included?</h3><p className="leading-relaxed text-slate-600">Full publications and preprints describing nonhuman in vivo irradiation with an interpretable conventional comparator, including supported conventional dose–response comparisons. Tumour and mechanistic observations remain in the database; eligibility for binary normal-tissue analysis is recorded separately.</p><p className="leading-relaxed text-slate-600 mt-3">Records retain reported and calculable parameters with their source notes. Missing or unresolved values remain missing. Publication and shared-cohort grouping is preserved for validation. This is an evidence map, without a claim of exhaustive systematic-review coverage.</p></div>
  </>
}

export function Records({ data, queryMode = false }) {
  const [unit, setUnit] = useState(queryMode ? 'conditions' : 'records')
  const [filter, setFilter] = useState({})
  const [rangeField, setRangeField] = useState('dose_per_fraction_Gy')
  const [min, setMin] = useState('')
  const [max, setMax] = useState('')
  const all = selectRows(data, unit)
  const rows = useMemo(() => filterRows(all, { ...filter, rangeField, min, max }), [all, filter, rangeField, min, max])
  const evaluable = rows.filter(r => r.nts !== null)
  const yes = evaluable.filter(r => r.nts).length
  return <>
    <Heading title={queryMode ? 'Build a research query' : 'Explore the complete records'}>{queryMode ? 'Combine delivery and biological settings, then inspect the observations behind the result.' : 'Every active record is searchable. Expand a row for beam parameters, conventional comparator, endpoint, timing, sex, original measurements and provenance.'}</Heading>
    <div className="card mb-5"><UnitSelect value={unit} onChange={setUnit} records /><Filters rows={all} value={filter} onChange={setFilter} extra />
      <div className="flex flex-wrap gap-3 items-end mt-4"><Select title="Numeric range" value={rangeField} onChange={setRangeField} options={Object.entries(fields).filter(([k]) => /Gy|_us|_Hz|_pulses|_time_s|cm2/.test(k)).map(([value, title]) => ({ value, label: title }))} /><label className="control"><span>Minimum (inclusive)</span><input type="number" value={min} onChange={e => setMin(e.target.value)} placeholder="Any" /></label><label className="control"><span>Maximum (inclusive)</span><input type="number" value={max} onChange={e => setMax(e.target.value)} placeholder="Any" /></label><button className="btn-secondary" onClick={() => { setMin(''); setMax('') }}>Clear range</button></div>
    </div>
    <Stats items={[[ 'Matching records', rows.length, unit === 'conditions' ? 'Pooled conditions' : 'Source-linked comparisons' ], ['Publications', pubs(rows), 'Unique publication IDs'], ['Binary-evaluable', evaluable.length, 'Other outcomes retained separately'], ['Observed sparing', evaluable.length ? percent(yes / evaluable.length) : '—', `${yes}/${evaluable.length} evaluable`]]} />
    {unit === 'archive' && <Note>These 41 records are excluded from active analyses. Their exclusion reasons remain visible; they are never counted as negative outcomes.</Note>}
    {unit === 'conditions' && <Note>Expand “Linked record IDs” to trace the underlying endpoints. Dose, beam and schedule values belong to this condition; any sparing at linked endpoints makes the condition positive.</Note>}
    <DataTable rows={rows} columns={basicColumns} title="Search titles, record IDs, parameters or source notes" />
  </>
}

export function Physics({ data }) {
  const [unit, setUnit] = useState('conditions')
  const [filter, setFilter] = useState({})
  const [x, setX] = useState('flash_dose_per_pulse_Gy')
  const [y, setY] = useState('flash_avg_dose_rate_Gy_s')
  const [log, setLog] = useState(false)
  const all = selectRows(data, unit)
  const rows = filterRows(all, filter)
  const points = rows.filter(r => num(r[x]) !== null && num(r[y]) !== null && (!log || (Number(r[x]) > 0 && Number(r[y]) > 0))).map(r => ({ ...r, x: Number(r[x]), yAxis: Number(r[y]) }))
  const options = Object.keys(fields).filter(k => /^(flash_|dose_per|total_dose|field_cm2)/.test(k)).map(k => ({ value: k, label: fields[k] }))
  return <>
    <Heading title="The delivery parameter space">See the measured settings associated with sparing and non-sparing. Hover over a point to identify its publication and source record.</Heading>
    <div className="card mb-5"><div className="flex flex-wrap gap-4"><UnitSelect value={unit} onChange={setUnit} /><Select title="Horizontal axis" value={x} onChange={setX} options={options} /><Select title="Vertical axis" value={y} onChange={setY} options={options} /><Select title="Axis scale" value={log ? 'log' : 'linear'} onChange={v => setLog(v === 'log')} options={['linear', 'log']} /></div><Filters rows={all} value={filter} onChange={setFilter} /></div>
    <p className="text-sm text-slate-600 mb-3">{points.length} plotted of {rows.length} matching {unit}. {rows.length - points.length} lack a usable value on one or both axes{log ? ' (log scales require positive values)' : ''}.</p>
    <div className="card"><ResponsiveContainer width="100%" height={500}><ScatterChart margin={{ left: 18, right: 20, top: 15, bottom: 45 }}><CartesianGrid stroke="#e2e8f0" /><XAxis type="number" dataKey="x" name={label(x)} scale={log ? 'log' : 'linear'} domain={log ? ['auto', 'auto'] : [0, 'auto']} tickFormatter={v => fmt(v, 2)} label={{ value: label(x), position: 'bottom', offset: 20, fontSize: 13 }} /><YAxis type="number" dataKey="yAxis" name={label(y)} width={80} scale={log ? 'log' : 'linear'} domain={log ? ['auto', 'auto'] : [0, 'auto']} tickFormatter={v => fmt(v, 2)} label={{ value: label(y), angle: -90, position: 'insideLeft', offset: -12, fontSize: 13 }} /><Legend verticalAlign="top" height={35} /><Tooltip content={({ active, payload }) => { const r = payload?.[0]?.payload; return active && r ? <div className="chart-tooltip"><b>{r.record_id} · {r.site}</b><p>{r.citation_title}</p><p>{label(x)}: {fmt(r.x, 4)}</p><p>{label(y)}: {fmt(r.yAxis, 4)}</p><p>{outcome(r)}{r.mixed_outcomes === 'True' ? ' (mixed endpoints)' : ''}</p></div> : null }} />{[true, false].map((sparing, i) => <Scatter isAnimationActive={false} key={String(sparing)} name={sparing ? 'Sparing' : 'No observed sparing'} data={points.filter(r => r.nts === sparing)} fill={[COLORS[2], COLORS[3]][i]} fillOpacity={0.72} />)}</ScatterChart></ResponsiveContainer></div>
    <Note>Coordinates are the recorded values; coincident points may overlap. The experimental delivery series includes low-rate conditions used to investigate boundaries. A record’s presence does not itself classify that delivery as FLASH. Candidate thresholds are evaluated separately in the Thresholds tab.</Note>
    <DataTable rows={points} columns={[...col('record_id', 'citation_title', 'site'), ...col(x, ...(y !== x ? [y] : []))]} title="Search plotted records" />
  </>
}

export function Subgroups({ data }) {
  const [unit, setUnit] = useState('conditions')
  const [group, setGroup] = useState('regimen')
  const rows = selectRows(data, unit)
  const summary = aggregate(rows, group)
  const fractions = table(data, 'fraction_bins').filter(r => r.view === (unit === 'conditions' ? 'Pooled conditions' : 'Endpoints')).map(r => ({ ...r, name: `${r.bin} fractions` }))
  const windows = table(data, 'timing').map(r => ({ ...r, name: r.timing_window, yes: r.NTS }))
  return <>
    <Heading title="Schedule and experimental context">Compare pooled conditions with separate endpoints, and examine the tissues, beams and assessment times behind the overall results.</Heading>
    <div className="flex flex-wrap gap-4 mb-5"><UnitSelect value={unit} onChange={setUnit} /><Select title="Compare by" value={group} onChange={setGroup} options={['regimen', 'site', 'particle_group', 'sex', 'oxygen_group', 'anesthesia_group', 'endpoint_domain'].map(k => ({ value: k, label: label(k) }))} /></div>
    <div className="grid lg:grid-cols-2 gap-5"><BarSummary title={`Sparing by ${label(group).toLowerCase()}`} rows={summary} /><BarSummary title="Sparing by fraction count" rows={fractions} showCI /></div>
    <Note>Fraction-count bars use the saved 95% publication-group bootstrap intervals where at least five groups contribute. The 4–6 and ≥7 fraction categories have four and two publications, respectively, so their intervals were not estimated. The grouping chart shows descriptive point estimates. Multiple endpoints or conditions within a publication are not independent studies. Split and mixed schedules remain identifiable rather than being silently classified as single exposures.</Note>
    <DataTable rows={summary} columns={[...col('name', 'n', 'yes', 'publications'), { key: 'percent', title: 'Sparing (%)', render: r => fmt(r.percent, 1) }]} detail={false} />
    <div className="mt-6"><BarSummary title="When were outcomes assessed?" rows={windows} showCI /></div>
    <Note>Assessment windows use the corrected timing classification. Conditions are pooled within each window and can contribute to multiple windows, so these denominators do not sum to 383. Survival follow-up is separate from fixed-time tissue assessments.</Note>
  </>
}

export function Models({ data }) {
  const [scope, setScope] = useState('SE')
  const [family, setFamily] = useState('Primary matched')
  const [metric, setMetric] = useState('AUROC')
  const all = table(data, 'models')
  const rows = all.filter(r => r.scope === scope && r.family === family)
  const chart = rows.filter(r => r.model.startsWith('Context')).map(r => ({ ...r, value: Number(r[metric]), error: [Number(r[metric]) - Number(r[`${metric}_low`]), Number(r[`${metric}_high`]) - Number(r[metric])] }))
  const increments = table(data, 'increments').filter(r => r.scope === scope && r.family === family)
  return <>
    <Heading title="Does delivery add predictive information?">Electron models test whether temporal delivery parameters improve prediction beyond dose and tissue context in held-out publications.</Heading>
    <div className="flex flex-wrap gap-4 mb-5"><Select title="Schedule cohort" value={scope} onChange={setScope} options={scopes} /><Select title="Analysis" value={family} onChange={setFamily} options={unique(all, 'family')} /><Select title="Chart metric" value={metric} onChange={setMetric} options={['AUROC', 'BA']} /></div>
    <Stats items={[[ 'Conditions', rows[0]?.n || '—', 'Same observations within this comparison' ], ['Publications', rows[0]?.publications || '—', `${rows[0]?.groups || '—'} validation groups`], ['Validation', 'LOPO', 'Leave one publication/cohort group out'], ['Uncertainty', '95% CI', '1,000 group-bootstrap samples']]} />
    {chart.length > 0 && <div className="card mb-5"><ResponsiveContainer width="100%" height={360}><BarChart data={chart} margin={{ top: 25, right: 15, left: 0, bottom: 25 }}><CartesianGrid vertical={false} stroke="#e2e8f0" /><XAxis dataKey="model" tick={{ fontSize: 12 }} interval={0} /><YAxis domain={[0, 1]} /><ReferenceLine y={0.5} strokeDasharray="4 4" stroke="#94a3b8" /><Tooltip formatter={v => fmt(v, 3)} /><Bar isAnimationActive={false} dataKey="value" name={metric} maxBarSize={110}>{chart.map((r, i) => <Cell key={r.model} fill={COLORS[i % COLORS.length]} />)}<ErrorBar dataKey="error" width={6} stroke="#334155" /></Bar></BarChart></ResponsiveContainer></div>}
    <Note>Context includes dose per fraction and tissue, plus schedule in the expanded cohort. Fixed L2 logistic models use log-transformed positive predictors and training-only standardisation. All observations from a publication/shared cohort are held out together. AUROC measures ranking across predicted probabilities; balanced accuracy averages sensitivity and specificity at probability 0.5. Intervals resample held-out predictions by group without refitting.</Note>
    <DataTable rows={rows} columns={[...col('model', 'n', 'publications'), { key: 'AUROC', title: 'AUROC (95% CI)', render: r => <CI row={r} field="AUROC" /> }, { key: 'BA', title: 'Balanced accuracy (95% CI)', render: r => <CI row={r} percent /> }, { key: 'sensitivity', title: 'Sensitivity', render: r => percent(r.sensitivity) }, { key: 'specificity', title: 'Specificity', render: r => percent(r.specificity) }, { key: 'Brier', title: 'Brier score', render: r => fmt(r.Brier, 3) }]} searchable={false} />
    <h3 className="text-xl font-semibold mt-8 mb-3">Paired differences between models</h3><DataTable rows={increments} columns={[...col('model', 'reference'), { key: 'AUROC_difference', title: 'AUROC difference (95% CI)', render: r => <CI row={r} field="AUROC_difference" /> }, { key: 'BA_difference', title: 'BA difference (95% CI)', render: r => <CI row={r} field="BA_difference" /> }]} searchable={false} />
    <Note>The same bootstrap samples compare models on identical held-out observations. A positive AUROC difference favours the added predictor; an interval spanning zero includes no improvement. Performance varies with the cohort and outcome definition.</Note>
    <details className="card mt-5"><summary>Proton models</summary><p className="my-3 text-sm text-slate-600">Exploratory transportability across reported mean-rate definitions and delivery architectures. These models do not establish a universal proton dose-rate rule.</p><DataTable rows={table(data, 'proton_models')} columns={[...col('scope', 'kind', 'model', 'n', 'publications'), { key: 'AUROC', render: r => <CI row={r} field="AUROC" /> }, { key: 'BA', render: r => <CI row={r} percent /> }]} /></details>
  </>
}

export function Thresholds({ data }) {
  const [scope, setScope] = useState('Without fractionation')
  const [strategy, setStrategy] = useState('Maximum BA')
  const [quality, setQuality] = useState('Reviewed')
  const [doseScope, setDoseScope] = useState('Single exposure')
  const [site, setSite] = useState('Skin')
  const all = table(data, 'thresholds')
  const rows = all.filter(r => r.scope === scope && r.strategy === strategy && r.quality === quality)
  const doseRows = table(data, 'dose_rules').filter(r => r.schedule === doseScope && r.strategy === strategy)
  const rangeRows = table(data, 'dose_ranges').filter(r => r.site === site && r.view === 'Conditions within tissue' && r.stratification === 'site + particle_group + regimen')
  return <>
    <Heading title="Candidate delivery and dose boundaries">Explore fitted cutoff rules alongside their performance in held-out publications, then compare tissue-specific dose ranges.</Heading>
    <div className="flex flex-wrap gap-4 mb-5"><Select title="Electron schedule cohort" value={scope} onChange={setScope} options={unique(all, 'scope')} /><Select title="Rule selection" value={strategy} onChange={setStrategy} options={unique(all, 'strategy')} /><Select title="Parameter provenance" value={quality} onChange={setQuality} options={unique(all, 'quality')} /></div>
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">{rows.map(r => <div key={r.parameter} className="card border-t-4 border-t-flash-600"><p className="text-sm font-medium text-slate-600">{r.parameter}</p><strong className="block text-2xl my-2">{thresholdRule(r, parameterUnits[r.parameter])}</strong><p className="text-flash-700 font-semibold">{percent(r.BA)} balanced accuracy</p><p className="text-sm text-slate-500 mt-1">{r.n} comparisons · {r.publications} publications</p></div>)}</div>
    <Note>Cutoffs shown are fitted on the full selected cohort for description. Predictive scores come from five-fold cross-validation grouped by publication/shared cohort: cutoffs are selected using training data, then tested on held-out groups. The conservative rule targets ≥80% specificity in training; held-out specificity may be lower. These are exploratory dividing rules, not minimum requirements or safe-dose limits. Cohorts differ between parameters.</Note>
    <details className="card mb-5"><summary>Was an upper dose-rate limit or a min–max window tested?</summary><p className="text-sm leading-relaxed text-slate-600 mt-3">The delivery analysis tested one dividing line per parameter, allowing either a higher-than or lower-than rule. It did not fit a lower-and-upper window for average dose rate. The selected ≥40.25 Gy/s rule is a fitted classifier, not evidence that sparing occurs only above that rate, and it does not establish an upper limit. The tissue-specific windows below concern dose per fraction in Gy, not dose rate in Gy/s.</p></details>
    <DataTable rows={rows} columns={[...col('parameter'), { key: 'cutoff', title: 'Full-cohort rule', render: r => thresholdRule(r, parameterUnits[r.parameter]) }, { key: 'BA', title: 'Held-out BA (95% CI)', render: r => <CI row={r} percent /> }, { key: 'sensitivity', render: r => percent(r.sensitivity) }, { key: 'specificity', render: r => percent(r.specificity) }, { key: 'fold_cutoff_min', title: 'Training-fold cutoff range', render: r => `${fmt(r.fold_cutoff_min, 3)}–${fmt(r.fold_cutoff_max, 3)}` }, ...col('n', 'publications', 'curve_comparisons')]} searchable={false} />
    <h3 className="text-xl font-semibold mt-8 mb-4">Dose per fraction, by tissue</h3>
    <Select title="Dose-rule schedule cohort" value={doseScope} onChange={setDoseScope} options={unique(table(data, 'dose_rules'), 'schedule')} />
    <div className="mt-4"><DataTable rows={doseRows} columns={[...col('site', 'model'), { key: 'cutoff', title: 'Fitted rule (Gy/fraction)', render: r => thresholdRule(r, 'Gy') }, { key: 'BA', title: 'Held-out BA (95% CI)', render: r => <CI row={r} percent /> }, ...col('n', 'publications'), { key: 'sensitivity', render: r => percent(r.sensitivity) }, { key: 'specificity', render: r => percent(r.specificity) }]} searchable={false} /></div>
    <Note>Dose rules distinguish reported sparing from non-sparing. A non-sparing result may reflect little injury in either group, injury in both, or a non-responsive endpoint. The direction can be “≤” as well as “≥”; do not interpret every cutoff as a minimum FLASH dose. See quantitative injury outcomes to distinguish measured injury from a binary result.</Note>
    <h3 className="text-xl font-semibold mt-8 mb-4">Observed dose ranges</h3><Select title="Tissue" value={site} onChange={setSite} options={unique(table(data, 'dose_ranges'), 'site')} />
    <div className="mt-4"><DataTable rows={rangeRows} columns={[...col('regimen', 'particle_group', 'outcome', 'n', 'publications'), { key: 'dose_per_fraction_min_Gy', title: 'Observed Gy/fraction', render: r => `${fmt(r.dose_per_fraction_min_Gy)}–${fmt(r.dose_per_fraction_max_Gy)}` }, { key: 'total_dose_min_Gy', title: 'Observed total Gy', render: r => `${fmt(r.total_dose_min_Gy)}–${fmt(r.total_dose_max_Gy)}` }]} /></div>
    <Note>Observed minima and maxima are sampled ranges, not validated thresholds. Supporting results include endpoint-specific ranges, fold-specific cutoffs, joint DPP/rate rules and cohorts with insufficient evidence for fitting.</Note>
  </>
}

export function Biology({ data }) {
  const [view, setView] = useState('severity')
  const [site, setSite] = useState('All')
  const [dmfUnit, setDmfUnit] = useState('dmf')
  const all = table(data, view === 'dmf' ? dmfUnit : view)
  const siteKey = view === 'dmf' ? 'tissue' : 'site'
  const rows = all.filter(r => site === 'All' || r[siteKey] === site)
  const severity = Object.values(rows.reduce((groups, r) => {
    const x = num(r.functional_toxicity_severity_conv), y = num(r.functional_toxicity_severity_flash)
    const key = `${x}/${y}`
    if (x !== null && y !== null) { if (!groups[key]) groups[key] = { x, y, n: 0 }; groups[key].n++ }
    return groups
  }, {}))
  const events = rows.map(r => ({ ...r, x: 100 * Number(r.CONV_proportion), y: 100 * Number(r.FLASH_proportion) }))
  const dmf = rows.filter(r => num(r.DMF) !== null).map((r, i) => ({ ...r, x: Number(r.DMF), y: i + 1 }))
  return <>
    <Heading title="How much protection was observed?">Keep ordinal severity, animal event risks and dose modification separate. They answer different biological questions.</Heading>
    <div className="flex flex-wrap gap-4 mb-5"><Select title="Outcome measure" value={view} onChange={v => { setView(v); setSite('All') }} options={[{ value: 'severity', label: 'Paired severity categories' }, { value: 'events', label: 'Animal event risks' }, { value: 'dmf', label: 'Dose-modifying factors' }]} /><Select title="Tissue" value={site} onChange={setSite} options={['All', ...unique(all, siteKey)]} />{view === 'dmf' && <Select title="DMF representation" value={dmfUnit} onChange={v => { setDmfUnit(v); setSite('All') }} options={[{ value: 'dmf', label: 'Distinct eligible estimates' }, { value: 'dmf_links', label: 'All arm-linked source records' }]} />}</div>
    {view === 'severity' && <><Stats items={[[ 'Paired comparisons', rows.length, 'Mapped categories from 27 publications overall' ], ['Lower category', rows.filter(r => Number(r.functional_toxicity_severity_flash) < Number(r.functional_toxicity_severity_conv)).length, 'Less severe with FLASH'], ['Unchanged category', rows.filter(r => Number(r.functional_toxicity_severity_flash) === Number(r.functional_toxicity_severity_conv)).length, 'Differences within a category can remain'], ['Higher category', rows.filter(r => Number(r.functional_toxicity_severity_flash) > Number(r.functional_toxicity_severity_conv)).length, 'More severe with FLASH']]} /><div className="card"><ResponsiveContainer width="100%" height={400}><ScatterChart margin={{ left: 25, bottom: 35, top: 15, right: 30 }}><CartesianGrid stroke="#e2e8f0" /><XAxis dataKey="x" type="number" domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} label={{ value: 'CONV severity category', position: 'bottom', offset: 18 }} /><YAxis dataKey="y" type="number" domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} label={{ value: 'FLASH severity category', angle: -90, position: 'insideLeft' }} /><ZAxis dataKey="n" range={[150, 1400]} /><ReferenceLine segment={[{ x: 0, y: 0 }, { x: 5, y: 5 }]} stroke="#94a3b8" strokeDasharray="4 4" /><Tooltip content={({ active, payload }) => active && payload?.length ? <div className="chart-tooltip">CONV {payload[0].payload.x} → FLASH {payload[0].payload.y}<br />{payload[0].payload.n} comparisons</div> : null} /><Scatter isAnimationActive={false} data={severity} fill={COLORS[2]} fillOpacity={0.8} /></ScatterChart></ResponsiveContainer><p className="text-sm text-slate-600">Circle area shows the number of comparisons. Points below the diagonal have a lower FLASH category; category steps do not represent equal amounts of injury.</p></div><Note>Each category describes a measured endpoint at its assessment time, not overall animal health. These are project-assigned ordinal categories, not animal-level mean grades. Native grades, mapping notes and sources remain available in each record and in Supporting results.</Note><DataTable rows={rows} columns={col('record_id', 'site', 'functional_toxicity_severity_conv', 'functional_toxicity_severity_flash', 'followup_time', 'category_comparison')} /></>}
    {view === 'events' && <><div className="card"><ResponsiveContainer width="100%" height={410}><ScatterChart margin={{ left: 25, bottom: 35, top: 20, right: 25 }}><CartesianGrid stroke="#e2e8f0" /><XAxis dataKey="x" type="number" domain={[0, 100]} label={{ value: 'CONV event risk (%)', position: 'bottom', offset: 18 }} /><YAxis dataKey="y" type="number" domain={[0, 100]} label={{ value: 'FLASH event risk (%)', position: 'insideLeft', angle: -90 }} /><ReferenceLine segment={[{ x: 0, y: 0 }, { x: 100, y: 100 }]} stroke="#64748b" strokeDasharray="4 4" /><Tooltip content={({ active, payload }) => { const r = payload?.[0]?.payload; return active && r ? <div className="chart-tooltip"><b>{r.record_id} · {r.endpoint}</b><p>CONV {r.CONV_events}/{r.CONV_n}; FLASH {r.FLASH_events}/{r.FLASH_n}</p><p>{r.time}</p></div> : null }} /><Scatter isAnimationActive={false} data={events} fill={COLORS[0]} fillOpacity={0.65} /></ScatterChart></ResponsiveContainer></div><Note>Each point is a matched reported event comparison. Points below the diagonal indicate fewer events with FLASH. The table preserves animal denominators, observation time and qualifications, including survivor-only cohorts or shared controls. Risk differences and risk ratios are distinct from ordinal severity and survival-curve effects.</Note><DataTable rows={rows} columns={[...col('record_id', 'site', 'endpoint'), { key: 'FLASH_events', title: 'FLASH events / animals', render: r => `${fmt(r.FLASH_events)}/${fmt(r.FLASH_n)}` }, { key: 'CONV_events', title: 'CONV events / animals', render: r => `${fmt(r.CONV_events)}/${fmt(r.CONV_n)}` }, { key: 'reduction_pp', title: 'Reduction (percentage points)', render: r => fmt(r.reduction_pp, 1) }, ...col('time')]} /></>}
    {view === 'dmf' && <><Note>DMF is FLASH dose / CONV dose at an equivalent endpoint: values above 1 indicate a higher FLASH dose was needed for the same effect. The distinct-estimate view contains 18 eligible estimates from 13 publications. Arm-linked records preserve source links and qualified estimates; repeated links to the same estimate are not independent DMFs. Expand rows for bounds, methods and limitations.</Note>{dmfUnit === 'dmf' && dmf.length > 0 && <div className="card"><ResponsiveContainer width="100%" height={Math.max(320, Math.min(650, dmf.length * 24))}><ScatterChart margin={{ left: 5, bottom: 35, top: 10, right: 20 }}><CartesianGrid stroke="#e2e8f0" /><XAxis dataKey="x" type="number" domain={[0, 'auto']} label={{ value: 'Dose-modifying factor', position: 'bottom', offset: 18 }} /><YAxis dataKey="y" type="number" hide /><ReferenceLine x={1} stroke="#64748b" strokeDasharray="4 4" /><Legend verticalAlign="top" /><Tooltip content={({ active, payload }) => { const r = payload?.[0]?.payload; return active && r ? <div className="chart-tooltip"><b>{r.source_label || r.record_id}</b><p>{r.tissue}: DMF {fmt(r.DMF, 3)}</p><p>{r.endpoint}</p><p>{r.short_qualification || r.evidence_class}</p></div> : null }} />{unique(dmf, 'tissue').map((t, i) => <Scatter isAnimationActive={false} key={t} name={t} data={dmf.filter(r => r.tissue === t)} fill={COLORS[i % COLORS.length]} />)}</ScatterChart></ResponsiveContainer></div>}<DataTable rows={rows} columns={col('record_id', 'source_label', 'tissue', 'DMF', 'regimen', 'endpoint', 'short_qualification')} /></>}
  </>
}

export function Publications({ data }) {
  const [view, setView] = useState('all')
  const rows = data.publications.filter(r => view === 'all' || (view === 'active' ? r.active_records > 0 : view === 'binary' ? r.binary_endpoints > 0 : r.binary_endpoints === 0))
  return <><Heading title="Publication catalogue">Trace all 104 publications, including tumour and mechanistic studies without eligible binary normal-tissue outcomes.</Heading><Select title="Publication subset" value={view} onChange={setView} options={[{ value: 'all', label: 'All 104 catalogued publications' }, { value: 'active', label: '101 contributing active records' }, { value: 'binary', label: '79 with binary normal-tissue outcomes' }, { value: 'nonbinary', label: 'Without binary normal-tissue outcomes' }]} /><div className="mt-5"><DataTable rows={rows} columns={[...col('study_id'), { key: 'title', title: 'Publication', render: r => r.doi?.startsWith('10.') ? <a className="text-flash-700 hover:underline" target="_blank" rel="noreferrer" href={`https://doi.org/${r.doi}`}>{r.title}</a> : r.title }, ...col('FLASH_beam_types', 'active_records', 'binary_endpoints', 'pooled_conditions', 'status')]} title="Search author, title, DOI or study ID" /></div><Note>Publication counts and validation-group counts can differ when reports share cohorts. The archive preserves excluded records and source reasons. Studies may contribute to more than one beam or schedule category.</Note></>
}

export function SupportingResults({ data }) {
  const [key, setKey] = useState('reporting')
  const source = data.results[key]
  return <><Heading title="Supporting results and source evidence">Explore the complete imported result tables, including provenance, model membership, reporting completeness and sensitivity analyses.</Heading><Select title="Result table" value={key} onChange={setKey} options={Object.entries(data.results).map(([value, v]) => ({ value, label: v.label }))} /><Note>{key === 'reporting' ? 'Availability includes reported values, calculations and explicitly qualified estimates. It is not a claim that every value was directly reported by the source publication.' : 'Each table retains its own cohort and analysis unit. Expand any row for all fields, identifiers, qualifications and source locations. Blank cells mean unavailable or not applicable, never zero.'}</Note><DataTable key={key} rows={source.rows} columns={key === 'reporting' ? col('beam', 'parameter', 'active_records', 'numeric_values', 'percent', 'publications_with_value') : undefined} title="Search this result table" /><details className="card mt-6"><summary>Release provenance and definitions</summary><div className="space-y-3 mt-4 text-sm text-slate-600">{Object.entries(data.manifest.definitions).map(([k, v]) => <p key={k}><b>{label(k)}.</b> {v}</p>)}<p>Data release: 25 November 2026. Website release: 30 November 2026. Source file hashes are recorded in the release manifest. The September release remains preserved.</p></div></details></>
}
