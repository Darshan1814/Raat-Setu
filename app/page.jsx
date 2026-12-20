import Directory from './directory'
import { readFileSync } from 'node:fs'
export default function Page() {
  const report = JSON.parse(readFileSync('public/shelters.json', 'utf8'))
  return <Directory initial={report} />
}
