import { spawn } from 'node:child_process'
import { expect, test } from 'vitest'

async function runAdmissionProbe(query: string, scenario: string) {
  const script = `
      import assert from 'node:assert/strict'
      import { assertCanConnectLiveSocket } from './service/src/live/route-helpers.ts'
      const socket = { readyState: 1, closes: [], close(...args) { this.closes.push(args); this.readyState = 3 } }
      let admitted = 0
      const options = {
        database: { pool: { query: ${query} } },
        hub: { getCafeConnectionCount: () => 0 }, tickets: {}
      }
      ${scenario}
      await new Promise(resolve => setImmediate(resolve))
    `
  const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '--eval', script], {
    cwd: process.cwd(),
    timeout: 5_000
  })
  let stderr = ''
  child.stderr.on('data', chunk => { stderr += chunk })
  const completion = new Promise<{ status: number | null; stderr: string }>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', status => resolve({ status, stderr }))
  })
  return completion
}

test('database failure closes only the affected socket without terminating Node', async () => {
  const result = await runAdmissionProbe(
    `async () => { throw new Error('simulated database timeout') }`,
    `await assertCanConnectLiveSocket(options, socket, 'cafe', () => admitted++)
     await new Promise(resolve => setImmediate(resolve))
     assert.equal(admitted, 0)
     assert.equal(socket.closes[0]?.[0], 1011)`
  )
  expect(result.status, result.stderr).toBe(0)
})

test('a socket closed during the database lookup is never admitted', async () => {
  const result = await runAdmissionProbe(
    `() => new Promise(resolve => setImmediate(() => { socket.readyState = 3; resolve({ rows: [] }) }))`,
    `await assertCanConnectLiveSocket(options, socket, 'cafe', () => admitted++)
     await new Promise(resolve => setImmediate(resolve))
     assert.equal(admitted, 0)`
  )
  expect(result.status, result.stderr).toBe(0)
})

test('a healthy socket is admitted after a successful lookup', async () => {
  const result = await runAdmissionProbe(
    `async () => ({ rows: [] })`,
    `await assertCanConnectLiveSocket(options, socket, 'cafe', () => admitted++)
     await new Promise(resolve => setImmediate(resolve))
     assert.equal(admitted, 1)
     assert.equal(socket.closes.length, 0)`
  )
  expect(result.status, result.stderr).toBe(0)
})
