# D25 Technologies

D25 Technologies is a Swiss-headquartered technology company focused on digital engineering, data infrastructure, and AI-powered systems. This repository contains the company website and landing page for D25, showcasing its business capabilities, technical expertise, client work, and performance metrics.

## About the Company

D25 Technologies builds high-throughput data cleaning pipelines, quantized AI inference systems, and enterprise-grade web applications with strict reliability and deployment standards.

The company is positioned around three core technical pillars:

- AI Systems & Fine-Tuning
- Data Cleaning & Pipelines
- Web & Microservices

D25 operates with a global engineering model and has leadership presence across Zurich, San Francisco, and Singapore.

## Company Profile

- Company Name: D25 Technologies
- Headquarters: Zurich, Switzerland
- Regional Nodes: San Francisco, Singapore
- Focus Areas: Data engineering, AI systems, cloud infrastructure, enterprise web apps
- Website: https://d25.dhiraj.live
- Email: d25softwares@gmail.com
- GitHub Organization: https://github.com/d25-Software

## Core Capabilities

### 1. AI Systems & Fine-Tuning
D25 develops domain-specific AI systems, including:

- Custom LLM fine-tuning
- Retrieval-Augmented Generation (RAG)
- Model quantization for production inference
- Vector database integration
- Computer vision and ML pipeline development

### 2. Data Cleaning & Pipelines
D25 specializes in converting raw business data into production-ready, high-integrity datasets through:

- Large-scale ETL workflows
- Deduplication and sanitization
- Anomaly detection
- Workflow automation
- Distributed scheduling and monitoring

### 3. Web & Microservices
The company builds scalable digital products and internal platforms using:

- React / Next.js
- TypeScript
- Tailwind CSS
- FastAPI / Node.js
- Real-time systems and server-side rendering

## Performance and Quality Benchmarks

The site highlights D25's delivery standards, including:

- 99.98% operational SLA status
- 99.4%+ verified data cleaning integrity
- Less than 120ms quantized model latency baseline
- 90%+ unit and end-to-end test coverage
- 95+ Lighthouse performance scores

## Workforce and Leadership

D25 presents itself as a global engineering organization with over 140 specialists across multiple delivery hubs. The company emphasizes system architecture, AI engineering, data quality, DevOps, and security compliance.

Leadership roles highlighted on the site include:

- Kishor Tiwari — Founder & Chief Systems Architect
- Lin Wei — Head of AI & LLM Systems
- Mateo Hernandez — Principal Data Scrubbing Lead
- Max Sterling — Head of Infrastructure & Automation
- Amara Diallo — VP of Enterprise Security & Compliance

## Deliveries and Client Outcomes

The company website includes example project results such as:

- Financial systems: high-frequency ledger sanitization and search
- SaaS platform: quantized LLM customer assistance engine
- Healthcare technology: automated medical record anomaly detection

Example outcomes featured on the landing page:

- 4.2x faster transaction indexing
- Sub-110ms average query latency
- 99.8% data cleaning precision

## Project Repository Overview

This repo contains a responsive corporate landing page and a small Node.js API for Discovery and job application email delivery, built with:

- HTML
- CSS
- JavaScript
- Node.js, Express, Multer, and Nodemailer
- Chart.js for analytics visuals

### File Structure

- `index.html` — main company website content and structure
- `career.html` — current job openings
- `apply.html` — job application form
- `styles.css` — styling and layout for the D25 brand and sections
- `script.js` — navigation, modal behavior, and chart logic
- `server.js` — static site server and email endpoints
- `assets/` — media and branding assets

## How to Run

Install dependencies and configure SMTP using your email provider's SMTP settings:

```bash
npm install
```

Copy `.env.example` to `.env` and set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS`. The SMTP account must be authorized to send from `MAIL_FROM` and `career@d25.live` (verify the careers sender with your email provider). Discovery requests are emailed to `contact@d25.live`; job applications are emailed to `career@d25.live` with the resume attached, and applicants receive a personalized confirmation from `career@d25.live`. Application data is not stored in a separate database. Resumes are limited to PDF or DOCX files up to 5 MB and are processed in memory. SMTP credentials must be configured on the server and must never be added to client-side code.

Start the site and API:

```bash
npm start
```

Then visit `http://localhost:3000`. Deploy the Node.js app on a host that supports Node.js and configure the same environment variables there. Without working SMTP configuration, the form reports a delivery error instead of showing a false success.

## Purpose of This Repository

This project serves as the public-facing company website for D25 Technologies, representing its technical capabilities, project outcomes, leadership, and enterprise positioning.

It is designed to communicate the company as a modern digital and AI engineering partner for data-intensive organizations.

## License

This repository does not currently include a license file. Please check the repository settings or ask the project owner for licensing details.

## Contact

For business inquiries, proposals, or technical consultations:

- Email: d25softwares@gmail.com
- Website: https://d25.dhiraj.live
- GitHub: https://github.com/d25-Software
