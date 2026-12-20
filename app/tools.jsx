import { useRef, useState } from 'react'
import {
  Map,
  CloudSun,
  MessagesSquare,
  Newspaper,
  UserRound,
  Printer,
  Scale,
  Database,
} from 'lucide-react'
import source from '../public/source.json'
const api = source.endpoint.replace(/shelters$/, 'tools')
export default function Tools({ T, hi, focus, db, stats, night, setModal, comp }) {
  const dialog = useRef(),
    [mode, open] = useState(''),
    [token, login] = useState(''),
    [step, set] = useState('login'),
    [email, mail] = useState(''),
    [busy, wait] = useState(false),
    [msg, say] = useState(''),
    [data, show] = useState(null),
    [chat, add] = useState([])
  const items = [
    ['map', Map, T('Shelter map', 'नक्शा')],
    ['compare', Scale, T('Compare', 'तुलना')],
    ['weather', CloudSun, T('Delhi weather', 'मौसम')],
    ['chat', MessagesSquare, T('Ask RaatSetu', 'सहायक')],
    ['sources', Newspaper, T('Official updates', 'सूचनाएँ')],
    ['print', Printer, T('Print brief', 'रिपोर्ट छापें')],
    ['data', Database, T('Data sources', 'डेटा स्रोत')],
    ['account', UserRound, token ? T('My account', 'खाता') : T('Sign in', 'लॉग इन')],
  ]
  const member = ['chat', 'weather', 'sources'].includes(mode)
  async function request(fn) {
    wait(true)
    say('')
    try {
      await fn()
    } catch (e) {
      say(
        e.message === 'limit'
          ? T('Daily limit reached.', 'दैनिक सीमा पूरी हुई।')
          : e.message === 'auth'
            ? T('Check your email, code or password.', 'ईमेल, कोड या पासवर्ड जाँचें।')
            : T(
                'Service unavailable. Try again later. The directory still works.',
                'सेवा उपलब्ध नहीं है। सूची का उपयोग करें।',
              ),
      )
    } finally {
      wait(false)
    }
  }
  async function auth(form) {
    const { client } = await (await fetch(api)).json()
    const action = { login: 'InitiateAuth', signup: 'SignUp', verify: 'ConfirmSignUp' }[step]
    const values = { USERNAME: email.trim(), PASSWORD: form.password?.value }
    const body =
      step === 'login'
        ? { AuthFlow: 'USER_PASSWORD_AUTH', AuthParameters: values }
        : { Username: values.USERNAME, Password: values.PASSWORD, ConfirmationCode: form.code?.value }
    const res = await fetch('https://cognito-idp.ap-southeast-2.amazonaws.com/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-amz-json-1.1',
        'X-Amz-Target': 'AWSCognitoIdentityProviderService.' + action,
      },
      body: JSON.stringify({ ClientId: client, ...body }),
    })
    const x = await res.json()
    if (!res.ok) {
      if (x.__type?.endsWith('UserNotConfirmedException')) set('verify')
      throw Error('auth')
    }
    if (step === 'login') login(x.AuthenticationResult.IdToken)
    else {
      set(step === 'signup' ? 'verify' : 'login')
      say(
        step === 'signup'
          ? T('Check your email for a code.', 'ईमेल पर कोड देखें।')
          : T('Email confirmed. Sign in.', 'ईमेल सत्यापित। लॉग इन करें।'),
      )
    }
  }
  async function run(q) {
    const res = await fetch(api, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: focus?.id, mode, q, hi }),
    })
    if (res.status === 401 || res.status === 403) login('')
    if (!res.ok) throw Error(res.status === 429 ? 'limit' : 'service')
    const x = await res.json()
    if (q) add([...chat, [q, x.answer]])
    else show(x)
  }
  const date = db.dates.at(-1)
  return (
    <>
      {items.map(([id, Icon, title]) => (
        <button
          key={id}
          disabled={busy}
          onClick={() => {
            if (id === 'data' || (id === 'compare' && comp.length >= 2)) return setModal(id)
            open(id)
            say('')
            show(null)
            add([])
            dialog.current.showModal()
          }}
        >
          <Icon size={18} />
          {title}
        </button>
      ))}
      <dialog ref={dialog} className="desk" onCancel={(e) => busy && e.preventDefault()}>
        <div className="row">
          <h2>{items.find((i) => i[0] === mode)?.[2]}</h2>
          <button disabled={busy} onClick={() => dialog.current.close()}>
            {T('Close', 'बंद करें')} ×
          </button>
        </div>
        {mode === 'compare' && (
          <p>
            {T(
              'Select Compare on two or three shelter cards first.',
              'पहले दो या तीन आश्रय तुलना के लिए चुनें।',
            )}
          </p>
        )}
        {['map', 'chat'].includes(mode) &&
          (focus ? (
            <>
              <strong>
                NS {focus.id} · {focus.name}
              </strong>
              <p>
                {focus.district} · {date} ·{' '}
                {T('Confirm space by calling before travel.', 'यात्रा से पहले फ़ोन पर जगह जाँचें।')}
              </p>
            </>
          ) : (
            <p>{T('Select a shelter first.', 'पहले आश्रय चुनें।')}</p>
          ))}
        {mode === 'map' && focus && (
          <>
            <iframe
              title="OpenStreetMap Delhi"
              src="https://www.openstreetmap.org/export/embed.html?bbox=76.93,28.45,77.37,28.87&layer=mapnik"
            />
            <p>
              {T(
                'Delhi overview. The directory has no verified coordinates. Check the search result with staff.',
                'दिल्ली का नक्शा। सही स्थान की पुष्टि कर्मचारी से करें।',
              )}
            </p>
            <a
              className="primary"
              target="_blank"
              rel="noreferrer"
              href={
                'https://www.openstreetmap.org/search?query=' +
                encodeURIComponent(focus.name + ', Delhi, India')
              }
            >
              {T('Search address on OpenStreetMap', 'पता खोजें')} ↗
            </a>
          </>
        )}
        {mode === 'print' && (
          <>
            <p>
              DUSIB · {date} · {night ? T('Night', 'रात') : T('Day', 'दिन')}
            </p>
            <h3>{T('Recorded occupancy by district', 'ज़िले के अनुसार उपस्थिति')}</h3>
            <p>
              {T(
                'Count / capacity for reporting shelters only. Missing counts excluded. These are historical records.',
                'केवल रिपोर्ट वाले आश्रयों में उपस्थिति / क्षमता। यह ऐतिहासिक डेटा है।',
              )}
            </p>
            {stats.map((s) => (
              <div key={s.d}>
                <div className="row">
                  <b>{s.d}</b>
                  <span>{s.reporting ? s.occupied + ' / ' + s.capacity : '—'}</span>
                </div>
                <meter min="0" max={Math.max(1, s.capacity, s.occupied)} value={s.occupied} />
              </div>
            ))}
            <button className="primary" onClick={() => window.print()}>
              {T('Print or save PDF', 'प्रिंट या PDF')}
            </button>
          </>
        )}
        {(member || mode === 'account') && !token && (
          <form
            key={step}
            onSubmit={(e) => {
              e.preventDefault()
              const f = e.currentTarget
              request(() => auth(f.elements))
            }}
          >
            <p>
              {T(
                'Sign in for AI, weather and official search. Shelter access remains free without an account.',
                'एआई, मौसम और वेब खोज के लिए लॉग इन करें। आश्रय सूची सभी के लिए खुली है।',
              )}
            </p>
            <input
              required
              type="email"
              aria-label="Email"
              placeholder={T('Email', 'ईमेल')}
              value={email}
              onChange={(e) => mail(e.target.value)}
            />
            {step === 'verify' ? (
              <input required name="code" placeholder={T('Email code', 'ईमेल कोड')} />
            ) : (
              <input required type="password" name="password" placeholder={T('Password', 'पासवर्ड')} />
            )}
            {step === 'signup' && (
              <p>
                {T(
                  '10+ characters with uppercase, lowercase, a digit and a symbol.',
                  '10+ अक्षर, बड़े और छोटे अंग्रेजी अक्षर, अंक और चिह्न।',
                )}
              </p>
            )}
            <button disabled={busy} className="primary">
              {step === 'login'
                ? T('Sign in', 'लॉग इन')
                : step === 'signup'
                  ? T('Sign up', 'पंजीकरण')
                  : T('Verify', 'पुष्टि करें')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                say('')
                set(step === 'login' ? 'signup' : 'login')
              }}
            >
              {step === 'login' ? T('Create account', 'खाता बनाएँ') : T('Back to login', 'वापस')}
            </button>
          </form>
        )}
        {token && mode === 'account' && (
          <button
            onClick={() => {
              login('')
              mail('')
              set('login')
            }}
          >
            {T('Sign out', 'लॉग आउट')}
          </button>
        )}
        {member &&
          token &&
          (mode === 'chat' ? (
            focus && (
              <>
                <p>
                  {T(
                    'Groq receives your question and this public record. Avoid personal details. AI can make mistakes.',
                    'Groq को प्रश्न और सार्वजनिक रिकॉर्ड भेजा जाता है। निजी जानकारी न दें। एआई से गलती हो सकती है।',
                  )}
                </p>
                <section>
                  <b>{T('Last seven nights', 'पिछली सात रातें')}</b>
                  <div className="spark">
                    {db.dates.slice(-7).map((d, i) => {
                      const values = focus.history.filter((_, j) => j % 2).slice(-7),
                        v = values[i]
                      return (
                        <div key={d}>
                          {v ?? '—'}
                          <i style={{ height: (55 * (v || 0)) / Math.max(1, ...values) }} />
                          {d.slice(-2)}
                        </div>
                      )
                    })}
                  </div>
                  <small>
                    {T(
                      'Day of month · recorded count · dash means missing',
                      'दिन · दर्ज उपस्थिति · डैश यानी डेटा नहीं',
                    )}
                  </small>
                </section>
                {chat.map(([q, a], i) => (
                  <div key={i}>
                    <b>{q}</b>
                    <p>{a}</p>
                  </div>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    const f = e.currentTarget
                    request(() => run(f.elements.question.value.trim()))
                    f.reset()
                  }}
                >
                  <input
                    name="question"
                    required
                    maxLength={400}
                    placeholder={T('What does the latest count mean?', 'अंतिम संख्या क्या बताती है?')}
                  />
                  <button disabled={busy} className="primary">
                    {T('Ask', 'पूछें')}
                  </button>
                </form>
              </>
            )
          ) : (
            <>
              <button className="primary" disabled={busy} onClick={() => request(() => run())}>
                {mode === 'weather'
                  ? T('Get Delhi weather', 'मौसम देखें')
                  : T('Search DUSIB via Serper', 'DUSIB खोजें')}
              </button>
              {data &&
                (mode === 'weather' ? (
                  <>
                    <h2>
                      {data.temp}°C · {T('Feels like', 'अनुभव')} {data.feel}°C
                    </h2>
                    <p>
                      {T('Wind', 'हवा')} {data.wind} km/h · WeatherAPI · {data.updated} IST
                    </p>
                  </>
                ) : data.links.length ? (
                  data.links.map((x) => (
                    <a className="link" key={x.link} href={x.link} target="_blank" rel="noreferrer">
                      {x.title} ↗
                    </a>
                  ))
                ) : (
                  T('No results', 'कोई परिणाम नहीं')
                ))}
            </>
          ))}
        <div role="status">{busy ? T('Working…', 'प्रतीक्षा करें…') : msg}</div>
      </dialog>
    </>
  )
}
