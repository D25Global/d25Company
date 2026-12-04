import { handleApplication } from './routes/applications.js';
import { handleDiscovery } from './routes/discovery.js';

const allowedMethods = 'POST, OPTIONS';
const allowedHeaders = 'Content-Type';

function isAllowedOrigin(origin, env) {
  if (!origin) return true;
  const origins = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  return origins.includes(origin);
}

function addCorsHeaders(response, origin) {
  if (!origin) return response;
  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Access-Control-Allow-Methods', allowedMethods);
  headers.set('Access-Control-Allow-Headers', allowedHeaders);
  headers.set('Vary', 'Origin');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

async function handleApiRequest(request, env) {
  const origin = request.headers.get('Origin');
  if (!isAllowedOrigin(origin, env)) {
    return Response.json({ error: 'This origin is not allowed.' }, { status: 403 });
  }

  if (request.method === 'OPTIONS') {
    return addCorsHeaders(new Response(null, { status: 204 }), origin);
  }

  if (request.method !== 'POST') {
    return addCorsHeaders(
      Response.json({ error: 'Method not allowed.' }, { status: 405, headers: { Allow: allowedMethods } }),
      origin
    );
  }

  const path = new URL(request.url).pathname;
  let response;
  if (path === '/api/discovery') {
    response = await handleDiscovery(request, env);
  } else if (path === '/api/application') {
    response = await handleApplication(request, env);
  } else {
    response = Response.json({ error: 'Not found.' }, { status: 404 });
  }

  return addCorsHeaders(response, origin);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, env);
    }

    return env.ASSETS.fetch(request);
  }
};
