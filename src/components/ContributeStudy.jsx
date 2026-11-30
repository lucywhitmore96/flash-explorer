import React from 'react'
import { Heading, Note } from './ResearchUI'

export const STUDY_FORM_URL = 'https://github.com/lucywhitmore96/flash-explorer/issues/new?template=study-submission.yml'

export default function ContributeStudy() {
  return <>
    <Heading title="Contribute a study">Help extend FLASH RT Explorer with a new full report, missing experimental parameters or a correction to an existing record.</Heading>
    <div className="card mb-5">
      <h3 className="text-xl font-semibold mb-3">Share the evidence behind each setting</h3>
      <p className="text-slate-600 leading-relaxed mb-5">The submission form collects the publication, experimental groups, beam and comparator parameters, dose schedule, tissue, endpoints, assessment times and quantitative findings. Include both sparing and non-sparing observations, with source locations and any calculations.</p>
      <a className="btn-primary inline-block" href={STUDY_FORM_URL} target="_blank" rel="noreferrer">Open study submission form</a>
      <p className="text-sm text-slate-500 mt-3">Opens on GitHub. A GitHub account is required, and submitted information is public. No email address is required.</p>
    </div>
    <div className="grid md:grid-cols-2 gap-5">
      <section className="card"><h3 className="text-lg font-semibold mb-3">Studies within scope</h3><p className="text-slate-600 leading-relaxed">Full published articles or full preprints describing nonhuman in vivo irradiation with an interpretable conventional comparator, including supported conventional dose–response comparisons. Tumour evidence is welcome and is kept separate from normal-tissue sparing analyses.</p><p className="text-slate-600 leading-relaxed mt-3">Human studies, insects, zebrafish embryos, in vitro-only experiments and abstracts without a full report are outside scope.</p></section>
      <section className="card"><h3 className="text-lg font-semibold mb-3">Before submitting</h3><ul className="list-disc pl-5 space-y-2 text-slate-600"><li>Link the article or preprint and its supplementary materials.</li><li>Identify related versions and shared animal cohorts or controls.</li><li>Give each dose and setting with its reported outcomes.</li><li>Include sex, follow-up, units, parameter definitions and source locations.</li><li>Mark unreported values as NR, not applicable as NA and ambiguous values as unresolved.</li></ul></section>
    </div>
    <Note>Submissions enter a review queue. Eligibility, duplicate publications, group definitions, outcomes and parameter provenance are checked before an accepted contribution is added to a versioned dataset. Submitting the form never changes the current analysis automatically.</Note>
  </>
}
