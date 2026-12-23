# Quantfolio — Portfolio Analytics & Risk Management Platform

Quantfolio is an educational historical portfolio analytics, machine-learning market intelligence, and risk management web application built with **React**, **Vite**, **Recharts**, **Firebase Authentication**, and **Cloud Firestore**. Users can construct hypothetical portfolios from cleaned historical market data or custom tickers, analyze cumulative performance against an S&P 500 ETF (`SPY`) benchmark, inspect risk contributions and asset correlations, run historical stress tests and what-if simulations, calculate rebalancing adjustments, and export reports.

> **Historical Data Disclaimer:** Quantfolio is an educational historical portfolio simulator. It does **not** provide live market prices, execute real trades, connect to brokerage accounts, or offer financial advice. All historical market data ends on **2017-11-10** and past performance does not predict future results.

---

## Features

- **Authentication, Privacy & Account Deletion**: Email/password registration, sign-in, non-enumerating password reset, sign-out, persistent sessions, protected routes, and reauthenticated multi-step account deletion (removing user Firestore portfolios and Auth account) via Firebase Authentication.
- **Cloud Firestore Persistence & Hardened Rules**: User-owned portfolios stored under `users/{userId}/portfolios/{portfolioId}` with owner-only security rules (`firestore.rules`) validating all 20 holding positions (`0..19`), symbol format, numeric bounds, immutable `createdAt`, and catch-all default deny.
- **Portfolio Overview (Dashboard)**: Hypothetical capital, historical return vs. `SPY`, last-day move, annualized volatility, maximum drawdown, asset allocation donut, holdings summary, and custom-stock historical coverage notices.
- **Portfolio Builder**: Dual allocation modes (Investment Amount & Target Allocation %), integer minor-unit precision, deterministic Largest-Remainder **Equal Weight (100%)** distribution, custom stock support, declarative budget validation, and direct Cloud Firestore persistence.
- **Performance Analytics**: Historical cumulative return chart vs. `SPY` (`3M`, `6M`, `1Y`, `2Y`, `2005–17`), daily return dispersion bar chart, and asset-wise return contribution (with `N/A` handling for custom stocks lacking CSV records).
- **Risk Analysis & Risk Contributions**: Annualized volatility, Sharpe ratio (`1.0%` annualized risk-free rate assumption), historical drawdown profile, portfolio concentration (HHI & effective asset count), Marginal Contribution to Risk (MCTR) / Risk Share %, and pairwise daily-return correlation matrix.
- **Portfolio Rebalancing**: Interactive target weight editor, drift calculation, simulated buy/sell dollar adjustments, Largest-Remainder 100% normalization, and current vs. target bar chart.
- **Portfolio Comparison**: Side-by-side return overlay chart, metric spread table, and allocation comparison for any two saved portfolios.
- **Intelligence Lab (ML, Stress Testing, What-If & Data Quality)**:
  - **ML Regimes & Anomalies**: Pure-JavaScript inference using pre-trained **Isolation Forest** (anomaly detection) and **K-Means** (market regime clustering) artifacts loaded on demand from `public/ml_artifacts/` (`2005-05-23`–`2014-12-31` train split, `2015-01-02`–`2017-11-10` test split).
  - **Historical Stress Testing**: Preset crisis windows and custom date ranges reporting cumulative return, `SPY` benchmark, max drawdown, recovery trading days, and asset-level contributions.
  - **What-If Scenario Simulator**: Read-only hypothetical investment and weight adjustments comparing return, volatility, drawdown, and risk shares against saved portfolios.
  - **Data Quality Monitor & Exports**: Completeness, alignment, and duplicate checks across all 23 CSVs plus CSV and Print-to-PDF portfolio reports.
- **Scientific & Financial Calculator**: Floating draggable desktop panel (bottom drawer on mobile) with full keyboard/mouse/touch support, safe custom expression parsing (no `eval`), scientific/statistical operations, memory, history, and portfolio-aware financial tools.
- **Responsive Crystal Ice UI & Network Resilience**: Mobile slide-out drawer, touch-friendly holding cards, dark/light themes, demand-based CSV/ML loading, exponential-backoff request timeouts/retries, and live offline/restored connectivity banner.

---

## Technology Stack

- **Frontend**: React 19, Vite 6, JavaScript (ES Modules), CSS Custom Properties
- **Routing & Charts**: React Router 7, Recharts 2, Lucide React
- **Auth & Persistence**: Firebase Authentication, Cloud Firestore (`firebase` SDK)
- **Historical Data & ML Artifacts**: Cleaned CSV files in `public/data/` and pre-trained JSON model artifacts in `public/ml_artifacts/` (trained offline via `ml/quantfolio_ml_training.ipynb`)

---

## Usage, Development & Deployment

### 1. End-User Website Usage
Visitors access the hosted web application directly in any desktop or mobile browser. No Node.js, npm, Git, or Firebase CLI installation is required on user devices.

### 2. Developer Installation & Local Execution
1. **Install dependencies locally:**
   ```bash
   npm install
   ```
2. **Configure Firebase environment variables:**
   Copy `.env.example` to `.env.local` (or `.env`) and fill in your Firebase Web App values (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`).
3. **Configure Firebase Console:**
   - Enable **Email/Password** sign-in under **Authentication → Sign-in method**.
   - Create a **Cloud Firestore** database, test `firestore.rules` in Rules Playground, and click **Publish**.
4. **Start locally (or use `setup.bat` and `run.bat` on Windows — see [WINDOWS_SETUP.md](WINDOWS_SETUP.md)):**
   ```bash
   npm run dev
   ```

### 3. GitHub Source-Code Contribution
Use standard Git workflows (`git status`, `git add`, `git commit`, `git push`) to manage source code changes. Never commit `.env`, `.env.local`, `node_modules/`, `dist/`, or raw upload folders (`quantfolio_ml_upload/`).

### 4. Firebase Hosting Deployment
GitHub pushes do not deploy the live website. Build the static bundle (`npm run build` → `dist/`) and deploy separately with Firebase Hosting (`firebase deploy --only hosting` via Google Cloud Shell or Firebase CLI, using `firebase.json`). See [WINDOWS_SETUP.md](WINDOWS_SETUP.md) for Windows-specific setup and deployment notes.

---

## Historical Dataset & ML Provenance

- **Location**: `public/data/` — 23 cleaned US equity and ETF CSV files (`AAPL`, `MSFT`, `GOOGL`, `NVDA`, `INTC`, `AMZN`, `WMT`, `PG`, `KO`, `JPM`, `BAC`, `GS`, `JNJ`, `PFE`, `UNH`, `CAT`, `BA`, `XOM`, `CVX`, `SPY`, `QQQ`, `IWM`, `XLK`) plus `metadata.json`.
- **Date Range**: `2005-02-25` to `2017-11-10` (`3,201` aligned trading days vs. `SPY`).
- **Schema**: `Date,Open,High,Low,Close,Volume` (chronologically sorted, deduplicated, validated).
- **Source Provenance**: Extracted and cleaned from the Stooq-derived Kaggle *Huge Stock Market Dataset* (CC0 / public domain historical market archive).
- **ML Artifacts**: `public/ml_artifacts/` (`isolation_forest.json`, `kmeans_model.json`, `feature_scaler.json`, `feature_metadata.json`, `evaluation_metrics.json`, `reference_predictions.json`, `training_metadata.json`), exported from scikit-learn `1.6.1`.
- **Storage Boundary**: Bulk historical CSV files and ML artifacts are served statically from `public/` and are **not** stored in Cloud Firestore.

---

## Calculation Methodology

- **Monetary Precision**: Portfolio Builder allocations, Equal Weight distribution, and budget validation operate in integer minor units (`cents`/`paise`) with deterministic Largest-Remainder distribution so holdings sum exactly to the entered portfolio budget.
- **Date Alignment**: Historical portfolio assets (alongside `SPY`) are aligned to their intersecting valid trading dates (`alignAssetDates`). Custom tickers without local CSV files remain in saved allocations and are clearly disclosed as excluded from historical return/risk series.
- **Annualized Volatility & Sharpe Ratio**: Sample standard deviation of daily portfolio returns multiplied by $\sqrt{252}$; Sharpe Ratio uses $R_f = 1.0\%$ annualized.
- **Maximum Drawdown & Risk Contributions**: Peak-to-trough decline over the selected window; MCTR and Risk Share % computed from the sample covariance matrix of aligned daily returns.

---

## Known Limitations

- Historical market data is fixed to `2005-02-25` through `2017-11-10` and covers 23 built-in instruments (custom tickers do not have historical CSV price series).
- Portfolio performance assumes constant daily weights over the selected lookback window rather than share-count buy-and-hold drift.
- Rebalancing adjustments are simulated only and do not model brokerage commissions, taxes, or fractional-share constraints.
- ML anomaly detection and K-Means regimes represent historical statistical analysis only and do not predict future market movements.
