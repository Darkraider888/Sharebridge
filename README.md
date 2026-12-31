# ShareBridge

**আপনার যা আছে, তা বদলে দিতে পারে কারও জীবন।**  
**Because what you have could change someone's life.**

Bangla-first community resource sharing for Bangladesh. Built for the SEU CS Spark 2026 Hackathon preliminary round.

| Project information | Details |
| --- | --- |
| Selected domain | Domain C — SDG 17: Partnerships for the Goals |
| UN target | 17.17 — effective public, public-private and civil society partnerships |
| Live application | [ShareBridge](https://sharebridge-6q57.onrender.com/) |
| Public documentation | [/docs](https://sharebridge-6q57.onrender.com/docs) |
| Source | [GitHub repository](https://github.com/Darkraider888/Sharebridge) |
| Health check | [/api/health](https://sharebridge-6q57.onrender.com/api/health) |
<img width="817" height="486" alt="image" src="https://github.com/user-attachments/assets/b62c4ce9-e2cf-4b20-8887-25fe8c3de748" />


## 1. Problem and intended users

People who need blood, learning opportunities or essential items often rely on scattered social media posts and personal contacts. Willing donors, volunteer educators and community organizations may not know what is needed nearby. ShareBridge provides a shared, searchable place for requests, offers and coordination, without requiring a payment or a formal organization to participate.

Intended users include patients' families, blood donors, students, guardians, volunteer educators, households, NGOs, schools, clubs and other community organizations in Bangladesh. The interface opens in Bangla, with English, light/dark appearance and adjustable text size available.

## 2. SDG 17 alignment

[Target 17.17](https://sdgs.un.org/goals/goal17) calls for encouraging and promoting effective public, public-private and civil society partnerships, building on experience and resource-sharing strategies. ShareBridge supports civil society collaboration by giving individuals and organizations a common way to identify needs, contribute resources and coordinate a response. Organizations can participate in their own capacity; for example a community library could offer a learning space while a volunteer teaches and another contributor supplies materials.

Blood, education and item redistribution are three use cases of the same resource-sharing model. ShareBridge does not claim formal partnerships with any hospital, NGO, government agency or company, or verified progress toward an official UN indicator. Adoption and impact have not yet been measured with real users.

## 3. Features and workflows

| Module | Workflow |
| --- | --- |
| [Blood Connect — রক্তের সন্ধান](https://sharebridge-6q57.onrender.com/blood) | Create a blood request with blood group, units, location, hospital, time and urgency. Filter requests, copy a shareable summary and link, comment or coordinate privately. Optional contact details are shared only when explicitly provided for that request. Owners can resolve requests; expired and resolved requests leave the active feed. |
| [KnowledgeShare — জ্ঞান বিনিময়](https://sharebridge-6q57.onrender.com/knowledge) | Request free learning or offer free teaching in academic, creative, technical and practical subjects. Teachers supply an academic qualification and a published certificate image; additional certificates and work examples are optional. The certificate badge indicates provision, not verification. Child accounts use guardian approval for new private conversations. Organizations can offer space, materials or other support. |
| [SecondHome — নতুন ঠিকানা](https://sharebridge-6q57.onrender.com/secondhome) | Offer useful items for free or request needed items, with item condition, photos where applicable and location. Coordinate collection or delivery, and track progress to reserved, handed over or fulfilled. No payments are processed. |

Shared functions: profiles, authentication, district-based discovery, comments, private messaging, contribution offers, notifications, report submission, administrator and moderator views, bilingual UI and mobile-friendly design. Some functions require sign-in; public feeds and post links can be viewed by guests. Moderation verification status is noted in section 7.

## 4. Judge access and demo accounts

Open the [sign-in page](https://sharebridge-6q57.onrender.com/signin). Select a sample account button, or enter its login manually. These accounts and their common password are intentionally public, synthetic demonstration credentials, not personal accounts.

| Demo persona | Login | Password |
| --- | --- | --- |
| Blood requester | `01000000001` | `demo-1234` |
| Blood donor / volunteer | `01000000002` | `demo-1234` |
| Educator | `01000000003` | `demo-1234` |
| Learner | `01000000004` | `demo-1234` |
| Guardian | `01000000005` | `demo-1234` |
| Item giver | `01000000006` | `demo-1234` |
| Organization | `01000000007` | `demo-1234` |
| Child | `01000000008` | `demo-1234` |

Child demo guardian PIN: `2468`. Use this PIN only when the child-account guardian approval flow asks for it. No external phone or email verification is required for these seeded accounts.

The access-control roles are member, moderator and administrator. The personas above are members with different account types and workflows. The separately configured judge-only administrator and moderator login details are displayed in the live [/docs](https://sharebridge-6q57.onrender.com/docs#staff-accounts) page, and must also be supplied in the submission form. They are not hardcoded in this repository. Staff accounts are not automatically seeded by the hosted `no-admin` configuration.

For testing conversations, open two independent browser sessions (for example, a normal window and an incognito window). Please keep the shared demo accounts and posts intact; do not run the administrator's destructive "Remove all demo data" function on the judging deployment.

## 5. Architecture and local setup

ShareBridge is a Next.js App Router application using React and TypeScript. Browser pages and same-origin API routes are served by Next.js on Node.js. Server modules enforce access control and application rules, and store accounts, sessions, posts, comments, messages, reports and uploaded images in PostgreSQL. The database schema initializes automatically on first use. PGlite provides an embedded local PostgreSQL option; the deployed site uses Neon PostgreSQL through `pg`.

```text
Browser (Bangla / English, responsive UI)
  -> Next.js pages and same-origin API routes
    -> Server-side validation and access control
      -> PostgreSQL (Neon hosted / PGlite local)
```

### Run locally

Requirements: Git, npm and Node.js 20.9 or newer (Node.js 22 is used for deployment). For local use, there is no separate database server to install.

```bash
git clone https://github.com/Darkraider888/Sharebridge.git
cd Sharebridge
npm ci --include=dev
```

Copy `.env.example` to `.env` if you need to configure local settings. For a fresh local database with sample users and a private first-admin setup link, add the following to `.env`:

```dotenv
SEED_DEMO=no-admin
SITE_URL=http://localhost:3000
```

Leave `DATABASE_URL` unset for local PGlite. Run:

```bash
npm run dev
```

Open `http://localhost:3000`. On first use, the application initializes the database and prints the private administrator setup link in the terminal if no administrator exists. Open it locally to create your own administrator. Never publish the setup token. To run the production build locally:

```bash
npm run build
npm start
```

To reproduce the judged version, check out the exact commit ID supplied in the submission form before installing dependencies. The repository includes `package-lock.json` for reproducible installations.

### Hosted deployment

| Setting | Configuration |
| --- | --- |
| Host | Render web service (free instance) |
| Runtime | Node.js 22 |
| Database | Neon hosted PostgreSQL |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Health-check path | `/api/health` |
| Uptime monitoring | UptimeRobot HTTP/S monitor, 5-minute interval |

Environment variables:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Private PostgreSQL connection string; required for hosted persistence. Set only in the hosting environment. |
| `SITE_URL` | `https://sharebridge-6q57.onrender.com` for this deployment; used to form external links. |
| `SEED_DEMO` | `no-admin` seeds sample members and posts once without a preset administrator. `off` prevents seeding a fresh database. |
| `NODE_VERSION` | `22.x` on Render. |
| `JUDGE_DEMO_ADMIN_LOGIN`, `JUDGE_DEMO_ADMIN_PASSWORD` | Dedicated public-demo administrator credentials displayed on `/docs` when both are set. |
| `JUDGE_DEMO_MODERATOR_LOGIN`, `JUDGE_DEMO_MODERATOR_PASSWORD` | Dedicated public-demo moderator credentials displayed on `/docs` when both are set. |
| `SMTP_URL`, `MAIL_FROM` | Optional email delivery for password recovery. If not configured, an administrator handles recovery manually. |
| `SHAREBRIDGE_DATA_DIR` | Optional local PGlite database directory (default `data/db`). |

The `JUDGE_DEMO_*` values are deliberately public on the judging documentation page. Never set them to personal or production credentials. They do not create accounts or grant roles: an administrator must create the corresponding accounts and assign their roles first. On an isolated synthetic-only demo deployment, use dedicated temporary credentials and keep private database credentials separate. Public administrator access can change or remove shared demo content; preserve a safe backup and avoid exposing real data. Disable or rotate public demo access after the judging period.

Render supplies its own `PORT`; no hardcoded port is required. The health route returns `{"ok":true}` when the database answers. Monitoring detects failures but does not guarantee uptime. Free hosting may experience cold-start delays. For local backups, stop the application before copying the `data` directory. For the hosted database, use Neon/PostgreSQL backup facilities. Never commit local data, real credentials or connection strings.

## 6. Repeatable test materials

The repository includes synthetic people, hospitals, certificates, item images and posts in `seed/` and `src/server/seed.ts`. Seeded content is marked Sample (নমুনা); blood request dates are refreshed for demonstration. Treat any manually created test content as synthetic as well, and label it in the post title or description. No real medical records, private identity documents or actual contact numbers should be entered in the judging deployment.

The following commands run the included test suites. They use an isolated temporary database by default, not the live Neon database.

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | TypeScript checks. |
| `npm run build` | Production build and translation completeness checks. |
| `npm test` | Functional/API test suite. |
| `npm run test:ui` | Browser/UI tests; Chrome, Edge or supported Chromium must be installed. |
| `npm run admin-password` | Local PGlite administrator password recovery, with the local app stopped. Not for Neon. |
| `npm run reset` | Destructive local database reset. Do not use it on valuable data. |

The test harness provides mock SMTP and Web Push receivers; those integrations are simulated in the automated tests, not proof of live external delivery. For an optional hosted-database test, use `TEST_DATABASE_URL` pointing to a separate empty test database, never the judging database.

### Manual evaluator walkthrough

1. Open the live site in a fresh browser, switch Bangla/English and light/dark mode, then reload to check preferences persist.
2. Sign in as the blood requester. Create a clearly labeled dummy request with a future needed time and no real contact details. Set the district filter to match it or select Show All; verify the post appears. Copy the share summary and open its link as a guest. From the donor account, respond or message the requester. Resolve the test request and confirm it leaves the active feed.
3. Sign in as the educator and inspect the sample academic certificate. Create a free teaching offer for drawing or singing. From the learner account, create a free learning request, filter to the matching district and coordinate. Use only synthetic images if uploading a document.
4. Sign in as the item giver. Create a dummy item offer, add a photo and check the public feed. From another member account, create an item request and coordinate. Mark the test offer reserved and then handed over.
5. Sign in as the organization to inspect contribution options. Sign in as the child to exercise guardian approval using the demo PIN.
6. Sign in as the dedicated administrator and moderator to inspect their available permissions. From a member account report a dummy post, then refresh the staff report feed to check whether it appears. Do not hide, suspend or delete unrelated sample data.

## 7. Validation status and scope

- The live deployment and database health check were confirmed during setup. The team reported completing manual checks of the three core modules. Individual seeded accounts, staff accounts and all automated tests should be verified against the final submitted commit; no independent automated test pass count is claimed here.
- A live manual check found that a submitted report did not appear in the administrator's report feed. The precise cause has not been confirmed; end-to-end report delivery and moderation are not considered passed.
- This is a hackathon prototype. Identity, phone numbers, emails, organizations, guardians and certificates are not independently verified. Certificates are JPG/PNG images, not PDF files; users should redact sensitive information before publishing. Blood requests are coordination tools, not medical advice, clinical donor screening or guaranteed matching.
- Prohibited-item detection uses a short word list, not comprehensive screening. Community safety still depends on effective moderation. Collection, transport, teaching and donation arrangements happen between participants.
- Live SMTP recovery and browser push delivery have not been confirmed for the judging deployment. Notification delivery depends on browser permissions and service availability. Free hosting/database availability and cold starts may affect responsiveness.
- No real-user impact study, external accessibility/security audit or legal review has been completed. Production release would require these reviews, stronger operational safeguards and reliable moderation. Proposed partnerships and benefits are potential outcomes, not existing institutional agreements or measured impact.

## 8. Third-party resources and AI disclosure

Direct dependency versions below are taken from the supplied `package.json` and `package-lock.json`. The committed lockfile contains the complete transitive dependency tree, exact resolved versions, integrity hashes and declared licenses where available: [package-lock.json](https://github.com/Darkraider888/Sharebridge/blob/main/package-lock.json).

| Dependency | Version | Declared license |
| --- | --- | --- |
| `@electric-sql/pglite` | 0.6.4 | Apache-2.0 |
| `@fontsource-variable/noto-sans-bengali` | 6.0.1 | OFL-1.1 |
| `@tailwindcss/postcss` | 4.3.5 | MIT |
| `@types/node` | 22.20.8 | MIT |
| `@types/nodemailer` | 8.0.2 | MIT |
| `@types/pg` | 8.23.1 | MIT |
| `@types/react` | 19.3.4 | MIT |
| `@types/react-dom` | 19.3.0 | MIT |
| `@types/web-push` | 3.6.4 | MIT |
| `axe-core` | 4.14.1 | MPL-2.0 |
| `lucide-react` | 1.97.0 | ISC |
| `next` | 16.5.3 | MIT |
| `nodemailer` | 11.4.1 | MIT-0 |
| `pg` | 8.23.1 | MIT |
| `playwright-core` | 1.66.1 | Apache-2.0 |
| `react` | 19.3.1 | MIT |
| `react-dom` | 19.3.1 | MIT |
| `tailwindcss` | 4.3.5 | MIT |
| `typescript` | 5.9.3 | Apache-2.0 |
| `web-push` | 4.0.0 | MPL-2.0 |

Other tools, services and assets:

| Resource | Contribution |
| --- | --- |
| Node.js and npm | Runtime and package management. |
| Git, GitHub and GitHub Desktop | Version control and repository hosting. |
| Render | HTTPS application hosting. |
| Neon / PostgreSQL | Hosted relational database. |
| UptimeRobot | External health monitoring; not part of application business logic. |
| WhatsApp and Facebook | Optional external share links; no private social API keys or account integration. |
| Browser APIs | Native sharing, clipboard, service worker, local preferences and Web Push support. |
| SMTP | Optional password-recovery email transport; manual recovery is available. |
| Lucide icons and Noto Sans Bengali | Interface icons and self-hosted typography; licenses in dependency table. |
| Seed and public assets | Sample certificate/item/work images and app artwork included in the original AI-assisted project. Sample datasets are fabricated, not external personal records. |
| OpenSSL | Optional local certificate generation for the mock Web Push test server. |

**Generative AI:** Anthropic Claude generated the initial versions of the code, interface text, pictures and test suites from the team's brief, as disclosed in the original project README. OpenAI ChatGPT assisted with project planning, refinement of feature requirements, deployment guidance, troubleshooting and drafting this documentation. The team selected the SDG target, defined the Bangladesh-focused workflows and safety constraints, assembled the submission, configured hosting and carried out manual testing. AI-assisted content is not represented as independently verified or exclusively hand-written by the team. No AI-generated sample image is evidence of an actual hospital, certificate or donation. The app is not presented as requiring a live generative-AI inference API.

## 9. Source map and maintenance

```text
src/app/          Next.js routes and API handlers
src/components/   Interface and interaction components
src/lib/          Shared validation, constants, formatting, translations
src/server/       Database, authentication, posts, messaging, moderation
public/           App artwork, service worker and offline page
seed/             Synthetic example images
scripts/          Local database maintenance commands
tests/            Functional and browser tests
```

The hackathon version is free to use and designed around volunteer/community participation. A possible adoption model is collaboration with local NGOs, schools and community groups, supported by grants or partner-funded hosting. No funding agreement, institutional partnership or measured impact is asserted. Keep the submitted repository, live site and video available for judging; the submitted commit and deployed version must match.
