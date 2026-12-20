import { parseReports, REPORT, DIRECTORY, newer, code, csvCell, metric } from './dusib.mjs'
export const storage = {
  set(k, v) {
    try {
      localStorage.setItem('rs-v2-' + k, JSON.stringify(v))
      return true
    } catch {
      return false
    }
  },
  get(k, def) {
    try {
      return JSON.parse(localStorage.getItem('rs-v2-' + k)) ?? def
    } catch {
      return def
    }
  },
}
export async function fetchReports(current) {
  const ctrl = new AbortController(),
    timer = setTimeout(() => ctrl.abort(), 18000)
  const read = async (path) => {
    const resp = await fetch(path, {
      signal: ctrl.signal,
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
    })
    if (!resp.ok) throw Error('Source request failed')
    return new TextDecoder('windows-1252').decode(await resp.arrayBuffer())
  }
  try {
    const mode = await fetch('/source.json', { cache: 'no-store', signal: ctrl.signal }).then((r) =>
      r.json(),
    )
    let report
    if (mode.format === 'tables') {
      const [a, b] = await Promise.all([read(REPORT), read(DIRECTORY)])
      report = parseReports(a, b)
    } else {
      const resp = await fetch(mode.endpoint || '/shelters.json', {
        cache: 'no-store',
        credentials: 'omit',
        signal: ctrl.signal,
      })
      report = await resp.json()
      if (report?.schema !== 2 || !report.rows?.length) throw Error('Report unavailable')
    }
    if (!newer(report, current)) throw Error('Incomplete report')
    return report
  } finally {
    clearTimeout(timer)
  }
}
export const actionText = (r, n, hi) =>
  hi
    ? `नमस्ते, कृपया पुष्टि करें कि ${r.name}, ${r.district}, दिल्ली (आश्रय संख्या ${code(r.id)}) में आज रात ${n} लोगों के लिए जगह है या नहीं। कृपया प्रवेश स्थान और पात्रता की जानकारी दें। अगर जगह नहीं है, तो पास में कोई उपयुक्त विकल्प बताएं।`
    : `Hello DUSIB, can you confirm space tonight for ${n} ${n === 1 ? 'person' : 'people'} at ${r.name}, ${r.district}, Delhi (NS ${code(r.id)})? Please confirm eligibility and the entrance. If it is full, which nearby shelter could take the group?`
export function shortlistText(rows, n, hi) {
  const list = rows.map((r) => '• NS ' + code(r.id) + ' — ' + r.name + ', ' + r.district).join('\n')
  const question = hi
    ? 'नमस्ते, आज रात ' +
      n +
      ' लोगों के लिए इनमें से किस आश्रय में जगह है? कृपया पात्रता और प्रवेश स्थान की पुष्टि करें।'
    : 'Hello DUSIB, which of these shelters could take ' +
      n +
      (n === 1 ? ' person' : ' people') +
      ' tonight? Please confirm eligibility and the entrance.'
  return question + '\n' + list
}
export const mapUrl = (r) =>
  'https://www.google.com/maps/search/?api=1&query=' +
  encodeURIComponent('DUSIB night shelter ' + r.name + ', Delhi, India')
export const whatsUrl = (text) => 'https://wa.me/919871013284?text=' + encodeURIComponent(text)
export function csvDownload(rows, night, date) {
  const body = [
    [
      'NS Code',
      'Location',
      'District',
      'Purpose',
      'Type',
      'Agency',
      'Report date',
      'Shift',
      'Reported occupancy',
      'Report capacity',
      'Revised capacity in district list',
    ],
    ...rows.map((r) => [
      code(r.id),
      r.name,
      r.district,
      r.group,
      r.type,
      r.agency,
      date,
      night ? 'Night' : 'Day',
      metric(r, night) ?? 'NA',
      r.capacity,
      r.revised ?? 'NA',
    ]),
  ]
  const url = URL.createObjectURL(
    new Blob(['\ufeff' + body.map((row) => row.map(csvCell).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'Delhi-shelters-' + date + '-' + (night ? 'night' : 'day') + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
