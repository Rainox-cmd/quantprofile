# Quantfolio — Portfolio Analytics & Risk Management Platform

Quantfolio is an educational historical portfolio analytics and risk management web application built with **React**, **Vite**, **Recharts**, **Firebase Authentication**, and **Cloud Firestore**. Users can construct hypothetical portfolios from cleaned historical market data, analyze cumulative performance against an S&P 500 ETF (`SPY`) benchmark, inspect risk and asset correlations, simulate rebalancing adjustments, and compare saved portfolios.

> **Historical Data Disclaimer:** Quantfolio is an educational historical portfolio simulator. It does **not** provide live market prices, execute real trades, connect to brokerage accounts, or offer financial advice. All market data ends on **2017-11-10** and past performance does not predict future results.

---

## Features

- **Authentication & User Isolation**: Email/password registration, sign-in, sign-out, persistent sessions, and protected routes via Firebase Authentication.
- **Cloud Firestore Persistence**: User-owned portfolios stored under `users/{userId}/portfolios/{portfolioId}` with strict owner-only security rules (`firestore.rules`).
- **Portfolio Overview (Dashboard)**: Hypothetical capital, historical return vs. `SPY`, last-day move, annualized volatility, maximum drawdown, asset allocation donut, and holdings summary.
- **Portfolio Builder**: Add/remove supported historical assets, edit dollar investments or percentage weights, equal-weight helper, and save directly to Cloud Firestore.
- **Performance Analytics**: Historical cumulative return chart vs. `SPY` (`3M`, `6M`, `1Y`, `2Y`), daily return dispersion bar chart, and asset-wise return contribution.
- **Risk Analysis**: Annualized volatility, Sharpe ratio (documented `1.0%` annualized risk-free rate assumption for 2015–2017), historical drawdown profile, portfolio concentration (HHI & effective asset count), and pairwise daily-return correlation matrix.
- **Portfolio Rebalancing**: Interactive target weight editor, drift calculation, simulated buy/sell dollar adjustments, 100% normalization, and current vs. target bar chart.
- **Portfolio Comparison**: Side-by-side return overlay chart, metric spread table, and allocation comparison for any two saved portfolios.
- **Themes & Preferences**: Navy dark theme and cool-slate light theme with zero-flash initial load, compact currency formatting, and session preferences.

---

## Technology Stack

- **Frontend**: React 19, Vite 6, JavaScript (ES Modules), CSS Custom Properties
- **Routing & Charts**: React Router 7, Recharts 2, Lucide React
- **Auth & Persistence**: Firebase Authentication, Cloud Firestore (`firebase` SDK)
- **Historical Data**: Local cleaned CSV files in `public/data/`

---

## Local Setup & Installation

1. **Clone the repository and install dependencies locally:**

```bash
npm install
```

2. **Configure Firebase environment variables:**

Copy `.env.example` to `.env.local` (or `.env`) and fill in your Firebase Web App credentials:

```bash
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

3. **Configure Firebase Console:**
   - Enable **Email/Password** sign-in under **Authentication → Sign-in method**.
   - Create a **Cloud Firestore** database.
   - Open **Firestore Database → Rules**, paste the contents of `firestore.rules`, and click **Publish**.

4. **Start the development server:**

```bash
npm run dev
```

5. **Build for production:**

```bash
npm run build
npm run preview
```

---

## Historical Dataset & Provenance

- **Location**: `public/data/` (`AAPL.csv`, `MSFT.csv`, `GOOGL.csv`, `AMZN.csv`, `NVDA.csv`, `SPY.csv`, and `metadata.json`)
- **Date Range**: `2015-11-10` to `2017-11-10` (`506` aligned trading days per asset)
- **Schema**: `Date,Open,High,Low,Close,Volume` (chronologically sorted, deduplicated, validated)
- **Source Provenance**: Extracted and cleaned from the Stooq-derived Kaggle *Huge Stock Market Dataset* (CC0 / public domain historical market archive). `Close` values reflect split/dividend-adjusted historical closing prices from the source dataset.
- **Storage Boundary**: Bulk historical CSV files are served statically from `public/data/` and are **not** stored in Cloud Firestore.

---

## Calculation Methodology

- **Date Alignment**: Assets in a portfolio (alongside `SPY`) are aligned to their intersecting valid trading dates (`alignAssetDates`) so missing dates never introduce zero-price distortions.
- **Portfolio Returns**: Derived from consecutive valid closing prices and combined using constant daily target weights from the portfolio's hypothetical allocations.
- **Annualized Volatility**: Sample standard deviation of daily portfolio returns multiplied by $\sqrt{252}$.
- **Maximum Drawdown**: Peak-to-trough percentage decline of cumulative portfolio growth over the selected window.
- **Sharpe Ratio**: $(\text{Annualized Return} - R_f) / \text{Annualized Volatility}$, assuming a documented $R_f = 1.0\%$ annualized risk-free rate for the 2015–2017 window.
- **Correlations**: Pairwise Pearson correlation computed over aligned daily returns.

---

## Known Limitations

- Historical market data is fixed to `2015-11-10` through `2017-11-10` and covers 6 instruments (`AAPL`, `MSFT`, `GOOGL`, `AMZN`, `NVDA`, `SPY`).
- Portfolio performance assumes constant daily target weights over the selected lookback window rather than share-count buy-and-hold drift.
- Rebalancing adjustments are simulated only and do not model brokerage commissions, taxes, or fractional-share constraints.
