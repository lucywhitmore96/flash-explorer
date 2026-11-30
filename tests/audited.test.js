import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { aggregate, filterRows, fmt, num, pubs, selectRows, thresholdRule } from '../src/utils/auditedData.js'

const path = new URL('../public/data/audited-2026-11-25/', import.meta.url)
const read = name => JSON.parse(readFileSync(new URL(`${name}.json`, path), 'utf8'))
const data = read('database'), results = read('results'), manifest = read('manifest')
const rows = key => results[key].rows
const numeric = s => Number(s)

test('audited release retains the complete archive and correct analysis denominators', () => {
  assert.equal(data.records.length, 865)
  assert.equal(new Set(data.records.map(r => r.record_id)).size, 865)
  assert.equal(selectRows(data, 'records').length, 824)
  assert.equal(selectRows(data, 'archive').length, 41)
  assert.equal(selectRows(data, 'endpoints').length, 510)
  assert.equal(pubs(selectRows(data, 'records')), 101)
  assert.equal(pubs(selectRows(data, 'endpoints')), 79)
  assert.equal(data.publications.length, 104)
  assert.equal(data.publications.filter(r => r.active_records > 0).length, 101)
  assert.equal(data.publications.filter(r => r.binary_endpoints > 0).length, 79)
  assert.equal(data.records.filter(r => r.nts === true).length, 312)
  assert.equal(data.conditions.length, 383)
  assert.equal(data.conditions.filter(r => r.nts).length, 254)
  assert.equal(data.conditions.filter(r => r.mixed_outcomes === 'True').length, 44)
  assert.equal(manifest.counts.activeRecords, 824)
})

test('all pooled conditions trace to eligible endpoints; any-sparing and mixed flags reproduce', () => {
  const lookup = new Map(data.records.map(r => [r.record_id, r]))
  const used = new Set()
  for (const c of data.conditions) {
    const linked = c.linked_record_ids.split(';').map(id => lookup.get(id))
    assert.equal(linked.length, Number(c.endpoint_records))
    assert.ok(linked.every(r => r?.active && r.binary_eligible))
    assert.equal(c.nts, linked.some(r => r.nts))
    assert.equal(c.mixed_outcomes === 'True', new Set(linked.map(r => r.nts)).size > 1)
    assert.equal(new Set(linked.map(r => r.publication_id)).size, 1)
    linked.forEach(r => { assert.ok(!used.has(r.record_id)); used.add(r.record_id) })
  }
  assert.equal(used.size, 510)
  assert.ok(data.records.filter(r => !r.binary_eligible).every(r => r.nts === null))
})

test('filtering preserves zero, unknown schedules, and actual numeric values', () => {
  assert.equal(num('0'), 0)
  assert.equal(num(''), null)
  assert.equal(num('18–24'), null)
  assert.notEqual(fmt(0.000001), '0')
  assert.equal(filterRows([{ dose_per_fraction_Gy: '' }, { dose_per_fraction_Gy: '0' }, { dose_per_fraction_Gy: '10' }], { rangeField: 'dose_per_fraction_Gy', min: '0', max: '1' }).length, 1)
  assert.equal(filterRows([{ regimen: '' }], { regimen: 'Single exposure' }).length, 0)
  assert.equal(filterRows(data.conditions, { outcome: 'mixed' }).length, 44)
  for (const r of selectRows(data, 'endpoints')) assert.ok(r.timing_window)
})

test('saved fraction and subgroup numbers reproduce active source membership', () => {
  const lookup = new Map([...data.records, ...data.conditions].map(r => [r.record_id, r]))
  for (const r of rows('fraction_bins')) {
    const linked = r.record_ids.split(';').map(id => lookup.get(id))
    assert.equal(linked.length, numeric(r.n))
    assert.equal(linked.filter(x => x.nts).length, numeric(r.sparing))
    assert.ok(Math.abs(100 * numeric(r.sparing) / numeric(r.n) - numeric(r.percent)) < 1e-10)
    if (num(r.CI_low) !== null) assert.ok(numeric(r.CI_low) <= numeric(r.percent) && numeric(r.CI_high) >= numeric(r.percent))
    else assert.ok(Number(r.validation_clusters) < 5)
  }
  assert.equal(aggregate(data.conditions, 'site').reduce((n, r) => n + r.n, 0), 383)
})

test('matched prediction cohorts and paired model increments agree', () => {
  for (const [scope, n, p] of [['SE', 156, 32], ['SE+MD', 185, 36]]) {
    const models = rows('models').filter(r => r.family === 'Primary matched' && r.scope === scope)
    assert.ok(models.length >= 4)
    assert.ok(models.every(r => numeric(r.n) === n && numeric(r.publications) === p))
    const membership = rows('model_cohorts').filter(r => r.family === 'Primary matched' && r.scope === scope)
    assert.equal(membership.length, n)
    assert.equal(new Set(membership.map(r => r.record_id)).size, n)
    const lookup = new Map(models.map(r => [r.model, r]))
    for (const r of rows('increments').filter(r => r.family === 'Primary matched' && r.scope === scope)) {
      assert.ok(Math.abs(numeric(lookup.get(r.model).AUROC) - numeric(lookup.get(r.reference).AUROC) - numeric(r.AUROC_difference)) < 1e-12)
    }
  }
})

test('candidate rules retain full-cohort cutoffs, training-fold ranges and tested performance', () => {
  const r = rows('thresholds').find(r => r.scope === 'Without fractionation' && r.parameter === 'DPP' && r.quality === 'Reviewed' && r.strategy === 'Maximum BA')
  assert.equal(Number(r.cutoff), 0.645)
  assert.equal(Number(r.n), 165)
  assert.equal(Number(r.publications), 38)
  assert.notEqual(r.BA, r.apparent_BA)
  assert.equal(thresholdRule(rows('dose_rules').find(r => r.model === 'Dose window' && r.lower_Gy === '-inf')), '−∞–12 Gy')
  assert.ok(rows('dose_ranges').some(r => r.view === 'Conditions within tissue' && r.stratification === 'site + particle_group + regimen'))
  for (const r of [...rows('thresholds'), ...rows('models'), ...rows('dose_rules')]) {
    assert.ok(Number(r.BA) >= 0 && Number(r.BA) <= 1)
    assert.ok(Math.abs(Number(r.BA) - (Number(r.sensitivity) + Number(r.specificity)) / 2) < 1e-12)
  }
})

test('biological magnitude is retained separately from binary sparing', () => {
  assert.equal(rows('severity').length, 92)
  const counts = { lower: 0, same: 0, higher: 0 }
  for (const r of rows('severity')) {
    const delta = Number(r.functional_toxicity_severity_conv) - Number(r.functional_toxicity_severity_flash)
    counts[delta > 0 ? 'lower' : delta < 0 ? 'higher' : 'same']++
  }
  assert.deepEqual(counts, { lower: 43, same: 46, higher: 3 })
  assert.equal(rows('events').length, 75)
  for (const r of rows('events')) {
    assert.ok(Math.abs(Number(r.FLASH_events) / Number(r.FLASH_n) - Number(r.FLASH_proportion)) < 1e-12)
    assert.ok(Math.abs(Number(r.CONV_events) / Number(r.CONV_n) - Number(r.CONV_proportion)) < 1e-12)
  }
  assert.equal(rows('dmf').length, 18)
  assert.equal(new Set(rows('dmf').map(r => r.publication_group)).size, 13)
  assert.ok(rows('dmf_links').length > rows('dmf').length)
})

test('public release contains provenance without local workstation paths or internal review status', () => {
  const serialised = JSON.stringify({ data, results, manifest })
  assert.ok(!serialised.includes('/Users/'))
  assert.ok(!serialised.includes('user_review_status'))
  assert.ok(manifest.sources.every(r => /^[a-f0-9]{64}$/.test(r.sha256)))
  assert.ok(data.records.every(r => Object.hasOwn(r, 'flash_dose_per_pulse_Gy_source')))
  assert.ok(data.records.some(r => r.tissue_class === 'tumor' && r.active && r.nts === null))
})
