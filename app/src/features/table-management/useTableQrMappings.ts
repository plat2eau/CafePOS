import { useCallback, useEffect, useState } from 'react'
import { loadQrMappings } from './qr-mapping-actions'

type Mapping = { token: string; qrPath: string }

export function useTableQrMappings(tableId?: string) {
  const [mappings, setMappings] = useState<Mapping[]>([])
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(async (value?: string) => {
    if (!tableId) return
    setPending(true); setError(null); setMessage(null)
    const result = await loadQrMappings(tableId, value)
    if (result.ok) {
      setMappings(result.mappings)
      if (value !== undefined) { setInput(''); setMessage('QR hash attached.') }
    } else setError(result.message)
    setPending(false)
  }, [tableId])
  const remove = async (token: string) => {
    if (!tableId || pending) return false
    setPending(true); setError(null); setMessage(null)
    try {
      const result = await loadQrMappings(tableId, token, 'delete')
      if (!result.ok) { setError(result.message); return false }
      setMappings(result.mappings); setMessage('QR mapping deleted. Other links are unchanged.')
      return true
    } catch { setError('Could not delete this mapping. Try again.'); return false }
    finally { setPending(false) }
  }
  useEffect(() => { if (tableId) void load() }, [tableId, load])
  return { mappings, input, setInput, pending, message, error, load, remove }
}
