import React, { useEffect, useRef, useState } from 'react'
import { Plus, Copy, Download, Upload, ChevronRight, ChevronLeft, Check, FileText, Trash2 } from 'lucide-react'
import { Heading, Note } from './ResearchUI'
import { DRAFT_KEY, newDraft, newGroup, newOutcome, duplicateGroup, readDraft, validateStudy, formatSubmission, issueLink, fieldLabels, STUDY_FIELDS, GROUP_FIELDS, BEAM_FIELDS, OUTCOME_FIELDS } from '../utils/studySubmission'

const beamOptions = ['Electron', 'Proton', 'Photon / X-ray', 'Heavy ion', 'Other', 'Not reported']
const schedules = ['Single exposure', 'Intra-day split dose', 'Multi-day fractionation', 'Mixed FLASH / CONV', 'Reirradiation', 'Other / unresolved']
function Field({ label, value, onChange, options, placeholder, wide = false, multiline = false, required = false }) {
  const id = React.useId()
  return <div className={`submission-field ${wide ? 'sm:col-span-2' : ''}`}>
    <label htmlFor={id}>{label}{required && <span className="text-flash-700"> *</span>}</label>
    {options ? <select id={id} value={value} onChange={e => onChange(e.target.value)}><option value="">Choose…</option>{options.map(o => <option key={o}>{o}</option>)}</select>
      : multiline ? <textarea id={id} rows={3} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
      : <input id={id} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />}
  </div>
}
function Fields({ values, onChange, definitions }) {
  return <div className="grid sm:grid-cols-2 gap-4">{definitions.map(([key, label, config = {}]) => <Field key={key} label={label} value={values[key]} onChange={value => onChange(key, value)} {...config} />)}</div>
}
function More({ title, children }) { return <details className="submission-more"><summary>{title}</summary><div className="pt-4">{children}</div></details> }
const deliveryBasics = [
  ['beam', 'Beam type', { options: beamOptions }], ['n', 'Group size (animals)', { placeholder: 'e.g. 10, NR or NA' }],
  ['dose', 'Total dose (Gy)'], ['dosePerFraction', 'Dose per fraction (Gy)'], ['fractions', 'Number of fractions / exposures'], ['schedule', 'Schedule', { options: schedules }],
  ['interval', 'Split / inter-fraction timing', { placeholder: 'e.g. 24 h or two exposures 5 min apart' }], ['meanRate', 'Mean dose rate (Gy/s)'],
]
const pulseFields = [['dpp', 'Dose per pulse (Gy)'], ['width', 'Pulse width (µs)'], ['frequency', 'Repetition frequency (Hz)'], ['pulses', 'Pulse count'], ['duration', 'Irradiation time (s)'], ['intrapulse', 'Intrapulse dose rate (Gy/s)'], ['rateDefinition', 'Dose-rate definition', { wide: true, placeholder: 'e.g. dose / elapsed delivery time, spot or field average' }]]
const beamDetails = [['energy', 'Energy (MeV)'], ['machine', 'Machine'], ['delivery', 'Delivery mode'], ['field', 'Field shape / dimensions', { placeholder: 'Include units' }], ['area', 'Field area (cm²)'], ['volume', 'Irradiated volume (cm³)'], ['depth', 'Depth / position', { placeholder: 'Include units' }], ['spotCount', 'Spot count'], ['spotDwell', 'Spot dwell time (ms)'], ['scan', 'Scanning / repainting timing'], ['priorDose', 'Previous irradiation'], ['other', 'Other beam parameters', { multiline: true, wide: true }]]
function Delivery({ title, values, onChange }) {
  return <section className="min-w-0 border border-slate-200 rounded-xl p-4 bg-white"><h4 className="text-lg font-semibold mb-4">{title}</h4><Fields values={values} onChange={onChange} definitions={deliveryBasics} /><More title="Pulse structure"><Fields values={values} onChange={onChange} definitions={pulseFields} /></More><More title="Machine, field and scanned-beam details"><Fields values={values} onChange={onChange} definitions={beamDetails} /></More><More title="Sources and calculations"><Field label="Reported / calculated / estimated values and sources" value={values.provenance} onChange={v => onChange('provenance', v)} multiline placeholder="Identify calculated or estimated values, inputs, formula and source page / figure / supplement." /></More></section>
}
function Outcome({ outcome, index, onChange, onRemove, removable }) {
  return <section className="border border-slate-200 rounded-xl p-4 bg-white mt-3" aria-label={`Outcome ${index + 1}`}><div className="flex justify-between items-center mb-3"><h4 className="font-semibold">Outcome {index + 1}</h4>{removable && <button type="button" className="text-sm text-slate-500 hover:text-red-700" onClick={onRemove}>Remove outcome</button>}</div>
    <Fields values={outcome} onChange={onChange} definitions={[
      ['endpoint', 'Endpoint', { placeholder: 'e.g. fibrosis, cognition, crypt count, tumour growth' }],
      ['domain', 'Outcome type', { options: ['Normal tissue: functional', 'Normal tissue: structural / histological', 'Normal tissue: other / mixed', 'Survival', 'Tumour response', 'Mechanistic', 'Other / unresolved'] }],
      ['time', 'Assessment time', { placeholder: 'e.g. 8 weeks after irradiation' }],
      ['result', 'FLASH relative to CONV', { options: ['Less normal-tissue injury / better function', 'No observed difference', 'More normal-tissue injury / worse function', 'Mixed outcomes', 'Timing difference only', 'Not investigated', 'Tumour response: better', 'Tumour response: equivalent within stated margin', 'Tumour response: no detected difference', 'Tumour response: worse', 'Other / unresolved'] }],
      ['flashValue', 'FLASH value'], ['convValue', 'CONV value'], ['units', 'Units / scale'], ['source', 'Source location', { placeholder: 'Figure, table, page or supplement' }],
    ]} />
    <More title="Event counts, grades, DMF and uncertainty"><Fields values={outcome} onChange={onChange} definitions={[
      ['uncertainty', 'Uncertainty / statistical comparison', { wide: true }], ['eventsFlash', 'FLASH events'], ['nFlash', 'FLASH assessed animals'], ['eventsConv', 'CONV events'], ['nConv', 'CONV assessed animals'],
      ['grades', 'Original grades / distributions', { wide: true, multiline: true }], ['dmf', 'DMF'], ['dmfConvention', 'DMF ratio convention / isoeffect'], ['dmfUncertainty', 'DMF uncertainty / fit', { wide: true }],
    ]} /></More>
    <Field label="Outcome notes" value={outcome.notes} onChange={v => onChange('notes', v)} multiline placeholder="Timing differences, survivor-only assessments, mixed findings or unresolved attribution." />
  </section>
}
function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function ReviewTable({ values, fields }) {
  const present = fields.filter(k => values[k] !== '' && values[k] != null)
  return present.length ? <dl className="divide-y divide-slate-100 mb-5">{present.map(k => <div key={k} className="grid sm:grid-cols-[12rem_1fr] gap-1 sm:gap-4 py-2 text-sm"><dt className="text-slate-500">{fieldLabels[k]}</dt><dd className="whitespace-pre-wrap break-words text-slate-800 min-w-0">{values[k]}</dd></div>)}</dl> : <p className="text-sm text-slate-500 mb-4">Not supplied.</p>
}
function ReviewSummary({ draft }) {
  return <><ReviewTable values={draft} fields={STUDY_FIELDS} />{draft.groups.map((g, i) => <section key={g.id} className="border-t border-slate-200 pt-5 mt-5"><h5 className="font-semibold text-lg mb-3">Treatment group {i + 1}</h5><ReviewTable values={g} fields={GROUP_FIELDS} />{[['flash', 'FLASH delivery'], ['conv', 'Conventional comparator']].map(([k, title]) => <div key={k}><h6 className="font-semibold text-flash-800 mb-2">{title}</h6><ReviewTable values={g[k]} fields={BEAM_FIELDS} /></div>)}{g.outcomes.map((o, j) => <div key={o.id}><h6 className="font-semibold text-flash-800 mb-2">Outcome {j + 1}</h6><ReviewTable values={o} fields={OUTCOME_FIELDS} /></div>)}</section>)}<p className="text-sm text-slate-500">Unfilled fields are not supplied. They are not zero or confirmation that a value was not reported.</p></>
}
function initialDraft() {
  try { const saved = localStorage.getItem(DRAFT_KEY); return saved ? { draft: readDraft(saved), restored: true } : { draft: newDraft() } }
  catch { return { draft: newDraft(), error: 'The saved draft could not be opened. Download the saved draft before replacing it.' } }
}
export default function ContributeStudy() {
  const [initial] = useState(initialDraft)
  const [draft, setDraft] = useState(initial.draft)
  const [step, setStep] = useState(0)
  const [message, setMessage] = useState(initial.restored ? 'Your saved draft has been restored.' : '')
  const [storageError, setStorageError] = useState(initial.error || '')
  const [saveBlocked, setSaveBlocked] = useState(Boolean(initial.error))
  const [errors, setErrors] = useState([])
  const [agreed, setAgreed] = useState(false)
  const [copied, setCopied] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(null)
  const inputRef = useRef(null), stepRef = useRef(null)
  const visibleErrors = errors.length ? validateStudy(draft) : []
  const body = formatSubmission(draft), link = issueLink(draft), longSubmission = link.length > 7000, attachmentNeeded = body.length > 60000
  useEffect(() => {
    setCopied(false); setAgreed(false)
    if (saveBlocked) return
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); setStorageError('') }
    catch { setStorageError('Browser saving is unavailable. Download a draft to keep your work.') }
  }, [draft, saveBlocked])
  const change = (key, value) => setDraft(d => ({ ...d, [key]: value }))
  const updateGroup = (id, fn) => setDraft(d => ({ ...d, groups: d.groups.map(g => g.id === id ? fn(g) : g) }))
  const move = target => { const problems = target > 0 ? validateStudy(draft) : []; setErrors(problems); if (!problems.length) { setStep(target); setTimeout(() => { stepRef.current?.focus(); stepRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }) }, 0) } }
  async function importDraft(event) {
    const file = event.target.files?.[0]; if (!file) return
    try {
      if (file.size > 2_000_000) throw new Error('Please choose a file smaller than 2 MB.')
      const next = readDraft(await file.text())
      if (!window.confirm('Replace the draft shown here with this file? Download your current draft first if you want to keep both.')) return
      setSaveBlocked(false); setDraft(next); setStep(0); setErrors([]); setMessage('Draft imported. Review the study and treatment groups.');
    } catch (err) { setMessage(`Could not import draft: ${err.message}`) }
    finally { event.target.value = '' }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(body); setCopied(true); setMessage('Copied. Open GitHub and paste into the issue description, then review and submit there.') }
    catch { setMessage('Copying is unavailable in this browser. Use Download submission, then copy that text into the GitHub issue description.') }
  }
  return <>
    <Heading title="Contribute a study">Start with the report. Add experimental details using short fields, or send the report for review and extraction.</Heading>
    <div className="submission-toolbar"><span className="text-sm text-slate-600">{storageError || 'Draft saved automatically in this browser. Nothing is sent yet.'}</span><div className="flex flex-wrap gap-2">
      <button className="btn-secondary flex items-center gap-2" onClick={() => download('FLASH-study-draft.json', saveBlocked ? localStorage.getItem(DRAFT_KEY) || '{}' : JSON.stringify(draft, null, 2), 'application/json')}><Download size={16} />Download draft</button>
      <button className="btn-secondary flex items-center gap-2" onClick={() => inputRef.current?.click()}><Upload size={16} />Import draft</button><button className="btn-secondary" onClick={() => { if (window.confirm('Start a new draft? Download the current draft first to keep a copy.')) { setSaveBlocked(false); setDraft(newDraft()); setStep(0); setErrors([]); setMessage('New draft started.') } }}>New draft</button><input ref={inputRef} type="file" accept=".json,application/json" className="hidden" aria-label="Import study draft" onChange={importDraft} />
    </div></div>
    <ol className="grid grid-cols-3 gap-2 my-6" aria-label="Submission steps">{['Study', 'Treatment groups', 'Review'].map((title, i) => <li key={title}><button aria-current={step === i ? 'step' : undefined} className={`submission-step ${step === i ? 'bg-flash-50 border-flash-600 text-flash-800' : 'bg-white border-slate-200 text-slate-500'}`} onClick={() => move(i)}><span className="font-bold">{i + 1}</span><span>{title}</span></button></li>)}</ol>
    {message && <p role="status" className="text-sm text-flash-800 bg-flash-50 p-3 rounded-lg mb-4">{message}</p>}
    {!!visibleErrors.length && <div role="alert" className="rounded-lg bg-rose-50 text-rose-800 p-4 mb-4"><p className="font-semibold">A few details are needed:</p><ul className="list-disc ml-5 mt-2">{visibleErrors.map(e => <li key={e}>{e}</li>)}</ul></div>}
    <h3 ref={stepRef} tabIndex={-1} className="text-xl font-semibold mb-4 focus:outline-none">{['1. About the study', '2. Treatment groups and outcomes', '3. Review your contribution'][step]}</h3>
    {step === 0 && <div className="card max-w-4xl"><p className="text-sm text-slate-500 mb-5">Only the title, report link or DOI, and report status are required.</p><Fields values={draft} onChange={change} definitions={[
      ['requestType', 'Type of contribution', { options: ['New study', 'Additional information', 'Correction'] }], ['status', 'Report status', { required: true, options: ['Published full article', 'Full preprint'] }],
      ['title', 'Study title', { wide: true, required: true }], ['fullReport', 'Full-report link', { placeholder: 'https://… (or provide a DOI below)' }], ['doi', 'DOI', { placeholder: '10.…' }],
      ['authors', 'Authors'], ['year', 'Publication year'], ['supplement', 'Supplement link'], ['recordIds', 'Existing record IDs', { placeholder: 'For an addition or correction, if known' }],
    ]} /><More title="Related reports, contributor and notes"><Fields values={draft} onChange={change} definitions={[
      ['relatedReports', 'Related versions / shared cohorts', { wide: true, multiline: true, placeholder: 'Link a preprint, final article or other report using the same animals or controls. Say “none known” if appropriate.' }],
      ['contributor', 'Name and affiliation (optional)', { wide: true }], ['notes', 'What would you like us to add or correct?', { wide: true, multiline: true }],
    ]} /></More><Note>We include full articles and full preprints on nonhuman in vivo experiments with a conventional comparator, including valid dose–response comparisons. Tumour studies are welcome. Human studies, insects, zebrafish embryos, in vitro-only experiments and abstracts alone are outside scope.</Note></div>}
    {step === 1 && <>
      <p className="text-slate-600 mb-5 max-w-4xl">Add a group for each dose or delivery setting with a reported outcome. Keep multiple endpoints or assessment times within that group. Separate male and female groups when results are reported separately.</p>
      <div className="text-sm bg-flash-50 text-flash-900 p-4 rounded-lg mb-5">These details are optional at submission. Give what you have; leave unknown values blank or use NR (not reported), NA (not applicable) or unresolved. Blank fields are never treated as zero. Group definitions are reviewed before inclusion.</div>
      {!draft.groups.length && <div className="card text-center py-10"><FileText className="mx-auto text-flash-600 mb-3" size={32} /><h4 className="font-semibold text-lg">Have experimental details to share?</h4><p className="text-slate-500 mt-2 mb-5">Add a treatment group, or continue with the report alone.</p><button className="btn-primary" onClick={() => change('groups', [newGroup()])}>Add first treatment group</button></div>}
      {draft.groups.map((group, index) => <details key={group.id} className="card mb-5" open><summary className="text-lg">Group {index + 1}{group.name ? ` · ${group.name}` : ''}</summary><div className="pt-5"><div className="flex flex-wrap justify-end gap-2 mb-4"><button className="btn-secondary flex items-center gap-2" onClick={() => { change('groups', [...draft.groups, duplicateGroup(group)]); setMessage('Group copied with its beam and animal details. Outcomes are blank so results from the previous dose are not carried forward.') }}><Copy size={15} />Duplicate settings</button><button className="btn-secondary flex items-center gap-2" onClick={() => setPendingDelete(group.id)}><Trash2 size={15} />Remove group</button></div>
        {pendingDelete === group.id && <div className="p-3 mb-4 bg-rose-50 rounded-lg flex flex-wrap items-center gap-3"><span>Remove this group and its outcomes?</span><button className="btn-secondary" onClick={() => { change('groups', draft.groups.filter(g => g.id !== group.id)); setPendingDelete(null) }}>Yes, remove</button><button className="btn-secondary" onClick={() => setPendingDelete(null)}>Keep group</button></div>}
        <Fields values={group} onChange={(k, v) => updateGroup(group.id, g => ({ ...g, [k]: v }))} definitions={[
          ['name', 'Group name', { placeholder: 'e.g. 15 Gy lung, female mice' }], ['tissue', 'Tissue / organ', { options: ['Brain / CNS', 'GI', 'Skin', 'Lung', 'Heart', 'Salivary / head and neck', 'Other', 'Multiple / systemic', 'Tumour'] }],
          ['species', 'Species', { options: ['Mouse', 'Rat', 'Pig / minipig', 'Cat', 'Dog', 'Rabbit', 'Other nonhuman animal'] }], ['sex', 'Sex', { options: ['Female', 'Male', 'Both, pooled', 'Both, separate results', 'Not reported', 'Not applicable'] }],
          ['comparison', 'Comparator type', { options: ['Same-dose conventional group', 'Conventional dose–response curve', 'Other conventional comparison', 'Unresolved'] }], ['source', 'Group source location', { placeholder: 'Page, figure, table or supplement' }],
        ]} />
        <More title="Animals and experimental context"><Fields values={group} onChange={(k, v) => updateGroup(group.id, g => ({ ...g, [k]: v }))} definitions={[
          ['strain', 'Strain'], ['age', 'Age'], ['tumourModel', 'Tumour model'], ['anaesthesia', 'Anaesthesia'], ['oxygen', 'Oxygen conditions'], ['sharedControls', 'Shared controls / cohorts'], ['context', 'Other experimental conditions', { wide: true, multiline: true }],
        ]} /></More>
        <div className="grid xl:grid-cols-2 gap-4 mt-5">{[['flash', 'FLASH delivery'], ['conv', 'Conventional comparator']].map(([key, title]) => <Delivery key={key} title={title} values={group[key]} onChange={(k, v) => updateGroup(group.id, g => ({ ...g, [key]: { ...g[key], [k]: v } }))} />)}</div>
        <h4 className="font-semibold text-lg mt-6">Outcomes at this setting</h4><p className="text-sm text-slate-500 mt-1">Include sparing, no difference and worse outcomes. For a dose–response result, identify the curve; do not assign its result to every dose.</p>
        {group.outcomes.map((outcome, oi) => <Outcome key={outcome.id} index={oi} outcome={outcome} removable={group.outcomes.length > 1} onRemove={() => { if (window.confirm('Remove this outcome?')) updateGroup(group.id, g => ({ ...g, outcomes: g.outcomes.filter(o => o.id !== outcome.id) })) }} onChange={(k, v) => updateGroup(group.id, g => ({ ...g, outcomes: g.outcomes.map(o => o.id === outcome.id ? { ...o, [k]: v } : o) }))} />)}
        <button className="btn-secondary mt-3 flex items-center gap-2" onClick={() => updateGroup(group.id, g => ({ ...g, outcomes: [...g.outcomes, newOutcome()] }))}><Plus size={16} />Add outcome or time point</button>
      </div></details>)}
      {!!draft.groups.length && <button className="btn-secondary flex items-center gap-2" onClick={() => change('groups', [...draft.groups, newGroup()])}><Plus size={16} />Add treatment group</button>}
    </>}
    {step === 2 && <div className="grid lg:grid-cols-[1fr_22rem] gap-5 items-start"><section className="card min-w-0"><div className="flex flex-wrap justify-between gap-3 mb-4"><h4 className="text-lg font-semibold">Submission preview</h4><button className="btn-secondary" onClick={() => download('FLASH-study-submission.txt', body, 'text/plain')}>Download submission</button></div><p className="text-sm text-slate-500 mb-4">{draft.groups.length ? `${draft.groups.length} treatment group${draft.groups.length === 1 ? '' : 's'}` : 'Full-report referral'} · Review the generated text below. Use the steps above to edit.</p><ReviewSummary draft={draft} /></section>
      <aside className="card"><h4 className="font-semibold text-lg mb-3">Send for review</h4><p className="text-sm text-slate-600 leading-relaxed">The final step opens GitHub. You will need a GitHub account. Your submission becomes public when you submit the issue there.</p><label className="flex gap-3 items-start text-sm my-5"><input type="checkbox" className="mt-1" checked={agreed} onChange={e => setAgreed(e.target.checked)} /><span>I have checked this contribution and understand it will be public and reviewed before inclusion.</span></label>
        {attachmentNeeded ? <><p className="text-sm text-slate-600 mb-3">This contribution is too large for one GitHub description. Download the draft, then attach that JSON file to the GitHub issue before submitting.</p><button className="btn-primary w-full" disabled={!agreed} onClick={() => download('FLASH-study-draft.json', JSON.stringify(draft, null, 2), 'application/json')}>1. Download detailed contribution</button>{agreed && <a className="btn-secondary block text-center mt-3" href={issueLink(draft, false)} target="_blank" rel="noreferrer">2. Open GitHub and attach file</a>}</> : longSubmission ? <><p className="text-sm text-slate-600 mb-3">This detailed submission is too long to place in a link. Copy it, then paste into the GitHub issue description.</p><button className="btn-primary w-full flex items-center justify-center gap-2" disabled={!agreed} onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'Submission copied' : '1. Copy submission'}</button>{agreed && <a className="btn-secondary block text-center mt-3" href={issueLink(draft, false)} target="_blank" rel="noreferrer">2. Open GitHub and paste</a>}</> : agreed ? <a className="btn-primary block text-center" href={link} target="_blank" rel="noreferrer">Continue to GitHub</a> : <button className="btn-primary w-full" disabled>Continue to GitHub</button>}
        <p className="text-xs text-slate-500 mt-4">Nothing is submitted automatically. No email address is required. You can also download your draft and return later.</p>
      </aside></div>}
    <div className="flex justify-between gap-3 mt-7">{step > 0 ? <button className="btn-secondary flex items-center gap-1" onClick={() => move(step - 1)}><ChevronLeft size={17} />Back</button> : <span />}{step < 2 && <button className="btn-primary flex items-center gap-1" onClick={() => move(step + 1)}>{step === 0 ? 'Next: treatment groups' : 'Review contribution'}<ChevronRight size={17} /></button>}</div>
    <Note>Submissions enter a review queue. Related reports, eligibility, group definitions, outcomes and source values are checked before inclusion. The current dataset and analysis do not change when a contribution is submitted.</Note>
  </>
}
