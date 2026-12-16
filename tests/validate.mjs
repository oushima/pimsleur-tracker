import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import jar from 'vnu-jar'
import console from 'node:console'
import { platform } from 'node:process'

const homebrew = '/opt/homebrew/opt/openjdk@21/bin/java'
const java = platform === 'darwin' && existsSync(homebrew) ? homebrew : 'java'
const rendered = readdirSync('test-results', { recursive: true })
  .filter((path) => path.endsWith('.html'))
  .map((name) => 'test-results/' + name)
if (!rendered.length) throw Error('No browser snapshots found')
const files = ['dist/index.html', ...rendered]
execFileSync(java, ['-jar', String(jar), '--Werror', ...files], { stdio: 'inherit' })
console.log('Nu checked the production entry and ' + rendered.length + ' rendered documents.')
