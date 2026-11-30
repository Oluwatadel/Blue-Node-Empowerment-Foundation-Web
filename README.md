git # Blue Node Frontend

Frontend website for Blue Node Foundation, built with React and Vite.

The site currently includes:
- Separate hash-based pages for `Home`, `About`, `Programs`, `Impact`, `Contact`, and `Socials`
- A mobile hamburger navigation for smaller screens
- Program gallery pages connected to Google Drive folders
- Program thumbnails sourced from selected Google Drive images
- A landing-page footer with social links, copyright, and developer credit

## Tech Stack

- React 18
- Vite 5
- Plain CSS

## Project Structure

```text
api/
  content.js    Vercel API route backed by Neon
  _db.js        Neon pool helper

migrations/
  001_init.sql  Initial database schema for Neon

src/
  App.jsx        Main app layout, page routing, program/gallery data
  main.jsx       React entry point
  styles.css     Global styling and responsive layout rules

public/
  assets/images/ Static assets such as the foundation logo
```

## Getting Started

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Create a production build:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

## Routing

This project uses lightweight hash-based routing instead of `react-router`.

Examples:
- `#home`
- `#about`
- `#programs`
- `#impact`
- `#contact`
- `#socials`
- `#program/<program-slug>`

This keeps deployment simple while still allowing separate views for each page and each program gallery.

## Program Galleries

Each program card links to a dedicated gallery view that embeds the matching public Google Drive folder.

Current program categories:
- School Outreach
- Healthcare Outreach
- Skills Empowerment
- Food Outreach
- Wears Outreach
- Environmental Cleanup

If gallery folders or thumbnails need to be changed, update the `programs` array in [src/App.jsx](./src/App.jsx).

## Content Notes

- Program thumbnails currently use Google Drive thumbnail URLs generated from selected public file IDs.
- Social links are defined in `src/App.jsx`.
- The landing-page footer includes the current copyright line and developer credit.

## Deployment

Because the app uses Vite and hash-based routing, it can be deployed easily to most static hosts, including:
- Netlify
- Vercel
- GitHub Pages
- Shared/static hosting environments

### Neon database setup

1. Create a Neon database and copy the connection string.
2. Add it to your local `.env` file or to Vercel as `DATABASE_URL`.
3. Run the SQL in [migrations/001_init.sql](./migrations/001_init.sql) once in the Neon SQL editor, or let the API create the tables on first request.

For local development, create a `.env` file next to `package.json`:

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DB?sslmode=require
```

On Vercel:
- Open your project settings
- Go to Environment Variables
- Add `DATABASE_URL`
- Paste the Neon connection string there

If you want the schema created manually instead of by the API, run [migrations/001_init.sql](./migrations/001_init.sql) in Neon before first deploy.

### Volunteer photos and profiles

Volunteer application photos are sent to a server endpoint that validates the file and uploads it to Cloudinary using a server-side signature. No Cloudinary upload preset is required. Photos are limited to JPG, PNG, or WebP and 3 MB; the application stores them in the `bluenode/volunteers` folder.

Add these server environment variables to local `.env` and Vercel project settings:

```env
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
ADMIN_USERNAME=choose_a_username
ADMIN_PASSWORD=replace_with_a_long_unique_password
ADMIN_SESSION_SECRET=replace_with_a_random_64_character_hex_secret
RESEND_API_KEY=re_your_resend_api_key
RESEND_FROM_EMAIL=Blue Node Foundation <volunteers@your-verified-domain.org>
VOLUNTEER_ADMIN_EMAIL=volunteers@your-domain.org
PUBLIC_SITE_URL=https://your-live-site.example
```

Keep all API keys and passwords on the server; do not prefix them with `VITE_` or place them in frontend code. Verify the sender domain in Resend before using `RESEND_FROM_EMAIL`. `VOLUNTEER_ADMIN_EMAIL` receives new application alerts; `PUBLIC_SITE_URL` must be the public site origin so approval emails link to the correct profile. Set a new admin password and a random session secret. The admin session is stored in an HttpOnly cookie and expires after 12 hours. Run `npm run migrate` to add volunteer profile fields and the saved ID template table. Applicants must consent to a public profile; their page and QR card show only when an admin assigns a volunteer ID and position and sets the status to Active. Deactivating the record disables its public profile link. Active volunteers can download their ID from the public profile; the admin can resend the approval email from the volunteer editor. Use the **ID card templates** dashboard section to add reusable color and wording designs, then select the design in each volunteer's profile editor.

## Developer

Developed by Airis.
