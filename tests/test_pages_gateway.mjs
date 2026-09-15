import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_BODY, GatewayError, allowedHosts, endpoint, completionPayload,
  normalizeResult, readJsonLimited, handleAiRequest,
} from '../server/ai-gateway.js';
import { onRequest } from '../functions/api/ai/[mode].js';

const origin = 'https://sr-fictional.pages.dev';
const connection = { baseUrl: 'https://api.openai.com/v1', apiKey: 'unit-test-secret' };
const generation = { model: 'unit-test-model', messages: [{ role: 'system', content: 'Keep every [[L0]] and {ratio}.' }, { role: 'user', content: 'Test 中文 input.' }], max_tokens: 8192 };
const body = () => ({ connection: { ...connection }, request: structuredClone(generation) });
const apiRequest = ({ mode = 'complete', payload = body(), headers = {}, ...init } = {}) => new Request(origin + '/api/ai/' + mode, {
  method: 'POST', body: JSON.stringify(payload),
  headers: { Origin: origin, 'X-Starforge-Request': '1', 'Content-Type': 'application/json', ...headers },
  ...init,
});
const json = data => new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
const completed = () => ({ choices: [{ message: { content: '{"changes":[],"notes":[]}' }, finish_reason: 'stop' }], model: 'unit-test-model', usage: { total_tokens: 25 } });
const errorOf = response => response.json().then(value => value.error);

test('exact host allowlist defaults to OpenAI; explicit configuration replaces it', () => {
  assert.deepEqual([...allowedHosts()], ['api.openai.com']);
  assert.deepEqual([...allowedHosts('  ')], ['api.openai.com']);
  assert.deepEqual([...allowedHosts('API.EXAMPLE.COM, api.provider.com ')], ['api.example.com', 'api.provider.com']);
  const hosts = allowedHosts('api.example.com');
  assert.equal(endpoint('https://api.example.com/vendor/v2/chat/completions/', 'models', hosts), 'https://api.example.com/vendor/v2/models');
  assert.throws(() => endpoint(connection.baseUrl, 'models', hosts), /AI_ALLOWED_HOSTS/);
  for (const value of ['*.example.com', 'api.example.com:443', 'https://api.example.com', 'localhost', 'api.local', '192.168.1.2', '[::1]', 'api.example.com,', 'api.internal', 'api.home.arpa', 'api.example.com.']) {
    assert.throws(() => allowedHosts(value), error => error instanceof GatewayError && error.status === 503, value);
  }
});

test('API URLs reject IP encodings, unsafe authorities, localhost, non-TLS and hostname lookalikes', () => {
  assert.equal(endpoint('https://API.OPENAI.COM:443/v1/models', 'chat/completions'), 'https://api.openai.com/v1/chat/completions');
  assert.equal(endpoint('https://api.openai.com/custom/prefix/', 'models'), 'https://api.openai.com/custom/prefix/models');
  for (const url of [
    'http://api.openai.com/v1', 'https://localhost/v1', 'https://api.local/v1', 'https://127.0.0.1/v1',
    'https://127.1/v1', 'https://2130706433/v1', 'https://0x7f000001/v1', 'https://0177.0.0.1/v1',
    'https://[::1]/v1', 'https://[::ffff:127.0.0.1]/v1', 'https://8.8.8.8/v1', 'https://api.openai.com:444/v1',
    'https://api.openai.com.evil.com/v1', 'https://evilapi.openai.com/v1', 'https://api.openai.com./v1',
    'https://user:password@api.openai.com/v1', 'https://@api.openai.com/v1', 'https://api.openai.com/v1?secret=key',
    'https://api.openai.com/v1#key', 'https://api.openai.com/v1?', 'https://api.openai.com/v1#',
    'https://api.openai.com\\@evil.com/v1', 'https://%61pi.openai.com/v1', ' https://api.openai.com/v1',
    'https://api.openai.com/\nv1', 'https://api.openai.com/v1\t',
  ]) assert.throws(() => endpoint(url, 'models'), GatewayError, url);
});

test('payload preserves text and supported generation options, removes tools and stream', () => {
  const schema = { type: 'json_schema', json_schema: { name: 'review', strict: true, schema: { type: 'object', properties: {}, additionalProperties: false } } };
  const request = { ...generation, max_tokens: undefined, max_completion_tokens: 16384, temperature: 0.25, response_format: schema, tools: [{ type: 'function' }], stream: true, user: 'not-forwarded' };
  delete request.max_tokens;
  const payload = completionPayload(request);
  assert.deepEqual(payload, { model: generation.model, messages: generation.messages, stream: false, max_completion_tokens: 16384, temperature: 0.25, response_format: schema });
  assert.deepEqual(completionPayload({ ...generation, response_format: { type: 'json_object' } }).response_format, { type: 'json_object' });
  for (const invalid of [
    null, [], { ...generation, model: '' }, { ...generation, model: 'a'.repeat(301) },
    { ...generation, max_tokens: true }, { ...generation, max_tokens: 255 }, { ...generation, max_tokens: 32769 },
    { ...generation, max_completion_tokens: 8192 }, { ...generation, temperature: NaN }, { ...generation, temperature: 3 },
    { ...generation, response_format: { type: 'text' } }, { ...generation, messages: [] },
    { ...generation, messages: [{ role: 'assistant', content: 'ignored' }] },
    { ...generation, messages: [{ role: 'user', content: 'input', tool_calls: [] }] },
  ]) assert.throws(() => completionPayload(invalid), GatewayError);
});

test('route rejects invalid path, verb, origin, header and content type before fetch', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return json(completed()); };
  const attempts = [
    [apiRequest({ mode: 'delete' }), 404], [apiRequest({ mode: 'models/extra' }), 404],
    [apiRequest({ mode: 'models?unused=1' }), 404],
    [new Request(origin + '/api/ai/models'), 405],
    [new Request(origin + '/api/ai/models', { method: 'OPTIONS' }), 405],
    [apiRequest({ headers: { Origin: 'https://evil.com' } }), 403],
    [apiRequest({ headers: { Origin: 'null' } }), 403],
    [apiRequest({ headers: { Origin: '' } }), 403],
    [apiRequest({ headers: { 'X-Starforge-Request': '' } }), 403],
    [apiRequest({ headers: { 'Content-Type': 'text/plain' } }), 415],
  ];
  for (const [request, status] of attempts) {
    const response = await handleAiRequest(request, { fetchImpl });
    assert.equal(response.status, status);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), null);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
  }
  assert.equal(calls, 0);
  const routeResponse = await onRequest({ request: new Request(origin + '/api/ai/models'), env: {} });
  assert.equal(routeResponse.status, 405);
});

test('models and completion calls keep the frontend response contract and no upstream cookies', async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push({ url, init });
    return json(init.method === 'GET' ? { data: [{ id: 'one' }, {}, { id: 'two' }, 'bad'] } : completed());
  };
  const models = await handleAiRequest(apiRequest({ mode: 'models' }), { fetchImpl });
  assert.deepEqual(await models.json(), { models: ['one', 'two'] });
  const complete = await handleAiRequest(apiRequest({ headers: { Cookie: 'do-not-forward=1', 'Content-Type': 'application/json; charset=utf-8' } }), { fetchImpl });
  assert.deepEqual(await complete.json(), { content: '{"changes":[],"notes":[]}', model: 'unit-test-model', usage: { total_tokens: 25 } });
  assert.equal(seen[0].url, 'https://api.openai.com/v1/models');
  assert.equal(seen[0].init.body, undefined);
  assert.equal(seen[1].url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(seen[1].init.headers.Authorization, 'Bearer unit-test-secret');
  assert.equal(seen[1].init.headers.Cookie, undefined);
  assert.equal(seen[1].init.redirect, 'manual');
  assert.deepEqual(JSON.parse(seen[1].init.body), { ...generation, stream: false });
});

test('configured custom HTTPS domain works; unlisted domains/config errors never fetch', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return json(completed()); };
  const payload = body(); payload.connection.baseUrl = 'https://api.example.com/proxy/v1';
  let response = await handleAiRequest(apiRequest({ payload }), { fetchImpl });
  assert.match(await errorOf(response), /AI_ALLOWED_HOSTS/);
  response = await handleAiRequest(apiRequest({ payload }), { fetchImpl, env: { AI_ALLOWED_HOSTS: 'api.example.com' } });
  assert.equal(response.status, 200);
  response = await handleAiRequest(apiRequest(), { fetchImpl, env: { AI_ALLOWED_HOSTS: '*.openai.com' } });
  assert.equal(response.status, 503);
  assert.equal(calls, 1);
});

test('redirects and upstream error bodies are cancelled, not followed or disclosed', async () => {
  for (const status of [301, 302, 307, 308, 401, 429, 500]) {
    let calls = 0, cancelled = false;
    const fetchImpl = async (url, init) => {
      calls++;
      assert.equal(init.redirect, 'manual');
      return new Response(new ReadableStream({ cancel() { cancelled = true; } }), { status, headers: { Location: 'https://evil.com/key=unit-test-secret' } });
    };
    const response = await handleAiRequest(apiRequest(), { fetchImpl });
    const error = await errorOf(response);
    assert.equal(response.status, 400);
    assert.match(error, new RegExp('HTTP ' + status));
    assert.doesNotMatch(error, /unit-test-secret|evil\.com/);
    assert.equal(calls, 1);
    assert.equal(cancelled, true);
  }
});

test('invalid credentials and malformed JSON stop before the upstream call', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return json(completed()); };
  for (const payload of [null, [], { connection: [] }, { connection: { ...connection, apiKey: 'key\r\ninject' } }, { connection: { ...connection, apiKey: 'x'.repeat(8193) } }]) {
    const response = await handleAiRequest(apiRequest({ payload }), { fetchImpl });
    assert.equal(response.status, 400);
  }
  const invalid = apiRequest({ body: '{bad-json' });
  assert.equal((await handleAiRequest(invalid, { fetchImpl })).status, 400);
  assert.equal(calls, 0);
});

test('streaming request cap enforces actual bytes even without or below Content-Length', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return json(completed()); };
  for (const declared of [undefined, '1', String(MAX_BODY + 1)]) {
    let cancelled = false;
    const stream = new ReadableStream({
      start(controller) { controller.enqueue(new Uint8Array(MAX_BODY)); controller.enqueue(new Uint8Array(1)); },
      cancel() { cancelled = true; },
    });
    const request = apiRequest({ body: stream, duplex: 'half', headers: declared ? { 'Content-Length': declared } : {} });
    const response = await handleAiRequest(request, { fetchImpl });
    assert.equal(response.status, 413);
    assert.match(await errorOf(response), /2 MB/);
    assert.equal(cancelled, true);
  }
  assert.equal(calls, 0);
});

test('response cap cancels declared and chunked oversized bodies without echoing them', async () => {
  for (const declared of [undefined, '1', String(MAX_BODY + 1)]) {
    let cancelled = false;
    const fetchImpl = async () => new Response(new ReadableStream({
      start(controller) { controller.enqueue(new Uint8Array(MAX_BODY)); controller.enqueue(new Uint8Array(1)); },
      cancel() { cancelled = true; },
    }), { headers: declared ? { 'Content-Length': declared } : {} });
    const response = await handleAiRequest(apiRequest(), { fetchImpl });
    assert.equal(response.status, 400);
    assert.equal(await errorOf(response), 'API response exceeds 2 MB.');
    assert.equal(cancelled, true);
  }
  // A multibyte UTF-8 payload is measured in bytes, not JS string length.
  const oversized = new Response('中'.repeat(Math.ceil(MAX_BODY / 3)));
  await assert.rejects(readJsonLimited(oversized), /2 MB/);
});

test('exactly 2 MB valid JSON is accepted; invalid UTF-8 and malformed output are rejected', async () => {
  assert.equal((await readJsonLimited(new Response('"' + 'a'.repeat(MAX_BODY - 2) + '"'))).length, MAX_BODY - 2);
  await assert.rejects(readJsonLimited(new Response(new Uint8Array([0x22, 0xff, 0x22]))), /did not return JSON/);
  const response = await handleAiRequest(apiRequest(), { fetchImpl: async () => new Response('unit-test-secret <html>') });
  assert.equal(await errorOf(response), 'API did not return JSON.');
});

test('output validation rejects refused, filtered, truncated, missing or nontext completions', () => {
  for (const result of [
    {}, [], { choices: [] }, { choices: [{ message: 'bad' }] },
    { choices: [{ message: { content: 'x', refusal: 'secret-refusal' } }] },
    { choices: [{ message: { content: 'x' }, finish_reason: 'length' }] },
    { choices: [{ message: { content: 'x' }, finish_reason: 'content_filter' }] },
    { choices: [{ message: { content: [] } }] }, { choices: [{ message: { content: ' ' } }] },
  ]) assert.throws(() => normalizeResult(result, 'complete'), GatewayError);
  assert.throws(() => normalizeResult({ data: {} }, 'models'), GatewayError);
  assert.equal(normalizeResult({ data: Array.from({ length: 502 }, (_, n) => ({ id: String(n) })) }, 'models').models.length, 500);
});

test('network exceptions are sanitized and never retried', async () => {
  let calls = 0;
  const response = await handleAiRequest(apiRequest(), { fetchImpl: async () => { calls++; throw new Error('unit-test-secret in upstream exception'); } });
  assert.equal(response.status, 400);
  assert.doesNotMatch(await errorOf(response), /unit-test-secret/);
  assert.equal(calls, 1);
});

test('timeouts are 15/240 seconds, abort fetch and clear timers without retrying', async () => {
  for (const [mode, expected] of [['models', 15_000], ['complete', 240_000]]) {
    let fire, timerMs, cleared, calls = 0, upstreamSignal;
    const response = await handleAiRequest(apiRequest({ mode }), {
      setTimer(callback, ms) { fire = callback; timerMs = ms; return 'test-timer'; },
      clearTimer(id) { cleared = id; },
      fetchImpl: async (url, init) => {
        calls++; upstreamSignal = init.signal;
        queueMicrotask(fire);
        return new Promise(() => {});
      },
    });
    assert.equal(response.status, 400);
    assert.match(await errorOf(response), /timed out/);
    assert.equal(timerMs, expected);
    assert.equal(cleared, 'test-timer');
    assert.equal(upstreamSignal.aborted, true);
    assert.equal(calls, 1);
  }
});

test('client disconnect cancels the response reader and cleans the per-request timer', async () => {
  const client = new AbortController();
  let cancelled = false, cleared = false, upstreamSignal;
  const response = await handleAiRequest(apiRequest({ signal: client.signal }), {
    setTimer() { return 123; }, clearTimer(id) { assert.equal(id, 123); cleared = true; },
    fetchImpl: async (url, init) => {
      upstreamSignal = init.signal;
      return new Response(new ReadableStream({
        pull() { queueMicrotask(() => client.abort()); },
        cancel() { cancelled = true; },
      }));
    },
  });
  assert.equal(response.status, 400);
  assert.equal(upstreamSignal.aborted, true);
  assert.equal(cancelled, true);
  assert.equal(cleared, true);
});
