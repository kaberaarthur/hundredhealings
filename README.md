# The Hundred Healings Therapy Group — Website

A five-page site (Home, Services, About Us, Careers, Contact Us) with an admin dashboard for contact messages and clinician applications.

## Run it

```bash
npm install
# Windows PowerShell:  $env:ADMIN_PASSWORD="your-strong-password"; npm start
# macOS / Linux:       ADMIN_PASSWORD="your-strong-password" npm start
```

- Website: http://localhost:3000
- Admin: http://localhost:3000/admin (if `ADMIN_PASSWORD` isn't set, the password is `change-me-now`)

## Where things live

| Path | What it is |
| --- | --- |
| `public/*.html` | The pages: `index`, `services`, `about`, `careers`, `contact`, `admin` |
| `public/js/layout.js` | Shared header, footer and contact details (edit once, updates everywhere) |
| `public/js/main.js` | Form validation and submission |
| `public/js/admin.js` | Admin dashboard |
| `public/css/styles.css` | Site styles and color tokens |
| `public/img/logo-mark.svg` | Lotus logo mark |
| `server.js` | Express server and API |
| `data/*.json` | Saved messages and applications (created on first run) |
| `uploads/` | Uploaded résumés. Only signed-in admins can download them. |

## Notes before going live

- **Images:** the photos are Unsplash placeholders loaded from their CDN. Swap in your own photos (see the `<img>` tags in each page).
- **Placeholder content:** the phone number, the hello@ email, team names/bios and the FAQ answers (e.g. insurance) are filler. Update them.
- **Admin password:** always set `ADMIN_PASSWORD` in production and serve the site over HTTPS.
- **HIPAA:** the contact form asks visitors not to share clinical details, but anything they type is stored in `data/messages.json`. If you will handle PHI, host on HIPAA-eligible infrastructure with a BAA, or route inquiries through your EHR/practice-management system.
- **Persistence:** data is stored as files on disk. Pick a host with a persistent disk (a VPS, Render with a disk, Railway volume, etc.), not a serverless/ephemeral one.
