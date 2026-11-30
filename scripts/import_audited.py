"""Export the audited release without changing any source dataset.

Usage: python3 scripts/import_audited.py /path/to/FLASH_ML_1fx_paper
The public release is intentionally separate from the September archive.
"""
import csv
import hashlib
import io
import json
import re
import sys
from pathlib import Path

workspace = Path(sys.argv[1]).resolve()
root = workspace / 'outputs/FLASH_PMB_final_QC_2026_11_25/data'
base = root / 'inputs/v18/inputs/base'
timing = workspace / 'outputs/FLASH_timing_repair_2026-11-02/data'
if not timing.exists():
    timing = workspace / 'outputs/FLASH_timing_repair_2026-11-02/package/timing_revision/data'
dest = Path(__file__).resolve().parents[1] / 'public/data/audited-2026-11-25'
dest.mkdir(parents=True, exist_ok=True)
sources = []

def clean(v):
    if not isinstance(v, str):
        return v
    # Bibliographic identifiers and source page/figure locations remain public;
    # local source-library paths and workstation names do not.
    v = re.sub(r'/Users/[^\n;]*?\.(?:pdf|docx|xlsx|csv|txt|json)', 'local source document', v, flags=re.I)
    v = re.sub(r'/Users/[^;\n]*', 'local source library', v)
    return v.strip()

def read(path):
    raw = path.read_bytes()
    rows = list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
    sources.append({'file': str(path.relative_to(workspace / 'outputs')), 'sha256': hashlib.sha256(raw).hexdigest(), 'rows': len(rows)})
    return [{k: clean(v) for k, v in r.items() if k and k not in {'user_review_status', 'analysis_eligibility'}} for r in rows]

def write(name, data):
    (dest / name).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n')

records = read(base / 'all_records_with_disposition_corrected.csv')
active = read(base / 'active_comparative_dataset_corrected.csv')
endpoints = read(base / 'binary_endpoint_comparisons.csv')
conditions = read(base / 'analysis_ready_conditions.csv')
catalogue = read(base / 'full_104_publication_catalogue.csv')
active_ids = {r['record_id'] for r in active}
endpoint_ids = {r['record_id'] for r in endpoints}
assert len(records) == 865 and len(active_ids) == 824 and len(endpoint_ids) == 510
assert len(conditions) == 383 and len(catalogue) == 104
assert len({r['publication_id'] for r in active}) == 101
assert len({r['publication_id'] for r in endpoints}) == 79
assert len({r['record_id'] for r in records}) == 865
record_map = {r['record_id']: r for r in records}
# The endpoint table is the analysis authority for eligibility/outcome metadata.
for row in endpoints:
    record_map[row['record_id']].update(row)
for row in records:
    row['active'] = row['record_id'] in active_ids
    row['binary_eligible'] = row['record_id'] in endpoint_ids
    row['nts'] = row['y'] == '1.0' or row['y'] == '1' if row['binary_eligible'] else None
timing_rows = read(timing / 'timing_record_audit.csv')
assert {r['record_id'] for r in timing_rows} == endpoint_ids
for row in timing_rows:
    record_map[row['record_id']].update({k: row[k] for k in ['timing_window', 'timing_basis', 'day_min', 'day_max']})
for row in conditions:
    linked = [record_map[i] for i in row['linked_record_ids'].split(';')]
    assert all(r['binary_eligible'] for r in linked)
    row['nts'] = row['y'] == '1'
    assert row['nts'] == any(r['nts'] for r in linked)
    assert (row['mixed_outcomes'] == 'True') == (len({r['nts'] for r in linked}) > 1)
    windows = sorted({r.get('timing_window', 'Unresolved') for r in linked})
    row['timing_window'] = windows[0] if len(windows) == 1 else 'Multiple assessment windows'
    row['timing_windows'] = windows
    row['year'] = linked[0].get('year', '')
for row in catalogue:
    row['active_records'] = sum(r['active'] and r['study_id'] == row['study_id'] for r in records)
    row['binary_endpoints'] = sum(r['binary_eligible'] and r['study_id'] == row['study_id'] for r in records)
    row['pooled_conditions'] = sum(r['study_id'] == row['study_id'] for r in conditions)
    row['doi'] = row['doi'].removeprefix('https://doi.org/')
write('database.json', {'records': records, 'conditions': conditions, 'publications': catalogue})

tables = {}
def table(key, path, description):
    tables[key] = {'label': description, 'rows': read(path)}

for key, filename, label in [
    ('models', 'model_results.csv', 'Electron prediction models and sensitivity analyses'),
    ('increments', 'paired_model_differences.csv', 'Paired model comparisons'),
    ('model_cohorts', 'cohort_membership.csv', 'Model cohort membership'),
    ('feasibility', 'feasibility.csv', 'Model feasibility'),
]: table(key, root / 'analysis' / filename, label)
for key, filename, label in [
    ('thresholds', 'threshold_results.csv', 'Electron delivery thresholds'),
    ('threshold_folds', 'threshold_training_folds.csv', 'Threshold training-fold cutoffs'),
    ('joint_thresholds', 'joint_DPP_rate_threshold_performance.csv', 'Joint dose-per-pulse and average-rate rules'),
    ('joint_folds', 'joint_DPP_rate_training_cutoffs.csv', 'Joint-rule training cutoffs'),
    ('sparing', 'pooled_vs_separate_sparing.csv', 'Pooled and separate outcome summaries'),
    ('fraction_bins', 'Figure_4_fraction_bins.csv', 'Sparing by fraction count'),
    ('fraction_tissue', 'Figure_4_regimen_tissue_points.csv', 'Schedule and tissue'),
    ('brain', 'Figure_6_brain_endpoint_summary.csv', 'Brain functional and structural outcomes'),
    ('injury_timing', 'Figure_6_tissue_timing_summary.csv', 'Tissue injury and endpoint timing'),
    ('reporting', 'reporting_completeness.csv', 'Parameter availability by beam type'),
    ('provenance', 'parameter_provenance_limits.csv', 'Parameter provenance and limitations'),
    ('associations', 'continuous_delivery_associations.csv', 'Continuous delivery associations'),
    ('dose_rate_associations', 'dose_and_rate_across_beams_and_tissues.csv', 'Dose and rate associations across tissues and beams'),
    ('proton_models', 'proton_pooled_LOPO_metrics.csv', 'Proton prediction: exploratory transportability'),
    ('proton_architecture', 'proton_architecture_evidence.csv', 'Proton delivery architecture'),
    ('proton_limits', 'proton_model_limits.csv', 'Proton model limitations'),
    ('within_study_context', 'within_study_context_comparisons.csv', 'Within-study experimental context'),
    ('sex', 'sex_endpoint_evidence.csv', 'Sex-specific endpoint evidence'),
    ('oxygen', 'oxygen_harmonized_summary.csv', 'Oxygen conditions'),
    ('dmf_links', 'DMF_arm_level_entries.csv', 'Arm-linked dose-modification records'),
    ('curves', 'curve_comparisons_retained.csv', 'Retained curve-level comparisons'),
    ('publication_links', 'secondary_publication_links.csv', 'Linked publications and shared cohorts'),
]: table(key, base / filename, label)
for key, filename, label in [
    ('dose_rules', 'dose_rule_validation.csv', 'Tissue-specific dose-per-fraction rules'),
    ('dose_rule_folds', 'training_fold_boundaries.csv', 'Tissue dose-rule training boundaries'),
    ('dose_unsupported', 'unsupported_dose_rule_cohorts.csv', 'Tissue dose-rule evidence limits'),
    ('dose_ranges', 'observed_dose_ranges_by_context.csv', 'Observed dose ranges by tissue and setting'),
    ('severity', 'mapped_injury_states.csv', 'Paired ordinal severity categories'),
]: table(key, root / 'dose_range_reproduction/reproduced/data' / filename, label)
table('timing', timing / 'Figure_5A_timing_condition_summary.csv', 'Assessment windows: pooled conditions within each window')
table('timing_membership', timing / 'timing_condition_membership.csv', 'Condition membership in assessment windows')
table('dmf', root / 'publication_influence/results/DMF_distinct_estimates_provenance.csv', 'Distinct dose-modification estimates')
table('dmf_sensitivity', root / 'publication_influence/results/DMF_qualification_sensitivity.csv', 'Dose-modification qualification sensitivity')
table('influence', root / 'publication_influence/results/publication_deletion_refits.csv', 'Publication-deletion model refits')
table('events', root / 'publication_influence/dose_response_audit/inputs/events.csv', 'Matched animal event risks')
table('native_outcomes', root / 'publication_influence/dose_response_audit/inputs/native_outcomes.csv', 'Original reported outcome measurements')
table('detectability', root / 'detectability/results/metrics.csv', 'Prediction sensitivity to documented conventional injury')
table('detectability_increments', root / 'detectability/results/paired_increments.csv', 'Documented-injury model increments')
table('nonbinary_publications', root / 'eligibility/publications_without_binary_normal_tissue_comparisons.csv', 'Publications without binary normal-tissue comparisons')
write('results.json', tables)
manifest = {
    'version': 'Audited results · 25 November 2026', 'published': '30 November 2026',
    'coverage': 'January 2014–October 2026',
    'counts': {'cataloguedPublications': 104, 'activePublications': 101, 'activeRecords': 824, 'archivedRecords': 41, 'endpointComparisons': 510, 'binaryPublications': 79, 'pooledConditions': 383, 'sparingEndpoints': 312, 'sparingConditions': 254, 'mixedConditions': 44},
    'sources': sources,
    'definitions': {
        'record': 'A source-linked dose, setting and reported outcome. Records are not necessarily independent animal cohorts.',
        'condition': 'Linked evaluable endpoints pooled within a matched irradiation setting; sparing means at least one endpoint reported sparing. Mixed outcomes remain identified.',
        'catalogue': '104 publications are catalogued; 101 contribute active records and 79 contribute binary normal-tissue comparisons. Tumour and mechanistic evidence remains available outside the binary analysis.',
        'missing': 'Unreported or unresolvable parameters remain missing. Qualified estimates retain their source and derivation notes.',
        'timing': 'Assessment windows describe when outcomes were measured, not necessarily the onset of injury. A condition can contribute to more than one window.',
    },
}
write('manifest.json', manifest)
print(json.dumps({'counts': manifest['counts'], 'tables': len(tables), 'files': {p.name: p.stat().st_size for p in dest.glob('*.json')}}, indent=2))
