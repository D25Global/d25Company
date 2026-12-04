const BREVO_EMAILS_URL = 'https://api.brevo.com/v3/smtp/email';
const careersLinks = [
  { label: 'career@d25.live', href: 'mailto:career@d25.live' },
  { label: 'www.d25.live', href: 'https://www.d25.live/' },
  { label: 'GitHub', href: 'https://github.com/orgs/D25Global' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/company/d25global' },
  { label: 'X', href: 'https://x.com/D25official' }
];

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function toBase64(bytes) {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

function parseSender(sender) {
  const match = /^\s*(.*?)\s*<([^<>]+)>\s*$/.exec(sender);
  if (match) {
    return { name: match[1], email: match[2] };
  }
  return { email: sender.trim() };
}

function toBrevoPayload(email) {
  const payload = {
    sender: parseSender(email.from),
    to: email.to.map((address) => ({ email: address })),
    subject: email.subject,
    textContent: email.text
  };

  if (email.reply_to) {
    payload.replyTo = { email: email.reply_to };
  }
  if (email.html) {
    payload.htmlContent = email.html;
  }
  if (email.attachments) {
    payload.attachment = email.attachments.map(({ filename, content }) => ({
      name: filename,
      content
    }));
  }

  return payload;
}

export async function sendEmail(env, email) {
  if (!env.BREVO_API_KEY) {
    throw new Error('BREVO_API_KEY is not configured.');
  }

  const response = await fetch(BREVO_EMAILS_URL, {
    method: 'POST',
    headers: {
      'api-key': env.BREVO_API_KEY,
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(toBrevoPayload(email))
  });

  if (!response.ok) {
    throw new Error(`Brevo rejected an email with HTTP status ${response.status}.`);
  }

  return response.json();
}

export function createDiscoveryEmail(data, env) {
  return {
    from: env.CONTACT_FROM,
    to: [env.CONTACT_EMAIL],
    reply_to: data.email,
    subject: 'New D25 Discovery Request',
    text: [
      'A new Discovery request was submitted on d25.live.',
      '',
      `Name: ${data.name}`,
      `Email: ${data.email}`,
      `Focus area: ${data.scope}`,
      '',
      'Project overview:',
      data.notes || '(not provided)'
    ].join('\n')
  };
}

export async function createApplicationNotification(data, env) {
  const bytes = new Uint8Array(await data.resume.arrayBuffer());
  const safeFilename = data.resume.name
    .split(/[\\/]/)
    .pop()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(-100);

  return {
    from: env.CAREERS_FROM,
    to: [env.CAREERS_EMAIL],
    reply_to: data.email,
    subject: `D25 Job Application | ${data.role} | ${data.name}`,
    text: [
      'A new job application was submitted on d25.live.',
      '',
      `Name: ${data.name}`,
      `Email: ${data.email}`,
      `Phone: ${data.phone || '(not provided)'}`,
      `Location: ${data.location}`,
      `Role: ${data.role}`,
      `Experience: ${data.experience}`,
      `LinkedIn: ${data.linkedin || '(not provided)'}`,
      `Portfolio: ${data.portfolio || '(not provided)'}`,
      `Availability: ${data.availability}`,
      `Consider for future openings: ${data.futureOpenings ? 'Yes' : 'No'}`,
      'Accuracy confirmed: Yes',
      '',
      'Cover letter:',
      data.coverLetter || '(not provided)'
    ].join('\n'),
    attachments: [{
      filename: safeFilename,
      content: toBase64(bytes),
      content_type: data.resume.type
    }]
  };
}

export function createApplicationConfirmation(data, env) {
  const safeName = escapeHtml(data.name);
  const safeRole = escapeHtml(data.role);
  const htmlLinks = careersLinks.map(({ label, href }) =>
    `<a href="${href}" style="color:#147d72;text-decoration:none;">${label}</a>`
  ).join(' &nbsp;·&nbsp; ');
  const textLinks = careersLinks.map(({ label, href }) => `${label}: ${href}`).join('\n');

  return {
    from: env.CAREERS_FROM,
    to: [data.email],
    reply_to: env.CAREERS_EMAIL,
    subject: `Application received: ${data.role}`,
    text: [
      `Hello ${data.name},`,
      '',
      `Thank you for applying to D25 Global for the ${data.role} position.`,
      'We have received your application. Our careers team will review it and contact you if there is an update or a next step.',
      '',
      'We appreciate your interest in D25 Global.',
      '',
      'Regards,',
      'D25 Careers Team',
      '',
      textLinks
    ].join('\n'),
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#f3f6f5;font-family:Arial,Helvetica,sans-serif;color:#202522;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f6f5;padding:32px 12px;">
      <tr><td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:24px 32px;background:#147d72;color:#ffffff;">
              <span style="font-size:24px;font-weight:700;letter-spacing:2px;">D25</span>
              <span style="margin-left:8px;font-size:12px;letter-spacing:2px;">GLOBAL · CAREERS</span>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 32px 28px;font-size:16px;line-height:1.65;">
              <p style="margin:0 0 18px;">Hello ${safeName},</p>
              <h1 style="margin:0 0 20px;font-size:24px;line-height:1.3;color:#202522;">We received your application</h1>
              <p style="margin:0 0 16px;">Thank you for applying to D25 Global for the <strong>${safeRole}</strong> position.</p>
              <p style="margin:0 0 16px;">Our careers team will review your application and contact you if there is an update or a next step.</p>
              <p style="margin:0 0 24px;">We appreciate your interest in D25 Global.</p>
              <p style="margin:0;">Regards,<br><strong>D25 Careers Team</strong></p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 24px;background:#f3f6f5;text-align:center;font-size:13px;line-height:2;">
              ${htmlLinks}
            </td>
          </tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`
  };
}
