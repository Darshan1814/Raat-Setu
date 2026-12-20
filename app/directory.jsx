'use client'
import Tools from './tools'
import { useState, useMemo, useEffect, useRef } from 'react'
import {
  Menu,
  Search,
  Phone,
  Bookmark,
  MapPin,
  Users,
  SlidersHorizontal,
  ChevronRight,
  ArrowUpRight,
  Download,
  Copy,
  Check,
  Info,
  Share2,
  Languages,
  Clock,
  MessageCircle,
  BarChart3,
  ClipboardList,
  RefreshCw,
  Printer,
  MapPinned,
  ArrowLeft,
  Building2,
  BookOpen,
  ChevronDown,
  CheckCircle2,
  X,
  WifiOff,
  ArrowRight,
} from 'lucide-react'
import {
  SOURCE,
  DIRECTORY,
  REPORT,
  PLAN,
  code,
  search,
  metric,
  summarize,
  reportDate,
} from '../lib/dusib.mjs'
import {
  storage,
  fetchReports,
  actionText,
  shortlistText,
  mapUrl,
  whatsUrl,
  csvDownload,
} from '../lib/client.mjs'
import { Select, Shift, Dialog, History, Flag, AreaName, Source } from './components'
import { results, translations, toEnglish } from './labels'
const blank = { query: '', district: '', group: '', type: '', report: '', size: 0, sort: 'recent' }
const ext = { target: '_blank', rel: 'noopener noreferrer' }
const fmt = (n) => n.toLocaleString('en-IN')
function initialTab() {
  return 'find'
}
export default function Directory({ initial }) {
  const [menu, toggleMenu] = useState(false)
  const [db, setDB] = useState(initial),
    [hi, setHi] = useState(false),
    [tab, setTab] = useState(initialTab),
    [f, setF] = useState(blank),
    [night, setNight] = useState(true)
  const [chosen, setChosen] = useState(254),
    [saved, setSaved] = useState([]),
    [entries, setEntries] = useState([]),
    [modal, setModal] = useState(''),
    [groupSize, setGroupSize] = useState(1)
  const [online, setOnline] = useState(true),
    [sync, setSync] = useState('idle'),
    [limit, setLimit] = useState(20),
    [message, setMessage] = useState(''),
    [draft, setDraft] = useState(blank),
    [comp, setComp] = useState([])
  const [entry, setEntry] = useState('retry'),
    [copyText, setCopyText] = useState(''),
    [stale, setStale] = useState(false)
  const list = useRef(null),
    detail = useRef(null),
    toastId = useRef(null),
    running = useRef(false)
  const T = (a, b) => (hi ? b : a),
    label = (k) => translations[k]?.[+hi] || k
  const maxDate = db.dates.at(-1),
    date = reportDate(maxDate, hi, true)
  const shift = night ? T('Night', 'रात') : T('Day', 'दिन')
  const showTime = (s) =>
    new Date(s).toLocaleString(hi ? 'hi-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    }) + ' IST'
  const notice = (s) => {
    setMessage(s)
    clearTimeout(toastId.current)
    toastId.current = setTimeout(() => setMessage(''), 3600)
  }
  const close = () => setModal('')
  const persist = (k, v) => {
    if (!storage.set(k, v))
      notice(
        T(
          'Browser storage is unavailable. Changes last until you close this page.',
          'इस पेज को बंद करने पर बदलाव मिटेंगे।',
        ),
      )
  }
  const getRecord = (id) => db.rows.find((x) => x.id === id)

  const compareRows = comp.map(getRecord).filter(Boolean)
  const total = useMemo(() => summarize(db.rows, night), [db, night])
  const filtered = useMemo(
    () =>
      search(db.rows, { ...f, query: toEnglish(f.query), saved: tab === 'saved' ? saved : null, night }),
    [db, f, tab, night, saved],
  )
  const focus = filtered.find((x) => x.id === chosen) || filtered[0]
  const count = focus ? metric(focus, night) : null
  const stats = useMemo(
    () =>
      [...new Set(db.rows.map((x) => x.district))]
        .sort()
        .map((d) => ({
          d,
          ...summarize(
            db.rows.filter((r) => r.district === d),
            night,
          ),
        }))
        .sort((a, b) => b.reporting - a.reporting),
    [db, night],
  )
  const dims = (key) => [...new Set(db.rows.map((r) => r[key]))].sort().map((k) => [k, label(k)])
  const multi = modal === 'contactList'
  const helper = multi
    ? shortlistText(compareRows, groupSize, hi)
    : focus
      ? actionText(focus, groupSize, hi)
      : ''
  async function syncNow(base, manual = false) {
    if (running.current) return
    running.current = true
    if (manual) setSync('busy')
    try {
      const next = await fetchReports(base)
      setDB(next)
      storage.set('db', next)
      setSync('ok')
      if (manual) notice(T('Latest published report loaded', 'नवीनतम प्रकाशित रिपोर्ट लोड हुई'))
    } catch {
      setSync('failed')
      if (manual) notice(T('Showing the last checked copy', 'पिछली जाँची गई रिपोर्ट दिख रही है'))
    } finally {
      running.current = false
    }
  }
  useEffect(() => {
    const pref = storage.get('hi', false),
      ids = storage.get('saved', []),
      visit = storage.get('entries', [])
    setHi(pref === true)
    if (Array.isArray(ids)) setSaved(ids.filter(Number.isInteger))
    if (Array.isArray(visit))
      setEntries(
        visit.filter((x) => x && Number.isInteger(x.id) && results[x.outcome] && Number.isFinite(x.ts)),
      )
    const handleUrl = () => {
      const codeParam = new URLSearchParams(location.hash.slice(1)).get('ns')
      if (codeParam && Number.isInteger(+codeParam)) {
        setChosen(+codeParam)
        setF({ ...blank, query: 'NS ' + code(+codeParam) })
        setTab('find')
        setLimit(20)
        if (innerWidth < 810) setTimeout(() => detail.current?.scrollIntoView({ block: 'start' }), 150)
      }
    }
    handleUrl()
    const cached = storage.get('db', null)
    const base =
      cached?.schema === 2 &&
      Array.isArray(cached?.rows) &&
      cached?.dates?.at(-1) >= initial.dates.at(-1) &&
      cached.checked > initial.checked
        ? cached
        : initial
    setDB(base)
    syncNow(base)
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production')
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    const offline = () => setOnline(false),
      connected = () => {
        setOnline(true)
        syncNow(storage.get('db', initial))
      }
    setOnline(navigator.onLine)
    window.addEventListener('online', connected)
    window.addEventListener('offline', offline)
    window.addEventListener('hashchange', handleUrl)
    return () => {
      window.removeEventListener('online', connected)
      window.removeEventListener('offline', offline)
      window.removeEventListener('hashchange', handleUrl)
    }
  }, [])
  useEffect(() => {
    document.documentElement.lang = hi ? 'hi' : 'en'
  }, [hi])
  useEffect(() => {
    setStale(Date.now() - Date.parse(maxDate + 'T23:59:59+05:30') > 48 * 3600000)
  }, [maxDate])
  function clearHash() {
    if (location.hash) history.replaceState(null, '', location.pathname)
  }
  function edit(patch) {
    clearHash()
    setF((prev) => ({ ...prev, ...patch }))
    setLimit(20)
    setChosen(null)
    if (list.current) list.current.scrollTop = 0
  }
  function go(dest) {
    clearHash()
    setTab(dest)
    setF(blank)
    setLimit(20)
    setChosen(dest === 'find' ? 254 : null)
    window.scrollTo(0, 0)
    close()
  }
  function choose(id) {
    setChosen(id)
    history.replaceState(null, '', '#ns=' + id)
    if (innerWidth < 810) detail.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }
  function save(id) {
    const had = saved.includes(id),
      next = had ? saved.filter((k) => k !== id) : [id, ...saved]
    setSaved(next)
    persist('saved', next)
    notice(had ? T('Removed from saved', 'सूची से हटाया') : T('Saved on this device', 'इस डिवाइस पर सहेजा'))
  }
  function compare(id) {
    if (comp.includes(id)) setComp(comp.filter((x) => x !== id))
    else if (comp.length >= 3) setModal('compare')
    else setComp([...comp, id])
  }
  async function copy(txt) {
    try {
      await navigator.clipboard.writeText(txt)
      notice(T('Copied', 'कॉपी हुआ'))
    } catch {
      setCopyText(txt)
      setModal('copy')
    }
  }
  function record() {
    const a = [{ id: focus.id, ts: Date.now(), outcome: entry }, ...entries].slice(0, 100)
    setEntries(a)
    persist('entries', a)
    if (!saved.includes(focus.id)) {
      const ids = [focus.id, ...saved]
      setSaved(ids)
      persist('saved', ids)
    }
    close()
    notice(T('Outcome saved in your field log', 'परिणाम दर्ज किया गया'))
  }
  const recordLine = (e) =>
    [showTime(e.ts), 'NS ' + code(e.id), getRecord(e.id)?.name, results[e.outcome][+hi]].join(' • ')
  const filterCount = Number(!!f.report) + Number(!!f.type) + Number(!!f.size)
  const intro =
    tab === 'find'
      ? T('Find a night shelter', 'रैन बसेरा खोजें')
      : tab === 'saved'
        ? T('Saved shelters', 'सहेजे गए आश्रय')
        : tab === 'log'
          ? T('Field log', 'संपर्क विवरण')
          : T('District reports', 'ज़िला रिपोर्ट')
  const sub =
    tab === 'find'
      ? T(
          'Search Delhi’s shelter records and call ahead to confirm space.',
          'दिल्ली के आश्रय खोजें और जाने से पहले फ़ोन पर जगह की पुष्टि करें।',
        )
      : tab === 'saved'
        ? T('Your shortlist is stored on this device.', 'आपकी सूची इस डिवाइस पर है।')
        : tab === 'log'
          ? T(
              'Private notes from your calls and visits, stored only on this device.',
              'कॉल और यात्रा का विवरण केवल इस डिवाइस पर है।',
            )
          : T(
              'Compare reporting coverage and recorded occupancy across Delhi.',
              'दिल्ली के ज़िलों में दर्ज उपस्थिति और रिपोर्ट की तुलना करें।',
            )
  return (
    <>
      <header>
        <div className="wrap top">
          <button className="brand" onClick={() => go('find')}>
            <img alt="" src="/icon.svg" width="42" height="42" />
            RaatSetu
          </button>
          <button className="mobileMenu" aria-expanded={menu} onClick={() => toggleMenu(!menu)}>
            <Menu size={17} />
            {T('Menu', 'मेनू')}
          </button>
          <nav
            className={menu ? 'expanded' : ''}
            onClick={(e) => {
              if (e.target.closest('nav > button')) toggleMenu(false)
            }}
          >
            {[
              ['find', Search, T('Find shelter', 'खोजें')],
              ['saved', Bookmark, T('Saved', 'सूची')],
              ['report', BarChart3, T('Reports', 'रिपोर्ट')],
              ['log', ClipboardList, T('Field log', 'संपर्क')],
            ].map(([id, I, n]) => (
              <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>
                <I size={17} />
                {n}
                {id === 'saved' && saved.length > 0 && <small>{saved.length}</small>}
              </button>
            ))}
            <Tools {...{ T, hi, focus, db, stats, night, setModal, comp }} />
          </nav>
          <div className="row topActions">
            <button
              className="language"
              onClick={() => {
                setHi(!hi)
                persist('hi', !hi)
              }}
            >
              <Languages size={19} />
              {hi ? 'English' : 'हिन्दी'}
            </button>
            <a className="callHead" href="tel:14461">
              <Phone size={16} />
              14461
            </a>
          </div>
        </div>
      </header>
      <main>
        <div className="sky">
          <div className="wrap hero">
            <div>
              <div className="overline">
                <span />
                {T('Delhi  /  Shelter directory', 'दिल्ली  /  आश्रय सूची')}
              </div>
              <h1>{intro}</h1>
              <p>{sub}</p>
            </div>
            <img src="/skyline.svg" alt="" width="530" height="115" />
          </div>
        </div>
        <div className="wrap content">
          {(!online || sync === 'failed' || stale) && (
            <div className="alert">
              <WifiOff size={18} />
              {!online
                ? T('Offline. Saved report shown.', 'ऑफ़लाइन। सहेजी गई रिपोर्ट दिखाई गई है।')
                : stale
                  ? T(
                      'The last report is over two days old. Confirm directly.',
                      'रिपोर्ट दो दिन से पुरानी है। फ़ोन पर पुष्टि करें।',
                    )
                  : T(
                      'Update unavailable. Showing the last checked report.',
                      'अपडेट उपलब्ध नहीं है। अंतिम रिपोर्ट दिखाई गई है।',
                    )}
              <button onClick={() => syncNow(db, true)}>{T('Try again', 'पुनः प्रयास')}</button>
            </div>
          )}
          {(tab === 'find' || tab === 'saved') && (
            <>
              <section className="filters panel">
                <div className="search">
                  <Search size={21} />
                  <input
                    type="search"
                    aria-label={T('Search shelters', 'आश्रय खोजें')}
                    value={f.query}
                    placeholder={T('Locality, landmark or shelter code', 'स्थान, पहचान या आश्रय कोड')}
                    onChange={(e) => edit({ query: e.target.value })}
                  />
                </div>
                <Select
                  icon={MapPin}
                  label={T('District', 'ज़िला')}
                  values={[['', T('All districts', 'सभी ज़िले')], ...dims('district')]}
                  value={f.district}
                  onChange={(district) => edit({ district })}
                />
                <Select
                  icon={Users}
                  label={T('Shelter group', 'समूह')}
                  values={[['', T('All groups', 'सभी समूह')], ...dims('group')]}
                  value={f.group}
                  onChange={(group) => edit({ group })}
                />
                <button
                  className={'more ' + (filterCount ? 'tinted' : '')}
                  onClick={() => {
                    setDraft({ ...f })
                    setModal('filters')
                  }}
                >
                  <SlidersHorizontal size={17} />
                  {T('Filters', 'फ़िल्टर')}
                  {filterCount > 0 && ' (' + filterCount + ')'}
                </button>
              </section>
              <div className="toolbar between">
                <div className="row">
                  <h2>
                    {fmt(filtered.length)} {T(filtered.length === 1 ? 'shelter' : 'shelters', 'आश्रय')}
                  </h2>
                  {Object.keys(blank).some((k) => blank[k] !== f[k]) && (
                    <button className="link" onClick={() => edit(blank)}>
                      {T('Clear filters', 'हटाएँ')}
                    </button>
                  )}
                </div>
                <div className="row date">
                  <button className="link" onClick={() => setModal('data')}>
                    <Clock size={15} />
                    DUSIB · {date}
                    <Info size={15} />
                  </button>
                  <Shift {...{ hi, night, setNight }} />
                </div>
              </div>
              {filtered.length ? (
                <div className="workspace">
                  <section className="results" aria-label={T('Search results', 'परिणाम')} ref={list}>
                    <div className="between subline">
                      <Select
                        css="sort"
                        label={T('Sort by', 'क्रम')}
                        value={f.sort}
                        values={[
                          ['recent', T('Reporting first', 'रिपोर्ट पहले')],
                          ['name', T('Name A to Z', 'नाम से')],
                          ['code', T('Shelter code', 'आश्रय कोड')],
                          ['capacity', T('Highest capacity', 'अधिकतम क्षमता')],
                        ]}
                        onChange={(sort) => edit({ sort })}
                      />
                      <button className="link" onClick={() => csvDownload(filtered, night, maxDate)}>
                        <Download size={15} /> CSV
                      </button>
                    </div>
                    {(chosen && filtered.findIndex((x) => x.id === chosen) >= limit
                      ? [focus, ...filtered.slice(0, limit)]
                      : filtered.slice(0, limit)
                    ).map((s) => {
                      const num = metric(s, night)
                      return (
                        <article
                          className={'result panel ' + (s.id === focus?.id ? 'selected' : '')}
                          key={s.id}
                        >
                          <button
                            className="resultBody"
                            onClick={() => choose(s.id)}
                            aria-pressed={s.id === focus?.id}
                          >
                            <span className="row tags">
                              <b>NS {code(s.id)}</b>
                              <span>{label(s.group)}</span>
                            </span>
                            <strong>{s.name}</strong>
                            <AreaName s={s} label={label} />
                            <span className="row indicator">
                              <i className={num == null ? 'grey' : ''} />
                              {num == null
                                ? T('No report for this date', 'रिपोर्ट नहीं है')
                                : T(num + ' recorded', num + ' दर्ज')}
                              <span>·</span>
                              {T('Capacity', 'क्षमता')} {s.capacity ?? '—'}
                            </span>
                          </button>
                          <Flag T={T} on={saved.includes(s.id)} click={() => save(s.id)} />
                          <button
                            className={'add ' + (comp.includes(s.id) ? 'active' : '')}
                            onClick={() => compare(s.id)}
                          >
                            <span>{comp.includes(s.id) && <Check size={11} />}</span>
                            {T('Compare', 'तुलना')}
                          </button>
                        </article>
                      )
                    })}
                    {limit < filtered.length && (
                      <button className="outline wide" onClick={() => setLimit(limit + 20)}>
                        {T('Show more', 'और दिखाएँ')}
                        <ChevronDown size={17} />
                      </button>
                    )}
                  </section>
                  {focus && (
                    <section
                      className="detail panel"
                      ref={detail}
                      aria-label={T('Selected shelter', 'चुना हुआ आश्रय')}
                    >
                      <button
                        className="back link"
                        onClick={() => list.current?.scrollIntoView({ block: 'start' })}
                      >
                        <ArrowLeft size={17} />
                        {T('All results', 'सूची देखें')}
                      </button>
                      <div className="between">
                        <span className="row tags">
                          <b>NS {code(focus.id)}</b>
                          <span>{label(focus.group)}</span>
                        </span>
                        <div className="row">
                          <button
                            className="icon"
                            title={T('Copy shelter link', 'लिंक कॉपी करें')}
                            aria-label={T('Copy shelter link', 'लिंक कॉपी करें')}
                            onClick={() => copy(location.origin + location.pathname + '#ns=' + focus.id)}
                          >
                            <Share2 size={18} />
                          </button>
                          <Flag T={T} on={saved.includes(focus.id)} click={() => save(focus.id)} />
                        </div>
                      </div>
                      <h2 className="placeTitle">{focus.name}</h2>
                      <AreaName s={focus} label={label} />
                      <div className="unit">
                        <Building2 size={15} />
                        {focus.agency || T('Agency unspecified', 'संस्था का नाम उपलब्ध नहीं')}
                      </div>
                      <div className="actions">
                        <button className="primary" onClick={() => setModal('contact')}>
                          <Phone size={18} />
                          {T('Confirm by phone', 'फ़ोन पर पुष्टि करें')}
                        </button>
                        <a className="outline" href={mapUrl(focus)} {...ext}>
                          <MapPinned size={18} />
                          {T('Search Maps', 'नक्शे पर खोजें')}
                          <ArrowUpRight size={15} />
                        </a>
                      </div>
                      <div className="reportpanel">
                        <div className="between">
                          <h3>
                            {night
                              ? T('Night occupancy', 'रात की उपस्थिति')
                              : T('Day occupancy', 'दिन की उपस्थिति')}
                          </h3>
                          <span className="small">{date}</span>
                        </div>
                        <div className="metrics">
                          <div>
                            <b>{count ?? '—'}</b>
                            {T('Recorded', 'दर्ज')}
                          </div>
                          <div>
                            <b>{focus.capacity ?? '—'}</b>
                            {T('Report capacity', 'रिपोर्ट क्षमता')}
                          </div>
                          <div>
                            <b>
                              {count != null && focus.capacity
                                ? Math.round((count / focus.capacity) * 100) + '%'
                                : '—'}
                            </b>
                            {T('Occupancy', 'उपस्थिति दर')}
                          </div>
                        </div>
                        <div className="track">
                          <span
                            style={{
                              width:
                                count != null && focus.capacity
                                  ? Math.min(100, (count / focus.capacity) * 100) + '%'
                                  : '0%',
                            }}
                          />
                        </div>
                        <p className="subtle">
                          <Info size={16} />
                          <span>
                            {focus.capacity === 0
                              ? T(
                                  'The report lists zero capacity. A percentage cannot be calculated. ',
                                  'रिपोर्ट में क्षमता शून्य है। प्रतिशत उपलब्ध नहीं है। ',
                                )
                              : focus.revised != null && focus.revised !== focus.capacity
                                ? T(
                                    'The district list gives a revised capacity of ' +
                                      focus.revised +
                                      '. ',
                                    'ज़िला सूची में संशोधित क्षमता ' + focus.revised + ' है। ',
                                  )
                                : ''}
                            {count == null
                              ? T(
                                  'No count was published for this shift. Call to check.',
                                  'इस समय की रिपोर्ट नहीं है। फ़ोन करें।',
                                )
                              : T(
                                  'Call 14461 to confirm space before travelling.',
                                  'निकलने से पहले 14461 पर जगह की पुष्टि करें।',
                                )}
                          </span>
                        </p>
                      </div>
                      <div className="between chartHead">
                        <h3>{T('Occupancy history', 'पिछली उपस्थिति')}</h3>
                        <span className="small">
                          {T('People per ', 'प्रति ')}
                          {shift.toLowerCase()}
                        </span>
                      </div>
                      <History record={focus} dates={db.dates} night={night} hi={hi} />
                      <div className="between detailLinks">
                        <Source s={focus} T={T} />
                        <button className="link" onClick={() => setModal('more')}>
                          {T('All report dates', 'सभी तिथियाँ')}
                          <ChevronRight size={15} />
                        </button>
                      </div>
                      <div className="between end">
                        <button
                          className="link"
                          onClick={() => {
                            setEntry('retry')
                            setModal('record')
                          }}
                        >
                          <ClipboardList size={17} />
                          {T('Log a call or visit', 'कॉल या यात्रा दर्ज करें')}
                        </button>
                        <button className="link" onClick={() => window.print()}>
                          <Printer size={16} />
                          {T('Print details', 'प्रिंट')}
                        </button>
                      </div>
                    </section>
                  )}
                </div>
              ) : (
                <div className="empty panel">
                  <Bookmark size={32} />
                  <h2>
                    {tab === 'saved' && !saved.length
                      ? T('No saved shelters yet', 'अभी कोई आश्रय नहीं सहेजा गया')
                      : T('No matching records', 'कोई परिणाम नहीं')}
                  </h2>
                  <p>
                    {T(
                      'Try another locality or check with the DUSIB control room.',
                      'दूसरा स्थान खोजें या नियंत्रण कक्ष से संपर्क करें।',
                    )}
                  </p>
                  <button className="outline" onClick={() => go('find')}>
                    {T('Browse all', 'सभी देखें')}
                  </button>
                  <a href="tel:14461">
                    <Phone size={16} />
                    14461
                  </a>
                </div>
              )}
            </>
          )}
          {tab === 'report' && (
            <section className="panel reports">
              <div className="between">
                <div>
                  <h2>{T('Delhi overview', 'दिल्ली की स्थिति')}</h2>
                  <p>{date} · DUSIB</p>
                </div>
                <Shift {...{ hi, night, setNight }} />
              </div>
              <div className="tiles">
                {[
                  [total.total, T('Listed shelters', 'सूचीबद्ध आश्रय')],
                  [total.reporting, T('With reports', 'रिपोर्ट मिली')],
                  [total.missing, T('Count unknown', 'गिनती अज्ञात')],
                  [total.occupied, T('Recorded people', 'दर्ज लोग')],
                ].map(([n, txt]) => (
                  <div key={txt}>
                    <b>{fmt(n)}</b>
                    {txt}
                  </div>
                ))}
              </div>
              <p className="note">
                {T(
                  'Occupancy totals use reporting shelters only. Select a district to browse its records.',
                  'केवल रिपोर्ट देने वाले केंद्रों की उपस्थिति जोड़ी गई है। विवरण के लिए ज़िला चुनें।',
                )}
              </p>
              <div className="scrolltable">
                <table>
                  <thead>
                    <tr>
                      {[
                        T('District', 'ज़िला'),
                        T('Reporting / listed', 'रिपोर्ट / कुल'),
                        T('Recorded', 'दर्ज'),
                        T('Report capacity', 'रिपोर्ट क्षमता'),
                        T('Coverage', 'कवरेज'),
                      ].map((s) => (
                        <th key={s}>{s}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {stats.map((s) => (
                      <tr key={s.d}>
                        <td>
                          <button
                            className="link"
                            onClick={() => {
                              go('find')
                              edit({ ...blank, district: s.d })
                            }}
                          >
                            {label(s.d)}
                            <ChevronRight size={14} />
                          </button>
                        </td>
                        <td>
                          {s.reporting} / {s.total}
                        </td>
                        <td>{s.reporting ? fmt(s.occupied) : '—'}</td>
                        <td>{s.reporting ? fmt(s.capacity) : '—'}</td>
                        <td>
                          <div className="row">
                            <span className="track">
                              <span style={{ width: (100 * s.reporting) / s.total + '%' }} />
                            </span>
                            {Math.round((100 * s.reporting) / s.total)}%
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="between end">
                <button className="link" onClick={() => setModal('data')}>
                  <Info size={17} />
                  {T('Sources and definitions', 'स्रोत और परिभाषाएँ')}
                </button>
                <button className="outline" onClick={() => csvDownload(db.rows, night, maxDate)}>
                  <Download size={16} />
                  {T('Export CSV', 'डाउनलोड CSV')}
                </button>
              </div>
            </section>
          )}
          {tab === 'log' && (
            <section className="panel logs">
              {entries.length ? (
                <>
                  <div className="between">
                    <h2>{T('Recent activity', 'हाल का विवरण')}</h2>
                    <button className="outline" onClick={() => copy(entries.map(recordLine).join('\n'))}>
                      <Copy size={16} />
                      {T('Copy handover', 'विवरण कॉपी करें')}
                    </button>
                  </div>
                  {entries.map((e, i) => (
                    <article key={e.ts} className="log">
                      <div>
                        <small>
                          {showTime(e.ts)} · NS {code(e.id)}
                        </small>
                        <h3>{getRecord(e.id)?.name}</h3>
                        <p>{results[e.outcome][+hi]}</p>
                      </div>
                      <div className="row">
                        <button
                          className="link"
                          onClick={() => {
                            go('find')
                            setChosen(e.id)
                            setF({ ...blank, query: code(e.id) })
                          }}
                        >
                          {T('Open', 'देखें')}
                        </button>
                        <button
                          className="icon"
                          title={T('Remove entry', 'हटाएँ')}
                          aria-label={T('Remove entry', 'हटाएँ')}
                          onClick={() => {
                            const next = entries.filter((_, n) => n !== i)
                            setEntries(next)
                            persist('entries', next)
                          }}
                        >
                          <X size={16} />
                        </button>
                      </div>
                    </article>
                  ))}
                </>
              ) : (
                <div className="empty">
                  <ClipboardList size={35} />
                  <h2>{T('No calls logged yet', 'अभी कोई कॉल दर्ज नहीं है')}</h2>
                  <p>
                    {T(
                      'Open a shelter, then choose “Log a call or visit” to record the outcome.',
                      'आश्रय विवरण में “कॉल या यात्रा दर्ज करें” चुनें।',
                    )}
                  </p>
                  <button className="primary" onClick={() => go('find')}>
                    {T('Browse shelters', 'आश्रय खोजें')}
                    <ArrowRight size={18} />
                  </button>
                </div>
              )}
            </section>
          )}
          <footer>
            <div className="between">
              <span>
                {T(
                  'Independent directory using DUSIB public records',
                  'DUSIB सार्वजनिक रिकॉर्ड पर आधारित स्वतंत्र सूची',
                )}
              </span>
              <div className="row">
                <button className="link" onClick={() => setModal('data')}>
                  <BookOpen size={16} />
                  {T('Data & sources', 'डेटा व स्रोत')}
                </button>
                <button disabled={sync === 'busy'} className="link" onClick={() => syncNow(db, true)}>
                  <RefreshCw size={15} />
                  {sync === 'busy' ? T('Updating…', 'अपडेट…') : T('Refresh', 'अपडेट')}
                </button>
              </div>
            </div>
            <p>
              {T(
                'No affiliation with the Delhi government. Admission is confirmed by shelter staff.',
                'यह दिल्ली सरकार की वेबसाइट नहीं है। प्रवेश की पुष्टि आश्रय कर्मचारी करते हैं।',
              )}
            </p>
          </footer>
        </div>
      </main>
      {compareRows.length > 0 && (
        <div className="float">
          <button className="primary" onClick={() => setModal('compare')}>
            <BarChart3 size={17} />
            {T('Compare', 'तुलना')} ({compareRows.length}/3)
          </button>
          <button className="icon" aria-label="Clear comparison" onClick={() => setComp([])}>
            <X size={16} />
          </button>
        </div>
      )}
      {modal === 'filters' && (
        <Dialog close={close} title={T('More filters', 'अन्य फ़िल्टर')}>
          <p>{T('Choose which records to include.', 'अपनी ज़रूरत के अनुसार रिकॉर्ड चुनें।')}</p>
          <label>{T('Structure', 'भवन प्रकार')}</label>
          <Select
            label="Structure"
            value={draft.type}
            onChange={(type) => setDraft({ ...draft, type })}
            values={[['', T('All types', 'सभी प्रकार')], ...dims('type')]}
          />
          <label>{T('Reporting on ', 'रिपोर्ट ') + date}</label>
          <Select
            label="Report status"
            value={draft.report}
            onChange={(report) => setDraft({ ...draft, report })}
            values={[
              ['', T('Any report status', 'सभी')],
              ['known', T('Count published', 'गिनती मिली')],
              ['missing', T('No count', 'गिनती नहीं मिली')],
            ]}
          />
          <label>{T('Group size for historical comparison', 'पिछली रिपोर्ट के लिए समूह का आकार')}</label>
          <Select
            label="Group size"
            value={draft.size}
            onChange={(size) => setDraft({ ...draft, size: +size })}
            values={[
              [0, T('Any size', 'कोई भी')],
              ...Array.from({ length: 12 }, (_, i) => [i + 1, String(i + 1)]),
            ]}
          />
          <p className="note">
            {T(
              'Group size filters by the difference between published capacity and the recorded count on this date. It cannot predict admission today.',
              'समूह का आकार पिछली रिपोर्ट की क्षमता और दर्ज संख्या के अंतर पर आधारित है। आज प्रवेश की गारंटी नहीं है।',
            )}
          </p>
          <div className="between">
            <button
              className="link"
              onClick={() => setDraft({ ...draft, report: '', size: 0, type: '' })}
            >
              {T('Reset', 'रीसेट')}
            </button>
            <button
              className="primary"
              onClick={() => {
                edit(draft)
                if (draft.size) setGroupSize(draft.size)
                close()
              }}
            >
              {T('Apply filters', 'लागू करें')}
              <Check size={17} />
            </button>
          </div>
        </Dialog>
      )}
      {((modal === 'contact' && focus) || (multi && compareRows.length > 0)) && (
        <Dialog close={close} title={T('Confirm with DUSIB', 'DUSIB से पुष्टि करें')}>
          <p className="case">
            {multi
              ? T(
                  'Shortlist of ' + compareRows.length + ' shelters',
                  compareRows.length + ' आश्रयों की सूची',
                )
              : 'NS ' + code(focus.id) + ' · ' + focus.name}
          </p>
          <label>{T('How many people need shelter?', 'कितने लोगों के लिए जगह चाहिए?')}</label>
          <div className="step">
            <button
              aria-label="−1"
              disabled={groupSize <= 1}
              onClick={() => setGroupSize(groupSize - 1)}
            >
              −
            </button>
            <b>{groupSize}</b>
            <button
              aria-label="+1"
              disabled={groupSize >= 50}
              onClick={() => setGroupSize(groupSize + 1)}
            >
              +
            </button>
          </div>
          <div className="note request">{helper}</div>
          <button className="link" onClick={() => copy(helper)}>
            <Copy size={16} />
            {T('Copy request', 'संदेश कॉपी करें')}
          </button>
          <div className="actions">
            <a className="primary" href="tel:14461">
              <Phone size={16} />
              {T('Call', 'कॉल')} 14461
            </a>
            <a className="outline" href={whatsUrl(helper)} {...ext}>
              <MessageCircle size={17} />
              WhatsApp
              <ArrowUpRight size={15} />
            </a>
          </div>
          <p>
            {T(
              'You can review the message before sending. Only staff can confirm a place.',
              'भेजने से पहले संदेश पढ़ें। केवल कर्मचारी जगह की पुष्टि कर सकते हैं।',
            )}
          </p>
          <div className="alternate">
            <a href="tel:+911123378789">011 2337 8789</a> · <a href="tel:+911123370560">011 2337 0560</a>
          </div>
          {multi ? (
            <button className="link" onClick={() => setModal('compare')}>
              <ArrowLeft size={16} />
              {T('Back to comparison', 'तुलना पर लौटें')}
            </button>
          ) : (
            <button
              className="link"
              onClick={() => {
                setEntry('retry')
                setModal('record')
              }}
            >
              <ClipboardList size={16} />
              {T('Log the outcome', 'परिणाम दर्ज करें')}
            </button>
          )}
        </Dialog>
      )}
      {modal === 'record' && focus && (
        <Dialog close={close} title={T('Log a call or visit', 'कॉल या यात्रा दर्ज करें')}>
          <p>
            NS {code(focus.id)} · {focus.name}
          </p>
          {Object.entries(results).map(([k, text]) => (
            <button
              className={'choice ' + (entry === k ? 'picked' : '')}
              key={k}
              onClick={() => setEntry(k)}
            >
              {text[+hi]}
              {entry === k && <Check size={17} />}
            </button>
          ))}
          <p className="note">
            {T(
              'This saves the shelter and your note on this device. It does not change any official record.',
              'इस डिवाइस पर आश्रय और विवरण सहेजे जाएँगे। इससे सरकारी रिकॉर्ड नहीं बदलेगा।',
            )}
          </p>
          <button className="primary wide" onClick={record}>
            {T('Save to field log', 'सहेजें')}
          </button>
        </Dialog>
      )}
      {modal === 'compare' && (
        <Dialog close={close} title={T('Compare shelters', 'आश्रयों की तुलना')}>
          <p>
            {date} · {shift} · {T('Up to three shelters', 'अधिकतम तीन आश्रय')}
          </p>
          {compareRows.length > 1 && (
            <button className="primary wide" onClick={() => setModal('contactList')}>
              <Phone size={17} />
              {T('Ask DUSIB about this shortlist', 'इस सूची के बारे में DUSIB से पूछें')}
            </button>
          )}
          {compareRows.map((s) => (
            <article className="compare" key={s.id}>
              <div className="between">
                <b>
                  NS {code(s.id)} · {label(s.group)}
                </b>
                <button
                  className="icon"
                  aria-label="Remove"
                  onClick={() => {
                    compare(s.id)
                    if (compareRows.length === 1) close()
                  }}
                >
                  <X size={16} />
                </button>
              </div>
              <h3>{s.name}</h3>
              <AreaName s={s} label={label} />
              <p>
                {T('Recorded', 'दर्ज')} <b>{metric(s, night) ?? '—'}</b> · {T('Capacity', 'क्षमता')}{' '}
                <b>{s.capacity ?? '—'}</b>
                {s.revised != null && s.revised !== s.capacity && (
                  <span>
                    {' '}
                    · {T('Revised', 'संशोधित')} <b>{s.revised}</b>
                  </span>
                )}
              </p>
              <button
                className="link"
                onClick={() => {
                  go('find')
                  setChosen(s.id)
                  setF({ ...blank, query: code(s.id) })
                }}
              >
                {T('View details', 'विवरण')}
                <ChevronRight size={15} />
              </button>
            </article>
          ))}
          {compareRows.length < 3 && (
            <button className="outline wide" onClick={() => go('find')}>
              {T('Find another shelter', 'दूसरा आश्रय खोजें')}
            </button>
          )}
          <p>
            {T('Confirm today’s availability by calling 14461.', 'आज की उपलब्धता के लिए 14461 पर कॉल करें।')}
          </p>
        </Dialog>
      )}
      {modal === 'more' && focus && (
        <Dialog close={close} title={T('Daily reports', 'दैनिक रिपोर्ट')}>
          <p>
            NS {code(focus.id)} · {focus.name}
          </p>
          <div className="scrolltable">
            <table>
              <thead>
                <tr>
                  <th>{T('Date', 'तारीख')}</th>
                  <th>{T('Day', 'दिन')}</th>
                  <th>{T('Night', 'रात')}</th>
                </tr>
              </thead>
              <tbody>
                {db.dates
                  .map((d, i) => (
                    <tr key={d}>
                      <td>{reportDate(d, hi, true)}</td>
                      <td>{focus.history[2 * i] ?? '—'}</td>
                      <td>{focus.history[2 * i + 1] ?? '—'}</td>
                    </tr>
                  ))
                  .reverse()}
              </tbody>
            </table>
          </div>
          <p>
            {T(
              'A dash means no report. The district list separately shows a revised capacity of ',
              'डैश का अर्थ है रिपोर्ट नहीं मिली। ज़िला सूची में संशोधित क्षमता ',
            )}
            {focus.revised ?? '—'}. {T('Ask staff which limit applies.', 'वर्तमान क्षमता की पुष्टि करें।')}
          </p>
          <Source s={focus} T={T} />
        </Dialog>
      )}
      {modal === 'data' && (
        <Dialog close={close} title={T('Data and sources', 'डेटा और स्रोत')}>
          <p>
            {T(
              'RaatSetu joins two Delhi Urban Shelter Improvement Board tables by shelter code and checks names and capacities.',
              'रातसेतु दिल्ली शहरी आश्रय सुधार बोर्ड की दोनों सूचियों को आश्रय कोड से जोड़ता है और नाम व क्षमता जाँचता है।',
            )}
          </p>
          <p className="note">
            {T('Latest date', 'अंतिम तारीख')} · {date}
            <br />
            {T('Source checked', 'स्रोत जाँचा')} · {showTime(db.checked)}
            <br />
            {!online || sync === 'failed'
              ? T('Saved report', 'सहेजी गई रिपोर्ट')
              : sync === 'ok'
                ? T('Report loaded', 'रिपोर्ट लोड हुई')
                : T('Checking for updates…', 'अपडेट जाँचे जा रहे हैं…')}
            <br />
            {total.reporting} / {total.total} {T('records include a count', 'रिकॉर्ड में संख्या दर्ज है')}
          </p>
          {[
            [SOURCE + REPORT, T('Daily occupancy report', 'दैनिक उपस्थिति रिपोर्ट')],
            [SOURCE + DIRECTORY, T('District directory', 'ज़िला सूची')],
            [
              PLAN,
              T('Winter action plan 2026–27 · contact numbers', 'शीतकालीन कार्ययोजना 2026–27 · संपर्क'),
            ],
            [SOURCE + '/main/?page_id=3346', T('Official shelter programme', 'आधिकारिक रैन बसेरा सेवा')],
          ].map(([url, n]) => (
            <a key={url} href={url} {...ext} className="source">
              {n}
              <ArrowUpRight size={17} />
            </a>
          ))}
          <p>
            {T(
              'A dash means no published count. Occupancy uses the capacity in the daily report. The district list also has a revised figure. Counts may exceed capacity. Summer sites and specialised facilities may not accept general walk-ins.',
              'डैश का अर्थ है कि गिनती उपलब्ध नहीं है। उपस्थिति दर दैनिक रिपोर्ट की क्षमता पर आधारित है। ज़िला सूची में संशोधित संख्या भी है। कुछ केंद्र सामान्य प्रवेश नहीं लेते।',
            )}
          </p>
          <p>
            {T(
              'Map searches use the published address. Confirm the entrance with staff. Saved items and outcomes are private to this browser.',
              'मानचित्र पर प्रकाशित स्थान खोजा जाता है। प्रवेश स्थान की पुष्टि करें। सहेजी गई सूची इसी ब्राउज़र में रहती है।',
            )}
          </p>
        </Dialog>
      )}
      {modal === 'copy' && (
        <Dialog close={close} title={T('Copy this text', 'कॉपी करें')}>
          <textarea readOnly value={copyText} onFocus={(e) => e.target.select()} autoFocus />
        </Dialog>
      )}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </>
  )
}
