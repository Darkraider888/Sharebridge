# ShareBridge

**আপনার যা আছে, তা বদলে দিতে পারে কারও জীবন।**
**Because what you have could change someone's life.**

ShareBridge is a free web app, in Bangla and English, that connects people in Bangladesh who need something with people who can give it:

- **রক্তের সন্ধান / Blood Connect:** ask for blood, share the request in one tap, and reach willing donors nearby
- **জ্ঞান বিনিময় / KnowledgeShare:** learn and teach for free
- **নতুন ঠিকানা / SecondHome:** give away useful things, or ask for what you need

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.9 or newer. There is no database to install.

```bash
npm install
npm run dev
```

Then open <http://localhost:3000>. The first start adds sample people and posts, so there is something to try.

**To look around:** open Profile > Sign in and choose one of the demo accounts beside the form. The number and password are filled in, and you press "Sign in".

**To manage everything:** sign in as the administrator and open Profile > Manage ShareBridge. There you see how many members and posts there are, and can add, edit, suspend or delete members, and add, edit, hide or delete any post. The administrator's sign-in is not written in this project. Whoever set it up has it, and can change it under Manage ShareBridge > Members.

**Before real people use it:** press "Remove all demo data" under Manage ShareBridge. The demo accounts, their posts and the buttons on the sign-in page disappear for good. Then change the administrator's sign-in to your own number or email and a new password.

For everyday use, the finished version is much faster than the development version:

```bash
npm run build
npm start
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the app while you change the code |
| `npm run build`, then `npm start` | Runs the finished, fast version |
| `npm run admin-password` | Sets a new administrator password if you are locked out. Stop the app first |
| `npm test` | Checks the workflows (53 tests) |
| `npm run test:ui` | Checks the app in a real Chrome or Edge window (28 tests) |
| `npm run reset` | Deletes everything stored on this computer, after asking you |

If port 3000 is busy, use `npm run dev -- -p 3001`.

**On your phone:** connect it to the same Wi-Fi and open the "Network" address shown in the terminal. If it does not open, allow Node.js through your computer's firewall. Notifications and "keep it on your phone" need a secure address, so on a phone they work only after the site is online. On the computer itself they work at `localhost`.

## Your data

Accounts, posts, messages and photos are in the `data` folder. To make a backup, stop ShareBridge and copy that folder. Do not share it: it holds people's private information.

## Forgotten passwords

When someone asks for a new password, the request appears under **Manage ShareBridge > Messages to the team**. Press "Create the link" and send it to the number or email they sign in with, by WhatsApp, SMS or email.

To have the links sent by email automatically, copy `.env.example` to `.env` and fill in the email settings. People who sign in with a mobile number are still helped by hand.

## Sample data

All sample people, hospitals and certificates are invented and marked "Sample" (নমুনা). The phone numbers start with 010, which no operator in Bangladesh uses. Sample blood requests move on by a day when they run out, so the list never looks empty.

To start without any of it, put `SEED_DEMO=off` in a `.env` file before the first start. The terminal then shows a private link for creating the administrator.

## Finding your way in the code

```
src/lib/i18n     All text: bn.ts and en.ts for the interface, info.ts for the help, privacy and terms pages
src/lib          Rules shared by the browser and the server (validation, the share message, dates)
src/server       Server only: database, accounts, posts, messages, notifications, recovery, reports
src/components   The screens
src/app          Addresses (pages) and the API
public/sw.js     Notifications and the page shown without internet
tests            Functional and browser tests
```

If a text is missing in one language, `npm run build` stops and says which one.

## Good to know

- Phone numbers, emails, organizations, guardians and certificates are not verified. The app says so where it matters.
- Certificates are photos (JPG or PNG), not PDF files.
- The check for unsafe items is a short word list. Reports and moderators cover the rest.
- The privacy policy and terms describe what the app really does, but a lawyer has not reviewed them. Have that done before you open it to the public.
- It has not been tested with real users yet, or by an outside accessibility or security specialist.

## Built with

| Package | Version | Licence |
| --- | --- | --- |
| next | 16.5.3 | MIT |
| react, react-dom | 19.3.1 | MIT |
| @electric-sql/pglite (built-in PostgreSQL) | 0.6.4 | Apache-2.0 |
| pg | 8.23.1 | MIT |
| web-push | 4.0.0 | MPL-2.0 |
| nodemailer | 11.4.1 | MIT-0 |
| tailwindcss, @tailwindcss/postcss | 4.3.5 | MIT |
| lucide-react (icons) | 1.97.0 | ISC |
| @fontsource-variable/noto-sans-bengali | 6.0.1 | OFL-1.1 |
| typescript | 5.9.3 | Apache-2.0 |
| playwright-core, axe-core (tests only) | 1.66.1, 4.14.1 | Apache-2.0, MPL-2.0 |

The first versions of the code, texts, pictures and tests were generated by Claude, an AI assistant made by Anthropic, from the project team's brief.
