// Run deterministic tests in isolated processes. Browser tests need a served build.
import {readdirSync, readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
const tests = readdirSync('test').filter(file =>
  file.endsWith('.mjs') && file !== 'buildModules.mjs' &&
  !readFileSync('test/' + file, 'utf8').includes('playwright-core')
).sort()
const failed = []
for (const file of tests) {
  const t = spawnSync(process.execPath, ['test/' + file], {encoding: 'utf8', timeout: 90000})
  if (t.status !== 0) {
    failed.push(file)
    console.error('FAIL', file, t.error || '', t.stdout, t.stderr)
  } else console.log('PASS', file)
}
console.log(tests.length - failed.length + '/' + tests.length + ' suites passed')
if (!tests.length || failed.length) process.exitCode = 1
