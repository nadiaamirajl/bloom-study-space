<h1 align="center">bloom.</h1>

<p align="center">
  Your personal study space.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-In%20Development-D7E5CD" alt="Status">
  <img src="https://img.shields.io/badge/Version-0.1.0-F4C6D5" alt="Version">
</p>

## About

Bloom is a personalized study space designed to help
students build sustainable study habits through adaptive
spaced repetition, assessment-aware scheduling, and
gamification.

It aims to make managing coursework, preparing for
assessments, and tracking learning progress more
manageable without overwhelming students.

Bloom is currently under active development.

## Features

### Course & Topic Management

- Create, edit, and delete courses and learning topics.
- Personalize courses with color labels.
- Customize study strategies for individual courses.
- Save workspace data locally across browser sessions.

### Adaptive Spaced Repetition

- Record the first learning date for each topic.
- Generate adaptive review intervals based on
  self-rated learning performance.
- Track upcoming, due, and overdue topics.
- Maintain review history and prevent duplicate daily
  reviews.

### Personalized Study Strategies

- Spaced repetition: Review regularly and pause topics
  after their midterm or final when no upcoming
  assessment requires them.
- Long-term learning: Continue regular reviews even
  after assessments.
- Exam-focused: Focus on assessment preparation
  without recurring regular reviews.

All three strategies support automatic exam preparation.

### Assessment-Aware Scheduling

- Create and manage quizzes, midterms, and final exams.
- Customize topic mapping for individual assessments.
- Prioritize reviews based on assessment urgency,
  review dates, and learning performance.
- Automatically reserve H-2 practice and H-1 review
  sessions.
- Track assignment and pre-class quiz deadlines.
- Preserve ideal spaced repetition dates independently
  from exam preparation.

### Distributed Exam Preparation

- Automatically distribute midterm and final exam
  preparation across available study blocks.
- Start preparation 14 days before major exams by default.
- Customize preparation periods and the number of
  topics per session.
- Track exam topic coverage through completed preparation
  sessions and recent review performance.
- Recalculate preparation plans as students complete
  their study sessions.
- Identify insufficient study capacity before an exam.

### Interactive Calendar

- View weekly study sessions, assessments, and deadlines.
- Reschedule study sessions through drag-and-drop or
  date controls.
- Preserve ideal spaced repetition dates during manual
  rescheduling.
- Add and complete independent extra study sessions.

### Flexible Study Capacity

- Customize daily study block limits.
- Enable optional daily time budgets.
- Estimate study duration for individual review sessions.
- Detect scheduling conflicts.
- Automatically defer regular reviews when available
  study capacity is reached.

## Tech Stack

- HTML
- CSS
- JavaScript (ES Modules)
- Node.js (Development Server)
- Browser LocalStorage

## Getting Started

### Prerequisites

- Node.js
- A modern web browser

### Run Locally

From the project root directory, run:

```bash
npm start
```

Open [http://localhost:5173](http://localhost:5173)
in your browser.

## Design System

Bloom uses a reusable component system with centralized
design tokens for colors, typography, spacing, buttons,
forms, and progress indicators.

The component preview is available at
[localhost:5173/design-system.html](http://localhost:5173/design-system.html)
when running locally.

## Application Architecture

Bloom uses a modular frontend architecture with reusable
components and a responsive application shell.

The current implementation includes:

- Desktop sidebar navigation
- Mobile bottom navigation
- Hash-based page routing
- Reusable SVG icons
- Responsive workspace layout

Workspace data is currently managed using JavaScript
objects and persisted through browser LocalStorage.

The scheduling engine is separated from the presentation
and storage layers, enabling independent algorithm testing
and future backend integration.

## Testing

Bloom uses the built-in Node.js test runner to validate:

- Adaptive spaced repetition
- Assessment-aware review prioritization
- Study capacity and conflict detection
- Distributed exam preparation
- Calendar scheduling and rescheduling
- Workspace data management
- Study strategy and interface interactions

Run the automated tests using:

```bash
node --test tests/*.test.mjs
```

## Development Roadmap

- [x] Project initialization
- [x] Design system
- [x] Application layout
- [x] Course and topic management
- [x] Adaptive spaced repetition
- [x] Assessment-aware scheduling
- [x] Interactive calendar
- [x] Scheduling engine refinement
  - [x] Assessment-aware review prioritization
  - [x] Flexible study capacity management
  - [x] Distributed exam preparation
- [ ] Dashboard and study experience
- [ ] Grade tracker
- [ ] Botanical garden and gamification
- [ ] Onboarding and semester management
- [ ] Core workspace UI/UX refinement
- [ ] Express backend
- [ ] PostgreSQL database integration
- [ ] Google authentication and cloud sync
- [ ] Final testing and deployment