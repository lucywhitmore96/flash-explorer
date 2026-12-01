import test from 'node:test'
import assert from 'node:assert/strict'
import { newDraft, newGroup, duplicateGroup, readDraft, validateStudy, formatSubmission, issueLink } from '../src/utils/studySubmission.js'
function sample() {
  const d = newDraft(); Object.assign(d, { title: 'Example in vivo study', status: 'Full preprint', fullReport: 'https://example.org/report' })
  const g = newGroup(); Object.assign(g, { name: '10 Gy lung', tissue: 'Lung', sex: 'Female' })
  Object.assign(g.flash, { dose: '10', dpp: '0', width: 'NR', schedule: 'Single exposure' }); g.conv.beam = 'Photon / X-ray'
  Object.assign(g.outcomes[0], { endpoint: 'Fibrosis', time: '8 weeks', result: 'No observed difference', notes: 'Survivors only | small cohort\nSee supplement.' })
  d.groups = [g]; return d
}
test('draft round trip preserves scientific values, including zero and separate comparator', () => {
  const draft = sample(), restored = readDraft(JSON.stringify(draft))
  assert.equal(restored.groups[0].flash.dpp, '0'); assert.equal(restored.groups[0].flash.width, 'NR')
  assert.equal(restored.groups[0].flash.meanRate, ''); assert.equal(restored.groups[0].conv.beam, 'Photon / X-ray')
  assert.equal(restored.groups[0].outcomes[0].result, 'No observed difference')
  assert.notEqual(restored.groups[0].id, draft.groups[0].id)
  assert.deepEqual(validateStudy(restored), [])
})
test('duplicate retains settings but clears outcomes to prevent copying sparing to another dose', () => {
  const original = sample().groups[0], copy = duplicateGroup(original)
  assert.deepEqual(copy.flash, original.flash); assert.equal(copy.sex, 'Female')
  assert.notEqual(copy.id, original.id); assert.notEqual(copy.outcomes[0].id, original.outcomes[0].id)
  assert.equal(copy.outcomes[0].result, ''); assert.equal(copy.outcomes[0].flashValue, '')
  copy.flash.dose = '20'; assert.equal(original.flash.dose, '10')
})
test('submission keeps endpoint-specific results separate and escapes table-breaking text', () => {
  const d = sample(), text = formatSubmission(d)
  assert.ok(text.includes('| Dose per pulse (Gy) | 0 |'))
  assert.ok(!text.includes('| Mean dose rate (Gy/s) |'))
  assert.ok(text.includes('Survivors only \\| small cohort<br>See supplement.'))
  assert.ok(text.includes('not automatically accepted database arms'))
  const url = new URL(issueLink(d)); assert.equal(url.searchParams.get('body'), text)
  assert.equal(new URL(issueLink(d, false)).searchParams.has('body'), false)
})
test('report-only referrals are allowed but need a full-report identifier and report status', () => {
  const d = newDraft(); assert.equal(validateStudy(d).length, 3)
  Object.assign(d, { title: 'Title', doi: '10.1234/example', status: 'Published full article' })
  assert.deepEqual(validateStudy(d), []); assert.ok(formatSubmission(d).includes('Full-report referral only'))
  d.fullReport = 'javascript:alert(1)'; assert.ok(validateStudy(d).some(s => s.includes('https://')))
})
test('malformed drafts cannot silently replace scientific fields', () => {
  assert.throws(() => readDraft('{"version":2,"groups":[]}'))
  assert.throws(() => readDraft(JSON.stringify({ ...sample(), title: {} })))
  assert.throws(() => readDraft(JSON.stringify({ ...sample(), groups: [{}] })))
  assert.throws(() => readDraft('x'.repeat(2_000_001)))
  const malicious = sample(); malicious.unrelatedData = 'do not import'
  assert.equal(readDraft(JSON.stringify(malicious)).unrelatedData, undefined)
})
