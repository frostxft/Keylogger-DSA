# Browser-Based Keylogger Simulator

A safe, browser-only keystroke analysis simulator built with React, Tailwind CSS, and Recharts. This project is designed for cybersecurity awareness, classroom demos, and data structure visualization.

## Overview

This app demonstrates how keystroke data can be analyzed while staying within strict safety boundaries. It captures keyboard events only inside one visible textarea after user consent. The simulator never monitors the whole page, never runs in the background, never stores data persistently, and never sends data anywhere.

## Safety Notice

This is not a real keylogger.

The simulator is intentionally limited:

- Captures input only inside the visible textarea
- Requires explicit user consent before the dashboard renders
- Uses only React `onKeyDown` and `onKeyUp` events on the textarea
- Keeps all data in temporary React state
- Clears all session data on reset or new session
- Does not use `localStorage`, `sessionStorage`, cookies, IndexedDB, or persistent storage
- Does not use network requests, APIs, WebSockets, workers, or background monitoring
- Does not attach listeners to `document`, `window`, `body`, or hidden elements

## Features

- Consent screen before any capture begins
- Live session timer
- Prominent textarea-only capture zone
- Live key event log with timestamps and delta timing
- Live WPM calculation
- Total keystroke count
- Backspace and special key tracking
- QWERTY key frequency heatmap
- Top 10 key frequency bar chart
- Typing rhythm line chart using 5-second buckets
- Top typed words using a Trie
- Digraph analysis for consecutive key pairs
- Backspace correction stack tracker
- DSA visualizers for queue, stack, sliding window, hash maps, sorting, and Trie
- Cybersecurity awareness panel comparing safe simulation vs real keyloggers
- End-session summary modal
- Copy session summary as text

## Data Structures Demonstrated

| Concept | Implementation |
| --- | --- |
| Array | Event log objects |
| Queue | Rolling max-8 timestamp queue |
| Stack | Backspace cursor position tracker |
| Hash Map | Key frequency and digraph frequency maps |
| Trie | Word frequency storage and top word extraction |
| Sliding Window | Typing rhythm grouped into 5-second buckets |
| Sorting / Top-K | Top keys, words, and digraphs |

## Tech Stack

- React
- Vite
- Tailwind CSS
- Recharts
- Plain JavaScript

## Getting Started

### Prerequisites

Install Node.js before running the project.

### Installation

```bash
npm install
```

### Run Locally

```bash
npm run dev
```

Open the local URL shown in the terminal, usually:

```text
http://127.0.0.1:5173/
```

### Build for Production

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

## Project Structure

```text
Keylogger/
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── src/
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
└── README.md
```

## Ethical Use

This project is for education and awareness only. It should be used to explain why unauthorized keyloggers are dangerous and how users can protect themselves. Do not modify this project to capture hidden input, monitor other elements, persist keystrokes, or transmit data.

## Cybersecurity Lessons

Real keyloggers are dangerous because they may capture:

- Passwords
- PINs
- Private messages
- Search history
- Credit card numbers
- Personal and financial information

Good defensive habits include:

- Enable two-factor authentication
- Avoid sensitive input on public computers
- Use a password manager
- Keep antivirus and operating systems updated
- Be cautious with unknown downloads and browser extensions

## License

This project is intended for educational use. Add your preferred license before publishing publicly.
