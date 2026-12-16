import { readdirSync } from 'node:fs'
import checker from 'vnu-jar'
import console from 'node:console'

const rendered = readdirSync('test-results', { recursive: true })
  .filter((path) => path.endsWith('.html'))
  .map((name) => 'test-results/' + name)
if (!rendered.length) throw Error('No browser snapshots found')
const files = ['dist/index.html', ...rendered]
const output = await checker.vnu.check(['--Werror', ...files])
if (output) console.log(output.trim())
console.log('Nu checked the production entry and ' + rendered.length + ' rendered documents.')
