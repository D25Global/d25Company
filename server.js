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

function isValidWebUrl(value) {
  if (!value) return true;

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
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
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);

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
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);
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

      return res.status(200).json({ message: 'Your application was sent to the D25 careers team. Thank you!' });
    } catch (error) {
      console.error('Failed to send job application email:', error);
      return res.status(502).json({ error: 'We could not deliver your application right now. Please try again later.' });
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
