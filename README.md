<p align="center">
  <img src="./public/assets/bloom-icon.png" width="100" alt="Bloom logo">
</p>

<h1 align="center">bloom.</h1>

<p align="center">
  Your personal study space
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-Hosted_Beta-D7E5CD?style=flat" alt="Status">
  <img src="https://img.shields.io/badge/Frontend-Vanilla_JavaScript-F4C6D5?style=flat" alt="Frontend">
  <img src="https://img.shields.io/badge/Database-PostgreSQL-DCE5F1?style=flat" alt="Database">
</p>

<p align="center">
  <a href="https://bloom-study-space.vercel.app">
    Explore Bloom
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

Rather than requiring students to manually organize
every review session, Bloom adapts their study plans
based on learning performance, upcoming assessments,
and individual study capacity.

## Live Demo

**[bloom-study-space.vercel.app](https://bloom-study-space.vercel.app)**

Bloom is currently available as a hosted beta.

Visitors can explore a sample semester or create
their own study workspace in guest mode without
creating an account.

Google authentication and cloud synchronization
are currently available to approved beta accounts.

## Features

### Personalized Study Dashboard

- View daily study priorities and upcoming assessments.
- Track completed study blocks and learning progress.
- Preview upcoming study sessions and deadlines.
- Visualize course progress and review timelines.
- Manage study activities from a centralized workspace.

### Course & Topic Management

- Create, edit, and delete courses and learning topics.
- Personalize courses with color labels.
- Customize study strategies and review methods
  for individual courses.
- Organize learning materials and assessment goals.
- Import syllabus information and review it before
  applying changes to the workspace.

### Adaptive Spaced Repetition

- Record the first learning date for each topic.
- Generate adaptive review intervals based on
  self-rated learning performance.
- Adjust review intervals using Again, Hard,
  Good, and Easy ratings.
- Track upcoming, due, and overdue topics.
- Maintain learning and review history.
- Prevent duplicate daily reviews from being counted
  as additional learning progress.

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
- Automatically reserve H-2 study and H-1 review sessions.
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
  according to the selected study strategy.
- Track topic coverage through completed preparation
  sessions and recent Good/Easy reviews.
- Dynamically recalculate preparation plans based on
  learning progress and available study capacity.
- Detect insufficient preparation capacity before
  an assessment.
- Preserve ideal spaced repetition intervals and fixed
  H-2/H-1 preparation dates.

### Interactive Calendar

- View study sessions, assessments, and deadlines.
- Navigate monthly and mobile-friendly weekly views.
- Reschedule study sessions through drag-and-drop
  or date controls.
- Preserve ideal review dates during rescheduling.
- Add and complete independent extra study sessions.

### Grade Tracker

- Record assessment scores and weights.
- Monitor academic performance across courses.
- Estimate possible final grades.
- Calculate target scores for remaining assessments.
- Customize grading scales and course grade settings.

### Flexible Study Capacity

- Customize daily study block limits and optional
  time budgets.
- Adjust study capacity for individual dates.
- Automatically replan reviews around available
  study capacity.
- Track daily progress based on scheduled study blocks
  rather than maximum daily capacity.
- Recognize rest days without penalizing learning progress.
- Preserve completed study history when capacity changes.

### Botanical Garden

- Grow a personal garden through completed study sessions.
- Represent courses through different flowers.
- Celebrate completed daily study plans.
- Visualize learning progress without penalizing
  missed days or scheduled rest days.

### Workspace Management

- Guided onboarding for new users.
- Sample semester for exploring Bloom.
- Personal semester management and archives.
- Browser-based guest workspace.
- Separate sample, guest, and authenticated workspaces.

### Google Authentication & Cloud Synchronization

- Sign in using a Google account.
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

## Study Planning Approach

Bloom combines adaptive spaced repetition with
assessment-aware prioritization and flexible
study capacity management.

For major assessments, the default preparation
period follows this general structure:

| Period | Study Focus |
| --- | --- |
| H-14 to H-7 | Distributed topic preparation |
| H-6 to H-3 | Flexible buffer days and regular reviews |
| H-2 | Practice and exam preparation |
| H-1 | Final review |

Preparation periods are configurable and adapt
to the number of topics, learning progress,
assessment urgency, and available study capacity.

Daily study limits represent maximum capacity,
not mandatory study targets. Students are not
required to fill every available study block.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML, CSS, Vanilla JavaScript |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Authentication | Google OAuth 2.0 and OpenID Connect |
| Local persistence | Browser LocalStorage |
| Graphics | Canvas 2D, pixel art assets |
| Testing | Node.js Test Runner, PGlite |
| Application hosting | Vercel |
| Database hosting | Neon |
| Version control | Git and GitHub |

## Application Architecture

Bloom uses a modular, local-first architecture
that separates interface rendering, scheduling
logic, workspace persistence, and backend services.

```text
bloom-study-space/
├── public/
│   ├── assets/
│   ├── css/
│   ├── js/
│   ├── vendor/
│   └── index.html
├── server/
│   ├── app.mjs
│   ├── config.mjs
│   ├── index.mjs
│   ├── init-db.mjs
│   ├── repository.mjs
│   ├── runtime.mjs
│   └── security.mjs
├── db/
│   └── schema.sql
├── scripts/
├── tests/
├── app.mjs
├── vercel.json
├── .vercelignore
├── .env.example
├── package.json
└── README.md
```

### Frontend

The frontend uses reusable interface components,
responsive layouts, and modular JavaScript files.

The scheduling engine coordinates adaptive spaced
repetition, assessment preparation, and individual
study capacity while preserving learning history.

### Backend

The Express backend handles Google authentication,
session management, authenticated workspace requests,
and cloud synchronization.

The local server and hosted application share the
same backend routes through separate runtime entry points.

### Database

PostgreSQL stores user accounts, authentication
sessions, temporary OAuth attempts, and versioned
workspace documents.

The database contains the following primary tables:

- `bloom_users`
- `bloom_workspaces`
- `bloom_sessions`
- `bloom_oauth_attempts`

### Data Flow

```mermaid
flowchart TD
    User[Student] --> UI[Bloom Web Interface]
    UI <--> Planner[Study Planning Engine]
    UI <--> Local[Browser LocalStorage]
    UI <--> API[Express API on Vercel]
    API <--> Google[Google OAuth]
    API <--> DB[(PostgreSQL on Neon)]
```

Guest workspace data is stored locally within
the browser.

Authenticated workspaces maintain a local copy
and synchronize changes with PostgreSQL through
the backend API.

Workspace revisions help detect conflicting
changes across devices and prevent silent
overwrites of newer cloud data.

## Getting Started

### Prerequisites

- Node.js
- npm
- A modern web browser
- PostgreSQL for authenticated workspace features

### Installation

Clone the repository:

```bash
git clone https://github.com/nadiaamirajl/bloom-study-space.git
cd bloom-study-space
```

Install dependencies:

```bash
npm ci
```

### Run in Guest Mode

```bash
npm run guest
```

Open:

[http://localhost:5173](http://localhost:5173)

Guest mode does not require PostgreSQL
or Google OAuth credentials.

### Run with PostgreSQL

Create a local PostgreSQL database named `bloom`.

If a local `.env` file does not already exist,
copy the environment configuration template:

```bash
cp .env.example .env
```

Configure your local database connection in `.env`:

```env
PORT=5173
HOST=127.0.0.1
APP_ORIGIN=http://localhost:5173

DATABASE_URL=postgresql://YOUR_USERNAME@localhost:5432/bloom

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

Replace the placeholder database username
with your local PostgreSQL username.

Initialize the database:

```bash
npm run db:init
```

Start the Express server:

```bash
npm start
```

### Configure Google Authentication

Create a Web application OAuth client using
Google Auth Platform.

Register the following local authorized redirect URI:

```text
http://localhost:5173/api/auth/google/callback
```

Configure the following environment variables
in your local `.env` file:

```env
GOOGLE_CLIENT_ID=YOUR_GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET=YOUR_GOOGLE_CLIENT_SECRET
```

Restart the Express server after changing
the environment configuration.

Bloom requests basic Google identity information
through the following scopes:

- `openid`
- `email`
- `profile`

OAuth credentials must never be committed
to version control.

## Deployment

Bloom is deployed using Vercel for the web application
and Express backend, and Neon for cloud PostgreSQL storage.

Both hosted services are configured in the
Singapore region.

### Production Configuration

Initialize the PostgreSQL database using
`db/schema.sql`.

The production deployment requires the following
environment variables:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `APP_ORIGIN` | Canonical application URL |
| `GOOGLE_CLIENT_ID` | Google OAuth client identifier |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `BLOOM_ALLOWED_GOOGLE_EMAILS` | Approved beta account email addresses |

The production application origin is:

```text
https://bloom-study-space.vercel.app
```

The production Google OAuth redirect URI is:

```text
https://bloom-study-space.vercel.app/api/auth/google/callback
```

Production credentials are maintained through
Vercel environment variables rather than
committed configuration files.

Non-production Vercel deployments use guest mode
to keep production authentication and cloud data
separate from preview environments.

### Deployment Validation

The following API endpoints support basic
deployment validation:

| Endpoint | Purpose |
| --- | --- |
| `/api/health` | Application availability |
| `/api/config` | Database and authentication readiness |
| `/api/auth/session` | Current authentication session |
| `/api/workspace` | Authenticated workspace storage |

## Security & Data Persistence

Bloom implements several measures to support
account isolation and reliable workspace storage:

- Server-side Google OAuth authorization code flow.
- PKCE, OAuth state, and nonce validation.
- Server-side identity token verification.
- HTTP-only session cookies and HTTPS in production.
- Hashed session tokens stored in PostgreSQL.
- Account-specific workspace access.
- Revision-based synchronization conflict detection.
- Local persistence when cloud synchronization fails.
- Production account allowlisting during beta testing.

Google access and refresh tokens are not stored
as part of the user's study workspace.

## Design System

Bloom uses a consistent visual language with
reusable interface components, soft colors,
rounded cards, responsive layouts, and
pixel art illustrations.

Its botanical theme is designed to support a calm
and approachable learning experience.

The interface adapts to desktop, tablet, and
mobile screen sizes while preserving Bloom's
visual identity.

Responsive layouts, accessible dialogs, keyboard
navigation, and touch-friendly controls support
a consistent experience across devices.

## Testing

Run the automated test suite:

```bash
npm test
```

The test suite covers:

- Adaptive spaced repetition
- Assessment-aware review prioritization
- Distributed exam preparation and preparation buffers
- Exam topic coverage and progress tracking
- Study strategy behavior
- Study capacity and scheduling conflicts
- Calendar scheduling and rescheduling
- Daily progress and rest day behavior
- Workspace management
- Responsive interface behavior
- Backend APIs and database operations
- Authentication flows using mocked Google responses
- Synchronization conflicts
- Account isolation
- Deployment configuration

### Database Integration Testing

Create a separate PostgreSQL test database
named `bloom_test`.

Configure its connection string in `.env`:

```env
TEST_DATABASE_URL=postgresql://YOUR_USERNAME@localhost:5432/bloom_test
```

Run the PostgreSQL integration test:

```bash
npm run test:db
```

The test validates database connectivity,
workspace persistence, and revision conflict handling.

Use a dedicated test database rather than
the production database.

### End-to-End Validation

Local and hosted application testing includes:

- First-time user onboarding
- Guest workspace persistence
- Google authentication
- Cross-browser cloud synchronization
- Account and workspace isolation
- Assessment-aware study scheduling
- Grade tracking and garden progress
- Semester management
- Responsive layouts
- Production deployment readiness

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

### Backend & Deployment

- [x] Express backend
- [x] PostgreSQL database integration
- [x] Google OAuth implementation
- [x] Local PostgreSQL configuration and validation
- [x] Live Google authentication testing
- [x] Cloud synchronization and account isolation
- [x] Synchronization conflict handling
- [x] Local end-to-end testing
- [x] Production deployment using Vercel and Neon
- [x] Production smoke testing

### Future Improvements

- [ ] Broader beta testing and user feedback
- [ ] Public authentication rollout
- [ ] Further study analytics and personalization

---

<p align="center">
  Learn at your own pace, and grow along the way.
</p>