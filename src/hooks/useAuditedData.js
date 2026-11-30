import { useEffect, useState } from 'react'
import { RELEASE } from '../utils/auditedData'

export function useAuditedData() {
  const [state, setState] = useState({ data: null, error: null })
  useEffect(() => {
    const controller = new AbortController()
    Promise.all(['database', 'results', 'manifest'].map(async name => {
      const response = await fetch(`${import.meta.env.BASE_URL}data/${RELEASE}/${name}.json`, { signal: controller.signal })
      if (!response.ok) throw new Error(`Unable to load ${name}: HTTP ${response.status}`)
      return response.json()
    })).then(([database, results, manifest]) => setState({ data: { ...database, results, manifest }, error: null }))
      .catch(error => { if (error.name !== 'AbortError') setState({ data: null, error: error.message }) })
    return () => controller.abort()
  }, [])
  return state
}
