// Submission drafts remain separate from the audited database.
export const DRAFT_KEY = 'flash-study-contribution-v1'
export const ISSUE_URL = 'https://github.com/lucywhitmore96/flash-explorer/issues/new'
export const uid = () => globalThis.crypto.randomUUID()
export const STUDY_FIELDS = ['requestType', 'title', 'authors', 'year', 'doi', 'fullReport', 'status', 'supplement', 'relatedReports', 'recordIds', 'contributor', 'notes']
export const GROUP_FIELDS = ['name', 'tissue', 'species', 'strain', 'sex', 'age', 'tumourModel', 'anaesthesia', 'oxygen', 'context', 'comparison', 'sharedControls', 'source']
export const BEAM_FIELDS = ['beam', 'energy', 'machine', 'delivery', 'n', 'dose', 'dosePerFraction', 'fractions', 'schedule', 'interval', 'priorDose', 'meanRate', 'rateDefinition', 'dpp', 'width', 'frequency', 'pulses', 'duration', 'intrapulse', 'field', 'area', 'volume', 'depth', 'spotCount', 'spotDwell', 'scan', 'other', 'provenance']
export const OUTCOME_FIELDS = ['endpoint', 'domain', 'time', 'result', 'flashValue', 'convValue', 'units', 'uncertainty', 'eventsFlash', 'nFlash', 'eventsConv', 'nConv', 'grades', 'dmf', 'dmfConvention', 'dmfUncertainty', 'source', 'notes']
const empty = fields => Object.fromEntries(fields.map(k => [k, '']))
export const newOutcome = () => ({ id: uid(), ...empty(OUTCOME_FIELDS) })
export const newGroup = () => ({ id: uid(), ...empty(GROUP_FIELDS), flash: empty(BEAM_FIELDS), conv: empty(BEAM_FIELDS), outcomes: [newOutcome()] })
export const newDraft = () => ({ version: 1, ...empty(STUDY_FIELDS), requestType: 'New study', groups: [] })
export function duplicateGroup(group) {
  const copy = structuredClone(group)
  copy.id = uid()
  copy.name = `${group.name || 'Treatment group'} (copy)`
  // Keep context and beam settings; require fresh outcomes for the new dose/setting.
  copy.outcomes = [newOutcome()]
  return copy
}
export function readDraft(text) {
  if (text.length > 2_000_000) throw new Error('This draft is too large. Please use a file smaller than 2 MB.')
  const draft = JSON.parse(text)
  if (draft?.version !== 1 || !Array.isArray(draft.groups) || draft.groups.length > 200) throw new Error('Please choose a FLASH Explorer study draft (version 1, up to 200 groups).')
  const fields = (obj, keys) => Object.fromEntries(keys.map(k => {
    const value = obj?.[k] ?? ''
    if (!['string', 'number'].includes(typeof value)) throw new Error(`Invalid value for ${k}.`)
    return [k, String(value)]
  }))
  return { version: 1, ...fields(draft, STUDY_FIELDS), groups: draft.groups.map(g => {
    if (!g || !Array.isArray(g.outcomes) || g.outcomes.length > 100) throw new Error('Each treatment group needs an outcomes list (up to 100 outcomes).')
    return { id: uid(), ...fields(g, GROUP_FIELDS), flash: fields(g.flash, BEAM_FIELDS), conv: fields(g.conv, BEAM_FIELDS), outcomes: g.outcomes.map(o => ({ id: uid(), ...fields(o, OUTCOME_FIELDS) })) }
  }) }
}
export function validateStudy(draft) {
  const errors = []
  if (!draft.title.trim()) errors.push('Add the study title.')
  if (!draft.fullReport.trim() && !draft.doi.trim()) errors.push('Add a full-report link or DOI.')
  if (draft.fullReport.trim() && !/^https?:\/\/\S+$/i.test(draft.fullReport.trim())) errors.push('Use a full-report link beginning with https:// or http://.')
  if (!['Published full article', 'Full preprint'].includes(draft.status)) errors.push('Choose published full article or full preprint.')
  return errors
}
export const fieldLabels = {
  requestType: 'Contribution', title: 'Title', authors: 'Authors', year: 'Year', doi: 'DOI', fullReport: 'Full report', status: 'Report status', supplement: 'Supplementary material', relatedReports: 'Related versions / shared cohorts', recordIds: 'Existing record IDs', contributor: 'Contributor', notes: 'Notes',
  name: 'Group name', tissue: 'Tissue / organ', species: 'Species', strain: 'Strain', sex: 'Sex', age: 'Age', tumourModel: 'Tumour model', anaesthesia: 'Anaesthesia', oxygen: 'Oxygen conditions', context: 'Other experimental conditions', comparison: 'Comparator type', sharedControls: 'Shared controls / cohorts', source: 'Source location',
  beam: 'Beam type', energy: 'Energy (MeV)', machine: 'Machine', delivery: 'Delivery mode', n: 'Group size (animals)', dose: 'Total dose (Gy)', dosePerFraction: 'Dose per fraction (Gy)', fractions: 'Number of fractions / exposures', schedule: 'Schedule', interval: 'Split / inter-fraction timing', priorDose: 'Previous irradiation', meanRate: 'Mean dose rate (Gy/s)', rateDefinition: 'Dose-rate definition', dpp: 'Dose per pulse (Gy)', width: 'Pulse width (µs)', frequency: 'Repetition frequency (Hz)', pulses: 'Pulse count', duration: 'Irradiation time (s)', intrapulse: 'Intrapulse dose rate (Gy/s)', field: 'Field shape / dimensions', area: 'Field area (cm²)', volume: 'Irradiated volume (cm³)', depth: 'Depth / position', spotCount: 'Spot count', spotDwell: 'Spot dwell time (ms)', scan: 'Scanning / repainting timing', other: 'Other beam parameters', provenance: 'Reported / calculated / estimated values and sources',
  endpoint: 'Endpoint', domain: 'Outcome type', time: 'Assessment time', result: 'FLASH relative to CONV', flashValue: 'FLASH value', convValue: 'CONV value', units: 'Units / scale', uncertainty: 'Uncertainty / statistical comparison', eventsFlash: 'FLASH events', nFlash: 'FLASH assessed animals', eventsConv: 'CONV events', nConv: 'CONV assessed animals', grades: 'Original grades / distributions', dmf: 'DMF', dmfConvention: 'DMF ratio convention / isoeffect', dmfUncertainty: 'DMF uncertainty / fit',
}
function clean(value) { return String(value ?? '').replaceAll('|', '\\|').replaceAll('\r', '').replaceAll('\n', '<br>') }
function table(obj, fields) {
  const rows = fields.filter(k => obj[k] !== '' && obj[k] != null).map(k => `| ${fieldLabels[k]} | ${clean(obj[k])} |`)
  return rows.length ? ['| Field | Value |', '| --- | --- |', ...rows].join('\n') : '_Not supplied._'
}
export function formatSubmission(draft) {
  const parts = ['## Study contribution', table(draft, STUDY_FIELDS), '_Unfilled fields are not supplied; they are not zero or confirmation that a value was not reported._']
  if (!draft.groups.length) parts.push('## Experimental groups', 'Full-report referral only; group details require extraction and review.')
  draft.groups.forEach((g, i) => {
    parts.push(`## Treatment group ${i + 1}`, table(g, GROUP_FIELDS), '### FLASH delivery', table(g.flash, BEAM_FIELDS), '### Conventional comparator', table(g.conv, BEAM_FIELDS))
    g.outcomes.forEach((o, j) => parts.push(`### Outcome ${j + 1}`, table(o, OUTCOME_FIELDS)))
  })
  parts.push('---', 'Submitted for review through FLASH RT Explorer. Treatment groups and outcomes are contributor descriptions, not automatically accepted database arms. Eligibility, related reports, source values and outcome attribution require review before inclusion.')
  return parts.join('\n\n')
}
export function issueLink(draft, includeBody = true) {
  const query = new URLSearchParams({ title: `[Study contribution] ${draft.title.slice(0, 170)}` })
  if (includeBody) query.set('body', formatSubmission(draft))
  return `${ISSUE_URL}?${query}`
}
