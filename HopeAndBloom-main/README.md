# HopeAndBloom

Hope and Bloom Child Development Center website.

## MongoDB-backed local development

You need Node.js 20 or newer and a MongoDB database (MongoDB Atlas is supported).
Create dedicated databases such as `hope_and_bloom`, `hope_and_bloom_parents`,
and `hope_and_bloom_admin`; do not use Atlas's `sample_mflix` demo database.
Give the MongoDB user read/write access to all three databases, and allow your
development machine in Atlas Network Access.

From the repository root, create or update a private `.env` file. Set
`MONGODB_URI`, `MONGODB_DB`, `MONGODB_PARENT_DB`, `MONGODB_ADMIN_DB`, and a
unique `ADMIN_PASSWORD` of at least 16 characters. The parent and admin
database names default to `hope_and_bloom_parents` and
`hope_and_bloom_admin` if omitted; all three database names must be distinct.
Generate a session secret with:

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
`/admin` and sign in with `ADMIN_PASSWORD`. The API stores a salted password
hash for the primary administrator in the admin database and refreshes it from
`ADMIN_PASSWORD` on startup. Parent login accounts and their password hashes
are stored separately in the parent database. Existing parent accounts in the
main database are copied to the parent database automatically on first startup
after this change. The API seeds the default programs on first startup.
Inquiries, appointments, programs, testimonials, promo alerts, and PayMongo
checkout records are stored in the main MongoDB database and shared across
devices in the `inquiries`, `appointments`, `programs`, `testimonials`,
`promo_notifications`, and `promo_payments` collections.

Existing data in browsers' local storage is **not imported automatically**.

### Parent portal

Families can visit `/parent` to register or sign in. New accounts remain pending
until staff verifies the family and links the correct child in **Admin → Parent
portal**. Parents can then view only the children linked to their account,
including center-shared attendance, learning updates, appointments, and general
announcements. Staff can link additional children to an approved account.

Staff can also add a confirmed promo package to a linked child and record
payments received by the center. The family portal shows the package total,
amount paid, and remaining balance; when the balance reaches zero, it shows
“Paid in full.” These are manual records only and do not charge a payment
method. Promo subscriptions and payment records are stored in the parent
database.

Use the parent portal tools in the admin dashboard to post attendance or
learning updates, schedule child-specific appointments, and publish
announcements to all families. Parent passwords are stored as salted scrypt
hashes; parent sessions use a separate HTTP-only cookie from administrator
sessions. Do not enter medical, diagnostic, or other sensitive clinical
information in family updates.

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

### PayMongo Payment Links

The website collects payment-link requests; staff create and share a unique,
one-time Payment Link for each request from **PayMongo Dashboard → Payment
Channels → Payment Links**. This flow does not call the PayMongo API, store
PayMongo credentials, or use webhooks.

1. A family selects a promo and submits their name and email address or mobile
   number. The site records the request and its server-defined package price;
   it does not charge the family.
2. Staff create a Payment Link in the PayMongo Dashboard for that specific
   request, confirm its amount matches the requested package, and share it with
   the family using the contact information shown in **Admin → Payment link
   requests**.
3. After the PayMongo Dashboard shows the payment as paid, staff click
   **Confirm paid in PayMongo** on the matching admin request. Do not mark the
   request paid based only on a customer screenshot or the request reference.

Payment Links are intended for one customer or transaction, not as permanent
reusable links. The reference displayed by this website is an internal request
reference, not a PayMongo transaction reference. Older demo alerts remain
visible and are labelled `LEGACY · DEMO`. Staff still confirms and manages
promo subscriptions through the parent portal.

### Production build

From the repository root, run:
```powershell
npm.cmd run build
npm.cmd test
```

## Project structure

The page entry point is `HopeAndBloom-main/HopeAndBloom/index.html`; the React
app starts in `HopeAndBloom-main/HopeAndBloom/src/main.jsx`. Reusable page
sections are in `HopeAndBloom-main/HopeAndBloom/src/components/sections/`, and
the admin interface is divided into focused components in
`HopeAndBloom-main/HopeAndBloom/src/components/admin/`. Browser-local data
API data models live in `HopeAndBloom-main/HopeAndBloom/src/data/`; shared date helpers
are in `HopeAndBloom-main/HopeAndBloom/src/utils/`. Styles live under
`HopeAndBloom-main/HopeAndBloom/src/styles/`: shared tokens are in `base.css`,
public-site styles are organized by feature in `styles/site/` and loaded through
`site.css`, while admin and parent-portal styles remain separate. The center
photos and logo are in `HopeAndBloom-main/images/` and are bundled by Vite.
Public-page behaviors are initialized from
`HopeAndBloom-main/HopeAndBloom/src/interactions.js`. Shared data is accessed
through `HopeAndBloom-main/HopeAndBloom/src/data/api.js`; the Express API starts
from `server/index.js`, endpoint handlers are grouped in `server/routes.js`, and
request validation is in `server/validation.js`.

## Website details

- Headings use Poppins; body text uses Roboto.
- An ABA therapy session costs 1,200.
- The assessment package, including a student handbook and uniform, costs 2,500.
