import { useEffect, useState } from 'react'
import { api, type Meta } from './api'

let cache: Promise<Meta> | null = null
export function useMeta() {
  const [meta, setMeta] = useState<Meta | null>(null)
  useEffect(() => { (cache ||= api<Meta>('/meta').catch((e) => { cache = null; throw e })).then(setMeta).catch(() => {}) }, [])
  return meta
}
