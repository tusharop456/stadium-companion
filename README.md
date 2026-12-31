# ArenaLive · Stadium Companion

A stadium experience prototype for following a match and tracking a concession order from a seat. React renders the match timeline, score and order history. Firebase can synchronize the same demo state across browsers.

**Demo boundary.** Match events come from seeded records and a client simulator. Order progress comes from timers. There is no official sports feed, payment processor, refund service or stadium dispatch integration. The previous hosted previews are unavailable as public demos. Use the local checks below.

## Evaluate without a cloud account

The repository tracks [bun.lock](bun.lock). Use Bun for the frozen install and Node.js with npm to run the [scripts](package.json). The local check used Bun 1.5.0 and Node.js 26. If Bun is already installed, `bun install --frozen-lockfile` is sufficient for the first step.

```sh
npm exec --yes --package=bun@1.5.0 -- bun install --frozen-lockfile
npm test
npm run lint
npm run build
npm run dev
```

Open `http://localhost:3000`. The [Express server](server.ts) hosts Vite during development. Without Firebase configuration the app reaches the sign-in screen. Google sign-in and the main user workflow require an authorized Firebase setup. The unit tests and build run without credentials.

The [Vitest suite](src/App.test.ts) exercises score calculation, delivery estimates, arrival-time formatting and concession data with Firebase dependencies mocked. `npm run lint` runs TypeScript checking. The suite does not exercise authentication, database permissions or concurrent order updates.

## Check the score and delivery clock by hand

| Input | Expected result from [the utilities](src/utils.ts) |
| --- | --- |
| Two home goals, one away goal and a yellow card | `2 - 1`. Only goal highlights matching either team's name count. Missing highlights give `0 - 0`. |
| Confirmed order for block 104 | 12 minutes. Preparation adds 8 minutes to a 4-minute distance estimate. |
| Same order out for delivery | 4 minutes. Delivered or cancelled orders return zero and the arrival display becomes `--:--`. |

The distance rule is `2 + ceil(abs(block - 100) × 0.5)` minutes. The UI simulation advances to preparing, delivering and delivered after roughly 5, 10 and 15 seconds. The estimate is independent of that accelerated clock.

## Where updates come from

- **Match timeline.** [App.tsx](src/App.tsx) registers a Firestore snapshot listener on `matches` when a database is configured. An empty collection can trigger seed writes on startup. The optional simulator starts disabled and can append randomized highlights to a match marked live. A real-time listener describes how updates travel, not their origin.
- **Profile and orders.** Google sign-in supplies a user ID. The app loads or initializes the corresponding profile and listens for orders filtered by that ID. Preferences, seating information and order state can persist in Firestore.
- **Cancellation.** The client clears pending timers and marks the order cancelled and locked. Status callbacks check cancellation or lock state. These checks are separate reads and writes. A race or failed write can still leave the display inconsistent. A refund toast is simulated.
- **Optional generation.** The server defines `POST /api/generate-component` using Gemini. It is separate from match scoring and delivery calculations. Leave `GEMINI_API_KEY` unset for this walkthrough. No generation call is needed.

## Connected demo prerequisites

Only use an authorized, isolated test project with synthetic data. The [Firebase client](src/lib/firebase.ts) requests session persistence. For an existing test environment with Google sign-in, an authorized local domain and Firestore, copy the [environment template](.env.example) to `.env` and supply all six client values.

| Purpose | Environment variables |
| --- | --- |
| Authentication | `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN` |
| Project and app | `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` |
| Additional client configuration | `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` |

Restart the server after editing the environment. Vite includes client values in the browser bundle. Keep private keys and service-account credentials out of these fields. Do not use the example text as a Gemini credential.

**Review permissions before connecting.** The checked-in [Firestore rules](firestore.rules) scope profile and order access by user but allow unrestricted reads and writes on matches. They do not prove what is deployed. Restrict match writers before sharing an environment. The server listens on all interfaces and the generation route has no application-level sign-in check. Keep the demo private. Menu images also depend on external hosts.

## Project notes

Built for the Hack2Skill Virtual PromptWars challenge. The checkout has no standalone project license. Confirm permissions for code and third-party media before redistribution.
