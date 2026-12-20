import { test } from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
const js = readFileSync('aws/tools.cjs', 'utf8')
function setup() {
  const calls = []
  class Command {
    constructor(arg) {
      Object.assign(this, arg)
    }
  }
  class Client {
    async send(c) {
      calls.push(c)
      return { Parameter: { Value: 'demo' } }
    }
  }
  const context = vm.createContext({
    process: { env: { CLIENT: 'public', CACHE: 'cache' } },
    require: () => ({
      SSMClient: Client,
      DynamoDBClient: Client,
      GetParameterCommand: Command,
      GetItemCommand: Command,
      UpdateItemCommand: Command,
      PutItemCommand: Command,
    }),
    response: (statusCode, body) => ({ statusCode, body }),
    AbortSignal,
    fetch: async () => ({
      ok: true,
      json: async () => ({
        organic: [
          { link: 'https://delhishelterboard.in/main/', title: 'Good' },
          { link: 'https://delhishelterboard.in.fake.example/', title: 'Bad' },
        ],
      }),
    }),
  })
  vm.runInContext(js, context)
  return {
    calls,
    invoke: (mode, verified = true) =>
      context.assist({
        requestContext: {
          http: { method: 'POST' },
          authorizer: { jwt: { claims: { sub: 'tester', email_verified: verified } } },
        },
        body: JSON.stringify({ mode }),
      }),
  }
}
test('Unverified email cannot consume provider quota', async () => {
  const { calls, invoke } = setup()
  assert.equal((await invoke('sources', false)).statusCode, 403)
  assert.equal(calls.length, 0)
})
test('Unsupported operations are blocked before provider calls', async () => {
  const { calls, invoke } = setup()
  assert.equal((await invoke('book')).statusCode, 400)
  assert.equal(calls.length, 0)
})
test('Search filters misleading domains and writes expiring public results', async () => {
  const { calls, invoke } = setup()
  const result = await invoke('sources')
  assert.equal(result.statusCode, 200)
  assert.equal(result.body.links.length, 1)
  assert.equal(result.body.links[0].title, 'Good')
  assert.equal(calls[3].Name, '/raatsetu/serper')
  assert.ok(+calls.at(-1).Item.expiresAt.N > Date.now() / 1000)
  assert.equal(result.headers['cache-control'], 'no-store')
})
test('Weather rejects a response without a verified Delhi location', async () => {
  const { calls, invoke } = setup()
  const response = await invoke('weather')
  assert.equal(response.statusCode, 503)
  assert.ok(!calls.some((c) => c.Item))
})
