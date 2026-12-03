require('dotenv').config();

const express = require('express');
const multer = require('multer');
const nodemailer = require('nodemailer');
const path = require('node:path');

const recipient = 'contact@d25.live';
const focusAreas = {
  'data-cleaning': 'Data Cleaning & Pipeline Architecture',
  'ai-llm': 'AI Fine-Tuning & Model Quantization',
  'full-stack': 'Full-Stack Web & Microservices',
  automation: 'Process & Workflow Automation'
};
const applicationRoles = {
  frontend: 'Frontend Software Engineer',
  backend: 'Backend Software Engineer',
  'ai-data': 'AI & Data Software Engineer'
};
const experienceLevels = {
  '0-2': '0–2 years',
  '3-5': '3–5 years',
  '6-9': '6–9 years',
  '10-plus': '10+ years'
};
const availabilityOptions = {
  immediately: 'Immediately',
  'two-weeks': 'Within 2 weeks',
  'one-month': 'Within 1 month',
  'one-to-three-months': 'Within 1–3 months',
  flexible: 'Flexible'
};
const resumeTypes = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
};
const emailPattern = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;
const careersLinks = [
  { label: 'career@d25.live', href: 'mailto:career@d25.live' },
  { label: 'www.d25.live', href: 'https://www.d25.live/' },
  { label: 'GitHub', href: 'https://github.com/orgs/D25Global' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/company/d25global' },
  { label: 'X', href: 'https://x.com/D25official' }
];

function isValidWebUrl(value) {
  if (!value) return true;

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function createApplicationConfirmation(name, role, email) {
  const safeName = escapeHtml(name);
  const safeRole = escapeHtml(role);
  const htmlLinks = careersLinks.map(({ label, href }) =>
    `<a href="${href}" style="color:#147d72;text-decoration:none;">${label}</a>`
  ).join(' &nbsp;·&nbsp; ');
  const textLinks = careersLinks.map(({ label, href }) => `${label}: ${href}`).join('\n');
  const text = [
    `Hello ${name},`,
    '',
    `Thank you for applying to D25 Global for the ${role} position.`,
    'We have received your application. Our careers team will review it and contact you if there is an update or a next step.',
    '',
    'We appreciate your interest in D25 Global.',
    '',
    'Regards,',
    'D25 Careers Team',
    '',
    textLinks
  ].join('\n');
  const html = `<!doctype html>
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
</html>`;

  return {
    from: { name: 'D25 Careers', address: 'career@d25.live' },
    to: email,
    replyTo: 'career@d25.live',
    subject: `Application received: ${role}`,
    text,
    html
  };
}

function createApp(mailer) {
  const app = express();
  app.use(express.json({ limit: '12kb' }));

  const resumeUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter(req, file, callback) {
      const extension = path.extname(file.originalname).toLowerCase();
      if (resumeTypes[extension] !== file.mimetype) {
        return callback(new Error('Upload your resume as a PDF or DOCX file.'));
      }

      return callback(null, true);
    }
  }).single('resume');

  app.post('/api/discovery', async (req, res) => {
    const { name, email, scope, notes = '' } = req.body || {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim() : '';
    const cleanNotes = typeof notes === 'string' ? notes.trim() : '';
    const validEmail = emailPattern.test(cleanEmail);

    if (
      !cleanName ||
      cleanName.length > 120 ||
      !validEmail ||
      cleanEmail.length > 254 ||
      !Object.prototype.hasOwnProperty.call(focusAreas, scope) ||
      typeof notes !== 'string' ||
      cleanNotes.length > 5000
    ) {
      return res.status(400).json({ error: 'Please check the request details and try again.' });
    }

    if (!mailer) {
      return res.status(503).json({ error: 'Email delivery is not configured. Please try again later.' });
    }

    try {
      await mailer.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER,
        to: recipient,
        replyTo: cleanEmail,
        subject: 'New D25 Discovery Request',
        text: [
          'A new Discovery request was submitted on d25.live.',
          '',
          `Name: ${cleanName}`,
          `Email: ${cleanEmail}`,
          `Focus area: ${focusAreas[scope]}`,
          '',
          'Project overview:',
          cleanNotes || '(not provided)'
        ].join('\n')
      });

      return res.status(200).json({ message: 'Your request was sent to contact@d25.live. We’ll be in touch soon.' });
    } catch (error) {
      console.error('Failed to send Discovery request email:', error);
      return res.status(502).json({ error: 'We could not deliver your request right now. Please try again later.' });
    }
  });

  app.post('/api/application', (req, res, next) => {
    resumeUpload(req, res, (error) => {
      if (error) {
        const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
        const message = error.code === 'LIMIT_FILE_SIZE'
          ? 'Your resume must be 5 MB or smaller.'
          : error.message;
        return res.status(status).json({ error: message });
      }

      return next();
    });
  }, async (req, res) => {
    const {
      name,
      email,
      phone = '',
      location,
      role,
      experience,
      linkedin = '',
      portfolio = '',
      availability,
      coverLetter = '',
      futureOpenings,
      accuracyConfirmed
    } = req.body || {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim() : '';
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
    const cleanLocation = typeof location === 'string' ? location.trim() : '';
    const cleanLinkedin = typeof linkedin === 'string' ? linkedin.trim() : '';
    const cleanPortfolio = typeof portfolio === 'string' ? portfolio.trim() : '';
    const cleanCoverLetter = typeof coverLetter === 'string' ? coverLetter.trim() : '';
    const validEmail = emailPattern.test(cleanEmail);
    const resume = req.file;

    if (
      !cleanName ||
      cleanName.length > 120 ||
      /[\r\n]/.test(cleanName) ||
      !validEmail ||
      cleanEmail.length > 254 ||
      cleanPhone.length > 40 ||
      !cleanLocation ||
      cleanLocation.length > 120 ||
      !Object.prototype.hasOwnProperty.call(applicationRoles, role) ||
      !Object.prototype.hasOwnProperty.call(experienceLevels, experience) ||
      !Object.prototype.hasOwnProperty.call(availabilityOptions, availability) ||
      !isValidWebUrl(cleanLinkedin) ||
      !isValidWebUrl(cleanPortfolio) ||
      cleanCoverLetter.length > 5000 ||
      accuracyConfirmed !== 'on' ||
      !resume
    ) {
      return res.status(400).json({ error: 'Please check the required application details and try again.' });
    }

    const extension = path.extname(resume.originalname).toLowerCase();
    const signature = resume.buffer.subarray(0, 4);
    const validSignature = extension === '.pdf'
      ? resume.buffer.subarray(0, 5).toString() === '%PDF-'
      : signature[0] === 0x50 && signature[1] === 0x4b;

    if (!validSignature) {
      return res.status(400).json({ error: 'The resume file does not match its file type. Please upload a valid PDF or DOCX.' });
    }

    if (!mailer) {
      return res.status(503).json({ error: 'Email delivery is not configured. Please try again later.' });
    }

    const safeFilename = resume.originalname
      .split(/[\\/]/)
      .pop()
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(-100);

    try {
      await mailer.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER,
        to: 'career@d25.live',
        replyTo: cleanEmail,
        subject: `D25 Job Application | ${applicationRoles[role]} | ${cleanName}`,
        text: [
          'A new job application was submitted on d25.live.',
          '',
          `Name: ${cleanName}`,
          `Email: ${cleanEmail}`,
          `Phone: ${cleanPhone || '(not provided)'}`,
          `Location: ${cleanLocation}`,
          `Role: ${applicationRoles[role]}`,
          `Experience: ${experienceLevels[experience]}`,
          `LinkedIn: ${cleanLinkedin || '(not provided)'}`,
          `Portfolio: ${cleanPortfolio || '(not provided)'}`,
          `Availability: ${availabilityOptions[availability]}`,
          `Consider for future openings: ${futureOpenings === 'on' ? 'Yes' : 'No'}`,
          'Accuracy confirmed: Yes',
          '',
          'Cover letter:',
          cleanCoverLetter || '(not provided)'
        ].join('\n'),
        attachments: [{
          filename: safeFilename,
          content: resume.buffer,
          contentType: resume.mimetype
        }]
      });
    } catch (error) {
      console.error('Failed to send job application email to D25 Careers:', error);
      return res.status(502).json({ error: 'We could not deliver your application to the D25 careers team. Please try again later.' });
    }

    try {
      await mailer.sendMail(createApplicationConfirmation(cleanName, applicationRoles[role], cleanEmail));

      return res.status(200).json({ message: 'Your application was sent to the D25 careers team. Thank you!' });
    } catch (error) {
      console.error('Application reached D25 Careers, but applicant confirmation email failed:', error);
      return res.status(502).json({ error: 'Your application reached the D25 careers team, but we could not send your confirmation email. Please contact career@d25.live.' });
    }
  });

  app.use('/assets', express.static(path.join(__dirname, 'assets')));

  const publicFiles = {
    '/': 'index.html',
    '/index.html': 'index.html',
    '/blog.html': 'blog.html',
    '/career.html': 'career.html',
    '/apply.html': 'apply.html',
    '/styles.css': 'styles.css',
    '/script.js': 'script.js'
  };

  app.get(Object.keys(publicFiles), (req, res) => {
    res.sendFile(path.join(__dirname, publicFiles[req.path]));
  });

  return app;
}

function createMailerFromEnvironment() {
  const required = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS'];
  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    console.error(`SMTP is not configured. Set: ${missing.join(', ')}`);
    return null;
  }

  const port = Number(process.env.SMTP_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('SMTP_PORT must be a valid port number.');
    return null;
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createApp(createMailerFromEnvironment()).listen(port, () => {
    console.log(`D25 site server listening on port ${port}`);
  });
}

module.exports = { createApp };
