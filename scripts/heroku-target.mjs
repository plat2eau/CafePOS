const targetAliases = new Map([
  ['app', 'frontend'],
  ['frontend', 'frontend'],
  ['web', 'frontend'],
  ['next', 'frontend'],
  ['backend', 'backend'],
  ['service', 'backend'],
  ['api', 'backend']
])

export function getHerokuTarget() {
  const rawTarget = process.env.HEROKU_APP_TARGET ?? process.env.APP_TARGET ?? 'frontend'
  const target = targetAliases.get(rawTarget.trim().toLowerCase())

  if (!target) {
    throw new Error(
      `Unsupported HEROKU_APP_TARGET "${rawTarget}". Use "frontend" or "backend".`
    )
  }

  return target
}

