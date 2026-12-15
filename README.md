# Nexjob

A two-sided job platform: one React (JSX) app with React Router, plain CSS, bundled
with Vite, and a REST API made with json-server. Thirteen pages, mobile-first, light and dark.

Jobs and companies are stored in `db.json` and served by the REST API. Employer
postings are saved there too. Everything else the app remembers — accounts, saved
roles, applications, alerts, profiles — lives in the browser's `localStorage`.
Without the API (on GitHub Pages, for example) the site reads the same jobs and
companies from the sample files in `public/data/`.

## Running it

You need Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Then open the address Vite prints (usually <http://localhost:5173>). The data is
loaded with `fetch`, so the site has to be served — opening `index.html` straight
from the file system leaves the listings empty.

Start the REST API too, in a second terminal, to load jobs from `db.json` and to post
roles:

```bash
npm run api
```

If it is not running, the site still works from the JSON files, but posting, closing
and deleting a role will say the API is needed.

```bash
npm run build      # production build into dist/
npm run preview    # serve the built site locally
```

Demo accounts, both with the password `password123`:

| Email | Role | What it opens |
|---|---|---|
| `jane@example.com` | Job seeker | Dashboard, pipeline, profile and CV |
| `alex@example.com` | Employer at Linear | Posting management and the applicant pipeline |

## REST API (json-server)

The API is [json-server](https://github.com/typicode/json-server) (version 0.17). It
reads `db.json`, turns each list in it (`jobs`, `companies`) into REST endpoints, and
writes every change back into the file. There is no API code to write or maintain:
`npm run api` starts it on <http://localhost:3000>.

`db.json` starts as a copy of `public/data/jobs.json` and `companies.json`. Jobs posted
through the site also have `status` (`open` or `closed`) and `postedBy` (the employer
who posted it). Open `db.json` in any editor to see the data; to start again from the
sample data, run `git checkout db.json`.

| Method | Path | What it does | Called from `src/lib/api.js` |
|---|---|---|---|
| GET | `/jobs` | All jobs | `getJobs()` |
| GET | `/jobs/{id}` | One job, or 404 | — |
| GET | `/companies` | All companies | `getCompanies()` |
| POST | `/jobs` | Add a job (json-server gives it the next id) | `createJob(job)` |
| PATCH | `/jobs/{id}` | Change some fields of a job | `updateJob(id, changes)` |
| DELETE | `/jobs/{id}` | Delete a job | `deleteJob(id)` |

The React site calls the API whenever it is opened on `localhost` or `127.0.0.1`.
Anywhere else (GitHub Pages can only host static files) it reads `public/data/`
instead, and it does the same locally when the API is not running.

## Testing

```bash
npm test             # everything below, in order
npm run test:unit    # the src/lib functions and the sample data (Node's built-in test runner)
npm run test:api     # src/lib/api.js against a real json-server
npm run test:e2e     # the site in Chrome (Playwright)
```

Stop `npm run api` and `npm run dev` first: the tests start their own copies. The test
API keeps its data in memory (`tests/api-server.js`), so the tests never change
`db.json`. The browser tests use the Chrome installed on your computer.

| Kind | Where | What it checks |
|---|---|---|
| Unit | `tests/unit/` | Money and dates, filtering, sorting, scoring, localStorage, sign-in, Promises |
| Data | `tests/unit/sample-data.test.js` | `db.json` matches `public/data`; every job and company is complete |
| Integration | `tests/api/` | GET, POST, PATCH and DELETE through `api.js`, 404s, CORS, API stopped |
| End-to-end | `tests/e2e/auth, jobs, seeker, employer` | Signing in, the board, saving, applying, profile, alerts, posting a role |
| Smoke | `tests/e2e/smoke.spec.js` | Every page opens with no console errors |
| Error handling | `tests/e2e/api-down.spec.js` | The site with the REST API stopped |
| Security | `tests/e2e/security.spec.js` | Private pages, no password in the session, HTML shown as text (XSS) |
| Accessibility | `tests/e2e/accessibility.spec.js` | WCAG 2.1 AA with axe-core, both themes, keyboard use |
| Responsive | `tests/e2e/mobile.spec.js` | A phone-sized screen: no sideways scrolling, menu, filter sheet |
| Performance | `tests/e2e/performance.spec.js` | Load times and script size of the built site |

The tests found five bugs, all now fixed: skill matching ("Go" matched inside "algorithms",
and C++ and C# were skipped), two colours below 4.5:1 contrast, and two buttons whose spoken
name did not match their text. A bug that cannot be fixed straight away is marked rather
than hidden: `todo` in the unit tests, or `KNOWN_ISSUES` in the accessibility test.

## The idea

A job hunt is a series of questions about where you stand. Is this pay any good?
How far along is my application? How ready am I for this company's loop? So the
whole interface is built from one primitive — **a scale with ticks and a marker** —
and nothing decorative is layered on top of it.

**The pay scale is the signature.** Every salary in the dataset maps onto one shared
domain, computed from the data rather than hard-coded. The same component draws:

| Where | What it shows |
|---|---|
| Every listing card | A compact band |
| The job page | A tall band, a labelled axis, and the role against the board's midpoint |
| The board's filter | Two real range inputs painted as a ruler |
| Company pages | What that company pays, against everyone else |
| The pay explorer | One row per discipline, level, location, company or contract |
| The home page | All 28 bands at once — the shape of the market in one figure |

Twenty-eight listings stop being twenty-eight strings you have to hold in your head
and become one chart.

The same grammar carries two more domains. An application is a position on a hiring
pipeline. A profile is a position on a completeness scale. Because they share the
vocabulary, the product reads as one thing rather than a pile of features.

## Pages

There is one HTML file. React Router's `HashRouter` picks the page from the part of
the address after the `#`, so every page works on GitHub Pages without server setup.

| Address | What it does |
|---|---|
| `#/` | The thesis, live search, figures, featured roles, pay by discipline |
| `#/jobs` | Search, eight filters, four sorts, pagination — all in the query string |
| `#/job?id=` | Full detail, the pay band in context, inline application, similar roles |
| `#/companies` | Directory with each company's band and open count |
| `#/company?id=` | Profile, what they pay against the board, every open role |
| `#/salaries` | Pay explorer, five groupings, and a percentile check for your own number |
| `#/prep?company=` | The hiring loop stage by stage, what it weights, current intakes |
| `#/dashboard` | Pipeline, matched roles, saved roles, alerts, recently viewed (job seekers) |
| `#/profile` | Profile and CV builder, completeness meter, printable CV (job seekers) |
| `#/post-job` | Three-step posting form with a live preview and a required band (employers) |
| `#/employer` | Postings, applicants, and moving people through the stages (employers) |
| `#/auth` | Sign in and registration for both account types |
| anything else | Everything, in one place, when a link goes wrong |

Filter state lives in the address bar, so a filtered board is shareable and the back
button behaves. Pages marked for job seekers or employers are wrapped in
`<RequireRole>` in `src/main.jsx`, which sends anyone else to sign in. Old links such
as `jobs.html?q=react` still work on GitHub Pages: `public/404.html` forwards them to
`#/jobs?q=react`.

## React features used

| Feature | Where |
|---|---|
| `useState` | Every page: form fields, filters, the open menu, the theme, the signed-in user |
| `useEffect` | Loading data when a page opens (`useBoardData` in `src/lib/hooks.js`), the tab title, the theme, closing menus on Escape |
| `useContext` | `src/lib/UserContext.jsx` shares the signed-in user. The header, menu, sign-in page, dashboards and job page read it with `useContext(UserContext)`; signing in or out calls `setUser` |
| Promises | `fetch().then` and `Promise.all` for the data, every REST API call in `src/lib/api.js`, and `fakeServer` for sign in, register and applying (see below) |
| REST API | `src/lib/api.js` sends GET, POST, PATCH and DELETE requests with `fetch` to json-server |
| `async` / `await` | `request()` in `src/lib/api.js`, closing and deleting a posting in `src/pages/Employer.jsx`, the share button in `src/pages/Job.jsx` |
| `localStorage` | `src/lib/store.js`: accounts, the session, saved roles, applications, alerts, profiles, the theme |
| React Router | `HashRouter`, `Routes`, `Route`, `Link`, `Navigate`, `useNavigate`, `useLocation` |

## Features

**For job seekers** — search by keyword and location; filter by pay range, remote,
discipline, level, contract type and posting age; sort four ways; save roles; apply
and track each application through applied, screening, interview and offer; build a
profile and print it as a CV; create job alerts that show their current matches;
get roles scored against your own skills with the reasons shown rather than hidden;
see what it takes to get into each company.

**For employers** — register against a company, post roles through a three-step form
with a live preview, manage and close postings, read every applicant, and move them
through the pipeline. Moving someone from screening to interview changes what shows
on that person's dashboard, because both sides read one store.

## Design system

Every colour, typeface, space and radius is a custom property defined once in
`tokens.css`, so the two themes are the same rules with a different token set.

Two inks on paper. **Blue** is structure — rules, ticks, primary actions, the system
itself. **Orange** is position, and nothing else: the median tick, the current
pipeline stage, the active filter, the focus ring. If it ever covered more than a few
hundred pixels on a screen it would stop meaning anything, and that restraint is the
design.

| | Light | Dark |
|---|---|---|
| Paper | `#ECEDE8` | `#121317` |
| Panel | `#F8F8F4` | `#1A1C21` |
| Ink | `#14151A` | `#E9EAE4` |
| Blue | `#2B36C4` | `#7E8AFF` |
| Orange | `#FF5A1F` | `#FF6B3D` |

Type contrast is **width**, not style — fitting for a product about measurement, and
all three faces carry a width axis. [Archivo](https://fonts.google.com/specimen/Archivo)
sets headlines at `wdth 112–122`, widening as they grow, the way a ruler's major ticks
run longer than its minor ones. [Instrument Sans](https://fonts.google.com/specimen/Instrument+Sans)
carries body and interface text. [Martian Mono](https://fonts.google.com/specimen/Martian+Mono)
sets every figure, unit and field label, so data reads as data.

Radii are 2px. Machined, not doctrinaire.

## Accessibility

- Semantic landmarks and a skip link on every page
- Every control labelled; icon-only buttons carry `aria-label`
- Save buttons expose state through `aria-pressed`; the current page through `aria-current`
- The pay filter is two real `<input type="range">` elements painted to look like a
  ruler, so keyboard operation and screen reader announcements come free
- Every scale carries `role="img"` and a spoken description of the band it draws
- Result counts and errors announce through `aria-live`
- Visible focus ring on everything, in the position colour
- Text meets 4.5:1 in both themes, checked by axe-core in `tests/e2e/accessibility.spec.js`;
  the focus ring uses a darkened orange to clear 3:1
- `prefers-reduced-motion` honoured throughout

## Files

```
index.html                     The one page: fonts, the theme script and a #root
vite.config.js                 Vite with the React plugin
db.json                        The REST API's data: jobs and companies (npm run api)
public/404.html                GitHub Pages: forwards old links (jobs.html?…) to #/jobs?…
public/data/
  jobs.json                    28 listings (the same ones db.json starts with)
  companies.json               12 companies
  prep.json                    12 hiring routes
src/
  main.jsx                     The router: every address and its page, and RequireRole
  styles/
    tokens.css                 Palette, type, space, radii, motion; both themes
    base.css                   Reset, typography, the rule motif, focus
    layout.css                 Shell, containers, splits, visibility utilities
    components.css             Buttons, fields, cards, the pay scale, pipeline, dialogs
    pages.css                  Page-level composition
  lib/
    api.js                     Calls the REST API: getJobs, getCompanies, createJob, updateJob, deleteJob
    UserContext.jsx            The signed-in user, shared with React context
    format.js                  Money, dates, and the scale arithmetic
    store.js                   localStorage schema, with a migration from v1
    data.js                    Loading (REST API or JSON files), filtering, sorting, scoring
    auth.js                    Accounts and sessions (sign in and register return Promises)
    promise.js                 fakeServer: a Promise that resolves or rejects after 500 ms
    hooks.js                   useBoardData (load the data) and useSaved (bookmarks)
    toast.js                   Sends a status message to <Toasts />
    url.js                     Read ?params from the address, build links
  components/
    Layout.jsx                 Header, footer, menu, the theme, the tab title, signing out
    PayScale.jsx               The signature
    JobCard.jsx                The listing
    Filters.jsx                The rail, including the ruler slider
    Pipeline.jsx               Application stages
    Icon.jsx                   One line weight, one grid
    …                          Header, Drawer, Footer, Toasts, BootCover, Mark, Stats
  pages/                       One component per page
tests/
  setup.js                     Stand-ins for window and localStorage, so src/lib runs in Node
  api-server.js                The REST API for the tests, with its data in memory
  unit/                        Unit tests and the sample-data checks
  api/                         REST API integration tests
  e2e/                         Browser tests (Playwright)
playwright.config.js           Starts the test API and the site, then runs tests/e2e in Chrome
src-old/                       A copy of the longer, commented version this was rewritten from
```

Layer order is declared once in `tokens.css` as
`@layer tokens, base, layout, components, pages, utilities`, so later files never have
to fight specificity to win, and a visibility utility can always hide a component.

Listings carry `postedHoursAgo` rather than a fixed date, so a copy checked out a year
from now still reads as a live board.

## Promises

Accounts and applications are not in the REST API, so `src/lib/promise.js` provides
`fakeServer(work)`: a Promise that waits half a second and then resolves with whatever
`work` returns, or rejects with whatever it throws. It is used in three places, each
handled with `.then`, `.catch` and `.finally` so the button shows a pending state and
is always released:

- Sign in and register (`src/lib/auth.js`, `src/pages/Auth.jsx`)
- Send application (`src/pages/Job.jsx`)

Every call to the REST API in `src/lib/api.js` is an `async` function, so it returns a
Promise too. It is handled in both styles:

- `.then`, `.catch` and `.finally`: publishing a role (`src/pages/PostJob.jsx`)
- `await` inside `try` / `catch`: closing, reopening or deleting one (`src/pages/Employer.jsx`)

The jobs, companies and `prep.json` load together with `Promise.all` in
`src/lib/data.js`. If the API does not answer, `.catch` falls back to the JSON files.

## Deployment

`.github/workflows/deploy-pages.yml` installs the dependencies, runs `npm run build`
and publishes `dist/` to GitHub Pages on every push to `main`. The build uses relative
paths, so it works under any project path. The REST API is not deployed: the published
site reads the JSON files, and posting a role there says the API is needed.

## Caveats

This is a coursework project. The REST API only stores jobs and companies, so:

- Passwords sit in plain text in `localStorage`. Do not reuse a real one.
- An account, and a company created when registering as an employer, exist only in
  the browser that made them.
- Job alerts show their current matches instead of sending email.
- The hiring routes in `prep.json` are written from how these processes are generally
  known to work, and the intake windows are illustrative rather than a calendar. The
  page says so too. Check a company's own careers page before relying on a date.
- Company names and brand colours belong to those companies and are used here as
  sample data.

The previous single-page version of this project is preserved in `../nexjob-legacy/`
and in this repository's history.

## Licence

MIT.
