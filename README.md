<h1 align="center">bloom.</h1>

<p align="center">
  Your personal study space.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-In%20Development-D7E5CD" alt="Status">
</p>

## About

Bloom is a personalized study space designed to help
students build sustainable study habits through adaptive
spaced repetition, assessment-aware scheduling, and
gamification.

It aims to make managing coursework, preparing for
assessments, and tracking learning progress more
manageable without overwhelming students.

## Features

### Personalized Study Dashboard

- View daily study priorities and upcoming assessments.
- Track completed study blocks and learning progress.
- Preview upcoming study sessions and deadlines for
  the next seven days.
- Visualize recommended review intervals through an
  interactive review timeline.
- Manage study activities from a centralized workspace.

### Course & Topic Management

- Create, edit, and delete courses and learning topics.
- Personalize courses with color labels.
- Customize study strategies for individual courses.
- Organize learning materials and assessment goals.
- Import and review supported syllabus files before
  adding them to a semester.

### Adaptive Spaced Repetition

- Record the first learning date for each topic.
- Generate adaptive review intervals based on
  self-rated learning performance.
- Track upcoming, due, and overdue topics.
- Maintain learning and review history.
- Preserve recommended review dates independently
  from scheduled study dates.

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
  when regular reviews are enabled.
- Track topic coverage through completed preparation
  sessions and recent Good/Easy reviews.
- Dynamically recalculate preparation plans based on
  learning progress and available study capacity.
- Detect insufficient preparation capacity before an exam.
- Preserve recommended spaced repetition intervals and
  fixed H-2/H-1 preparation dates.

Exam topic coverage represents recorded preparation
progress, not predicted exam performance or guaranteed
mastery.

### Interactive Calendar

- View study sessions, assessments, and deadlines.
- Navigate monthly and mobile-friendly weekly views.
- Reschedule study sessions through drag-and-drop
  or date controls.
- Undo manual scheduling changes.
- Preserve recommended review dates during rescheduling.
- Add independent extra study sessions.

### Grade Tracker

- Record assessment scores and weights.
- Monitor academic performance through weighted scores.
- Calculate required scores to achieve target final scores.
- Explore projected final scores using simulated scores
  without affecting actual grades or GPA.
- Estimate the maximum possible final score based
  on the maximum allowed score for pending assessments.
- Track semester GPA using confirmed final letter grades,
  course credits (SKS), and a customizable grade point scale.

### Flexible Study Capacity

- Customize daily study block limits and optional time budgets.
- Adjust study capacity for individual dates.
- Automatically replan reviews around available study capacity.
- Track daily progress based on scheduled study blocks rather
  than maximum daily capacity.
- Recognize rest days without penalizing learning progress.
- Display contextual guidance for new learners,
  scheduled study days, and rest days.
- Preserve completed study history when capacity changes.

### Botanical Garden

- Grow a personal garden through completed study sessions.
- Represent courses through different flowers.
- Visualize learning progress and study history.
- Encourage sustainable learning habits without penalizing
  missed days or rest days.

### Workspace Management

- Guided onboarding with three required setup steps
  and optional assessment creation.
- Sample semester for exploring Bloom.
- Personal semester management and archives.
- Independent learning progress for each semester.
- Browser-based guest workspace.

### Google Authentication & Cloud Synchronization

- Sign in securely using a Google account.
- Automatically synchronize workspace changes
  with PostgreSQL.
- Restore study progress across browser sessions
  and devices.
- Maintain separate guest and authenticated workspaces.
- Allow users to transfer their personal guest workspace
  to a Google account through explicit confirmation.
- Preserve local changes when cloud synchronization fails.
- Detect conflicting workspace revisions to prevent
  accidental data overwrites.
- Protect account workspaces when switching accounts
  across browser tabs.
- Export workspace data as a JSON backup.

Guest workspace transfers replace the selected account
workspace rather than automatically merging its contents.
Conflicting workspace changes are preserved locally
until the user resolves the conflict.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML, CSS, Vanilla JavaScript |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Authentication | Google OAuth 2.0 |
| Local persistence | Browser LocalStorage |
| Graphics | Canvas 2D, pixel art assets |
| Testing | Node.js Test Runner, PGlite |

Google authentication and PostgreSQL-based cloud
synchronization have been configured and validated
in the local development environment.

Production deployment and production testing
are currently pending.

## Getting Started

### Prerequisites

- Node.js 18 or later
- npm
- A modern web browser

PostgreSQL and Google OAuth credentials are required
for authenticated cloud synchronization but are not
required for standalone guest mode.

### Installation

From the project root directory, install the
project dependencies:

```bash
npm ci
```

### Run in Guest Mode

Start the standalone guest application:

```bash
npm run guest
```

Open [http://localhost:5173](http://localhost:5173)
in your browser.

Guest mode does not require PostgreSQL or Google
authentication credentials. Workspace data is
stored locally in the browser.

### Run with PostgreSQL

Ensure PostgreSQL is installed and running.

Create a local PostgreSQL database named `bloom`.

For the initial setup, copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

If a `.env` file already exists, keep the existing
configuration and update only the required variables.

Configure `DATABASE_URL` in `.env` using your local
PostgreSQL connection string.

Initialize the database:

```bash
npm run db:init
```

Start the Express server:

```bash
npm start
```

Open [http://localhost:5173](http://localhost:5173)
in your browser.

### Google Authentication

Create a Web application OAuth client using Google
Auth Platform.

Configure the following authorized redirect URI:

```text
http://localhost:5173/api/auth/google/callback
```

Set the OAuth credentials in `.env`:

```env
GOOGLE_CLIENT_ID=YOUR_GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET=YOUR_GOOGLE_CLIENT_SECRET
```

Restart the Express server:

```bash
npm start
```

Users can now sign in using Google when the database
and authentication configuration are available.

OAuth credentials, database passwords, and other
secrets must never be committed to version control.

Use `.env.example` only as a configuration template.

### Running on an Alternative Port

The standalone guest application can run on a separate
port for local testing:

```bash
PORT=5174 npm run guest
```

Open [http://localhost:5174](http://localhost:5174)
in your browser.

This allows guest mode to be tested independently
while the Express application runs on port 5173.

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
│   └── index.html
├── server/
├── db/
├── scripts/
├── tests/
├── .env.example
├── package.json
└── README.md
```

### Frontend

The frontend uses Vanilla JavaScript, reusable UI
components, and responsive layouts to deliver a
consistent study experience across devices.

### Scheduling Engine

The scheduling engine coordinates adaptive spaced
repetition, assessment preparation, review
prioritization, and individual study capacity while
preserving learning history.

### Local Persistence

Guest workspace data is persisted through browser
LocalStorage.

Authenticated workspaces also maintain a local copy
so that pending changes can be preserved when the
cloud connection is unavailable.

### Backend & Database

The Express backend manages authentication,
authenticated workspace access, persistence,
and synchronization with PostgreSQL.

Workspace revisions are used to detect conflicting
updates and prevent accidental overwrites.

Account ownership is determined through authenticated
server sessions, keeping individual user workspaces
separate.

## Design System

Bloom uses a consistent visual language with reusable
interface components, soft colors, rounded cards,
responsive layouts, and pixel art illustrations.

The interface is designed to support a calm and
approachable learning experience.

The interface adapts to desktop, tablet, and mobile
screen sizes while preserving Bloom's visual identity.

Responsive layouts, accessible dialogs, keyboard
navigation, and touch-friendly controls support a
consistent experience across devices.

Contextual guidance and simplified interface terminology
help students understand their study priorities without
unnecessary visual or informational clutter.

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
- First-learning and empty-state behavior
- Required and optional onboarding steps
- Grade calculations and simulated scores
- Responsive interface behavior
- Workspace and semester management
- Garden progress and learning history
- Backend APIs and database operations
- Authentication flows using mocked Google responses
- Account isolation
- Stale-tab account protection
- Synchronization conflicts
- Guest mode behavior

### Database Testing

Create a separate PostgreSQL test database named
`bloom_test` and configure `TEST_DATABASE_URL` in `.env`.

Run the PostgreSQL integration test:

```bash
npm run test:db
```

The test validates database connectivity, workspace
persistence, and revision conflict handling.

A separate test database is used to avoid modifying
personal workspace data.

### End-to-End Testing

Manual end-to-end testing validates the complete
student experience, from initial workspace setup
to managing study sessions and tracking progress.

The testing scope includes:

- First-time user onboarding
- Course and topic management
- Learning and review workflows
- Assessment preparation
- Calendar and deadline management
- Grade calculations and simulations
- Syllabus imports
- Garden progress
- Semester switching and archives
- Guest workspace persistence
- Google authentication and cloud synchronization
- Desktop and mobile usability

Local end-to-end testing is currently in progress.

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

- [x] Scheduling engine refinement (initial implementation)
- [x] Study dashboard (initial implementation)
- [x] Grade tracker (initial implementation)
- [x] Botanical garden and gamification (initial implementation)
- [x] Onboarding and semester management (initial implementation)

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

- [x] Express backend foundation
- [x] PostgreSQL schema and data access foundation
- [x] Google OAuth implementation
- [x] Local PostgreSQL configuration and validation
- [x] Live Google authentication testing
- [x] Cloud synchronization and account isolation
- [x] Synchronization conflict handling
- [ ] Local end-to-end testing
- [ ] Production deployment
- [ ] Production smoke testing