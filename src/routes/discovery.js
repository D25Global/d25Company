import { createDiscoveryEmail, sendEmail } from '../utils/email.js';
import { validateDiscovery } from '../utils/validation.js';
import { verifyTurnstile } from '../utils/turnstile.js';

const MAX_DISCOVERY_BODY_BYTES = 16 * 1024;

async function readJsonBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return { error: 'The request body must be valid JSON.' };

  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_DISCOVERY_BODY_BYTES) {
        await reader.cancel();
        return { tooLarge: true };
      }
      chunks.push(value);
    }
  } catch {
    return { error: 'The request body could not be read.' };
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { text: new TextDecoder().decode(bytes) };
}

export async function handleDiscovery(request, env) {
  const contentType = request.headers.get('Content-Type') || '';
  if (!contentType.toLowerCase().startsWith('application/json')) {
    return Response.json({ error: 'Expected a JSON request.' }, { status: 415 });
  }

  const contentLength = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_DISCOVERY_BODY_BYTES) {
    return Response.json({ error: 'The request is too large.' }, { status: 413 });
  }

  const bodyResult = await readJsonBody(request);
  if (bodyResult.tooLarge) {
    return Response.json({ error: 'The request is too large.' }, { status: 413 });
  }
  if (bodyResult.error) {
    return Response.json({ error: bodyResult.error }, { status: 400 });
  }

  let body;
  try {
    body = JSON.parse(bodyResult.text);
  } catch {
    return Response.json({ error: 'The request body must be valid JSON.' }, { status: 400 });
  }

  const validation = validateDiscovery(body);
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  const verification = await verifyTurnstile(request, validation.data.turnstileToken, env);
  if (!verification.ok) {
    return Response.json({ error: verification.error }, { status: verification.status });
  }

  try {
    await sendEmail(env, createDiscoveryEmail(validation.data, env));
  } catch (error) {
    console.error('Failed to send Discovery request through Brevo:', error);
    return Response.json({ error: 'We could not deliver your request right now. Please try again later.' }, { status: 502 });
  }

  return Response.json({ message: 'Your request was sent to contact@d25.live. We’ll be in touch soon.' });
}
