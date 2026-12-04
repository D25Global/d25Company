import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import worker from './src/index.js';

const originalFetch = globalThis.fetch;
const allowedOrigin = 'https://www.d25.live';

let sentEmails;
let brevoStatus;
let brevoRequestCount;
let brevoApiKey;

function createEnv() {
  return {
    ALLOWED_ORIGINS: `${allowedOrigin},http://localhost:8787,http://127.0.0.1:8787`,
    CONTACT_EMAIL: 'contact@d25.live',
    CAREERS_EMAIL: 'career@d25.live',
    CONTACT_FROM: 'D25 Global <contact@d25.live>',
    CAREERS_FROM: 'D25 Careers <career@d25.live>',
    BREVO_API_KEY: 'test-brevo-key',
    TURNSTILE_SECRET_KEY: 'test-turnstile-secret',
    ASSETS: {
      fetch: async () => new Response('static asset')
    }
  };
}

function createRequest(path, init = {}) {
  const headers = new Headers(init.headers);
  headers.set('Origin', allowedOrigin);
  return new Request(`${allowedOrigin}${path}`, { ...init, headers });
}

function discoveryBody(overrides = {}) {
  return {
    name: 'Taylor Example',
    email: 'taylor@example.com',
    scope: 'ai-llm',
    notes: 'Model integration',
    'cf-turnstile-response': 'test-turnstile-token',
    ...overrides
  };
}

function applicationForm(overrides = {}) {
  const form = new FormData();
  form.set('name', 'Jordan & Example');
  form.set('email', 'jordan@example.com');
  form.set('phone', '+49 123 456');
  form.set('location', 'Munich, CET');
  form.set('role', 'frontend');
  form.set('experience', '3-5');
  form.set('linkedin', 'https://www.linkedin.com/in/jordan-example');
  form.set('portfolio', 'https://example.com');
  form.set('availability', 'one-month');
  form.set('coverLetter', 'I enjoy building accessible products.');
  form.set('accuracyConfirmed', 'on');
  form.set('futureOpenings', 'on');
  form.set('cf-turnstile-response', 'test-turnstile-token');
  form.set('resume', new Blob(['%PDF-1.7\nresume contents'], { type: 'application/pdf' }), 'jordan-resume.pdf');

  for (const [key, value] of Object.entries(overrides)) {
    if (value === null) form.delete(key);
    else form.set(key, value);
  }
  return form;
}

beforeEach(() => {
  sentEmails = [];
  brevoStatus = 201;
  brevoRequestCount = 0;
  brevoApiKey = null;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes('/turnstile/v0/siteverify')) {
      return Response.json({ success: true, hostname: 'www.d25.live' });
    }
    if (url === 'https://api.brevo.com/v3/smtp/email') {
      brevoRequestCount += 1;
      brevoApiKey = new Headers(init.headers).get('api-key');
      sentEmails.push(JSON.parse(init.body));
      return brevoStatus === 201
        ? Response.json({ messageId: `test-email-${brevoRequestCount}` }, { status: 201 })
        : Response.json({ message: 'Test provider error.' }, { status: brevoStatus });
    }
    throw new Error(`Unexpected outbound request: ${url}`);
  };
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('sends valid Discovery requests to the D25 inbox with reply-to set to the requester', async () => {
  const response = await worker.fetch(createRequest('/api/discovery', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(discoveryBody())
  }), createEnv());

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), allowedOrigin);
  assert.equal(sentEmails.length, 1);
  assert.equal(brevoApiKey, 'test-brevo-key');
  assert.deepEqual(sentEmails[0].sender, { name: 'D25 Global', email: 'contact@d25.live' });
  assert.deepEqual(sentEmails[0].to, [{ email: 'contact@d25.live' }]);
  assert.deepEqual(sentEmails[0].replyTo, { email: 'taylor@example.com' });
  assert.match(sentEmails[0].textContent, /AI Fine-Tuning & Model Quantization/);
});

test('rejects invalid Discovery emails before verification or delivery', async () => {
  const response = await worker.fetch(createRequest('/api/discovery', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(discoveryBody({ email: 'not-an-email' }))
  }), createEnv());

  assert.equal(response.status, 400);
  assert.equal(brevoRequestCount, 0);
});

test('rejects requests from origins that are not configured', async () => {
  const request = new Request('https://www.d25.live/api/discovery', {
    method: 'POST',
    headers: {
      Origin: 'https://attacker.example',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(discoveryBody())
  });

  const response = await worker.fetch(request, createEnv());
  assert.equal(response.status, 403);
  assert.equal(brevoRequestCount, 0);
});

test('returns a preflight response for an allowed website origin', async () => {
  const response = await worker.fetch(createRequest('/api/application', { method: 'OPTIONS' }), createEnv());
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('Access-Control-Allow-Methods'), 'POST, OPTIONS');
});

test('emails a valid job application and resume to Careers and sends an applicant confirmation', async () => {
  const response = await worker.fetch(createRequest('/api/application', {
    method: 'POST',
    body: applicationForm()
  }), createEnv());

  assert.equal(response.status, 200);
  assert.equal(sentEmails.length, 2);

  const careersNotification = sentEmails[0];
  assert.deepEqual(careersNotification.to, [{ email: 'career@d25.live' }]);
  assert.deepEqual(careersNotification.replyTo, { email: 'jordan@example.com' });
  assert.match(careersNotification.textContent, /Consider for future openings: Yes/);
  assert.equal(careersNotification.attachment[0].name, 'jordan-resume.pdf');
  assert.ok(careersNotification.attachment[0].content);

  const applicantConfirmation = sentEmails[1];
  assert.deepEqual(applicantConfirmation.to, [{ email: 'jordan@example.com' }]);
  assert.deepEqual(applicantConfirmation.sender, { name: 'D25 Careers', email: 'career@d25.live' });
  assert.deepEqual(applicantConfirmation.replyTo, { email: 'career@d25.live' });
  assert.match(applicantConfirmation.subject, /Frontend Software Engineer/);
  assert.match(applicantConfirmation.htmlContent, /Hello Jordan &amp; Example/);
  assert.match(applicantConfirmation.htmlContent, /https:\/\/www\.d25\.live/);
  assert.doesNotMatch(applicantConfirmation.htmlContent, /ABB|ServiceNow/);
  assert.equal(applicantConfirmation.attachment, undefined);
});

test('rejects an oversized resume without sending email', async () => {
  const form = applicationForm();
  form.set(
    'resume',
    new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: 'application/pdf' }),
    'large-resume.pdf'
  );
  const response = await worker.fetch(createRequest('/api/application', {
    method: 'POST',
    body: form
  }), createEnv());

  assert.equal(response.status, 413);
  assert.equal(brevoRequestCount, 0);
});

test('does not send an application when the accuracy confirmation is missing', async () => {
  const form = applicationForm({ accuracyConfirmed: null });
  const response = await worker.fetch(createRequest('/api/application', {
    method: 'POST',
    body: form
  }), createEnv());

  assert.equal(response.status, 400);
  assert.equal(brevoRequestCount, 0);
});

test('reports when the careers email succeeded but applicant confirmation failed', async () => {
  let emailAttempts = 0;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes('/turnstile/v0/siteverify')) {
      return Response.json({ success: true, hostname: 'www.d25.live' });
    }
    if (url === 'https://api.brevo.com/v3/smtp/email') {
      emailAttempts += 1;
      if (emailAttempts === 2) {
        return Response.json({ message: 'Test provider error.' }, { status: 500 });
      }
      return Response.json({ messageId: 'test-email-1' }, { status: 201 });
    }
    throw new Error(`Unexpected outbound request: ${url}`);
  };

  const originalConsoleError = console.error;
  const loggedErrors = [];
  console.error = (...args) => loggedErrors.push(args);
  let response;
  try {
    response = await worker.fetch(createRequest('/api/application', {
      method: 'POST',
      body: applicationForm()
    }), createEnv());
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /reached the D25 careers team/);
  assert.equal(emailAttempts, 2);
  assert.equal(loggedErrors.length, 1);
});

test('serves static files from the Workers Static Assets binding', async () => {
  const response = await worker.fetch(
    new Request('https://www.d25.live/apply.html'),
    createEnv()
  );

  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'static asset');
});

test('serves static paths on the same host as the API routes', async () => {
  const response = await worker.fetch(
    new Request('https://www.d25.live/unknown'),
    createEnv()
  );
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'static asset');
});
