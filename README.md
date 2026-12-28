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
- Learn how to use Bloom through expandable study guides and
  answers to frequently asked questions.
- Open the full study space to explore a sample semester,
  continue as a guest, or sign in with Google.

Landing page demonstrations use temporary sample data. They
are separate from the full application's sample semester,
guest storage, and cloud synchronization.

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

- Manage quizzes, midterms, and final exams.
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

### Interactive Calendar

- View study sessions, assessments, and deadlines.
- Navigate monthly and mobile-friendly weekly views.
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

- Record assessment scores and grading weights.
- Monitor academic performance and earned points.
- Calculate the scores needed to achieve target grades.
- Simulate possible results for ungraded components.
- Customize grading scales and track GPA based on
  course credits and recorded final grades.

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
│   └── index.html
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

The public landing page is served at `/` and the full study
space at `/app`. Express, the standalone guest server, and
Vercel provide the same routes. Successful Google OAuth
sign-in returns users to the full study space.

The landing page uses `public/landing.html` with its own
styles and JavaScript. Workspace-based feature previews load
the installed application assets and run in sandboxed frames
with memory-only storage and network access disabled.
Focused assessment, calendar, and grade demonstrations also
use independent sample state.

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
retained in `public/css/responsive.css`. Studio and
Minimal appearance preferences remain available.

The landing page carries the same Petal Fern palette,
rounded buttons, owl mascot, and pixel-art garden into
responsive feature demonstrations, with restrained motion
and reduced-motion support.

Course colors establish a consistent visual identity
throughout the workspace. The calendar uses different
color intensities and visual indicators to distinguish
regular reviews, deadlines, and assessments while
preserving Bloom's soft visual palette.

Responsive layouts, accessible dialogs, keyboard
navigation, and touch-friendly controls support a
consistent experience across desktop, tablet, and
mobile devices.

## Deployment

Bloom is deployed on Vercel with Neon providing
hosted PostgreSQL storage.

| Route | Purpose |
| --- | --- |
| [Bloom landing page](https://bloom-study-space.vercel.app/) | Interactive demonstrations, feature guides, and FAQ |
| [Study space](https://bloom-study-space.vercel.app/app) | Workspace, guest mode, sample semester, and authentication |

The production Git branch is `main`. When the GitHub
repository and that branch are connected to the Vercel
project, pushing a commit to `main` triggers a deployment.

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

The landing page tests cover:

- Loading the workspace's declared styles in cascade order.
- Sandbox isolation, temporary demonstration state, interactive
  feature controls, and timeline connectors.
- Landing and study-space routing in both local servers.
- Vercel route configuration.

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