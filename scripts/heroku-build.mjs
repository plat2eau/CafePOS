import { spawnSync } from 'node:child_process'
import { getHerokuTarget } from './heroku-target.mjs'

const target = getHerokuTarget()
const commands = {
  frontend: ['npm', ['run', 'build', '-w', 'app']],
  backend: ['npm', ['run', 'build', '-w', 'service']]
}

const [command, args] = commands[target]
const result = spawnSync(command, args, { stdio: 'inherit', shell: process.platform === 'win32' })

process.exit(result.status ?? 1)

