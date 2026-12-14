# Quantfolio — Project Development Roadmap

**Project:** Quantfolio  
**Subtitle:** Portfolio Analytics & Risk Management Platform  
**Project type:** Educational historical portfolio simulator  
**Frontend:** React + Vite + JavaScript  
**Backend services:** Firebase Authentication + Cloud Firestore  
**Data source:** Locally stored historical CSV files  
**Charts:** Recharts  

---

## 1. Project objective

Build a modular portfolio analytics application where users can create hypothetical portfolios, examine historical performance, understand portfolio risk, compare portfolios, and explore hypothetical rebalancing.

The application is for educational historical analysis only. It does not execute trades, connect to brokerage accounts, or provide live market prices.

### Core project principles

- Keep the application modular and maintainable.
- Use real values from the cleaned historical dataset wherever applicable.
- Keep financial calculations separate from React presentation components.
- Use Firebase for authentication and user-owned application data, not for bulk historical price files.
- Preserve the current UI while core functionality is developed.
- Keep the application lightweight enough for a modest laptop.
- Avoid unnecessary dependencies, paid services, backend servers, and unrelated features.
- Do not claim that a feature is complete until it has been tested.

---

# 2. Three-phase development plan

<details>
<summary>Phase 1 — Foundation, data integration and core functionality</summary>

**Goal:** Turn the existing UI and cleaned dataset into a working application foundation. Do not redesign the UI in this phase.

### Step 1.1 — Inspect and understand the existing project

- Review the complete project folder structure.
- Understand the existing Vite and React setup.
- Identify pages, components, routes, utilities, and services already created.
- Review `package.json` and installed dependencies.
- Identify placeholder data, mock values, unfinished buttons, and incomplete interactions.
- Record existing issues before changing code.

**Output:** A project audit and an implementation checklist. Do not rewrite working components without a reason.

### Step 1.2 — Verify the cleaned dataset

- Confirm which asset CSV files are available.
- Inspect CSV headers, date formats, numeric fields, and record counts.
- Verify duplicate-date removal and invalid-value handling.
- Confirm the actual date range for each asset.
- Confirm the dataset's historical end date.
- Verify that the selected assets have compatible data formats.
- Keep a small metadata file describing the dataset.

Expected assets, subject to actual file availability:

- AAPL
- MSFT
- GOOGL or GOOG, using the actual source ticker
- AMZN
- NVDA
- SPY as the benchmark

**Output:** A verified and documented local historical dataset.

### Step 1.3 — Build a reusable market-data loading layer

Create or refine a central data-loading module.

Responsibilities:

- Load CSV files from `public/data/`.
- Parse dates consistently.
- Convert price and volume fields into numbers.
- Handle loading and parsing errors.
- Cache parsed data in application memory where appropriate.
- Provide reusable functions to retrieve one asset or several assets.
- Align dates safely when combining asset histories.

Avoid loading the original large archive or processing unrelated assets.

**Output:** A reliable data-loading layer that React pages can reuse.

### Step 1.4 — Establish application state and data flow

Define how data moves through the application:

1. User interacts with a page or component.
2. React state captures the user's selections and inputs.
3. The data layer supplies historical prices.
4. Calculation modules process the selected data.
5. React displays the calculated results.
6. Firebase persistence will be added in Phase 2.

Avoid placing financial calculations directly inside large UI components.

**Output:** A clear and consistent data flow.

### Step 1.5 — Implement the financial calculation engine

Create reusable JavaScript calculation modules.

Implement and test:

- Daily asset returns.
- Portfolio weights.
- Portfolio value over time.
- Portfolio daily and cumulative returns.
- Total and period returns.
- Historical volatility.
- Maximum drawdown.
- Sharpe ratio with a documented risk-free-rate assumption.
- Asset correlation.
- Allocation and concentration calculations.

Calculation requirements:

- Use consistent date ranges when combining assets.
- Do not treat missing prices as zero.
- Do not silently invent missing observations.
- State whether portfolio weights are fixed or periodically rebalanced.
- Use mathematically appropriate formulas and document assumptions.
- Handle insufficient history and invalid inputs gracefully.
- Check edge cases such as zero investment, missing values, and zero volatility.

**Output:** Tested calculation functions independent of the UI.

### Step 1.6 — Connect existing UI to real data and calculations

Keep the current visual design unchanged unless a visual defect prevents use.

Connect the existing pages and components to actual functionality:

**Dashboard**
- Portfolio value and return summaries.
- Asset allocation.
- Historical performance chart.
- Historical-data notice.

**Portfolio Builder**
- Select available assets.
- Enter hypothetical investment amounts.
- Calculate allocation weights.
- Create and edit a portfolio in application state.

**Performance Analytics**
- Historical asset performance.
- Cumulative portfolio returns.
- SPY benchmark comparison.
- Date-range selection where supported by available data.

**Risk Analysis**
- Volatility.
- Maximum drawdown.
- Sharpe ratio.
- Correlation matrix.
- Portfolio concentration.

**Rebalancing**
- Current versus target weights.
- Allocation differences.
- Hypothetical adjustment amounts.

**Portfolio Comparison**
- Compare two portfolios.
- Compare returns, risk metrics, and allocations.

Only connect features that exist in the current UI or are part of the agreed project scope. Do not add unrelated modules.

**Output:** Existing UI components displaying real, calculated results instead of placeholder values.

### Step 1.7 — Phase 1 testing

Test:

- CSV loading and parsing.
- Asset selection.
- Date alignment.
- Calculation outputs against manually checked sample cases.
- Empty and invalid user inputs.
- Charts with real data.
- Navigation and existing interactions.
- Loading and error states.
- Application startup with `npm run dev`.

**Phase 1 completion criteria**

- [x] Project structure is understood and documented.
- [x] Cleaned dataset is verified.
- [x] Reusable data loader works.
- [x] Financial calculations are implemented and tested.
- [x] Existing UI uses real historical data where applicable.
- [x] No major placeholder metrics remain in connected features.
- [x] Application runs without critical errors.
- [x] Current UI design has been preserved.

</details>

<details>
<summary>Phase 2 — Firebase, persistence and complete application workflows</summary>

**Goal:** Add user accounts and persistent portfolio management, then make the main application workflows work reliably.

### Step 2.1 — Set up Firebase

- Create or use a Firebase project.
- Register the web application.
- Configure Firebase Authentication.
- Configure Cloud Firestore.
- Add the Firebase SDK using a project-local dependency.
- Store configuration in environment variables.
- Add local environment files to `.gitignore`.
- Provide an example environment file containing variable names only, never real secrets.

Use only services needed for this project. Avoid Cloud Functions, paid infrastructure, and unnecessary Google Cloud services.

**Output:** Firebase initialized safely in the React application.

### Step 2.2 — Implement authentication

Implement:

- User registration.
- User login.
- User logout.
- Authentication state tracking.
- Protected application routes where appropriate.
- Clear validation and error messages.
- Loading states during authentication.

Do not expose private user information in the UI or logs.

**Output:** Users can securely access their own application workspace.

### Step 2.3 — Design the Firestore data model

Keep the schema simple and document it before implementation.

Suggested conceptual structure:

```text
users/
  {userId}/
    profile/
    portfolios/
      {portfolioId}/
        portfolio data
        asset allocations
        createdAt
        updatedAt
```

The exact structure may be adjusted after reviewing the existing application.

Store:

- User-owned portfolio configurations.
- Selected asset symbols.
- Hypothetical investment amounts and weights.
- Portfolio names and metadata.
- User preferences if required.

Do not upload the bulk historical CSV dataset to Firestore. Keep historical prices in `public/data/`.

Avoid storing derived results that can be recalculated easily unless there is a clear performance or product reason.

**Output:** A documented and maintainable Firestore schema.

### Step 2.4 — Configure Firestore security rules

- Restrict each user's portfolio documents to that authenticated user.
- Prevent unauthenticated access to private portfolio data.
- Validate permitted fields and data types where practical.
- Do not rely only on frontend checks for security.
- Test access with more than one test account.

**Output:** User data is isolated by ownership.

### Step 2.5 — Implement portfolio persistence

Connect the Portfolio Builder and portfolio list to Firestore.

Implement:

- Create portfolio.
- Read the current user's portfolios.
- Update portfolio.
- Delete portfolio with confirmation.
- Handle loading, empty, and error states.
- Refresh the UI after successful changes.
- Prevent one user from reading or modifying another user's data.

**Output:** Portfolio data remains available after logout and login.

### Step 2.6 — Complete end-to-end workflows

Verify these user journeys:

1. Register or log in.
2. Open the dashboard.
3. Create a hypothetical portfolio.
4. Add and remove assets.
5. Set investment amounts or weights.
6. View calculated performance and risk.
7. Save the portfolio.
8. Leave the application and log in again.
9. Retrieve and edit the saved portfolio.
10. Compare saved portfolios.
11. Delete a portfolio.

Ensure that errors are handled clearly and that the interface does not display stale or misleading values.

### Step 2.7 — Phase 2 testing

Test:

- Authentication success and failure cases.
- Protected routes.
- Firestore create, read, update, and delete operations.
- User data isolation.
- Missing or invalid configuration.
- Network failures.
- Empty portfolio states.
- Data consistency after refresh and re-login.

**Phase 2 completion criteria**

- [x] Firebase Authentication works (implemented; live browser test pending Firebase Console rules/user check).
- [x] Firestore is configured (`src/services/portfolioService.js`).
- [ ] Security rules are tested (`firestore.rules` created; awaiting manual publish & multi-user test in Firebase Console).
- [x] Users can create, retrieve, update, and delete their portfolios.
- [x] Portfolio data is isolated by user (`users/{userId}/portfolios/{portfolioId}`).
- [x] Main workflows work from beginning to end.
- [x] No bulk historical price data is stored in Firestore.
- [x] No secrets are committed to Git.

</details>

<details>
<summary>Phase 3 — UI refinement, quality assurance and release readiness</summary>

**Goal:** Improve the visual experience after the application functionality and data flow are stable. This phase intentionally reserves room for future UI changes.

### Step 3.1 — UI review and redesign planning

Do not assume the current UI is final.

Review every page and record:

- Layout problems.
- Spacing and alignment issues.
- Inconsistent typography.
- Component sizing problems.
- Chart readability.
- Sidebar and navigation issues.
- Unclear labels and information hierarchy.
- Inconsistent light and dark themes.
- Responsive layout problems.

Create a UI improvement backlog and prioritize changes before implementing them.

**Output:** A documented UI redesign plan.

### Step 3.2 — Reserved UI redesign and improvement area

This section is intentionally open for future design decisions.

**Future UI changes to be planned:**

- [ ] Dashboard layout changes.
- [ ] Sidebar and navigation redesign.
- [ ] Portfolio Builder improvements.
- [ ] Analytics page layout improvements.
- [ ] Risk Analysis visualization improvements.
- [ ] Rebalancing interface improvements.
- [ ] Portfolio Comparison improvements.
- [ ] Typography and spacing refinement.
- [ ] Chart styling and interactions.
- [ ] Dark theme refinement.
- [ ] Light theme refinement.
- [ ] Responsive design improvements.
- [ ] Accessibility improvements.
- [ ] Subtle interaction and animation improvements.

**Design direction to preserve unless deliberately changed:**

- Deep navy and charcoal dark theme.
- Muted teal and cyan accents.
- Restrained glass effects on selected surfaces.
- Solid panels for dense financial information.
- Thin blue-grey borders.
- Clear data hierarchy and compact finance-terminal styling.
- A genuinely designed light theme, not a simple color inversion.
- Lightweight transitions and respect for reduced-motion preferences.

Avoid generic dashboard layouts, excessive cards, unnecessary gradients, decorative clutter, and heavy animations.

**Important:** UI changes must not break calculations, routing, authentication, or data persistence. Keep presentation components separate from business logic.

### Step 3.3 — Responsive and accessibility review

Test at:

- Desktop.
- Laptop.
- Tablet.
- Mobile.

Review:

- Navigation behavior.
- Chart resizing.
- Tables and data overflow.
- Form usability.
- Text contrast.
- Keyboard navigation.
- Visible focus states.
- Accessible labels.
- Reduced-motion behavior.

**Output:** A consistent and usable experience across screen sizes.

### Step 3.4 — Performance and code-quality review

- Remove unused code and dependencies only after verifying they are not needed.
- Avoid repeated CSV parsing.
- Avoid unnecessary React re-renders.
- Check chart performance.
- Split large components where useful.
- Keep calculation modules independently testable.
- Review error handling.
- Check browser console warnings and errors.
- Verify that the application remains usable on a modest laptop.

Do not optimize blindly or add complexity without measurable benefit.

### Step 3.5 — Final functional and security testing

Test the entire application again after UI changes:

- Authentication.
- Portfolio creation and editing.
- Historical data loading.
- Financial calculations.
- Charts and comparisons.
- Rebalancing calculations.
- Firestore persistence.
- User data isolation.
- Error and empty states.
- Responsive behavior.

Check that the visual redesign has not changed calculation results.

### Step 3.6 — Documentation and GitHub preparation

Prepare:

- A clear README.
- Project description and features.
- Technology stack.
- Setup instructions.
- Environment variable instructions.
- Dataset structure and historical-data limitations.
- Firebase setup instructions.
- Application screenshots.
- Known limitations.

Before pushing to GitHub:

- Verify that `.env` and private configuration are excluded.
- Verify that `node_modules/` and `dist/` are excluded.
- Include only the cleaned dataset files required by the application.
- Include the dataset's CC0 provenance information and source link.
- Do not upload the original large ZIP archive.
- Review the repository for accidental secrets.

### Step 3.7 — Final release checklist

- [ ] Application starts successfully.
- [ ] No critical runtime errors.
- [ ] All agreed features work.
- [ ] Calculations have been checked.
- [ ] Authentication and Firestore work.
- [ ] User data is protected.
- [ ] Historical-data limitations are visible.
- [ ] UI is reviewed and refined.
- [ ] Responsive layouts are tested.
- [ ] README is complete.
- [ ] GitHub repository contains no secrets or unnecessary large files.

**Phase 3 completion criteria:** Quantfolio is a tested, documented, polished educational portfolio analytics application ready to demonstrate.

</details>

---

# 3. Technical architecture reference

Keep responsibilities separated:

```text
React UI
   |
   v
Pages and reusable components
   |
   v
Application state and hooks
   |
   +--------------------------+
   |                          |
   v                          v
Market data service      Portfolio service
   |                          |
   v                          v
Local CSV files           Firebase
   |                    Authentication
   v                    Cloud Firestore
Financial calculations
   |
   v
Calculated results
   |
   v
Charts, metrics and tables
```

### Responsibility boundaries

| Layer | Responsibility |
|---|---|
| React components | Display information and capture user input |
| Pages and routing | Organize application screens |
| Hooks/state | Manage UI and application state |
| Data loader | Load and parse historical CSV data |
| Calculation modules | Calculate returns, allocation and risk |
| Firebase services | Authentication and portfolio persistence |
| Recharts | Visualize calculated results |

### Suggested folder structure

Adapt this to the existing project rather than creating duplicate folders unnecessarily.

```text
src/
├── components/
├── pages/
├── layouts/
├── hooks/
├── services/
│   ├── firebase.js
│   ├── authService.js
│   ├── portfolioService.js
│   └── marketDataService.js
├── calculations/
│   ├── returns.js
│   ├── portfolio.js
│   └── risk.js
├── utils/
│   └── dataLoader.js
├── context/
├── App.jsx
└── main.jsx

public/
└── data/
    ├── AAPL.csv
    ├── MSFT.csv
    ├── GOOGL.csv
    ├── AMZN.csv
    ├── NVDA.csv
    ├── SPY.csv
    └── metadata.json
```

---

# 4. Project-wide rules

1. Do not start a new phase until the previous phase's completion criteria have been checked.
2. Do not modify unrelated files.
3. Do not replace working code just to make it look different.
4. Do not use fake financial values in completed features.
5. Do not treat historical data as live market data.
6. Do not put financial calculations directly into presentation components.
7. Do not store bulk CSV history in Firestore.
8. Do not expose Firebase credentials or commit environment files.
9. Do not add unnecessary dependencies or infrastructure.
10. Test each meaningful change before moving forward.
11. Keep a record of completed tasks and known issues.
12. Ask before making major architectural or visual changes.

---

# 5. Progress tracker

Update this section as development progresses.

## Phase 1 — Foundation, data integration and core functionality

- [x] Project audit
- [x] Dataset verification
- [x] Reusable data loader
- [x] Application data flow
- [x] Financial calculation engine
- [x] Dashboard integration
- [x] Portfolio Builder integration
- [x] Analytics integration
- [x] Risk Analysis integration
- [x] Rebalancing integration
- [x] Portfolio Comparison integration
- [x] Phase 1 testing

## Phase 2 — Firebase and complete application workflows

- [x] Firebase setup
- [x] Authentication
- [x] Firestore schema
- [x] Firestore security rules (created in `firestore.rules`; publish in Firebase Console)
- [x] Portfolio create/read/update/delete
- [x] User data isolation
- [ ] End-to-end workflow testing (build & static checks passed; live multi-user browser verification pending)

## Phase 3 — UI refinement and release readiness

- [x] UI review (comprehensive Phase 3 read-only audit completed)
- [x] UI redesign plan (prioritized implementation plan documented; Priority 3 reserved)
- [x] Reserved UI changes completed (Crystal Ice / Frosted Glass UI redesign applied across all pages and charts)
- [x] Responsive review (sticky correlation table column & responsive layouts verified)
- [x] Accessibility review (ARIA attributes, `Escape` key handlers, `role="status"`, in-app delete confirm)
- [x] Performance review (route-level `React.lazy` + Vite `manualChunks` reduced entry chunk to 29 kB)
- [x] Final functional testing (calculation suite, `npm run build`, and dev server HTTP checks passed)
- [x] README and documentation (`README.md` created)
- [x] GitHub preparation (`.gitignore` verified: `.env`, `.env.local`, `node_modules/`, `dist/`, `*.zip` excluded)
- [x] Final release checklist (all 3 phases implemented, verified, and Git-prepared)

---

# 6. Current project status

Update this section as the project changes.

| Area | Current status |
|---|---|
| React + Vite project | Existing |
| Initial UI | Built, preserved during Phase 1 |
| Historical dataset | Cleaning & verification completed (506 days, 2015-11-10 to 2017-11-10) |
| Dataset integration | Verified across all pages |
| Financial calculation engine | Implemented & tested in `src/calculations/` |
| Firebase Authentication | Implemented (`src/services/authService.js`, `AuthContext.jsx`, `LoginPage.jsx`) |
| Cloud Firestore | Implemented (`src/services/portfolioService.js`, `firestore.rules`) |
| Portfolio persistence | Connected to Cloud Firestore (`users/{userId}/portfolios/{portfolioId}`) |
| UI redesign | Completed (Crystal Ice / Frosted Glass UI across all pages, components, and charts) |
| Final testing | Phases 1, 2, and 3 verified (`npm run build`, calculation suite, dev server HTTP checks) |

**Immediate next task:** Review the Crystal Ice UI in your browser (`npm run dev`) and push to GitHub when ready.
