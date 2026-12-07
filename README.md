# D25 Global Website

The D25 Global website is deployed as a Cloudflare Worker with Static Assets. The Worker serves the site and handles its public forms. Discovery requests and job applications are delivered through Brevo's HTTP API; Cloudflare Turnstile is verified server-side to reduce automated submissions. Form data and resumes are emailed, not saved in an application database.

## Architecture

- **UAT:** the Worker serves the site and API on `https://uat.d25.live`.
- **Production:** the Worker serves the site and API on `https://www.d25.live` and `https://d25.live`.
- **API routes:** same-origin `POST /api/discovery` and `POST /api/application`; the frontend selects its current origin automatically.
- **Email:** Brevo transactional email API, with Discovery requests sent to `contact@d25.live` and applications sent to `career@d25.live`.
- **Bot protection:** Turnstile widget in the browser and Siteverify validation in the Worker.
- **Storage:** no application database or resume file storage is configured.

## Forms and email flow

### Discovery requests

The homepage Discovery form sends `name`, `email`, `scope`, `notes`, and the Turnstile response to `POST /api/discovery`. The Worker validates the fields and Turnstile response, then sends a message to `contact@d25.live` with the requester as Reply-To.

### Job applications

The Careers page links to `apply.html` with the selected role. The form collects contact details, location, role, experience, availability, optional links and cover note, a future-openings preference, the required accuracy confirmation, and a resume.

The Worker accepts PDF and DOCX resumes up to 5 MiB. It checks the extension, MIME type, and basic file signature, then:

1. Emails the application and resume attachment to `career@d25.live`.
2. Sends a personalized confirmation from `career@d25.live` to the applicant, with the selected role and D25 links.
3. Shows the application success screen only after both email requests are accepted by Brevo.

If the application email succeeds but its confirmation email fails, the API reports that partial result. The application remains in the Careers inbox; retrying could send a duplicate.

Email-provider acceptance does not guarantee inbox delivery. Check Brevo transactional email logs and the recipient mailbox when validating production mail.

## Prerequisites

- Node.js 20 or newer and npm.
- A Cloudflare account with the `d25.live` zone available to that account.
- A Brevo account with a Brevo v3 API key and `d25.live` authorized for the sender addresses. If the domain and senders are already verified in Brevo, no provider migration is required.
- A Turnstile widget configured for the production website hostname and for any local/test hostnames you plan to use.

Do not paste API keys or secrets into source files, browser code, GitHub issues, or chat. The Turnstile **site key** is public and belongs in `public/config.js`; the Turnstile secret key and Brevo v3 API key must remain server-side. The Brevo SMTP relay key is not a Brevo REST API key; use an API key created under Brevo's API Keys settings.

## Local setup

Install the Wrangler development dependency:

```powershell
npm.cmd install
```

Configure the public Turnstile site key in `public/config.js`:

```js
turnstileSiteKey: 'your_public_turnstile_site_key'
```

Create `.dev.vars` for local Worker secrets only if it does not already exist. Preserve an existing file rather than overwriting it:

```powershell
if (!(Test-Path .dev.vars)) { Copy-Item .dev.vars.example .dev.vars }
```

Set `BREVO_API_KEY` and `TURNSTILE_SECRET_KEY` in `.dev.vars`. Use a Brevo v3 API key; do not use the SMTP relay key. `.dev.vars` is gitignored.

Start the local Worker:

```powershell
npm.cmd run dev
```

Open the Wrangler URL printed in the terminal (normally `http://localhost:8787`). The local browser config points API requests to the same origin. A Turnstile key must be configured for the local hostname before either form can submit.

## Production setup and deployment

1. Confirm the Cloudflare account controls the `dhiraj.live` zone and that the configured hostnames are available.
2. In Cloudflare Turnstile, allow the UAT and production hostnames (`uat.d25.live`, `www.d25.live`, and `d25.live`) on the widget. Add `localhost` if you will test locally.
3. In Brevo, ensure `d25.live` is authenticated and the senders `contact@d25.live` and `career@d25.live` are authorized. Existing verified Brevo domain settings can be reused.
4. Put the Turnstile **site key** in `public/config.js`. This value is intentionally public.
5. Authenticate Wrangler:

   ```powershell
   npx wrangler login
   ```

6. Add the secrets separately to both Wrangler environments. Wrangler prompts for each value:

   ```powershell
   npx wrangler secret put BREVO_API_KEY --env uat
   npx wrangler secret put TURNSTILE_SECRET_KEY --env uat
   npx wrangler secret put BREVO_API_KEY --env production
   npx wrangler secret put TURNSTILE_SECRET_KEY --env production
   ```

7. Deploy UAT first, then production:

   ```powershell
   npx wrangler deploy --env uat
   npx wrangler deploy --env production
   ```

`wrangler.toml` configures the Worker Static Assets binding, `/api/*` routes, environment-specific custom domains, email addresses, and allowed website origins. UAT and production have separate Worker secrets; adding a secret to one environment does not add it to the other. Review the domains and allowed origins before deploying. Cloudflare account access and DNS/zone authorization are required; deployment is not performed automatically by this repository.

## API reference

### `POST /api/discovery`

Content type: `application/json`.

Fields:

- `name` — required, up to 120 characters.
- `email` — required, valid email address.
- `scope` — one of `data-cleaning`, `ai-llm`, `full-stack`, or `automation`.
- `notes` — optional, up to 5,000 characters.
- `cf-turnstile-response` — required Turnstile token.

### `POST /api/application`

Content type: `multipart/form-data`.

Fields:

- Required: `name`, `email`, `location`, `role`, `experience`, `availability`, `resume`, `accuracyConfirmed`, and `cf-turnstile-response`.
- Optional: `phone`, `linkedin`, `portfolio`, `coverLetter`, and `futureOpenings`.
- Supported role values: `frontend`, `backend`, and `ai-data`.
- Resume: PDF or DOCX, up to 5 MiB.

The recipient addresses are fixed in the Worker environment, not accepted from browser input.

### Responses

- `200` — all required email requests were accepted by Brevo.
- `400` — invalid fields, file type/signature, missing required checkbox, or failed/missing Turnstile token.
- `403` — origin is not allowed or Turnstile verification failed.
- `413` — request/resume is too large.
- `415` — unsupported request content type.
- `502` — external verification/email service failed, or application confirmation email failed after the Careers email succeeded.
- `503` — required Turnstile configuration is missing.

## Tests

Run the Node.js test suite:

```powershell
npm.cmd test
```

The tests call the Worker handler directly and mock Turnstile and Brevo requests. They cover form validation, CORS, resume limits, email routing, partial application delivery, and static asset forwarding. Tests do not send real email or require Cloudflare credentials.

## Data handling and operational notes

- Applications and Discovery requests are not persisted by this project; they are sent to the configured email addresses.
- The resume is held in request memory while being validated and attached. The Worker does not write uploaded files to disk.
- Brevo and mailbox retention are governed by their own account settings and policies.
- The future-openings checkbox value is included in the Careers email. Decide and publish an appropriate retention period and privacy notice before collecting real applicant data.
- Restrict access to the careers mailbox and use Brevo delivery monitoring. Do not log full form contents, resume data, or secrets.
- Turnstile helps reduce bots but does not replace rate limiting or abuse monitoring.

## Project layout

| Path | Purpose |
| --- | --- |
| `public/` | Static website, styles, browser scripts, and assets |
| `public/config.js` | Public API URL selection and Turnstile site-key setting |
| `public/turnstile.js` | Browser Turnstile widget/token handling |
| `src/index.js` | Worker router, static assets, and CORS |
| `src/routes/` | Discovery and application API handlers |
| `src/utils/` | Field validation, Turnstile Siteverify, and Brevo email helpers |
| `wrangler.toml` | Worker, assets, domains, and public environment configuration |
| `.dev.vars` | Local Worker secrets; gitignored and must never be committed |
| `server.test.js` | Worker unit and integration tests using mocked external services |

## Contact

- Careers: [career@d25.live](mailto:career@d25.live)
- General inquiries: [contact@d25.live](mailto:contact@d25.live)
- Website: [www.d25.live](https://www.d25.live/)
- GitHub: [D25Global](https://github.com/orgs/D25Global)
- LinkedIn: [D25global](https://www.linkedin.com/company/d25global)
- X: [D25official](https://x.com/D25official)
