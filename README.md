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
  <a href="https://bloom-study-space.vercel.app">
    Explore Bloom
  </a>
  ·
  <a href="https://bloom-study-space.vercel.app/app">
    Open Study Space
  </a>
</p>

<p align="center">
  <a href="https://bloom-study-space.vercel.app/gpa-calculator">Grade &amp; GPA Planner</a>
  ·
  <a href="https://bloom-study-space.vercel.app/exam-study-planner">Exam Study Planner</a>
</p>

## About

Bloom is a personalized study space designed to help
students build sustainable study habits through adaptive
spaced repetition, assessment-aware scheduling, and
gamification.

It aims to make managing coursework, preparing for
assessments, and tracking learning progress more
manageable without overwhelming students.

Bloom is currently available as a hosted beta.
Visitors can explore interactive feature demonstrations and
step-by-step guides on the landing page, then open the full
study space to try a sample semester or create a personal
workspace in guest mode. Google authentication
and cloud synchronization are currently available to
authorized beta users.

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

- [Grade & GPA Planner](https://bloom-study-space.vercel.app/gpa-calculator):
  calculate weighted course grades, find the score needed to reach
  a target, simulate pending assessment scores, and estimate
  semester and cumulative GPA using credits.
- [Exam Study Planner](https://bloom-study-space.vercel.app/exam-study-planner):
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
| Backend | Node.js, Express.js |
| Database | PostgreSQL (Neon) |
| Authentication | Google OAuth 2.0 |
| Local persistence | Browser LocalStorage |
| Graphics | Canvas 2D, pixel art assets |
| Testing | Node.js Test Runner, PGlite |
| Deployment | Vercel |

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

### Run with PostgreSQL

Configure a local PostgreSQL database and copy
`.env.example` to `.env`:

```bash
cp .env.example .env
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
├── app.mjs
├── vercel.json
├── .env.example
├── package.json
└── README.md
```

The public landing page is served at `/`, the full study
space at `/app`, and standalone tools at
`/gpa-calculator` and `/exam-study-planner`. Express,
the standalone guest server, and Vercel provide the same routes.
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

The Express backend provides authenticated workspace
storage and revision-aware synchronization with
PostgreSQL.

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

Bloom uses Vercel Web Analytics for public traffic and PostHog for manually selected product events. Both collectors run only on the official HTTPS production hostname after a visitor actively allows optional analytics. Local development, preview deployments and embedded demo frames are excluded. Visitors can change their choice from the landing/tool footer, welcome screen or workspace Settings; browser Do Not Track and Global Privacy Control signals take precedence.

PostHog receives an anonymous, randomly generated browser identifier and a small allowlist of events and interface categories. It does not receive account identifiers, course names, grades, study notes, form contents or session recordings. Person-profile processing and geolocation enrichment are disabled for those events. No automatic click capture is installed.

| What to measure | PostHog event |
| --- | --- |
| Landing and workspace entry | `landing_viewed`, `open_workspace_clicked`, `workspace_opened` |
| Trying the previews | `demo_started`, `sample_semester_opened` |
| Creating a workspace and first course | `guest_workspace_created`, `personal_workspace_created`, `first_course_added` |
| Real study activity | `learning_recorded`, `review_completed` |
| Daily active / returning workspaces | `workspace_active`, `workspace_returned` |
| Standalone study tools | `study_tool_clicked`, `gpa_tool_opened`, `gpa_calculated`, `exam_tool_opened`, `exam_plan_generated` |

Use PostHog Activity to verify events after deploying, Trends (unique users) for approximate opted-in browser counts, and Funnels to understand discovery, onboarding and first-course activation. Sample reviews are excluded from real learning events. These metrics do not identify individual people or reconstruct historical usage; browsers that decline, block requests, clear storage or use multiple devices affect counts. Daily activity uses UTC dates.

Vercel Web Analytics must be enabled for the project. Use its dashboard for visits, public paths and traffic sources. Only known public page paths without query strings or fragments are passed through the Vercel pageview filter. If the production domain changes, update the explicit hostname allowlist in `public/js/bloom-analytics.js`. The PostHog project token is a public ingestion identifier; never put personal API keys or server secrets in browser code.

## Search Discoverability

The landing page and standalone tools include descriptive
page titles, meta descriptions, canonical URLs, social sharing
metadata, and structured data. `robots.txt` and `sitemap.xml`
describe the public routes; the workspace entry page uses
`noindex` to request exclusion from search results.

The public sitemap is available at
[https://bloom-study-space.vercel.app/sitemap.xml](https://bloom-study-space.vercel.app/sitemap.xml).
It can be submitted in Google Search Console to help Google
discover the public pages. Indexing and search rankings are
not guaranteed.

## Deployment

Bloom is deployed on Vercel with Neon providing
hosted PostgreSQL storage.

| Route | Purpose |
| --- | --- |
| [Bloom landing page](https://bloom-study-space.vercel.app/) | Interactive demonstrations, feature guides, and FAQ |
| [Study space](https://bloom-study-space.vercel.app/app) | Workspace, guest mode, sample semester, and authentication |
| [Grade & GPA Planner](https://bloom-study-space.vercel.app/gpa-calculator) | Standalone course, semester, and cumulative grade planning |
| [Exam Study Planner](https://bloom-study-space.vercel.app/exam-study-planner) | Standalone exam preparation and downloadable study schedules |

The production Git branch is `main`. When the GitHub
repository and that branch are connected to the Vercel
project, pushing or merging a commit to `main` triggers
a production deployment. Feature branches can be tested
with preview deployments before merging.

Before publishing, run `npm test` and verify the changes in the
local guest workspace. After pushing, check the production
deployment status and source commit in Vercel's Deployments
view, then smoke-test the public landing page, study tools,
and workspace.

The production application uses the existing Express
backend through Vercel's deployment environment.

### Environment Variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `APP_ORIGIN` | Application base URL |
| `GOOGLE_CLIENT_ID` | Google OAuth client identifier |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `BLOOM_ALLOWED_GOOGLE_EMAILS` | Optional Google account allowlist |

Production credentials are managed through Vercel's
environment variables and are not stored in GitHub.

Preview deployments operate in guest mode to keep
production authentication and database access separate.

### Deployment Status

- Frontend and Express backend deployed on Vercel.
- Hosted PostgreSQL database configured through Neon.
- Google authentication configured for authorized beta users.
- Cloud synchronization validated in the hosted environment.
- Local and production smoke testing completed.

Public Google account registration is not currently
available during the restricted beta period.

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
- [x] Vercel deployment
- [x] Production smoke testing
- [x] Hosted beta release

### Future Development

- [ ] Further illustration refinement
- [ ] Further mobile experience improvements
- [ ] User feedback and usability testing
- [ ] Public launch preparation

---

<p align="center">
  Grow at your own pace.
</p>

### Privacy policy and feedback

Bloom includes a public [privacy policy](https://bloom-study-space.vercel.app/privacy)
and a [feedback form](https://bloom-study-space.vercel.app/feedback). Visitors can
submit suggestions, bug reports, general feedback and privacy requests without
signing in or allowing product analytics. A reply email is optional. Neither
support page initializes the analytics collectors; the feedback endpoint stores
only the submitted fields, reference ID and timestamp, not account IDs or IPs.
The form does not send email notifications or expose a public submissions list.

**Production database migration (required before deploying):** open the Neon SQL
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
