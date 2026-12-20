import fs from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { SOURCE, REPORT, DIRECTORY, parseReports, newer } from '../lib/dusib.mjs'
const file = new URL('../public/shelters.json', import.meta.url)
const read = async (path, local) =>
  local
    ? fs.readFile(local)
    : execFileSync(
        'curl',
        ['-fsSL', '--proto', '=https', '--max-time', '28', '--max-filesize', '7000000', SOURCE + path],
        { maxBuffer: 7100000 },
      )
const decode = (b) => new TextDecoder('windows-1252').decode(b)
const a = decode(await read(REPORT, process.argv[2])),
  b = decode(await read(DIRECTORY, process.argv[3]))
const d = parseReports(a, b, process.argv[4] ? new Date(process.argv[4]) : new Date())
const prev = await fs
  .readFile(file, 'utf8')
  .then(JSON.parse)
  .catch(() => null)
if (!newer(d, prev)) throw Error('New report is older or incomplete. Keeping the previous report.')
await fs.writeFile(new URL('../public/pending.tmp', import.meta.url), JSON.stringify(d))
await fs.rename(new URL('../public/pending.tmp', import.meta.url), file)
console.log(
  d.rows.length,
  'shelters, latest',
  d.dates.at(-1),
  'reporting',
  d.rows.filter((r) => r.history.at(-1) != null).length,
)
