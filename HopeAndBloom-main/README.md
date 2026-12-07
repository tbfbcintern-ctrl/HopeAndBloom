# HopeAndBloom

Hope and Bloom Child Development Center website.

## MongoDB-backed local development

You need Node.js 20 or newer and a MongoDB database (MongoDB Atlas is supported).
Create a dedicated database such as `hope_and_bloom`; do not use Atlas's
`sample_mflix` demo database. Create a database user with access only to this
database, and allow your development machine in Atlas Network Access.

From the repository root, copy `.env.example` to `.env`. Set `MONGODB_URI`,
`MONGODB_DB`, and a unique `ADMIN_PASSWORD` of at least 16 characters. Generate
a session secret with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Put the generated value in `SESSION_SECRET`. Never commit `.env` or share
database credentials in chat.

### Start local development

Run these steps from the repository root (the folder containing `package.json`).
The Express API server connects to MongoDB. Start it first, then start the Vite
development server in a second PowerShell terminal. Keep both terminals open.

#### 1. Start the Express API server (Terminal 1)

```powershell
# Check that Node.js 20 or newer is installed.
node --version

# Install dependencies (repeat only after dependencies change).
npm.cmd install

# Start the API server and keep this terminal open.
npm.cmd run api
```

#### 2. Start the Vite website server (Terminal 2)

In a second terminal, from the repository root, run:

```powershell
npm.cmd run dev
```

Open the Vite URL (usually `http://localhost:5173/`). The Express API must
remain running in Terminal 1; Vite proxies requests to it at `/api`. Visit
`/admin` and sign in with `ADMIN_PASSWORD`. The API seeds the default programs
on first startup. Inquiries, appointments, programs, testimonials, and demo
promo alerts are stored in MongoDB and shared across devices in the `inquiries`,
`appointments`, `programs`, `testimonials`, and `promo_notifications`
collections.

Existing data in browsers' local storage is **not imported automatically**.

### Production deployment

Build and run the Express server on a Node.js 20+ host:

```powershell
npm.cmd run build
npm.cmd start
```

Configure the same environment variables in the hosting provider. If the host
places one trusted reverse proxy in front of Node, set `TRUST_PROXY_HOPS=1` so
login and submission rate limits use client addresses correctly. Express serves
the built website and `/api` from the same origin. Deploy behind HTTPS,
restrict Atlas network access, use a least-privilege database user, and set up
backups and an appropriate data-retention policy before collecting real family
information. Do not store clinical records or sensitive medical details in this
website. The Node driver uses its default connection pool; monitor Atlas
connection counts and request latency before considering pool changes.

### Demo payment preview

The promo cards still open a demo checkout with a selectable payment method. It
does not connect to PayMongo, send a payment request, collect payment details,
charge money, or activate a package. Completing it adds an unverified demo
alert to the MongoDB-backed admin dashboard; it is not proof of payment.

### Production build

From the repository root, run:
```powershell
npm.cmd run build
```

## Project structure

The page entry point is `HopeAndBloom-main/HopeAndBloom/index.html`; the React
app starts in `HopeAndBloom-main/HopeAndBloom/src/main.jsx`. Reusable page
sections are in `HopeAndBloom-main/HopeAndBloom/src/components/sections/`, and
the admin interface is divided into focused components in
`HopeAndBloom-main/HopeAndBloom/src/components/admin/`. Browser-local data
API data models live in `HopeAndBloom-main/HopeAndBloom/src/data/`; shared date helpers
are in `HopeAndBloom-main/HopeAndBloom/src/utils/`. Styles are grouped into
base, public-site, admin, and responsive files under
`HopeAndBloom-main/HopeAndBloom/src/styles/`. The center photos and logo are in
`HopeAndBloom-main/images/` and are bundled by Vite. Public-page behaviors are
initialized from `HopeAndBloom-main/HopeAndBloom/src/interactions.js`. Shared data is accessed
through `HopeAndBloom-main/HopeAndBloom/src/data/api.js`; the Express API is in
`server/index.js`.

## Website details

- Headings use Poppins; body text uses Roboto.
- An ABA therapy session costs 1,200.
- The assessment package, including a student handbook and uniform, costs 2,500.
