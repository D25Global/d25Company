# D25 Global Website

This repository contains the D25 Global website and a small Node.js server for its public contact and careers forms. The server serves the website, validates form submissions, and sends email through an SMTP provider.

## Features

- **Company website:** responsive landing page, blog, and company information.
- **Careers page:** lists open roles and links to a role-specific application page.
- **Job applications:** collects applicant details and a resume, sends the application to `career@d25.live`, then sends a personalized confirmation email to the applicant.
- **Discovery requests:** collects contact details and project requirements, then emails the request to `contact@d25.live`.
- **Application confirmation:** after the email sends succeed, the applicant sees a confirmation screen with a link back to Careers.

## Application email flow

1. A visitor selects **Apply for this role** on `career/`. The selected role is passed to `apply.html` and preselected in the form.
2. The applicant provides their name, email, location/time zone, role, experience, availability, and resume. Phone, LinkedIn, portfolio, cover note, and future-opening opt-in are optional. The accuracy confirmation is required.
3. The server validates the fields and resume. It accepts PDF and DOCX resumes up to 5 MB.
4. The full application and resume attachment are emailed to `career@d25.live`.
5. A separate confirmation email is sent from `career@d25.live` to the applicant. It dynamically includes the applicant's name and selected role, and contains D25 website and social links. It does not include the resume attachment.
6. The success screen is shown after both emails are accepted by the SMTP provider.

If the careers email succeeds but the applicant confirmation email fails, the API reports that partial result instead of showing the normal success screen. The application is still in the careers inbox; avoid blindly retrying in that case, as a retry can create a duplicate application email.

The application confirmation sender, `career@d25.live`, must be verified and authorized by the configured SMTP provider.

## Discovery request email flow

The **Schedule Technical Discovery** form on `index.html` collects a name, work email, focus area, and optional project notes. Its submission is sent to `contact@d25.live`. The server validates the input and the page displays success or an error based on the API response.

## Data handling

- Applicant details and resumes are **not stored in an application database**.
- Resume files are held in memory while the request is processed and attached to the email; the application does not write them to disk.
- The careers mailbox and the SMTP/email providers will retain messages according to their own settings. The future-openings checkbox value is included in the careers notification.
- Discovery requests are emailed to the contact mailbox and are not written to a database.
- Do not request or submit personal information that is not needed to evaluate an application.

Before using the form for real applicants, publish an appropriate privacy notice and decide who can access the careers mailbox and how long application emails should be retained.

## Technology

- HTML, CSS, and browser JavaScript
- Node.js and Express
- Nodemailer for SMTP email delivery
- Multer for in-memory resume uploads
- Chart.js for landing-page visualizations
- Node's built-in test runner for API tests

Use Node.js 18 or newer; Node.js 20 or 22 is recommended.

## Repository files

| File or directory | Purpose |
| --- | --- |
| `index.html` | Main company landing page and Discovery form |
| `blog/` | Blog page |
| `career/` | Current roles and Apply links |
| `d25desk/` | D25Desk product page |
| `noir-chatbot/` | NOIR Chatbot product page |
| `privacy/` | Privacy policy |
| `code-signing-policy/` | Security and code-signing policy |
| `apply.html` | Job application form and submission confirmation |
| `styles.css` | Shared site and application styling |
| `script.js` | Navigation, form submissions, and page interactions |
| `server.js` | Express server, validation, email templates, and static page routes |
| `server.test.js` | Tests for email routing, validation, and application page delivery |
| `package.json` / `package-lock.json` | Node scripts and locked dependencies |
| `.env.example` | SMTP configuration template; contains placeholders only |
| `.gitignore` | Excludes `.env`, dependencies, and local npm logs |
| `assets/` | Images, logo, and other site assets |

## Local setup

Install dependencies:

```powershell
npm.cmd install
```

If you do not already have a local `.env`, copy the example:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `.env` and set the real SMTP values. Do not overwrite an existing working `.env` with the placeholder file, commit `.env`, or put SMTP credentials in browser code.

| Variable | Required | Purpose |
| --- | --- | --- |
| `SMTP_HOST` | Yes | SMTP server hostname |
| `SMTP_PORT` | Yes | SMTP port; commonly `587` or `465` |
| `SMTP_USER` | Yes | SMTP authentication login |
| `SMTP_PASS` | Yes | SMTP password or provider-generated SMTP key |
| `MAIL_FROM` | Recommended | Verified sender for Discovery and careers notification emails; defaults to `SMTP_USER` if omitted |
| `PORT` | No | Local/server listening port; defaults to `3000` |

The careers confirmation email always uses `career@d25.live` as its From and Reply-To address. Verify that address with the SMTP provider before testing applicant confirmations. `MAIL_FROM` must also be authorized to send through the provider.

Start the site and API:

```powershell
npm.cmd start
```

Open `http://localhost:3000`. Press **Ctrl+C** in the terminal to stop the server. If port 3000 is already in use, set a different `PORT` in `.env`, restart the server, and visit that port instead.

In Command Prompt or a compatible shell, `npm install` and `npm start` can be used instead of the PowerShell `npm.cmd` commands.

## API behavior

### `POST /api/discovery`

Accepts JSON with:

- `name` - applicant/contact name
- `email` - reply-to address
- `scope` - one of `data-cleaning`, `ai-llm`, `full-stack`, or `automation`
- `notes` - optional project overview

The recipient is fixed to `contact@d25.live`; it cannot be selected by the browser.

### `POST /api/application`

Accepts `multipart/form-data` with:

- `name`, `email`, `location`, `role`, `experience`, `availability`
- `resume` - required PDF or DOCX file, maximum 5 MB
- `phone`, `linkedin`, `portfolio`, and `coverLetter` - optional
- `accuracyConfirmed` - required checkbox
- `futureOpenings` - optional checkbox

Supported role values are `frontend`, `backend`, and `ai-data`. The server checks field values, file extension, declared MIME type, and basic file signature. The careers recipient is fixed to `career@d25.live`.

### Responses and failures

- `200` - required email(s) accepted by SMTP
- `400` - invalid fields, unsupported file, or missing required application confirmation
- `413` - resume is over the 5 MB limit
- `502` - SMTP delivery failed; for applications, the response explains if the careers notification was delivered but the applicant confirmation failed
- `503` - SMTP is not configured

The application success page is shown only when the server reports both the careers notification and applicant confirmation as sent.

## Testing

Run the automated tests:

```powershell
npm.cmd test
```

The tests use a mock mailer. They check validation, recipients, resume attachment handling, personalized confirmation content, and static page serving; they do **not** send real email. To check live delivery, submit a test application after configuring valid SMTP credentials and verifying `career@d25.live` with the provider.

Check installed dependencies for known advisories:

```powershell
npm.cmd audit
```

## Deployment

Deploy this as a Node.js application, not as static files only. The production host must:

1. Install dependencies from `package-lock.json` (`npm ci`).
2. Start the server with `npm start`.
3. Provide the SMTP environment variables through its secret/environment-variable settings.
4. Set `PORT` if required by the host.
5. Serve the site over HTTPS and ensure the SMTP provider authorizes both configured sender addresses.

Never deploy SMTP credentials in `script.js`, HTML, or any other browser-accessible file. The `.env` file is for local development and is ignored by Git.

## Suggested next improvements

Prioritize these before increasing public traffic or storing more applicant data:

1. **Applicant privacy and access:** publish a privacy notice, define a retention/deletion period, and restrict mailbox access to the hiring team before collecting real applications.
2. **Spam protection:** add server-side rate limiting and a honeypot or CAPTCHA to both public forms.
3. **Email reliability:** add a provider sandbox/integration test, delivery monitoring, and an idempotency strategy to reduce duplicate applications after partial email failure.
4. **Resume safeguards:** strengthen DOCX validation and consider malware scanning before forwarding attachments.
5. **Application tracking:** if email becomes difficult to manage, evaluate a small ATS or a database with private file storage and an authenticated staff-only view. This would change the current email-only data flow and require an access/retention plan.
6. **Operational visibility:** add structured, privacy-conscious logs and alerts for failed delivery without logging full application contents or credentials.

## License

This repository does not currently include a license file. Check the repository settings or ask the project owner about licensing.

## Contact

- Careers: [career@d25.live](mailto:career@d25.live)
- General inquiries: [contact@d25.live](mailto:contact@d25.live)
- Website: [www.d25.live](https://www.d25.live/)
- GitHub: [D25Global](https://github.com/orgs/D25Global)
- LinkedIn: [D25global](https://www.linkedin.com/company/d25global)
- X: [D25official](https://x.com/D25official)
