# FLASH RT Explorer

[Live website](https://lucywhitmore96.github.io/flash-explorer/)

Interactive evidence map for nonhuman in vivo FLASH radiotherapy. The current release uses the audited 25 November 2026 results, with literature coverage through October 2026.

## Current data

| Unit | Count | Meaning |
|---|---:|---|
| Catalogued publications | 104 | Includes excluded and linked secondary reports |
| Active comparative records | 824 | 101 publications; records can describe multiple outcomes from shared animals |
| Binary endpoint comparisons | 510 | 79 publications; 312 report normal-tissue sparing |
| Pooled irradiation conditions | 383 | 79 publications; 254 have at least one sparing endpoint, including 44 mixed-outcome conditions |
| Archived records | 41 | Exclusion reasons retained; never counted as negative outcomes |

Tumour and mechanistic evidence remains in the database outside the binary normal-tissue analysis. Source values, derivation notes, comparator parameters, sex, schedule and timing are retained. Missing values remain missing. Publication/shared-cohort groups remain distinct from individual records.

## Views

- Overview and subgroups: switch between separate endpoints and pooled conditions.
- Data Explorer and Query Builder: search all active or archived records; expand any row for all fields and provenance.
- Physics Plots: actual parameter values on linear or logarithmic axes, with biological and delivery filters.
- Prediction Models: current electron context and delivery models, paired increments, specified sensitivities and exploratory proton models.
- Thresholds & Dose: grouped-validation delivery rules, tissue-specific dose rules, and observed dose ranges.
- Biological Outcomes: paired ordinal severity, matched event risks and distinct/arm-linked DMFs kept separate.
- Publications: all 104 entries, DOI links and contribution counts.
- Supporting Results: 41 result/evidence tables, including reporting completeness, cohort membership, native outcomes and qualifications.
- Contribute a Study: a guided on-site form with short fields, dropdowns, repeatable treatment groups and endpoint rows, optional beam details, local draft save/import/export, and a generated submission preview. Report-only referrals are allowed. GitHub remains the public review queue and requires an account; no submission alters the dataset automatically.
- Ask AI: optional user-supplied Groq key; sends the question and current public result summaries only on submission.

The interface has no repository or bulk dataset download buttons. Public static assets remain publicly accessible. No manuscripts, source PDFs, correspondence or credentials are included in the new release.

## Run and verify

```bash
npm ci
npm test
npm run build
npm run dev
```

Local URL: `http://localhost:5173/flash-explorer/`.

## Reproduce the data export

```bash
python3 scripts/import_audited.py /path/to/FLASH_ML_1fx_paper
```

The importer reads the final QC package and the corrected assessment-window audit without modifying either. It exports `public/data/audited-2026-11-25/database.json`, `results.json` and `manifest.json`. The manifest records source hashes and row counts. Local workstation paths and internal review-status fields are removed from the public export; scientific values and source locations are retained.

The website displays saved model results. It does not retrain models or reinterpret missing outcomes in the browser. Full-cohort cutoff estimates are labelled separately from held-out performance. The original September release remains unchanged under `public/data/ml-final-2026-09-11/` and remains covered by regression tests.

## Deployment

Push reviewed changes to `main`. The included GitHub Actions workflow installs dependencies, builds, runs tests and publishes `dist/` to `gh-pages`. `vite.config.js` retains the `/flash-explorer/` base path.

See [RELEASE_2026_11_30.md](RELEASE_2026_11_30.md) for this release's checks and provenance. [UPDATE_REVIEW.md](UPDATE_REVIEW.md) describes the preserved September release.

### Contribution form

Link directly to `https://lucywhitmore96.github.io/flash-explorer/#contribute`. The form stores its draft in this browser under `flash-study-contribution-v1`; JSON export/import supports resuming elsewhere. Values are kept as supplied, including zero, ranges, NR and unresolved entries. Duplicating a treatment group copies its settings but clears outcomes to prevent carrying a result into a different dose.

Short submissions open a prefilled GitHub issue. Longer submissions use a copy-and-paste handoff, avoiding truncated URL contents. The user reviews and posts the issue on GitHub; the app has no automatic submission endpoint or access token. Downloading a draft or submission does not send it.
