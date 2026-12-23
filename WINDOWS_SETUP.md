# Quantfolio — Windows Setup, Development & Deployment Guide

This guide explains how to set up Quantfolio locally on Windows 10/11, publish source code to GitHub, and deploy the production build to Firebase Hosting.

---

## 1. Required Software

- **Node.js (LTS)** and **npm**: https://nodejs.org/
- **Git for Windows**: https://git-scm.com/download/win
- **VS Code** (recommended): https://code.visualstudio.com/
- An active **Firebase project** with **Email/Password Authentication** and **Cloud Firestore** enabled.

---

## 2. Included Windows Helper Scripts

| Script | Purpose | When to Use |
|---|---|---|
| `setup.bat` | Verifies Node.js/npm, installs `node_modules/` if needed, checks `.env.local` existence, and runs `npm run build`. | First-time setup on a machine, or after pulling updated dependencies. |
| `run.bat` | Verifies dependencies and launches the Vite development server (`npm run dev`). | Every time you want to run or develop Quantfolio locally. |

---

## 3. Initial Setup (`setup.bat`)

1. Open the `quantfolio` folder in File Explorer or VS Code.
2. Run **`setup.bat`** (double-click or run from Command Prompt in the project root).
3. `setup.bat` performs the following checks:
   - Detects your installed **Node.js** and **npm** versions.
   - Installs project-local dependencies into `node_modules/` via `npm install` (skipped if existing dependencies are valid).
   - Checks whether `.env.local` (or `.env`) exists without reading or printing its contents.
   - Runs `npm run build` to verify the Vite production bundle compiles cleanly into `dist/`.

### Manual Firebase Environment Configuration

`setup.bat` never creates fake credentials or exposes environment values. If `.env.local` is missing:

1. Copy `.env.example` to `.env.local` in the project root.
2. Open `.env.local` and fill in your Firebase Web App values:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`

---

## 4. Local Development (`run.bat`)

- **Start:** Run **`run.bat`** from the project root and open the local URL printed in the terminal (typically `http://localhost:5173`).
- **Stop:** Click inside the terminal window, press **`Ctrl + C`**, and confirm `Y` if prompted.

### Common Local Errors & Solutions

- **`Node.js is not installed or not on PATH`**: Install Node.js LTS and reopen your terminal or VS Code.
- **`Project dependencies are not installed`**: Run `setup.bat` before `run.bat`.
- **`Port 5173 is already in use`**: Another Vite server is already running; open `http://localhost:5173` or close the other terminal window first.

---

## 5. GitHub Operations (Source-Code Version Control)

Pushing source code to **GitHub** is separate from deploying the live website to **Firebase Hosting**. Use standard Git commands in the project root:

```bash
git status
git add <file-or-folder>
git commit -m "Describe your change"
git push origin main
```

Always check `git status` before staging so `.env.local`, `node_modules/`, `dist/`, and `quantfolio_ml_upload/` are never committed.

---

## 6. Firebase Hosting Deployment

- Running `npm run build` compiles the static production bundle into `dist/` (which includes the React app, `public/data/*.csv`, and `public/ml_artifacts/*.json`).
- **Firebase CLI** is a deployment tool only — it is **not** required at runtime.
- End users visiting the deployed website do **not** need Node.js, npm, Git, or Firebase CLI.
- To deploy without installing Firebase CLI on Windows, you can use **Google Cloud Shell** in your browser:
  1. Clone the repository and run `npm install` and `npm run build` in Cloud Shell (with your `.env.local` configured for the build).
  2. Associate your Firebase project (`firebase login` and `firebase use --add`, or configure `.firebaserc`).
  3. Deploy Hosting with `firebase deploy --only hosting`.

---

## 7. ML Artifacts & Historical Data

- **Exported ML Artifacts (`public/ml_artifacts/`):** Pre-trained JSON model files (`isolation_forest.json`, `kmeans_model.json`, `feature_scaler.json`, `feature_metadata.json`, `evaluation_metrics.json`, `reference_predictions.json`, `training_metadata.json`) are served statically and included in `dist/` during production builds.
- **Browser-Side Inference:** Quantfolio performs lightweight Isolation Forest and K-Means inference directly in browser JavaScript using the exported artifacts — no Python backend is required at runtime.
- **Offline Training Materials (`ml/`):** Notebooks and inventory documentation used for offline model training in Google Colab are stored in `ml/` and are not bundled into `dist/`.

---

## 8. Firebase Security Model

- **Authentication vs. Authorization:** Firebase Authentication verifies user identity, while **`firestore.rules`** enforces server-side database authorization on Cloud Firestore (`users/{userId}/portfolios/{portfolioId}`).
- **Rules Publication:** Editing `firestore.rules` locally does not update production; review, test in Rules Playground, and publish `firestore.rules` in **Firebase Console → Firestore Database → Rules**.
- **Client-Side Checks Are Not Security:** Client-side validation in React/JavaScript improves user experience only and never replaces server-side `firestore.rules`.
