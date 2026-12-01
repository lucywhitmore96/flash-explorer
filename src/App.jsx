import React, { useEffect, useState } from 'react'
import { LayoutDashboard, Table, ScatterChart, BarChart2, Search, BrainCircuit, Activity, MessageCircle, Zap, Loader2, AlertCircle, BookOpen, SlidersHorizontal, List } from 'lucide-react'
import { useAuditedData } from './hooks/useAuditedData'
import { Overview, Records, Physics, Subgroups, Models, Thresholds, Biology, Publications, SupportingResults } from './components/AuditedExplorer'
import AIAssistant from './components/AIAssistant'
import ContributeStudy from './components/ContributeStudy'

const tabs = [
  ['overview', 'Overview', LayoutDashboard], ['records', 'Data Explorer', Table], ['physics', 'Physics Plots', ScatterChart],
  ['subgroups', 'Subgroups', BarChart2], ['models', 'Prediction Models', BrainCircuit], ['thresholds', 'Thresholds & Dose', SlidersHorizontal],
  ['biology', 'Biological Outcomes', Activity], ['query', 'Query Builder', Search], ['publications', 'Publications', BookOpen],
  ['support', 'Supporting Results', List], ['ai', 'Ask AI', MessageCircle], ['contribute', 'Contribute a Study', BookOpen],
]
export default function App() {
  const selectedTab = () => tabs.some(([id]) => id === window.location.hash.slice(1)) ? window.location.hash.slice(1) : 'overview'
  const [tab, setTab] = useState(selectedTab)
  useEffect(() => { const update = () => setTab(selectedTab()); window.addEventListener('hashchange', update); return () => window.removeEventListener('hashchange', update) }, [])
  const { data, error } = useAuditedData()
  return <div className="min-h-screen bg-slate-50">
    <header className="bg-white border-b border-slate-200"><div className="max-w-7xl mx-auto px-4 sm:px-6">
      <div className="flex items-center gap-3 py-5"><div className="bg-flash-700 text-white rounded-xl p-2.5"><Zap className="w-6 h-6" /></div><div><h1 className="text-xl font-bold tracking-tight">FLASH RT Explorer</h1><p className="text-sm text-slate-500">Audited in vivo evidence · November 2026 release</p></div><span className="ml-auto hidden md:block text-sm text-slate-500">104 publications catalogued</span></div>
      <nav aria-label="Research sections" className="flex md:flex-wrap gap-1 overflow-x-auto -mb-px">{tabs.map(([id, title, Icon]) => <button key={id} onClick={() => { setTab(id); window.location.hash = id }} aria-current={tab === id ? 'page' : undefined} className={`flex items-center gap-2 px-3 py-3 text-sm whitespace-nowrap ${tab === id ? 'tab-active' : 'tab-inactive'}`}><Icon size={16} />{title}</button>)}</nav>
    </div></header>
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-7">
      {!data && !error && <div role="status" className="flex flex-col items-center gap-3 py-24 text-slate-500"><Loader2 className="animate-spin text-flash-600" size={32} /><p>Loading audited data and results…</p></div>}
      {error && <div role="alert" className="card text-rose-700"><AlertCircle /><h2 className="font-semibold">Unable to load the release</h2><p>{error}</p><button className="btn-secondary mt-3" onClick={() => window.location.reload()}>Retry</button></div>}
      {data && <>
        {tab === 'overview' && <Overview data={data} />}
        {tab === 'records' && <Records data={data} />}
        {tab === 'physics' && <Physics data={data} />}
        {tab === 'subgroups' && <Subgroups data={data} />}
        {tab === 'models' && <Models data={data} />}
        {tab === 'thresholds' && <Thresholds data={data} />}
        {tab === 'biology' && <Biology data={data} />}
        {tab === 'query' && <Records data={data} queryMode />}
        {tab === 'publications' && <Publications data={data} />}
        {tab === 'support' && <SupportingResults data={data} />}
        {tab === 'ai' && <AIAssistant data={data} />}
        {tab === 'contribute' && <ContributeStudy />}
      </>}
    </main>
    <footer className="border-t border-slate-200 bg-white mt-10"><div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 text-sm text-slate-500"><p>FLASH radiotherapy evidence map · Literature through October 2026</p><p className="mt-1">Experimental associations and candidate rules support research design; they do not establish clinical treatment limits.</p><p className="mt-3"><a className="text-flash-700 font-semibold hover:underline" href="#contribute">Contribute a study or suggest a correction</a><span> · Guided form; reviewed before inclusion.</span></p></div></footer>
  </div>
}
