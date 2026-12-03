const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { createApp } = require('./server');

const sentMessages = [];
let server;
let baseUrl;

before(async () => {
  const app = createApp({
    sendMail: async (message) => {
      sentMessages.push(message);
      return { accepted: [message.to] };
    }
  });

  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

test('sends valid Discovery requests to the D25 inbox with reply-to set to the requester', async () => {
  sentMessages.length = 0;
  const response = await fetch(`${baseUrl}/api/discovery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Taylor Example',
      email: 'taylor@example.com',
      scope: 'ai-llm',
      notes: 'Model integration'
    })
  });

  assert.equal(response.status, 200);
  assert.equal(sentMessages.length, 1);
  assert.equal(sentMessages[0].to, 'contact@d25.live');
  assert.equal(sentMessages[0].replyTo, 'taylor@example.com');
  assert.match(sentMessages[0].text, /AI Fine-Tuning & Model Quantization/);
});

test('rejects invalid email addresses without sending mail', async () => {
  sentMessages.length = 0;
  const response = await fetch(`${baseUrl}/api/discovery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Taylor Example',
      email: 'not-an-email',
      scope: 'ai-llm',
      notes: ''
    })
  });

  assert.equal(response.status, 400);
  assert.equal(sentMessages.length, 0);
});

test('reports unavailable delivery instead of returning success when SMTP is not configured', async () => {
  const unconfiguredServer = createApp(null).listen(0);

  try {
    const response = await fetch(`http://127.0.0.1:${unconfiguredServer.address().port}/api/discovery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Taylor Example',
        email: 'taylor@example.com',
        scope: 'ai-llm',
        notes: ''
      })
    });

    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /not configured/);
  } finally {
    await new Promise((resolve, reject) => {
      unconfiguredServer.close((error) => error ? reject(error) : resolve());
    });
  }
});

test('emails a valid job application and resume to the careers inbox', async () => {
  sentMessages.length = 0;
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
  form.set('resume', new Blob(['%PDF-1.7\nresume contents'], { type: 'application/pdf' }), 'jordan-resume.pdf');

  const response = await fetch(`${baseUrl}/api/application`, {
    method: 'POST',
    body: form
  });

  assert.equal(response.status, 200);
  assert.equal(sentMessages.length, 2);

  const careersNotification = sentMessages[0];
  assert.equal(careersNotification.to, 'career@d25.live');
  assert.equal(careersNotification.replyTo, 'jordan@example.com');
  assert.match(careersNotification.text, /Consider for future openings: Yes/);
  assert.equal(careersNotification.attachments[0].filename, 'jordan-resume.pdf');

  const applicantConfirmation = sentMessages[1];
  assert.equal(applicantConfirmation.to, 'jordan@example.com');
  assert.equal(applicantConfirmation.from.address, 'career@d25.live');
  assert.equal(applicantConfirmation.replyTo, 'career@d25.live');
  assert.match(applicantConfirmation.subject, /Frontend Software Engineer/);
  assert.match(applicantConfirmation.html, /Hello Jordan &amp; Example/);
  assert.match(applicantConfirmation.html, /https:\/\/www\.d25\.live/);
  assert.doesNotMatch(applicantConfirmation.html, /ABB|ServiceNow/);
  assert.equal(applicantConfirmation.attachments, undefined);
});

test('rejects a job application without the required accuracy confirmation', async () => {
  sentMessages.length = 0;
  const form = new FormData();
  form.set('name', 'Jordan Example');
  form.set('email', 'jordan@example.com');
  form.set('location', 'Munich, CET');
  form.set('role', 'frontend');
  form.set('experience', '3-5');
  form.set('availability', 'one-month');
  form.set('resume', new Blob(['%PDF-1.7\nresume contents'], { type: 'application/pdf' }), 'jordan-resume.pdf');

  const response = await fetch(`${baseUrl}/api/application`, {
    method: 'POST',
    body: form
  });

  assert.equal(response.status, 400);
  assert.equal(sentMessages.length, 0);
});

test('serves the dedicated application page', async () => {
  const response = await fetch(`${baseUrl}/apply.html`);
  const page = await response.text();

  assert.equal(response.status, 200);
  assert.match(page, /id="applicationForm"/);
  assert.match(page, /class="application-success-link" href="career\.html">Back to Careers/);
});
