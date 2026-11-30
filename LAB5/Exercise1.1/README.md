
# Lab 5 - Exercise 1.1

## 60fps Vertical Reels & IntersectionObserver

### Overview

This project is a small vertical video feed built with React 19
and native browser APIs. It focuses on smooth scrolling,
visibility-based playback, responsive layouts, and accessible
media controls.

The application uses local demo videos and does not require a
backend or an external API.

All sample content is intended for demonstration purposes.
It should not be treated as verified evidence.

## Technologies

- React 19
- Vite
- JavaScript
- Native CSS
- IntersectionObserver API
- HTMLMediaElement API
- Vitest
- React Testing Library
- ESLint

## Features

- Full-height vertical video feed using 100dvh.
- Vertical navigation using CSS Scroll Snap.
- Automatic playback when at least 75% of a reel is visible.
- Automatic pausing when a reel becomes inactive.
- Safe handling of interrupted and rejected playback requests.
- Manual play and pause controls.
- Keyboard-accessible native HTML buttons.
- Animated ticker using CSS keyframes and translate3d.
- Ticker pause and resume controls.
- Reduced motion support.
- Responsive desktop and mobile layouts.

## Getting Started

Install dependencies:

    npm install

Start the development server:

    npm run dev

Run automated tests:

    npm run test

Run the linter:

    npm run lint

Create a production build:

    npm run build

Preview the production build:

    npm run preview

## Application Structure

    src/
    ├── components/
    │   ├── ReelFeed.jsx
    │   ├── ReelCard.jsx
    │   └── ReelTicker.jsx
    ├── data/
    │   └── reels.js
    ├── styles/
    │   └── Reels.css
    ├── test/
    │   └── setup.js
    ├── App.jsx
    ├── index.css
    └── main.jsx

ReelFeed renders the list of reels.

ReelCard manages the video element, visibility detection,
playback safety, and manual playback controls.

ReelTicker displays additional information using native
CSS animation.

The local dataset provides video sources, titles, descriptions,
ticker messages, and demo labels.

## Playback Behavior

Each reel is observed using IntersectionObserver with a
visibility threshold of 0.75.

When a reel reaches the threshold, the application requests
video playback. When it leaves the active viewing area, the
video is paused.

A manual pause is respected while the reel remains active.
Leaving and returning to the reel allows autoplay again.

Playback promise rejections are handled to avoid unhandled
errors. Observer instances and media event listeners are
cleaned up when the component unmounts.

## Performance Approach

The project uses CSS Scroll Snap instead of manually
calculating scroll positions in JavaScript.

IntersectionObserver is used instead of continuously polling
element visibility through scroll events.

The ticker is animated using CSS transforms rather than
updating layout-related properties on every frame.

These choices are intended to reduce unnecessary browser work.
Actual rendering performance depends on the device, browser,
video decoding, and system load.

## Accessibility

The application uses semantic HTML and native buttons.

Playback controls expose their state through aria-pressed and
provide accessible names through aria-label.

Duplicate ticker text is hidden from assistive technology.

The ticker animation can be paused manually and is disabled
when reduced motion is preferred.

## Testing

Automated tests cover:

- Dataset validation.
- Component rendering.
- Reel feed structure.
- Visibility-based playback.
- Playback safety.
- Manual playback controls.
- Ticker rendering and interaction.

Manual browser testing is used for visual layout, scrolling,
keyboard interaction, actual media playback, and performance.

See FINAL_VERIFICATION.md for recorded verification results.

## Development Process

The project follows a task-based development workflow.

Each task is implemented and verified before being committed.
Automated tests are written before implementation where
appropriate.

Task progress is tracked in TASK_DECOMPOSITION.md.

Actual AI-related failures and their resolutions are documented
in AI_FAILURE_AUDIT.md.

## Limitations

- The application uses local demonstration videos only.
- Browser autoplay policies may prevent automatic playback.
- Rendering performance varies across devices.
- Automated tests simulate media events and do not replace
  real browser performance testing.
