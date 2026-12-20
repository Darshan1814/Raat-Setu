import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { metric, search, parseReports, summarize, newer, csvCell, reportDate, code } from '../lib/dusib.mjs'
import { actionText, shortlistText, whatsUrl, mapUrl } from '../lib/client.mjs'
import { toEnglish } from '../app/labels.js'
const db = JSON.parse(readFileSync(new URL('../public/shelters.json', import.meta.url), 'utf8'))
const { rows, dates } = db,
  ids = (xs) => xs.map((r) => r.id),
  find = (id) => rows.find((x) => x.id === id)
const initial = dates.at(-1) === '2026-12-16'
const day0 = dates[0]
test('Snapshot is a strictly ordered date series with unique shelter identifiers', () => {
  assert.equal(db.schema, 2)
  assert.ok(rows.length >= 100 && dates.length > 0)
  assert.deepEqual(dates, [...new Set(dates)].sort())
  assert.equal(new Set(ids(rows)).size, rows.length)
  for (const r of rows) {
    assert.equal(r.history.length, 2 * dates.length)
    assert.ok(r.history.every((v) => v === null || (Number.isInteger(v) && v >= 0)))
    assert.ok(r.name && r.district && r.group && Number.isInteger(r.id))
    assert.ok(Number.isInteger(r.capacity) && r.capacity >= 0)
  }
})
test('Daily reports for 16 Dec reconcile with the import', { skip: !initial }, () => {
  assert.deepEqual(summarize(rows), {
    total: 382,
    reporting: 272,
    missing: 110,
    occupied: 6700,
    capacity: 17184,
  })
  assert.equal(summarize(rows, false).occupied, 3680)
  assert.equal(metric(find(254)), 47)
  assert.equal(metric(find(254), false), 25)
  assert.equal(find(254).capacity, 50)
  assert.equal(find(254).revised, 20)
  assert.equal(metric(find(255)), 85)
  assert.equal(find(255).capacity, 100)
})
test('Explicit zero counts and missing reports have different meanings', () => {
  const rs = [
    { history: [0, null], capacity: 20 },
    { history: [null, 7], capacity: 10 },
  ]
  assert.deepEqual(summarize(rs, false), { total: 2, reporting: 1, missing: 1, occupied: 0, capacity: 20 })
  assert.equal(summarize(rs, true).occupied, 7)
})
test('A group filter excludes missing counts and never promotes a missing count to zero', () => {
  const filtered = search(rows, { size: 3 })
  assert.ok(filtered.length > 0)
  assert.ok(filtered.every((r) => metric(r) !== null && r.capacity >= metric(r) + 3))
  assert.equal(search(rows, { report: 'missing', size: 1 }).length, 0)
})
test('Coverage partitions the directory for each shift', () => {
  for (const night of [true, false]) {
    const known = search(rows, { night, report: 'known' })
    const missing = search(rows, { night, report: 'missing' })
    assert.equal(known.length + missing.length, rows.length)
    assert.ok(missing.every((r) => metric(r, night) === null))
  }
})
test('Hindi and English find the same locality, specific codes work with NS prefixes', () => {
  const one = search(rows, { query: 'Sarai Kale Khan' })
  assert.deepEqual(ids(search(rows, { query: toEnglish('सराय काले खान') })), ids(one))
  if (initial) assert.equal(one.length, 9)
  for (const query of ['NS-254', 'NS254', 'एनएस २५४', '254'])
    assert.deepEqual(ids(search(rows, { query: toEnglish(query) })), find(254) ? [254] : [])
  assert.deepEqual(ids(search(rows, { query: code(rows[0].id) })), [rows[0].id])
})
test('Filtering saved records does not mutate the source order', () => {
  const original = ids(rows),
    a = rows[0]
  assert.deepEqual(
    ids(search(rows, { saved: [a.id], district: a.district, group: a.group, sort: 'name' })),
    [a.id],
  )
  assert.equal(search(rows, { saved: [] }).length, 0)
  search(rows, { sort: 'capacity' })
  assert.deepEqual(ids(rows), original)
})
test('Newer report guard rejects date regression and same-day reporting loss', () => {
  const thin = { ...db, rows: db.rows.slice(0, 10) }
  assert.ok(newer(db, null))
  assert.ok(newer(db, db))
  assert.ok(!newer(thin, db))
  assert.ok(!newer({ ...db, dates: ['2001-01-01'] }, db))
})
test('Unexpected HTML, a login screen or malformed date order cannot replace good data', () => {
  assert.throws(() => parseReports('<form>sign in</form>', ''))
  assert.throws(() => parseReports('<table>NS Code</table>', 'NS Code'), /date columns/)
})
test('CSV cells escape embedded quotes and common spreadsheet formula prefixes', () => {
  assert.equal(csvCell('Ward "C"'), '"Ward ""C"""')
  for (const prefix of ['=', '+', '-', '@', '\t', '\r']) assert.ok(csvCell(prefix + 'x').startsWith('"\''))
})
test('Single request identifies the record and a user has to open the external channel', () => {
  const r = rows[0],
    message = actionText(r, 1, false)
  assert.ok(message.includes('1 person at ') && message.includes('NS ' + code(r.id)))
  const url = new URL(whatsUrl(message))
  assert.equal(url.hostname, 'wa.me')
  assert.equal(url.pathname, '/919871013284')
  assert.equal(url.searchParams.get('text'), message)
  assert.ok(new URL(mapUrl(r)).searchParams.get('query').includes(r.name))
})
test('Shortlist includes every requested code, including names repeated across records', () => {
  const list = rows.slice(0, 3)
  for (const hi of [true, false]) {
    const str = shortlistText(list, 3, hi)
    for (const r of list) assert.ok(str.includes('NS ' + code(r.id) + ' — ' + r.name))
    assert.equal(str.split('\n').length, 4)
  }
})
test('A published date is rendered as the same calendar day in India', () => {
  assert.ok(reportDate(day0, false, true).endsWith(day0.slice(0, 4)))
})
