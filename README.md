# 🎮 PixelForage

**PixelForage** is a Reddit-native image guessing game where players uncover and identify mystery images through progressively revealed pixelated clues. Reveal more of the image, use hints strategically, and see how many points you can score!

## ✨ Features

- 🧩 **Daily Puzzles:** Play a new puzzle every day, selected from a rotating collection of curated puzzles.
- 🎨 **Community-Created Puzzles:** Create and share your own puzzles with configurable difficulty levels, categories, hints, fun facts, and accepted alternate answers.
- 🔍 **Progressive Image Reveals:** Uncover the mystery image piece by piece, with guesses and hints influencing your final score.
- 🔥 **Streaks & Statistics:** Track daily streaks, monitor personal stats, and compete on leaderboards.
- 🛡️ **Moderator Tools:** Give moderators the ability to create daily puzzles and remove community-created puzzles.
- 🖥️ **Multiple Game Views:** Enjoy an inline splash screen alongside expanded views for gameplay, puzzle creation, help, and leaderboards.

## 🛠️ Tech Stack

- **Platform:** Reddit Devvit Web
- **Frontend:** React 19, TypeScript, Tailwind CSS 4
- **Build:** Vite with the Devvit Vite plugin
- **Backend:** Node.js 24+, Hono
- **Storage:** Devvit Redis

## 🚀 Local Development

### 📋 Prerequisites

Before getting started, make sure you have:

- Node.js 24 or later and npm
- A Reddit account set up for Devvit development
- Access to a small test subreddit

### 📦 Installation

Install the project dependencies and sign in to Devvit:

```bash
npm install
npx devvit login
```

### 🧪 Start a Playtest

The test subreddit is configured in `devvit.json` as `pixel_forage_test`.

To use a different subreddit, update the `dev.subreddit` field in `devvit.json`.

Start your playtest with:

```bash
npm run dev
```

This runs `devvit playtest`, installs the app in the configured test subreddit, and automatically updates the playtest whenever you save code changes.

**Keep the terminal running while testing.**

### ✅ Useful Commands

Run these commands to build, validate, and test the project:

```bash
npm run build
npm run test:types
npm run lint
npm run test:unit
```

## 📄 License

This project is licensed under the **BSD 3-Clause License**. See [LICENSE](./LICENSE) for details.