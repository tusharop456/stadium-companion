# ArenaLive · Stadium Companion

A stadium experience prototype for following a match and tracking a concession order from a seat. React renders the match timeline, score and order history. Firebase can synchronize the same demo state across browsers.

**Demo boundary.** Match events come from seeded records and a client simulator. Order progress comes from timers. There is no official sports feed, payment processor, refund service or stadium dispatch integration. The previous hosted previews are unavailable as public demos. Use the local checks below.

## From match highlights to a score

[![Technical simulation of four match events with a final score of North 2, South 1](docs/assets/score.png)](docs/assets/walkthrough.mp4)

**[Watch the 36-second technical walkthrough](docs/assets/walkthrough.mp4)** · [Animated preview](docs/assets/preview.gif) · [Mobile sign-in](docs/assets/mobile.webp)

The sign-in screens are genuine browser captures. The remaining visuals are documentation reports generated from synthetic inputs, [scoring and ETA functions](src/utils.ts), [order transitions](src/lib/orders.ts) and local emulator tests. The browser client has no built-in emulator connection, so this walkthrough stops at sign-in before switching to the reports.

<details>
<summary>Inspect the sign-in screens and simulation evidence</summary>

![Desktop sign-in screen without Firebase credentials](docs/assets/signin.webp)

<img src="docs/assets/mobile.webp" width="300" alt="Stadium Hub sign-in in a 390 by 844 browser viewport">

![Four catalog entries and a fictional selection](docs/assets/menu.png)
![Remaining minutes at each delivery stage for block 112](docs/assets/delivery.png)
![A cancellation blocks subsequent edits and timer writes](docs/assets/cancellation.png)
![Four Firestore access tests with synthetic user tokens](docs/assets/rules.png)

</details>

### Connected architecture

```mermaid
flowchart LR
  A[Google sign-in] --> B[Firebase Auth]
  B --> C[React client]
  E[Editor simulation] -->|Role required| M[(Firestore matches)]
  M -->|Snapshot listener| C
  C --> S[Highlight scoring]
  C -->|Owner transactions| O[(Firestore orders)]
  O -->|User filtered listener| C
  C --> T[Local ETA estimate]
```

### Simulated fulfillment

```mermaid
flowchart LR
  A[Confirmed] --> B[Preparing]
  B --> C[Delivering]
  C --> D[Delivered]
  A --> X[Cancelled and locked]
  B --> X
```

Cancellation writes the status and lock in one transaction. A retried timer must recheck the latest state. The [emulator cases](tests/rules.mjs) also exercise owner isolation and rating restrictions.

## Evaluate without a cloud account

The repository tracks [bun.lock](bun.lock). Use Bun for the frozen install and Node.js with npm to run the [scripts](package.json). The local check used Bun 1.5.0 and Node.js 26. If Bun is already installed, `bun install --frozen-lockfile` is sufficient for the first step.

```sh
npm exec --yes --package=bun@1.5.0 -- bun install --frozen-lockfile
npm test
npm run lint
npm run build
npm run dev
```

Open `http://127.0.0.1:3000`. The [Express server](server.ts) hosts Vite during development. Without Firebase configuration the app reaches the sign-in screen. Google sign-in and the main user workflow require an authorized Firebase setup. The unit tests and build run without credentials.

The [Vitest suite](src/App.test.ts) exercises score calculation, delivery estimates, arrival-time formatting and concession data with Firebase dependencies mocked. `npm run lint` runs TypeScript checking. [Transaction tests](src/lib/orders.test.ts) simulate a retry after cancellation and check generation middleware. For [access tests](tests/rules.mjs), use the Firebase CLI and a compatible Java runtime. This command targets a disposable demo project with Firestore on loopback port 8787.

```sh
firebase emulators:exec --only firestore --project demo-arena --config firebase.local.json "node --test tests/rules.mjs"
```

## Check the score and delivery clock by hand

| Input | Expected result from [the utilities](src/utils.ts) |
| --- | --- |
| Two home goals, one away goal and a yellow card | `2 - 1`. Only goal highlights matching either team's name count. Missing highlights give `0 - 0`. |
| Confirmed order for block 104 | 12 minutes. Preparation adds 8 minutes to a 4-minute distance estimate. |
| Same order out for delivery | 4 minutes. Delivered or cancelled orders return zero and the arrival display becomes `--:--`. |

The distance rule is `2 + ceil(abs(block - 100) × 0.5)` minutes. The UI simulation advances to preparing, delivering and delivered after roughly 5, 10 and 15 seconds. The estimate is independent of that accelerated clock.

## Where updates come from

- **Match timeline.** [App.tsx](src/App.tsx) registers a Firestore snapshot listener on `matches` when a database is configured. Only an authenticated user with the boolean `matchEditor` claim can seed an empty collection or write match updates. The optional editor simulator starts disabled and can append randomized highlights to a match marked live. A real-time listener describes how updates travel, not their origin.
- **Profile and orders.** Google sign-in supplies a user ID. The app loads or initializes the corresponding profile and listens for orders filtered by that ID. Preferences, seating information and order state can persist in Firestore.
- **Cancellation.** An [owner transaction](src/lib/orders.ts) locks a confirmed or preparing order in the same write that cancels it. A retry reads the latest state. Cancelled orders reject edits, ratings and status changes. Simulation timers run only in this tab and can stop on reload or connection loss. No money moves.
- **Optional generation.** The server defines `POST /api/generate-component` using Gemini. It is separate from match scoring and delivery calculations. Leave `GEMINI_API_KEY` unset for this walkthrough. No generation call is needed.

## Connected demo prerequisites

Only use an authorized, isolated test project with synthetic data. The [Firebase client](src/lib/firebase.ts) requests session persistence. For an existing test environment with Google sign-in, an authorized local domain and Firestore, copy the [environment template](.env.example) to `.env` and supply all six client values.

| Purpose | Environment variables |
| --- | --- |
| Authentication | `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN` |
| Project and app | `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` |
| Additional client configuration | `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` |

Restart the server after editing the environment. Vite includes client values in the browser bundle. Keep private keys and service-account credentials out of these fields. Do not use the example text as a Gemini credential.

**Access boundaries.** The [local rules](firestore.rules) preserve public match reads and restrict orders to their owner. A trusted administrator would need to assign editor claims outside the client. The repository cannot establish which rules a connected project uses. Order prices and progress remain client simulations.

Express listens on `127.0.0.1`. Generation stays disabled unless the server has a private `GENERATION_TOKEN` of at least 32 characters. Only trusted local tools should send it as a Bearer credential. The provider also needs `GEMINI_API_KEY`. Keep both out of `VITE_` variables and leave them unset for tests. Treat generated HTML as untrusted. Menu images depend on external hosts.

## Project notes

Built for the Hack2Skill Virtual PromptWars challenge. The checkout has no standalone project license. Confirm permissions for code and third-party media before redistribution.
