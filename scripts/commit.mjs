import { spawnSync } from 'node:child_process'

const args = process.argv.slice(2).map((arg) => arg.trim())
if (args.length !== 3 || args.some((arg) => !arg)) {
  console.error('Usage: pnpm commit <type> <scope> "<message>"')
  process.exit(1)
}

function git(...args) {
  const result = spawnSync('git', args, { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}

const [type, scope, message] = args
git('add', '--all')
git('commit', '-m', `${type}(${scope}): ${message}`)
