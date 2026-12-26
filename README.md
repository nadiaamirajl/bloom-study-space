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

## Features
### Adaptive Spaced Repetition

- Record the first learning date for each topic.
- Generate review intervals based on self-rated learning performance.
- Adjust ideal review dates dynamically.
- Track upcoming, due, and overdue topics.
- Maintain review history and prevent duplicate daily reviews.

### Course & Topic Management

- Create, edit, and delete courses.
- Personalize courses with color labels.
- Organize learning materials into course-specific topics.
- Save workspace data locally across browser sessions.

## Tech Stack

- HTML
- CSS
- JavaScript
- Node.js

## Getting Started

Run the project locally using `npm start` and open
http://localhost:5173 in your browser.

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

## Development Roadmap

- [x] Project initialization
- [x] Design system
- [x] Application layout
- [x] Course and topic management
- [x] Adaptive spaced repetition
- [ ] Assessment-aware scheduling