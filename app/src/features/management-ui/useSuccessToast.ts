'use client'

import { useEffect } from 'react'
import { toast } from 'sonner'

type SuccessToastState = {
  ok: boolean
  message: string | null
}

export function useSuccessToast(state: SuccessToastState) {
  useEffect(() => {
    if (state.ok && state.message) {
      toast.success(state.message)
    }
  }, [state.ok, state.message])
}
