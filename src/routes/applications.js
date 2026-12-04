import { createApplicationConfirmation, createApplicationNotification, sendEmail } from '../utils/email.js';
import { validateApplication } from '../utils/validation.js';
import { verifyTurnstile } from '../utils/turnstile.js';

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const MAX_APPLICATION_REQUEST_BYTES = MAX_RESUME_BYTES + 128 * 1024;
const resumeTypes = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
};

async function readFormDataWithinLimit(request) {
  const reader = request.body?.getReader();
  if (!reader) return { error: 'The application form could not be read.' };

  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_APPLICATION_REQUEST_BYTES) {
        await reader.cancel();
        return { tooLarge: true };
      }
      chunks.push(value);
    }
  } catch {
    return { error: 'The application form could not be read.' };
  }

  const headers = new Headers(request.headers);
  headers.delete('Content-Length');
  try {
    const boundedRequest = new Request(request.url, {
      method: 'POST',
      headers,
      body: new Blob(chunks)
    });
    return { formData: await boundedRequest.formData() };
  } catch {
    return { error: 'The application form could not be read.' };
  }
}

function getExtension(filename) {
  const match = /\.([a-z0-9]+)$/i.exec(filename);
  return match ? `.${match[1].toLowerCase()}` : '';
}

async function hasExpectedSignature(file, extension) {
  const bytes = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  if (extension === '.pdf') {
    return bytes.length >= 5 &&
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46 &&
      bytes[4] === 0x2d;
  }

  return bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04;
}

export async function handleApplication(request, env) {
  const contentType = request.headers.get('Content-Type') || '';
  if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
    return Response.json({ error: 'Expected a multipart form submission.' }, { status: 415 });
  }

  const contentLength = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_APPLICATION_REQUEST_BYTES) {
    return Response.json({ error: 'Your resume must be 5 MB or smaller.' }, { status: 413 });
  }

  const formResult = await readFormDataWithinLimit(request);
  if (formResult.tooLarge) {
    return Response.json({ error: 'Your resume must be 5 MB or smaller.' }, { status: 413 });
  }
  if (formResult.error) {
    return Response.json({ error: formResult.error }, { status: 400 });
  }

  const formData = formResult.formData;
  const validation = validateApplication(formData);
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  const data = validation.data;
  const extension = getExtension(data.resume.name);
  if (data.resume.size > MAX_RESUME_BYTES) {
    return Response.json({ error: 'Your resume must be 5 MB or smaller.' }, { status: 413 });
  }

  if (
    resumeTypes[extension] !== data.resume.type ||
    !(await hasExpectedSignature(data.resume, extension))
  ) {
    return Response.json({ error: 'Upload a valid PDF or DOCX resume.' }, { status: 400 });
  }

  const verification = await verifyTurnstile(request, data.turnstileToken, env);
  if (!verification.ok) {
    return Response.json({ error: verification.error }, { status: verification.status });
  }

  try {
    await sendEmail(env, await createApplicationNotification(data, env));
  } catch (error) {
    console.error('Failed to send job application to D25 Careers through Brevo:', error);
    return Response.json({ error: 'We could not deliver your application to the D25 careers team. Please try again later.' }, { status: 502 });
  }

  try {
    await sendEmail(env, createApplicationConfirmation(data, env));
  } catch (error) {
    console.error('Application reached D25 Careers, but applicant confirmation failed:', error);
    return Response.json({
      error: 'Your application reached the D25 careers team, but we could not send your confirmation email. Please contact career@d25.live.'
    }, { status: 502 });
  }

  return Response.json({ message: 'Your application was sent to the D25 careers team. Thank you!' });
}
