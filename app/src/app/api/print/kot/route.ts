import { NextResponse } from 'next/server'
import { apiError } from '@/lib/api-errors'
import { buildKotBluetoothPrintJson } from '@/lib/kot-print'
import { verifyKotToken } from '@/lib/kot-print-server'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const token = searchParams.get('token')

  if (!token) {
    return apiError('Missing token.', 400, { code: 'kot_token_required' })
  }

  const payload = verifyKotToken(token)

  if (!payload) {
    return apiError('Invalid or expired token.', 401, { code: 'kot_token_invalid' })
  }

  return NextResponse.json(buildKotBluetoothPrintJson(payload))
}
