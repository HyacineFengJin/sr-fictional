import { handleAiRequest } from '../../../server/ai-gateway.js';

// Catch every verb here so GET/OPTIONS cannot silently fall through to static assets.
export function onRequest(context) {
  return handleAiRequest(context.request, { env: context.env });
}
