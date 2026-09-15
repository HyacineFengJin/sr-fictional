/** Stateless Pages adapter. Credentials exist only for the current request. */
export const MAX_BODY = 2_000_000;
const DEFAULT_HOSTS = ['api.openai.com'];
const LOCAL_SUFFIXES = ['localhost', 'local', 'internal', 'intranet', 'lan', 'home', 'home.arpa', 'test', 'invalid', 'example', 'onion'];
const NETWORK_ERROR = 'Could not reach the API, or the request timed out. The request was not retried.';

export class GatewayError extends Error {
  constructor(message, status = 400) { super(message); this.name = 'GatewayError'; this.status = status; }
}

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

// Host syntax is deliberately narrower than URL(): reject IPs, single-label names,
// trailing dots and local/reserved suffixes. Only exact operator-approved hosts pass.
export function publicHostname(host) {
  if (typeof host !== 'string' || host.length > 253 || host !== host.trim()) return false;
  const normalized = host.toLowerCase();
  const labels = normalized.split('.');
  if (labels.length < 2 || !/[a-z]/.test(labels.at(-1))) return false;
  if (!labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return false;
  return !LOCAL_SUFFIXES.some(suffix => normalized === suffix || normalized.endsWith('.' + suffix));
}

/** A nonempty deployment setting replaces, rather than extends, the default. */
export function allowedHosts(value) {
  if (value == null || (typeof value === 'string' && !value.trim())) return new Set(DEFAULT_HOSTS);
  if (typeof value !== 'string' || value.length > 16_384) throw new GatewayError('The AI gateway host configuration is invalid.', 503);
  const hosts = value.split(',').map(host => host.trim().toLowerCase());
  if (!hosts.length || !hosts.every(publicHostname)) throw new GatewayError('The AI gateway host configuration is invalid.', 503);
  return new Set(hosts);
}

export function endpoint(value, suffix, hosts = allowedHosts()) {
  if (typeof value !== 'string' || value.length > 2048 || /[\s\x00-\x1f\x7f\\]/u.test(value)) throw new GatewayError('Invalid API Base URL.');
  let url;
  try { url = new URL(value); } catch { throw new GatewayError('Invalid API Base URL.'); }
  // Inspect the original authority too: URL normalizes escaped hostnames and IPs.
  const authority = /^https:\/\/([^/?#]+)/i.exec(value)?.[1];
  if (!authority || authority.includes('@') || authority.includes('%') || url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || value.includes('?') || value.includes('#')) {
    throw new GatewayError('Use an HTTPS API Base URL without credentials, query, or fragment. For LM Studio, open the local workbench.');
  }
  if (url.port && url.port !== '443') throw new GatewayError('The hosted workbench supports HTTPS APIs on port 443 only.');
  if (!publicHostname(url.hostname)) throw new GatewayError('Use a public HTTPS API hostname. For LM Studio, open the local workbench.');
  if (!hosts.has(url.hostname.toLowerCase())) throw new GatewayError('This API hostname is not enabled. Add its exact hostname to AI_ALLOWED_HOSTS in the Cloudflare project settings.');
  if (suffix !== 'models' && suffix !== 'chat/completions') throw new GatewayError('Unsupported AI operation.');
  let path = url.pathname.replace(/\/+$/, '');
  for (const ending of ['/chat/completions', '/models']) {
    if (path.endsWith(ending)) { path = path.slice(0, -ending.length); break; }
  }
  url.pathname = path + '/' + suffix;
  return url.href;
}

export function completionPayload(request) {
  if (!object(request)) throw new GatewayError('Missing generation request.');
  const { model, messages } = request;
  if (typeof model !== 'string' || !model.trim() || model.length > 300) throw new GatewayError('Enter a model ID.');
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 4) throw new GatewayError('Invalid messages.');
  for (const message of messages) {
    if (!object(message) || Object.keys(message).length !== 2 || !['system', 'user'].includes(message.role) || typeof message.content !== 'string') throw new GatewayError('Invalid message format.');
  }
  const out = { model, messages: messages.map(({ role, content }) => ({ role, content })), stream: false };
  for (const key of ['max_tokens', 'max_completion_tokens']) {
    if (Object.hasOwn(request, key)) {
      const value = request[key];
      if (!Number.isInteger(value) || value < 256 || value > 32768) throw new GatewayError('Token limit must be between 256 and 32768.');
      out[key] = value;
    }
  }
  if (Object.hasOwn(out, 'max_tokens') && Object.hasOwn(out, 'max_completion_tokens')) throw new GatewayError('Select one token-limit parameter.');
  if (Object.hasOwn(request, 'temperature')) {
    const value = request.temperature;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 2) throw new GatewayError('Invalid temperature.');
    out.temperature = value;
  }
  if (Object.hasOwn(request, 'response_format')) {
    const format = request.response_format;
    if (!object(format) || !['json_schema', 'json_object'].includes(format.type)) throw new GatewayError('Invalid output format.');
    out.response_format = format;
  }
  return out;
}

async function abortable(promise, signal) {
  if (signal?.aborted) throw new GatewayError(NETWORK_ERROR);
  let abort;
  const cancelled = new Promise((_, reject) => {
    abort = () => reject(new GatewayError(NETWORK_ERROR));
    signal?.addEventListener('abort', abort, { once: true });
  });
  try { return await Promise.race([promise, cancelled]); }
  finally { signal?.removeEventListener('abort', abort); }
}

/** Read bounded bytes, including chunked bodies without Content-Length. */
export async function readJsonLimited(message, { signal, request = false } = {}) {
  const tooLarge = request ? 'Request must be between 1 byte and 2 MB.' : 'API response exceeds 2 MB.';
  const invalid = request ? 'Invalid JSON request.' : 'API did not return JSON.';
  const declared = message.headers.get('Content-Length');
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_BODY || (request && Number(declared) === 0))) {
    if (message.body) { try { await message.body.cancel(); } catch {} }
    throw new GatewayError(tooLarge, request ? 413 : 400);
  }
  if (!message.body) throw new GatewayError(invalid);
  const reader = message.body.getReader();
  const chunks = [];
  let bytes = 0;
  let complete = false;
  try {
    for (;;) {
      if (signal?.aborted) throw new GatewayError(NETWORK_ERROR);
      const { done, value } = await abortable(reader.read(), signal);
      if (done) { complete = true; break; }
      bytes += value.byteLength;
      if (bytes > MAX_BODY) throw new GatewayError(tooLarge, request ? 413 : 400);
      chunks.push(value);
    }
  } finally {
    if (!complete) { try { await reader.cancel(); } catch {} }
    reader.releaseLock();
  }
  const joined = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) { joined.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(joined)); }
  catch { throw new GatewayError(invalid); }
}

export function normalizeResult(result, mode) {
  if (mode === 'models') {
    if (!object(result) || !Array.isArray(result.data)) throw new GatewayError('API did not return an OpenAI-compatible model list.');
    return { models: result.data.filter(item => object(item) && typeof item.id === 'string').slice(0, 500).map(item => item.id) };
  }
  const choice = object(result) && Array.isArray(result.choices) ? result.choices[0] : null;
  if (!object(choice) || !object(choice.message)) throw new GatewayError('API response has no chat completion message.');
  const { message } = choice;
  if (message.refusal) throw new GatewayError('The model declined the request; the draft is unchanged.');
  if (choice.finish_reason === 'content_filter') throw new GatewayError('The API filtered the response; the incomplete result was not accepted.');
  if (choice.finish_reason === 'length') throw new GatewayError('The model response was cut off. Increase the output token limit or select only the current entry.');
  if (typeof message.content !== 'string' || !message.content.trim()) throw new GatewayError('The model returned no usable text.');
  return { content: message.content, model: typeof result.model === 'string' ? result.model : null, usage: object(result.usage) ? result.usage : {} };
}

export async function upstream(body, mode, { fetchImpl = fetch, signal, hosts = allowedHosts() } = {}) {
  const connection = body.connection ?? {};
  if (!object(connection)) throw new GatewayError('Invalid API configuration.');
  const url = endpoint(connection.baseUrl ?? '', mode === 'models' ? 'models' : 'chat/completions', hosts);
  const key = connection.apiKey ?? '';
  if (typeof key !== 'string' || key.length > 8192 || /[^\x20-\x7e]/.test(key)) throw new GatewayError('Invalid API Key.');
  const headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
  if (key) headers.Authorization = 'Bearer ' + key;
  const init = { method: mode === 'models' ? 'GET' : 'POST', headers, redirect: 'manual', signal };
  if (mode !== 'models') init.body = JSON.stringify(completionPayload(body.request));
  try {
    if (signal?.aborted) throw new GatewayError(NETWORK_ERROR);
    const response = await abortable(fetchImpl(url, init), signal);
    if (!response.ok) {
      if (response.body) { try { await response.body.cancel(); } catch {} }
      throw new GatewayError(`API returned HTTP ${response.status}. Check the endpoint, key, model and output format.`);
    }
    return normalizeResult(await readJsonLimited(response, { signal }), mode);
  } catch (error) {
    if (error instanceof GatewayError) throw error;
    // Provider errors and exception messages can contain secrets or draft text.
    throw new GatewayError(NETWORK_ERROR);
  }
}

function jsonResponse(status, data, extraHeaders = {}) {
  return new Response(JSON.stringify(data), { status, headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...extraHeaders,
  } });
}

/** Origin/header checks prevent browser CSRF; this public route is not authentication. */
export async function handleAiRequest(request, { env = {}, fetchImpl = fetch, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  const url = new URL(request.url);
  if (!['/api/ai/models', '/api/ai/complete'].includes(url.pathname) || url.search) return jsonResponse(404, { error: 'Unknown AI operation.' });
  if (request.method !== 'POST') return jsonResponse(405, { error: 'Use POST for this endpoint.' }, { Allow: 'POST' });
  if (request.headers.get('Origin') !== url.origin || request.headers.get('X-Starforge-Request') !== '1') return jsonResponse(403, { error: 'Only the same-origin workbench may call this endpoint.' });
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return jsonResponse(415, { error: 'Expected application/json.' });
  const mode = url.pathname.endsWith('/models') ? 'models' : 'complete';
  const controller = new AbortController();
  const abort = () => controller.abort();
  request.signal.addEventListener('abort', abort, { once: true });
  if (request.signal.aborted) abort();
  // The deadline includes reading the request and the complete upstream response.
  const timer = setTimer(abort, mode === 'models' ? 15_000 : 240_000);
  try {
    const hosts = allowedHosts(env.AI_ALLOWED_HOSTS);
    const body = await readJsonLimited(request, { signal: controller.signal, request: true });
    if (!object(body)) throw new GatewayError('Expected a JSON object.');
    return jsonResponse(200, await upstream(body, mode, { fetchImpl, signal: controller.signal, hosts }));
  } catch (error) {
    return error instanceof GatewayError
      ? jsonResponse(error.status, { error: error.message })
      : jsonResponse(502, { error: 'The AI gateway could not complete the request.' });
  } finally {
    clearTimer(timer);
    request.signal.removeEventListener('abort', abort);
  }
}
