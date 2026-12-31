<p align="center">
  <img src="public/assets/bloom-icon.png" width="96" alt="Bloom logo">
</p>

<h1 align="center">bloom.</h1>

<p align="center">
  Your personal study space
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-Hosted%20Beta-D7E5CD" alt="Status">
  <img src="https://img.shields.io/badge/Frontend-Vanilla%20JS-F4C6D5" alt="Frontend">
  <img src="https://img.shields.io/badge/Database-PostgreSQL-C8DDF0" alt="Database">
</p>

<p align="center">
  <a href="https://bloom.hellobloomlrn.workers.dev">
    Explore Bloom
  </a>
  ·
  <a href="https://bloom.hellobloomlrn.workers.dev/app">
    Open Study Space
  </a>
</p>

<p align="center">
  <a href="https://bloom.hellobloomlrn.workers.dev/gpa-calculator">Grade &amp; GPA Planner</a>
  ·
  <a href="https://bloom.hellobloomlrn.workers.dev/exam-study-planner">Exam Study Planner</a>
</p>

## About

Bloom is a personalized study space designed to help
students build sustainable study habits through adaptive
spaced repetition, assessment-aware scheduling, and
gamification.

It aims to make managing coursework, preparing for
assessments, and tracking learning progress more
manageable without overwhelming students.

Bloom is currently available as a hosted beta on Cloudflare Workers.
Visitors can explore interactive feature demonstrations and
step-by-step guides on the landing page, then open the full
study space to try a sample semester or create a personal
workspace in guest mode. Google sign-in and cloud workspace synchronization
are available subject to the configured account access rules.

Bloom Plus integrations have been tested in staging. Live checkout remains
closed while merchant approval and production payment verification are pending.
Sandbox payments are simulations, not revenue.

## Current release status

As of 1 January 2027 (R30E.2), the production and staging deployments have
completed the owner's security and analytics regression checks.

| Milestone | Status |
| --- | --- |
| R30A — Staging readiness | Staging Worker configured and tested |
| R30B — Payments | Sandbox integration tested; merchant approval and live payment verification pending |
| R30C — Google integrations | Existing OAuth and Calendar configuration tested; final-domain branding review pending |
| R30D — Production setup | Production Worker, Neon database and private Storage configured and tested |
| R30E.1 — Security and data protection | Backup verification, local restore drill, security migration and production regression completed |
| R30E.2 — Analytics and monitoring | Production analytics, weekly retention, capacity reporting and infrastructure monitoring configured and tested |
| R30E.3 — Product polish | Planned |

No live sales, user-growth claims or uptime guarantees are implied by these
milestones. The next step is an onboarding and usability review before a broader
launch.

## Features

### Interactive Landing Page

- Try individual features before creating an account or semester.
- Explore interactive course, review timeline, and garden
  previews using the workspace interface and its original assets.
- Experiment with focused assessment preparation, calendar
  scheduling, and grade projection demonstrations.
- Reset demonstrations independently without changing personal
  or sample semester progress.
- Return to the top while scrolling using a floating control,
  with reduced-motion support.
- Learn how to use Bloom through expandable study guides and
  answers to frequently asked questions.
- Open the full study space to explore a sample semester,
  continue as a guest, or sign in with Google.

Landing page demonstrations use temporary sample data. They
are separate from the full application's sample semester,
guest storage, and cloud synchronization.

### Standalone Study Tools

Use these browser-based planners without creating a semester
or signing in. They run independently of the workspace and
do not save results to personal study data.

- [Grade & GPA Planner](https://bloom.hellobloomlrn.workers.dev/gpa-calculator):
  calculate weighted course grades, find the score needed to reach
  a target, simulate pending assessment scores, and estimate
  semester and cumulative GPA using credits.
- [Exam Study Planner](https://bloom.hellobloomlrn.workers.dev/exam-study-planner):
  set an exam date, topic confidence and difficulty, daily study
  capacity, weekly availability, and unavailable dates. Review
  the suggested schedule and capacity warnings, then download
  the plan as a CSV file.

The tools are designed for one-off planning. Open the full
study space to manage ongoing reviews, actual grades,
multiple semesters, and long-term learning progress.

### Personalized Study Dashboard

- View daily study priorities and upcoming assessments.
- Track completed study blocks and learning progress.
- Preview upcoming study sessions and deadlines.
- Monitor course progress and review timelines.
- Manage study activities from a centralized workspace.

### Course & Topic Management

- Create, edit, and delete courses and learning topics.
- Personalize courses with color labels.
- Customize study strategies for individual courses.
- Organize learning topics and assessment goals.
- Scan course progress, upcoming assessment goals, and urgent
  deadlines in the All courses view.
- Expand individual course details when needed. The first
  course with topics opens initially; other courses stay
  collapsed. Expand all and Collapse all controls remain available.
- Access the complete topic list and course actions in an
  individual course view.

### Adaptive Spaced Repetition

- Record the first learning date for each topic.
- Generate adaptive review intervals based on
  self-rated learning performance.
- Track upcoming, due, and overdue topics.
- Maintain learning and review history.

### Personalized Study Strategies

- **Spaced repetition:** Review regularly and pause topics
  after their midterm or final when no upcoming assessment
  requires them.
- **Long-term learning:** Continue regular reviews
  beyond assessments to support long-term retention.
- **Exam-focused:** Focus on assessment preparation
  without recurring regular reviews.

All three strategies support automatic exam preparation.
Students can switch between strategies without losing
their completed study history.

### Assessment-Aware Scheduling

- Manage quizzes, midterms, and final exams in the Assessments tab.
- Track submissions separately in the Deadlines tab. Pending
  deadlines and a count of deadlines due within three days or
  overdue remain visible in the tab navigation.
- Filter assessment goals by course and type; past-dated
  assessments appear in a collapsible history list.
- Keep important assessment warnings visible when a course or
  type filter hides the corresponding goal.
- Map learning topics to individual assessments.
- Prioritize reviews based on assessment urgency,
  review dates, and learning performance.
- Automatically reserve H-2 practice and H-1 final
  review sessions.
- Track assignments and pre-class quiz deadlines.
- Manage daily study capacity and scheduling conflicts.

### Distributed Exam Preparation

- Automatically distribute midterm and final exam
  preparation across available study blocks.
- Start preparation 14 days before major exams by default.
- Customize preparation periods and the maximum number
  of topics per preparation block.
- Prioritize topic preparation during the earlier part
  of the exam preparation period.
- Reserve flexible buffer days for unfinished topics
  and scheduling conflicts.
- Combine regular spaced repetition with exam preparation
  across all study strategies.
- Track topic coverage through completed preparation
  sessions and recent Good/Easy reviews.
- Dynamically recalculate preparation plans based on
  learning progress and available study capacity.
- Detect insufficient preparation capacity before an exam.
- Preserve ideal spaced repetition intervals and fixed
  H-2/H-1 preparation dates.
- Review exam readiness based on studied topics and recall
  ratings, not a predicted exam score.
- Preview a preparation plan with topic confidence, difficulty,
  estimated study duration, and unavailable dates. Review the
  capacity results and explicitly apply the plan when satisfied;
  editing a draft does not change the saved schedule.

### Interactive Calendar

- View study sessions, assessments, and deadlines.
- Navigate monthly and mobile-friendly weekly views.
- Combine course and activity filters for reviews, study,
  assessment preparation, exams, deadlines, and classes.
  Narrow assessments by type when needed.
- Filters only change what is displayed; they do not change
  the underlying schedule or available study capacity.
- Distinguish reviews, deadlines, and assessments through
  coordinated course-based colors and visual indicators.
- Highlight required exam preparation sessions.
- Prioritize important assessments and deadlines within
  the calendar.
- Reschedule study sessions through drag-and-drop
  or date controls.
- Preserve ideal review dates during rescheduling.
- Add independent extra study sessions.

### Grade Tracker

- Record actual assessment scores and grading weights;
  distinguish unreleased scores from recorded results.
- Monitor weighted current grades, earned points, and the
  scores needed to achieve target course grades.
- Use the What-if Simulator to explore pending assessment
  scores without replacing actual grades.
- Compare confirmed and projected semester GPA, including
  credit coverage and the average needed on unconfirmed credits
  to reach a target GPA.
- Customize the grading scale and projection score thresholds.
  Confirmed GPA uses official letter grades and course credits;
  projected results remain estimates.
- In All courses, scan grade summaries and selectively reveal
  grade components and simulations. The first eligible course
  opens initially; individual course views stay fully detailed.

### Cumulative GPA & Graduation Planning

- Add previous semesters individually with their GPA and credits.
- Calculate running, credit-weighted cumulative GPA (IPK).
- Model the current semester's expected GPA, graduation credit
  requirements, and a target cumulative GPA.
- Estimate the average needed across remaining credits and
  identify targets that are not achievable under the 4.00 scale.
- Explore future GPA scenarios without changing confirmed grades.

Check your university's official grading and graduation honors
requirements; Bloom estimates academic outcomes but does not
determine eligibility for honors.

### Flexible Study Capacity

- Customize daily study block limits and optional time budgets.
- Adjust study capacity for individual dates.
- Automatically replan reviews around available study capacity.
- Track daily progress based on scheduled study blocks rather
  than maximum daily capacity.
- Recognize rest days without penalizing learning progress.
- Preserve completed study history when capacity changes.

### Botanical Garden

- Grow a personal garden through completed study sessions.
- Represent courses through different flowers.
- Visualize learning progress without penalizing missed days.

### Workspace & Semester Management

- Guided, numbered onboarding for new guest and authenticated
  workspaces, with real setup progress and a clear next action.
- Name a semester, add a course and its learning topics,
  and record the first topic. Adding an assessment is optional.
- Start with an empty personal study space and garden;
  the regular study dashboard appears as soon as a course
  is added, without inserting sample data.
- Create, rename, and manage personal semesters.
- Access previously archived semesters.
- Start with an empty semester or a sample course template.
- Maintain a browser-based guest workspace.
- Return to the welcome screen without signing out
  or resetting personal progress.
- Follow a contextual Help & guide, first-visit tips, and
  expandable explanations of review ratings, planning,
  grade estimates, and other features.

### Interactive Sample Semester

- Explore Bloom through a preconfigured sample semester.
- Access the sample from the welcome screen, semester
  management, or workspace settings.
- Experiment with study planning and learning activities
  without modifying personal workspace data.
- Return to the personal workspace or welcome screen
  at any time.
- Keep sample progress separate from personal semesters
  and cloud synchronization.

Sample semester changes are temporary and are not
saved to the user's personal workspace.

### Google Authentication & Cloud Synchronization

- Sign in securely using a Google account.
- Automatically synchronize workspace changes
  with PostgreSQL.
- Restore study progress across browser sessions
  and devices.
- Maintain separate guest and authenticated workspaces.
- Allow users to transfer their personal guest
  workspace to a Google account.
- Preserve local changes when cloud synchronization fails.
- Detect conflicting workspace revisions to prevent
  accidental data overwrites.
- Protect account workspaces when switching accounts
  across browser tabs.
- Export workspace data as a JSON backup.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML, CSS, Vanilla JavaScript |
| Backend | Node.js, Express.js (local); Cloudflare Workers (hosted) |
| Database | PostgreSQL (Neon) |
| Authentication | Google OAuth 2.0 |
| Local persistence | Browser LocalStorage |
| Graphics | Canvas 2D, pixel art assets |
| Testing | Node.js Test Runner, PGlite |
| File storage | Supabase Storage (private Study Library) |
| Payments | Midtrans (sandbox tested; live checkout closed) |
| Analytics | PostHog (optional, production only) |
| Deployment | Cloudflare Workers; Vercel (legacy) |

## Getting Started

### Prerequisites

- Node.js 18 or later
- npm
- A modern web browser

### Clone the Repository

```bash
git clone https://github.com/nadiaamirajl/bloom-study-space.git
cd bloom-study-space
npm ci
```

### Run Locally in Guest Mode

```bash
npm run guest
```

Open [http://localhost:5173](http://localhost:5173)
in your browser to explore the landing page, or go directly to
[http://localhost:5173/app](http://localhost:5173/app)
to enter the study space.

Guest mode does not require PostgreSQL or Google
authentication credentials.

### Bloom Plus V8 — local pre-launch preview

With the guest server running, open:

- [Pricing preview](http://localhost:5173/pricing)
- [Bloom Plus sample workspace](http://localhost:5173/app?plus=preview)

The explicit loopback preview starts an isolated sample semester. The usual
local guest `/app` remains Free. Hosted Plus access is controlled separately by
server-verified entitlements and release configuration.
Pricing is discoverable in the landing header, footer and plan comparison.
The workspace offers a small Plus link in the sidebar (More on mobile),
contextual links in Courses, Assessments and Calendar, and a plan summary
in Settings. These links open pricing in a new tab and never lock existing
Free features. The Manage subscription row is informational until billing
is connected.
The sample is not synced to an account. Its course changes, files, notes,
topic associations and practice history are held in memory and reset when
the sample closes or the tab reloads. Export copies before leaving.

The preview includes Study Library (course/topic filters and search, shared
materials across topics, notes, links, local files, editable mind maps,
flashcards, native quizzes), assessment practice based on mapped topics,
practice history and the existing review flow. The maximum file size is
20 MiB, with 60 MiB total per preview workspace. CSV and JSON imports and
calendar .ics export run locally; HTML quiz files run in a sandboxed frame
with external resource requests restricted. Only open HTML from trusted
sources; quiz scores from external files or links are manually recorded.

The proposed pricing is Rp12,900/month or Rp49,000 for a six-month pass.
In this local preview, pricing is informational and does not start a live checkout.
Integration demonstrations in this preview are simulated; the later R27–R30
sections document separately tested Storage, billing and Google Calendar workflows.

The local preview needs no AI API, payment SDK, storage provider, or additional
Google OAuth scopes. For current commercial readiness and remaining launch gates,
see the R30 release status and runbooks.


### Run with PostgreSQL

For a fresh clone, configure a separate local PostgreSQL database and create
`.env` only if it does not already exist. Never overwrite an existing environment:

```bash
test -f .env || cp .env.example .env
```

Set `DATABASE_URL` to your database connection string,
then initialize the database:

```bash
npm run db:init
npm start
```

Open [http://localhost:5173](http://localhost:5173)
for the landing page, or
[http://localhost:5173/app](http://localhost:5173/app)
for the authenticated or guest study space.

### Google Authentication

Create a Web application OAuth client using Google
Auth Platform.

Configure the following authorized redirect URI
for local development:

```text
http://localhost:5173/api/auth/google/callback
```

Set the credentials in `.env`:

```env
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

Restart the Express server:

```bash
npm start
```

OAuth credentials and database connection strings
must never be committed to version control.

## Application Architecture

Bloom uses a modular, local-first architecture that
separates interface rendering, scheduling logic,
workspace persistence, and backend services.

```text
bloom-study-space/
├── public/
│   ├── assets/
│   ├── css/
│   ├── js/
│   ├── landing.html
│   ├── index.html
│   ├── gpa-calculator.html
│   ├── exam-study-planner.html
│   ├── robots.txt
│   └── sitemap.xml
├── server/
├── db/
│   └── schema.sql
├── scripts/
├── tests/
├── docs/
├── app.mjs
├── wrangler.jsonc
├── wrangler.production.jsonc
├── vercel.json
├── .env.example
├── package.json
└── README.md
```

The public landing page is served at `/`, the full study
space at `/app`, and standalone tools at
`/gpa-calculator` and `/exam-study-planner`. The local Express and guest servers
and the hosted Cloudflare Worker serve the application routes.
Successful Google OAuth sign-in returns users to the full study space.

The landing page uses `public/landing.html` with its own
styles and JavaScript. Workspace-based feature previews load
the installed application assets and run in sandboxed frames
with memory-only storage and network access disabled.
Focused assessment, calendar, and grade demonstrations also
use independent sample state. The standalone tools use
`public/js/study-tools.js` for browser-side calculations
without calling the workspace API.

Guest workspace data is persisted through LocalStorage.

The scheduling engine coordinates adaptive spaced
repetition, assessment preparation, and individual
study capacity while preserving learning history.

The local Express backend and hosted Worker provide authenticated workspace
storage and revision-aware synchronization with PostgreSQL. Study Library
file bytes are stored separately in private Supabase Storage. Payment orders
and verified entitlements are stored in PostgreSQL.

Sample semesters run in an isolated, temporary workspace
to prevent demonstration activities from affecting
personal study progress.

## Design System

Bloom's Petal Fern design combines sage green, petal pink,
warm ivory, and cocoa with the original botanical pixel
art. Fredoka headings and Nunito interface text give the
workspace a playful but readable identity. Fonts load
from Google Fonts when available, with local fallbacks.

The interface uses consistent section headings, action
icons, and rounded cards. The welcome page preserves
the pink identity while differentiating guest access,
Google sign-in, and sample exploration with separate
button treatments. Settings groups account and backup
actions separately from workspace navigation and help.

New personal workspaces share the same Overview layout
and visual identity as populated workspaces. Numbered
onboarding cards use fern, petal, golden yellow, and blue
to distinguish setup steps. The empty Courses and Grades
screens use an illustrated watering owl, with animation
that respects reduced-motion preferences. The empty
garden explains how to grow the first flower.

The sample semester retains its populated dashboard and
is isolated from personal onboarding. Both experiences
use the same "Your study space." heading and Bloom
Study Space browser title.

The design is implemented in `public/css/bloom.css` and
`public/css/petal-fern.css`, with responsive layout rules
retained in `public/css/responsive.css`.
`public/css/study-upgrades.css` contains scoped workspace
refinements, including grade simulations, navigation tabs,
and progressive disclosure. Studio and Minimal appearance
preferences remain available.

The landing page carries the same Petal Fern palette,
rounded buttons, owl mascot, and pixel-art garden into
responsive feature demonstrations, coordinated arrow icons,
a floating back-to-top control, and reduced-motion support.

Courses and Grades use progressive disclosure to keep
large semesters manageable. User-selected open cards remain
open through workspace rerenders; assessment and deadline
tabs keep exam preparation and submissions easy to find.

Course colors establish a consistent visual identity
throughout the workspace. The calendar uses different
color intensities and visual indicators to distinguish
regular reviews, deadlines, and assessments while
preserving Bloom's soft visual palette.

Responsive layouts, accessible dialogs, keyboard
navigation, and touch-friendly controls support a
consistent experience across desktop, tablet, and
mobile devices.

## Product Analytics (Optional)

The current Cloudflare production website uses the existing PostHog project for manually selected page and product events. The collector runs only on the official HTTPS production hostname after a visitor actively allows optional analytics. Local development, preview deployments and embedded demo frames are excluded. Visitors can change their choice from the landing/tool/pricing/billing footer, welcome screen or workspace Settings; browser Do Not Track and Global Privacy Control signals take precedence.

PostHog receives an anonymous, randomly generated browser identifier and a small allowlist of events and interface categories. It does not receive account identifiers, course names, grades, study notes, form contents or session recordings. Person-profile processing and geolocation enrichment are disabled for those events. No automatic click capture is installed.

| What to measure | PostHog event |
| --- | --- |
| Landing and workspace entry | `landing_viewed`, `open_workspace_clicked`, `workspace_opened` |
| Trying the previews | `demo_started`, `sample_semester_opened` |
| Creating a workspace and first course | `guest_workspace_created`, `personal_workspace_created`, `first_course_added` |
| Real study activity | `learning_recorded`, `review_completed` |
| Daily active / returning workspaces | `workspace_active`, `workspace_returned` |
| Pricing and checkout | `pricing_viewed`, `billing_viewed`, `checkout_started`, `checkout_paid_observed` |
| Standalone study tools | `study_tool_clicked`, `gpa_tool_opened`, `gpa_calculated`, `exam_tool_opened`, `exam_plan_generated` |

Use PostHog Activity to verify events after deploying, Trends (unique users) for approximate opted-in browser counts, and Funnels to understand discovery, onboarding and first-course activation. Sample reviews are excluded from real learning events. These metrics do not identify individual people or reconstruct historical usage; browsers that decline, block requests, clear storage or use multiple devices affect counts. Daily activity uses UTC dates.

Filter new events by `deployment = cloudflare_production`. Browser-observed checkout results are not accounting records. The old Vercel deployment is separate; the updated collector does not run there. If the production domain changes, update the explicit hostname allowlist in `public/js/bloom-analytics.js`. The PostHog project token is a public ingestion identifier; never put personal API keys or server secrets in browser code.

For account, payment and capacity counts, use `npm run metrics:report -- production` (or `staging` for a separate sandbox report). The local report reads existing database timestamps and verified payment records in a read-only transaction; no public admin API or new database tables are required. See [Analytics & monitoring runbook](docs/R30E-ANALYTICS.md) for deployment, privacy, interpretation and free-plan usage checks.

## Search Discoverability

The landing page and standalone tools include descriptive
page titles, meta descriptions, canonical URLs, social sharing
metadata, and structured data. `robots.txt` and `sitemap.xml`
describe the public routes; the workspace entry page uses
`noindex` to request exclusion from search results.

The existing SEO metadata and sitemap originate from the legacy Vercel release.
Before switching the canonical domain or submitting a new sitemap in Google
Search Console, update the canonical URLs, social metadata, robots and sitemap
together and verify the final public hostname. Indexing and search rankings are
not guaranteed.

## Deployment

Cloudflare Workers is the active hosted environment. The previous Vercel
deployment is a legacy environment, not the source of production analytics.
Staging and production use separate release configurations, database targets,
Storage buckets and secrets.

| Environment | Purpose |
| --- | --- |
| [Production](https://bloom.hellobloomlrn.workers.dev) | Public Bloom website, with live checkout closed |
| [Staging](https://bloom-staging.hellobloomlrn.workers.dev) | Regression checks and sandbox payments |
| Local (`npm run guest` / `npm start`) | Guest preview or local development with a separate local database |

The production website exposes the [study space](https://bloom.hellobloomlrn.workers.dev/app),
[Grade & GPA Planner](https://bloom.hellobloomlrn.workers.dev/gpa-calculator),
[Exam Study Planner](https://bloom.hellobloomlrn.workers.dev/exam-study-planner) and
[pricing](https://bloom.hellobloomlrn.workers.dev/pricing).

### Release workflow

1. Review source changes, run `npm test` and `npm run security:check`.
2. Run `npm run worker:check` and verify that it targets staging.
3. Deploy staging and complete the relevant functional regression tests.
4. Back up production if the release involves database changes; verify the
   backup and any required migration before modifying production.
5. Perform a production dry run with
   `npx wrangler deploy --config wrangler.production.jsonc --dry-run`.
   Verify the Worker name, release environment, existing origin and readiness
   variables. Keep live checkout closed while payment approval is pending.
6. Only after review, deploy the tested production build using the existing
   production configuration and `--keep-vars`, then smoke-test production.
7. Record the tested Git commit and deployed Worker version. A manual Wrangler
   deployment does not create a Git commit. Review connected Git deployment
   integrations before merging into `main`, particularly the legacy Vercel
   integration.

Keep provider credentials in private local environment files or Worker secrets.
The example environment file documents variable names, not real values.
Do not commit database dumps, credentials, encryption keys, private reports
or user data. Review Wrangler configuration for private values before committing.

### Operational documentation

- [R30A — Staging setup](docs/R30A-STAGING.md)
- [R30E.1 — Security and backup runbook](docs/R30E-SECURITY.md)
- [R30E.2 — Analytics and monitoring runbook](docs/R30E-ANALYTICS.md)

### Maintenance

Review Cloudflare error rates and request usage, Neon database usage,
Supabase storage and egress, and PostHog product behavior weekly. Keep a
private, dated snapshot of the read-only production metrics report:

```bash
mkdir -p "$HOME/.bloom-metrics"
npm run metrics:report -- production > "$HOME/.bloom-metrics/bloom-$(date +%Y-%m-%d).json"
```

Check that the report succeeded before treating the saved file as a snapshot.
The baseline report was saved by the owner on 1 January 2027. Internal reports
remain outside Git; visitor counts from PostHog are approximate opted-in
browser counts, not registered accounts. Verified payment order values are
not net revenue.

## Testing

Run the automated test suite:

```bash
npm test
node --test tests/landing.test.mjs
```

The workspace test suite covers:

- Adaptive spaced repetition.
- Assessment-aware review prioritization.
- Distributed exam preparation and preparation buffers.
- Exam topic coverage and progress tracking.
- Study strategy behavior.
- Study capacity and scheduling conflicts.
- Calendar scheduling and rescheduling.
- Daily progress and rest day behavior.
- Workspace and semester management.
- Sample semester isolation and first-run UI scoping.
- Onboarding progress, context-aware actions, and the
  transition to the regular study dashboard.
- Welcome screen navigation.
- Responsive interface behavior and calendar event styling.
- Backend APIs and database operations.
- Authentication flows using mocked Google responses.
- Synchronization conflicts and account isolation.
- GPA projections, weighted semester history, graduation
  forecasts, and grade simulation isolation.
- Exam readiness and preparation preview isolation.
- Calendar filters, assessment and deadline navigation,
  and course/grade detail disclosures.
- Contextual help and workspace-specific view preferences.

The landing page and study tool tests cover:

- Loading the workspace's declared styles in cascade order.
- Sandbox isolation, temporary demonstration state, interactive
  feature controls, and timeline connectors.
- Landing and study-space routing in both local servers.
- Vercel route configuration, public metadata, and sitemap.
- Standalone grade and GPA calculations, exam schedule capacity,
  and tool interaction behavior.
- Consistent landing navigation icons and floating back-to-top
  behavior.

### Database Testing

Create a separate PostgreSQL test database named
`bloom_test` and configure `TEST_DATABASE_URL`
in `.env`.

Run the PostgreSQL integration test:

```bash
npm run test:db
```

The test validates database connectivity, workspace
persistence, and revision conflict handling.

## Development Roadmap

### Core Development

- [x] Project initialization
- [x] Design system
- [x] Application layout
- [x] Course and topic management
- [x] Adaptive spaced repetition
- [x] Assessment-aware scheduling
- [x] Interactive calendar

### Application Development

- [x] Scheduling engine refinement
- [x] Personalized study dashboard
- [x] Grade tracker
- [x] Botanical garden and gamification
- [x] Onboarding and semester management

### Refinement

- [x] Overview layout refinement
- [x] Assessment-aware review prioritization
- [x] Flexible study capacity and optional time budgets
- [x] Adaptive daily progress and rest day experience
- [x] Distributed midterm and final exam preparation
- [x] Early preparation scheduling and flexible buffer days
- [x] Personalized study strategy refinement
- [x] Responsive UI/UX validation
- [x] User-friendly terminology and study guidance
- [x] Grade tracker terminology refinement
- [x] Accessible sample semester exploration
- [x] Sample and personal workspace isolation
- [x] Welcome screen navigation
- [x] Google sign-in interface refinement
- [x] Calendar event visual differentiation
- [x] Petal Fern visual identity and design system
- [x] Consistent interface icons and settings navigation
- [x] Numbered first-run onboarding and real setup progress
- [x] Personal workspace empty states and watering owl animation
- [x] Consistent Study Space branding across Overview and browser title
- [x] Interactive landing page with independent feature demos
- [x] Feature usage guides, FAQ, and separate workspace routing
- [x] Search metadata, public sitemap, and robots configuration
- [x] Standalone Grade & GPA Planner and Exam Study Planner
- [x] Confirmed and projected GPA, grade simulations, and target planning
- [x] Credit-weighted semester history and graduation GPA forecasts
- [x] Exam readiness and configurable preparation previews
- [x] Course, activity, and assessment type calendar filters
- [x] Contextual help, onboarding tips, and scheduling explanations
- [x] Course and grade detail disclosures
- [x] Separate assessment and deadline tabs with urgency indicators
- [x] Floating landing page back-to-top navigation

### Backend & Deployment

- [x] Express backend foundation
- [x] PostgreSQL schema and data access foundation
- [x] Google OAuth implementation
- [x] Local PostgreSQL configuration and validation
- [x] Live Google authentication testing
- [x] Cloud synchronization and account isolation
- [x] Synchronization conflict handling
- [x] Local end-to-end testing
- [x] Hosted PostgreSQL configuration
- [x] Legacy Vercel deployment
- [x] Cloudflare staging and production deployment
- [x] Production smoke testing
- [x] Security and backup/restore testing
- [x] Optional product analytics and infrastructure monitoring
- [x] Hosted beta release

### Future Development

- [ ] Further illustration refinement
- [ ] Further mobile experience improvements
- [ ] User feedback and usability testing
- [ ] R30E.3 onboarding, responsive layout and usability polish
- [ ] Final-domain metadata and OAuth branding review
- [ ] Midtrans merchant approval and live payment validation
- [ ] Public launch preparation

---

<p align="center">
  Grow at your own pace.
</p>

### Privacy policy and feedback

Bloom includes a public [privacy policy](https://bloom.hellobloomlrn.workers.dev/privacy)
and a [feedback form](https://bloom.hellobloomlrn.workers.dev/feedback). Visitors can
submit suggestions, bug reports, general feedback and privacy requests without
signing in or allowing product analytics. A reply email is optional. Neither
support page initializes the analytics collectors; the feedback endpoint stores
only the submitted fields, reference ID and timestamp, not account IDs or IPs.
The form does not send email notifications or expose a public submissions list.

**Historical feedback migration (already applied to the tested release; for a new environment only):** open the Neon SQL
Editor for Bloom's production database, paste and run the contents of
`db/feedback.sql`. It is safe to run again and does not change existing workspace
tables. For a newly configured local database, `npm run db:init` applies both
schemas. Standalone `npm run guest` serves the support pages but cannot save
feedback; the UI reports this rather than claiming success.

Review feedback privately in the Neon SQL Editor (do not share results containing
messages or emails):

```sql
SELECT id, created_at, category, area, message, reply_email
FROM bloom_feedback
ORDER BY created_at DESC;
```

Review and remove resolved feedback when no longer necessary. Delete a specific
submission by its reference ID, after confirming the correct record:

```sql
-- Replace this example UUID with the reference ID you verified.
DELETE FROM bloom_feedback WHERE id = '00000000-0000-0000-0000-000000000000';
```

The shared server-side quota allows up to 60 accepted messages per UTC hour,
without persistent visitor identifiers. It is a basic anti-spam measure, not
comprehensive bot protection. Old quota buckets can be removed without touching
feedback: `DELETE FROM bloom_feedback_quota WHERE hour_start < now() - interval '7 days';`

The privacy policy should be reviewed before wider distribution: confirm the public
operator/contact identity, service-provider settings and actual retention practices.
The privacy request category provides a way to contact the maintainer, but requests
for account access/deletion still require manual handling and identity verification.

### R25 — private Study Library storage beta (local only)

This phase uses the existing Google sign-in and PostgreSQL workspace (e.g.
Neon) for account ownership, revision-checked material metadata, and practice
history. Actual file bytes go to a private Supabase Storage bucket. No
Supabase Auth, public bucket, browser secret, AI API, billing, or live Google
Drive/Forms/Calendar integration is needed. The sample preview and all normal
Free routes remain unchanged.

1. In Supabase create a **private** bucket named `study-materials` with a
   20 MB file limit. Use a fresh bucket dedicated to this beta. Keep Data API
   off if it is not otherwise needed; do not create publicly accessible
   Storage policies. Add the project URL and server-only secret key to your
   local `.env` (never commit it or expose it in public JavaScript):

   ```dotenv
   SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   SUPABASE_SECRET_KEY=YOUR_SERVER_SECRET_KEY
   SUPABASE_BUCKET=study-materials
   BLOOM_STORAGE_BETA=true
   BLOOM_STORAGE_BETA_EMAILS=YOUR_GOOGLE_LOGIN_EMAIL
   ```

2. Use a separate development PostgreSQL database/Neon branch if possible.
   Keep the existing local Google OAuth and database settings. Run
   `npm run db:init` to apply the additive library tables, then `npm test`
   and `npm start` (not `npm run guest`). Sign in at
   [localhost:5173/app](http://localhost:5173/app), wait for workspace sync,
   then open [the storage beta](http://localhost:5173/app?plus=storage).
   Create/open a personal semester and add a course topic if necessary.
3. Open Study Library. Upload a small trusted PDF or text file, save a note,
   link it to another topic, add native flashcards/mind map/quiz, then wait for
   the toolbar to say Saved to your account. Reload and check the same
   semester. Download the file and delete it; check Supabase Storage and
   repeat using a different semester. The Manage uploaded files dialog also
   lists files whose original topics were deleted or belong to another
   semester. A guest and any account outside the specified allowlist cannot
   access the API. Both standard /app and the sample remain available.

The beta reserves up to 20 MiB per file (subject to the bucket limit),
60 MiB and 100 files per account across all semesters, and 800 MiB across
this database's reservations. Use a dedicated bucket; these limits do not
account for objects created outside this app or provider egress/other
quotas. File metadata is authoritative in PostgreSQL. Failed uploads are
cleaned up where possible; a failed or interrupted reservation remains in
Manage uploaded files and counts towards quota until removed. A pending
operation can be cleaned up after five minutes. Ordinary files are served
as attachments; trusted HTML is previewed only in the isolated frame.
Direct Google imports and live reminders are not enabled here.

Metadata is autosaved after material actions; changes remain in memory
until the server confirms the save. If a save conflicts or fails, use
Back up metadata (JSON; does not include binary files), download files
separately, then use Reload saved only when ready to discard unsaved edits.
The beta does not provide automatic backup restore or account/file
migration yet. Keep the beta disabled on any hosted deployment; it cannot
be used to grant paid entitlements. Do not enable commercial checkout or
public uploads until provider policy, security, costs, backup and deletion
workflows have been reviewed and real two-account testing is complete.

### R26 — Midtrans payment sandbox (local only)

R26 is an additive test of one-time Plus passes: Rp12,900 for one calendar
month and Rp49,000 for six calendar months, with no automatic renewals.
R25 storage is unchanged. Normal `/app` and public pricing remain Free and
coming soon, respectively. Do not enable actual purchases yet.

1. Keep the existing working R25 `.env` (database, Google sign-in, storage).
   Add `BLOOM_PAYMENT_BETA=true`, `MIDTRANS_IS_PRODUCTION=false`,
   `MIDTRANS_SERVER_KEY` (Sandbox Snap Checkout Write + Core API Read),
   and `MIDTRANS_SIGNATURE_SECRET_KEY` (the separate notification secret).
   The client key can stay in `.env` but is not needed with hosted Snap
   redirect checkout. Never send or commit these secrets. Billing defaults
   to the R25 email allowlist; optionally set `BLOOM_PAYMENT_BETA_EMAILS`.
   For paid Study Library the account must be on both allowlists.
2. Run `npm run db:init` against your configured database, then `npm test`.
   The new tables are additive and the initialization is safe to repeat.
   Start `npm start` using `http://localhost:5173` (the configured origin).
3. Sign in at `/app` and then open `http://localhost:5173/billing`.
   Select a pass, complete **only a test payment** in the Midtrans Sandbox
   simulator (https://simulator.sandbox.midtrans.com/), and return to billing.
   Click **Check payment** if the redirect or automatic status check has not
   completed. No access is granted from a redirect, token, or browser flag.
4. When verified, open the paid test workspace via **Open Plus workspace**
   (`/app?plus=payment`). Study Library shares the R25 account and semester
   data; verify uploaded files, notes, flashcards, and quizzes. A pending
   order cannot unlock it. Repeat checks do not extend access again.
   A second verified order extends the existing pass by its own duration.
5. The original `/app?plus=storage` developer-only storage bypass remains
   available to approved testers, independent of payments; it is not a
   production entitlement system.

The local payment routes use hard-coded Sandbox API hosts, account ownership,
same-origin checks, unique provider/order identifiers, exact IDR amount
verification, and an atomic grant in PostgreSQL. Calendar-month expiry is
calculated in UTC from verification time or the existing pass end.
An optional signed notification endpoint exists at
`POST /api/billing/notification` and rechecks the provider status; no public
webhook or tunnel is needed for localhost testing. No notifications arrive
from Midtrans to localhost. Refund/chargeback checks invalidate the affected
grant; refund operations, automatic reconciliation, handling remaining paid
periods after refunds, expired-pass export/access policy, production webhook
deployment, paid hosting, Google integrations and real merchant approval
remain launch work. Never use Sandbox keys for production or deploy this
beta as a paid service.

### R27 — Google Calendar and event reminders (local only)

Historical R27 behavior (superseded in part by R28 below).
This is a separate OAuth connection for the existing R26 paid sandbox.
Regular Google sign-in, the planner/scheduler, grades, Study Library and
Free/public pages are unchanged. Calendar sync is one-way from Bloom,
using the current semester's existing scheduler output.

1. Use the separate **Bloom Integrations Beta** Google Cloud project, enable
   Google Calendar API, configure External / Testing, and add your Bloom
   sign-in email under Test users. Create a Web application OAuth client,
   with authorized redirect URI exactly
   `http://localhost:5173/api/calendar/google/callback`. Grant the narrow
   Calendar scope `https://www.googleapis.com/auth/calendar.app.created`
   (plus verified identity during connection).
2. Preserve all previous `.env` values. Add the following separately;
   do not put secrets in HTML, commit them, or send them by chat.

   ```dotenv
   BLOOM_CALENDAR_BETA=true
   GOOGLE_CALENDAR_CLIENT_ID=YOUR_CALENDAR_CLIENT_ID
   GOOGLE_CALENDAR_CLIENT_SECRET=YOUR_CALENDAR_CLIENT_SECRET
   GOOGLE_CALENDAR_REDIRECT_URI=http://localhost:5173/api/calendar/google/callback
   ```

   The server accepts this exact configured origin/callback only and the
   local R26 allowlist. A verified active sandbox Plus pass is required for
   connection and sync. The R25 developer storage bypass is unchanged.
3. Run `npm run db:init` (additive, repeatable schema), `npm test`, then
   `npm start`. Open `http://localhost:5173/app?plus=payment`. Use the
   same Google account as your verified test pass and a personal semester.
   Wait for the account to finish saving. Calendar or Settings →
   **Manage connection** → **Connect Google Calendar**. Google's testing
   consent screen may warn that the app has not been verified. Only proceed
   if this is your own test project; select the same account.
4. After returning to Bloom, select event types, 7/30/90 days and optional
   Google popup/email reminders. Click **Sync now**. A dedicated calendar
   called Bloom Study Space is created on the first sync. Open Google
   Calendar and check the events. Change a deadline, save, and sync again.
   Repeat sync to confirm there are no duplicate events. Check the reminder
   settings on a synced event. Enable **Keep updated while this Plus
   workspace is open**, then sync to save the preference. Auto-sync checks
   the open, visible, cloud-saved semester approximately every 12 seconds
   and pauses after errors. It does not run with Bloom closed.
5. Disconnect from Calendar or Settings. The connection's stored token and
   saved sync preferences are removed; the app attempts to revoke Google
   permission. Existing Google events and alerts are retained deliberately
   so the user can delete the dedicated calendar in Google if desired.
   If revocation fails, remove Bloom's integration access from Google
   Account settings. Reconnecting the same account reuses that calendar
   if it still exists.

Calendar events are all-day (the scheduler does not assign exact study
hours); Google controls calendar timezone, reminder delivery and device
settings. Email is a Google Calendar per-event reminder, not a Bloom
email digest. Study reminders use a one-day lead; assessments/deadlines
use the chosen lead. Google OAuth External / Testing refresh tokens may
expire after seven days; use Reconnect Google. No background queue,
two-way sync, Drive/Forms API, Bloom email or push service is added here.

R27 sends only selected event titles, dates and durations from the
current saved semester. No grades or material contents are sent.
Refresh tokens are encrypted with authenticated encryption using a key
derived from the separate Calendar client secret and bound to the Bloom
user; rotating the secret requires reconnecting. OAuth state, browser
cookie, verified same-account identity, PKCE, current account session,
allowlist and server-side paid entitlement are enforced. Never log
credentials or return tokens to the browser. Sync is limited to 240
selected events per request. It reconciles private Bloom event markers
inside the dedicated calendar, keeps past events and other semesters,
and does not delete unrelated events; changes to Bloom-created events
in Google may be overwritten. Sync retries list actual provider state
to recover partially completed work. If calendar creation succeeds but
the database connection dies before its ID can be saved, an empty extra
calendar may need manual removal. This is a localhost beta: real OAuth,
Google delivery, account isolation, quota and launch reviews are still
required on your own test account before hosted release.


### R28 — Reviewed Calendar changes, preferred reminder time and conflict checks

Apply this refinement on top of R27. Existing OAuth credentials, encrypted token,
calendar ID, database schema, and R26 sandbox Plus pass remain compatible. No
new environment variables or database migration are required. Only the local
paid Calendar integration has changed; Free, sample mode, the existing study
scheduler, navigation and other Plus features are unchanged.

- **Two-way date sync (reviewed):** Open Calendar → Manage connection → Sync
  now. Bloom records the last synced date in private Google event metadata
  and detects date changes in its dedicated calendar. If Google moved an
  event, Bloom preserves that event and displays the old and proposed dates
  under Review calendar changes. Apply change accepts the new date only after
  checking the current cloud revision, the current Google event version and
  the scheduler. Keep Bloom date restores the Bloom date for that exact
  proposal. Conflicting simultaneous edits are flagged. The first sync of a
  legacy R27 event with differing dates asks rather than guessing which side
  changed.
- **Conflict detection:** Reviews respect learning dates, pending reviews,
  required exam prep and the original daily block/minute limits. Extra study
  uses its existing capacity check, without forcibly replanning other reviews.
  Assessment changes are checked for new preparation shortages, extra study
  conflicts, missed preparation and displaced manually placed reviews. If a
  date cannot fit, the reason appears and Apply change is unavailable; adjust
  the date in Google and sync, or use Bloom's existing edit flow.
  Deadline and class date changes preserve other fields. Required exam prep
  cannot be moved directly; it stays tied to its assessment.
- **Preferred reminder time:** Under Reminder preferences choose popup and/or
  Google email and the local clock time (default 19:00). Study events use
  the previous day; assessments/deadlines use the chosen lead days. Time is
  interpreted in the dedicated Google calendar's timezone. Google accepts a
  minutes-before-start offset, which Bloom computes using timezone offsets
  (including daylight saving). Actual delivery depends on Google and device
  settings; this is not a separate Bloom email service. Events remain all-day.
- **Scope:** Only dates of already linked Bloom events are reviewed. Personal
  calendars are not read, so external meetings are not conflict-checked.
  New Google events, title/clock-time edits and event deletions are not
  imported. Unmatched externally moved linked events are preserved instead
  of silently deleted and reported for manual inspection. Date changes outside
  the selected sync window require expanding that window first.
- Auto-sync, if enabled, checks the saved, visible open workspace every
  12 seconds for Bloom edits and polls Google approximately every 36 seconds
  when unchanged. It does not run in a closed tab or while the settings modal
  is open. After an approved move, wait for the workspace save, then Sync now
  to finish updating Google (or let auto-sync run after closing the dialog).
  The original review interval/history is unchanged, and Bloom's review Undo
  remains available. Conditional Google writes use ETags to avoid overwriting
  concurrent changes. Reconnect is only needed if Google authorization expires.

**Local verification:** run `npm test`, restart `npm start`, and open
`http://localhost:5173/app?plus=payment`. Sync a future review. Move it
to another available day in Google, sync in Bloom and verify the proposed date.
Before applying, confirm that Bloom still shows the old date; after approval,
confirm Bloom shows the new date, save, and sync again. Test a full day and
verify the reason and disabled Apply change. Test Keep Bloom date and confirm
that Google reverts. Save a reminder time (e.g. 19:00) and verify the event's
notification settings in Google. Test with a future event to verify actual
email/popup delivery. Disconnect/reconnect as in R27. The localhost sandbox
allowlist and secure paid entitlement checks remain in force; not a production
launch.

## R29: commercial readiness (local sandbox)

R29 adds release-specific payment credentials and order namespaces, a server-verified paid pass, explicit terms acceptance, a sales pause switch, a conservative 10-account capacity guard and a recovery screen for saved Study Library materials. The existing Free scheduler, grades, garden and account workflow are unchanged. It does **not** deploy Bloom, verify a merchant, enable real payments, provision a paid service or claim legal compliance.

### Test with your working R28 environment

1. Stop the running server. Apply the R29 patch on top of R28 and keep your existing private `.env`. Never commit keys or copy production keys into the sandbox.
2. Run `npm run db:init`. The additive migration preserves current workspace data and sandbox orders. It creates the release identity and reserves seats for existing local test accounts with paid/pending orders or uploaded files. Back up the database before applying any schema changes.
3. Add **only** `BLOOM_R29_STRICT_SANDBOX=true` to your existing `.env`. Leave `BLOOM_RELEASE_MODE=local` (or unset) and `MIDTRANS_IS_PRODUCTION=false`. This disables the developer-only storage bypass at `/api/library`, requires recorded terms acceptance, and enables the founding-member guard locally. The original sample preview remains available on localhost, with sample data only. The R28 legacy sandbox remains available if the strict flag is omitted.
4. Run `npm test`, then `npm start`. Open `http://localhost:5173/billing`. Sign in as the approved test account, check your pass, storage and history. Read the draft terms and accept them before starting a new **test** checkout. Use the Midtrans simulator; verify the pass and try an extension. Existing active passes are preserved.
5. Sign in from another browser and open the normal `/app`: the strict sandbox loads Plus only after the server verifies an active pass. Settings > Your plan opens billing; no extra sidebar tab is added for billing. After a pass expires or is refunded, premium writes stop. Billing > Download or manage saved materials permits file downloads, file removal and metadata JSON downloads from every saved semester. Workspace backup remains separate. Calendar disconnect remains available in billing; already-created events and reminders remain in Google.
6. `npm run billing:status` shows aggregate order states, active accounts, reserved capacity and storage usage; it does not fetch payment details, change records or contact external services. Use a disposable test database/account for failure/expiry/refund testing; never modify real paid order statuses directly.

### Capacity and recovery policy

- 60 MiB/account, 20 MiB/file, 100 files/account and 800 MiB tracked globally, including incomplete uploads. A maximum of 10 **reserved accounts** is enforced in strict sandbox and managed releases. 10 x 60 MiB = 600 MiB, leaving room in the tracked budget for existing data. Reservations use the same database lock as storage quota checks, including existing unreserved storage usage.
- A seat is reserved before requesting a checkout. Renewals reuse that seat. Reservations deliberately remain even if payment fails, expires or is refunded: unreconciled charges and retained files must not be displaced. For the founding launch, use an invite list and manually review unused seats; **do not delete seats or payment rows to make room**. A safe seat reclamation workflow is a later operational task.
- A single unresolved checkout per account in strict mode avoids accidental double purchase. Check payment history first. If a provider reports no transaction yet, support must review stale orders before releasing seats or accepting a second checkout. A verified payment is idempotent; duplicate notifications never extend a pass twice.
- Payment reversal revokes the grant from the associated order; a later separately paid grant keeps its original period. Review any resulting access gap with support.
- Retained library data remains recoverable via authenticated billing even after expiry. A JSON metadata download is not a binary archive and does not include files; download files separately. Full account deletion is a verified support request (privacy form), not an unguarded destructive button. Backup PostgreSQL plus private Storage separately, and verify restoration before launch.

### R30 gate: do not turn on live payments yet

The release scaffold is deliberately gated. Normal existing Vercel deployments remain Free only. Hosted staging and live require a validated non-Vercel/non-Render HTTPS runtime, distinct databases, secrets and private buckets, and a verified environment marker. The live deployment must retain existing Free user/workspace records through a documented, tested migration; do not replace their database with the sandbox or a blank database. Managed initialization refuses a database with sandbox payment/storage records; never delete them to bypass the gate. Use separate copies, back up, and plan the migration with the operator. Local/test and managed orders are never interchangeable. Prefixes: `bloom-sbx-` versus `bloom-live-`.

- `BLOOM_STAGE_*` uses sandbox Midtrans credentials and a private `study-materials-staging` bucket. `BLOOM_LIVE_*` uses production credentials and a private `study-materials-live` bucket. Configure 20 MiB bucket limits; keep upload/download server-side. Verify access policies and storage usage in the actual provider before launch. Separate projects where feasible; never share a bucket between environments.
- `BLOOM_RELEASE_MODE=staging|production` selects the environment. `*_READY=true` is an operator-only host readiness confirmation, not automatic deployment verification. Leave `*_CHECKOUT_OPEN=false` until all services are verified; setting checkout closed pauses new orders without stopping payment-status checks, webhooks, existing access or recovery. Invitations control new sales only. Managed checkout requires storage and Calendar configuration; genuine integrations must be tested on the hosted runtime.
- Confirm a real HTTPS origin, commercial hosting terms, secure cookies, exact Google login and Calendar callbacks, OAuth consent/verification (the Calendar scope is limited to Bloom-created calendars), database and bucket separation, Google API limits, and backup/restore. Calendar synchronization happens while Bloom is open; existing Google events/reminders may remain after disconnect or expiry.
- Midtrans: complete merchant verification, confirm fees and enabled methods, use separate production Server Key and Signature Secret Key, set the public HTTPS notification endpoint to `/api/billing/notification`, and test webhook delivery, pending/failed/duplicate/refunded orders. Provider callback body alone cannot activate a pass. Do not paste keys into chat, URLs or frontend files. Actual merchant settlement and refund handling must be tested before public sales.
- Owner review required: Terms of Service and Refund Policy drafts, privacy policy including Supabase/Midtrans/Google, legal business identity/contact, applicable PSE/OSS registration, consumer rights, tax/accounting, retention and data deletion process. These pages are not legal clearance. Keep the 10-seat cap until actual costs and reliability are measured.
- Inspect pricing, settings, billing, mobile layout, cross-account isolation, pass renewal/expiry, recovery and device changes in the hosted staging environment before allowing a real purchase. No new AI, paid API or hosting subscription is needed to run the local R29 tests.

Official setup references:
- Midtrans webhook verification: https://docs.midtrans.com/docs/https-notification-webhooks
- Midtrans status API: https://docs.midtrans.com/reference/get-transaction-status
- Komdigi PSE criteria: https://pse.komdigi.go.id/panduan/kriteria-pendaftaran-pse-lingkup-privat

## R30A merchant verification and Workers staging (development history)

See [R30A staging setup](docs/R30A-STAGING.md) for the additive database migration, local Snap Popup test, Cloudflare deployment and staged credential setup. The existing application UI and Free planner remain unchanged. The original deployment scaffold defaults to a locked staging configuration. The current release status and deployment section above supersede the original staging-only instructions; commercial activation remains a separate step.
