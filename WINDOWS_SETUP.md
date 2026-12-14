# Quantfolio — Windows Setup, Launch & Deployment Guide

This guide explains how to set up, run, and deploy Quantfolio on Windows 10/11 using the included batch scripts.

---

## 1. Required Software

- **Node.js (LTS)** and **npm**: https://nodejs.org/
- **Git for Windows**: https://git-scm.com/download/win
- **VS Code** (recommended): https://code.visualstudio.com/
- An active **Firebase project** with **Email/Password Authentication** and **Cloud Firestore** enabled.

---

## 2. Difference Between the Three Scripts

| Script | Purpose | When to Use |
|---|---|---|
| `setup.bat` | Checks Node/npm, installs `node_modules/` if needed, checks `.env.local` existence, and runs `npm run build`. | First-time setup on a computer, or after pulling new dependencies. |
| `run.bat` | Verifies dependencies and launches the Vite development server (`npm run dev`). | Every time you want to use or develop Quantfolio locally. |
| `deploy.bat` | Runs Git & security checks, stages/commits your changes with confirmation, and safely pushes to GitHub. | When you are ready to save and push code changes to GitHub. |

---

## 3. First-Time Setup (`setup.bat`)

1. Open the `quantfolio` folder in File Explorer or VS Code.
2. Double-click **`setup.bat`** (or run `setup.bat` in Command Prompt from the project root).
3. The script will:
   - Verify Node.js and npm versions.
   - Install dependencies into `node_modules/` via `npm install` (skipped if already valid).
   - Check whether `.env.local` (or `.env`) exists.
   - Run a production build (`npm run build`) to confirm the app compiles cleanly.

---

## 4. Manual Firebase Configuration

`setup.bat` never creates fake credentials or reads your secrets. If `.env.local` does not exist:

1. Copy `.env.example` to `.env.local` in the project root.
2. Open `.env.local` in VS Code and paste your Firebase Web App values:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
3. In Firebase Console, ensure **Email/Password** sign-in is enabled and publish `firestore.rules` under **Firestore Database → Rules**.

---

## 5. Launching & Stopping Quantfolio (`run.bat`)

- **Start**: Double-click **`run.bat`** (or run `run.bat` from the project root). Open the local URL shown in the terminal (typically `http://localhost:5173`).
- **Stop**: Click inside the terminal window and press **`Ctrl + C`**, then confirm `Y` if prompted.

---

## 6. Committing & Pushing to GitHub (`deploy.bat`)

1. Run **`deploy.bat`** from the project root.
2. Review the current branch, `git status`, and security check results.
3. If there are uncommitted changes, confirm (`Y`) and enter a descriptive commit message.
4. Confirm (`Y`) to push to `git@github.com:Rainox-cmd/quantprofile.git` (never force-pushes; stops if remote history has diverged).

---

## 7. Common Errors & Solutions

- **`Node.js is not installed or not on PATH`**: Install Node.js LTS and restart your terminal/VS Code.
- **`Project dependencies are not installed`**: Run `setup.bat` before `run.bat`.
- **`Port 5173 is already in use`**: A Vite dev server is already running; close that terminal window or use the running server at `http://localhost:5173`.
- **`Could not reach git@github.com:Rainox-cmd/quantprofile.git`**: Check your internet connection and verify your SSH key is added to GitHub (`ssh -T git@github.com`).
- **`Remote branch has commit(s) not in local`**: Pull or merge remote changes (`git pull`) before running `deploy.bat`.
