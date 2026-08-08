import { spawn } from 'node:child_process'
import { getHerokuTarget } from './heroku-target.mjs'

const target = getHerokuTarget()
const commands = {
  frontend: ['npm', ['run', 'start', '-w', 'app']],
  backend: ['npm', ['run', 'start', '-w', 'service']]
}

const [command, args] = commands[target]
const child = spawn(command, args, { stdio: 'inherit', shell: process.platform === 'win32' })

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    child.kill(signal)
  })
}

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal)
    return
  }

  process.exit(code ?? 1)
})
