<h1 align="center">bloom.</h1>

<p align="center">
  Your personal study space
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

## Features

### Course & Topic Management

- Create, edit, and delete courses.
- Personalize courses with color labels.
- Organize learning materials into course-specific topics.
- Customize study strategies for individual courses.
- Save workspace data across browser sessions.

### Adaptive Spaced Repetition

- Record the first learning date for each topic.
- Generate adaptive review intervals based on self-rated learning performance.
- Track upcoming, due, and overdue topics.
- Maintain review history and prevent duplicate daily reviews.

### Assessment-Aware Scheduling

- Create and manage quizzes, midterms, and final exams.
- Customize topic mapping for individual assessments.
- Automatically generate exam preparation for H-2 and H-1.
- Prioritize reviews based on upcoming assessment dates.
- Maintain ideal spaced repetition dates independently from exam preparation.
- Detect scheduling conflicts based on daily course capacity.
- Track assignment and pre-class quiz deadlines.

### Interactive Calendar

- View weekly study sessions, assessments, and deadlines.
- Reschedule study sessions through drag-and-drop or date controls.
- Preserve ideal spaced repetition dates during manual rescheduling.
- Add and complete independent extra study sessions.
- Adjust daily course capacity and resolve scheduling conflicts.
- Customize daily study block limits with optional time budgets.
- Estimate study duration for individual review sessions.
- Automatically defer reviews when available study capacity
  is reached.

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
and storage layers, enabling independent algorithm testing.

## Testing

Bloom uses the built-in Node.js test runner to validate
its scheduling algorithms and workspace data management.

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
  - [x] Assessment priority scoring
  - [x] Flexible study capacity management
- [ ] Core workspace UI/UX refinement
- [ ] Study dashboard
- [ ] Grade tracker
- [ ] Botanical garden and gamification
- [ ] Onboarding and semester management
- [ ] Backend and database
- [ ] Google authentication and cloud sync
- [ ] Testing and deployment