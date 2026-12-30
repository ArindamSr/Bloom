# Bloom contributor guide

## Review guidelines

For pull requests prioritize unauthorized access, privacy leaks after audience changes, lost work and regressions that prevent a user completing a task. Give the affected role, reproduction steps and file location. Check the generated Worker path as well as shared policy. Keep credentials and personal details out of review comments.

Use the repository skills in `.agents/skills/` when relevant. `$bloom-privacy` traces sharing and revocation. `$bloom-design` checks layout, accessibility and loader behavior. `$bloom-testing` covers isolated regression runs.

Bloom helps learners show how their work changes across attempts. Preserve private drafts, optional sharing, constructive feedback and distinct student, teacher and family experiences. Time spent and posts are never proof of effort. Avoid surveillance, effort scores, public rankings and automatic allegations to families.

## Choose the right app

The [public Bloom site](https://bloom-learning-garden.purelute1025.chatgpt.site) uses a ChatGPT Sites Worker, Google sign-in and Firebase Realtime Database (RTDB). It is for adult testers using fictional work. Profiles are self-described. Family invitations do not verify guardianship. Keep the participation guidance visible at sign-up.

- Read [GARDEN.md](GARDEN.md) for the deployed app, moderation limits and operations.
- Read [README.md](README.md) for local variants. The root `index.html` is a separate simulation. Never serve the workspace root or publish it as the app.
- [PUBLIC_LAUNCH.md](PUBLIC_LAUNCH.md) and [TRUSTED_HTTP.md](TRUSTED_HTTP.md) describe a separate real-student release path. Its approval and consent requirements still apply to that path.

## Where to edit

| Area | Source |
| --- | --- |
| Public page, sign-in, footer and asset selection | `personal.html`, `build-garden.js` |
| Session, loading, registration and commands | `src/connected.js`, `src/google-identity.js` |
| Role pages, focus, journal and personalization | `src/studio.js`, `src/personal.js`, `src/preferences.js` |
| Shared authorization, audience projections and moderation | `community.js`, `learning-schema.js`, `trusted-http.js` |
| Hosted routing and Firebase REST operations | `sites/bloom-garden/shell.js`, `sites/bloom-garden/backend.js` |
| Shared styling and icon | `styles.css`, `studio.css`, `personal.css`, `bloom.svg` |
| Hosted artwork, wordmark and loader | `sky.css`, `spaces.js`, `spaces.css`, `lettering.svg`, `brand.css` under `sites/bloom-garden/` |

The public build transforms shared sources. Check its string replacements when changing markup, imports or request headers. Preserve UTF-8. Edit source files and regenerate `bloom-logo.svg`, `sites/bloom-garden/worker/index.js` and `sites/bloom-garden/dist/` with the build command below.

## Local checks

Run from the workspace root in PowerShell. Build first so tests exercise current source.

```powershell
node build-garden.js
node --test tests/garden.test.js
node tests/browser.js --garden
node tests/browser.js --loader
```

The Worker tests mock Firebase REST responses. The browser checks use isolated Chrome profiles, fictional role views and controlled waits. For shared policy changes, consult [TEST_MATRIX.md](TEST_MATRIX.md) and run the relevant suites.

```powershell
npm.cmd test
npm.cmd run test:http
npm.cmd run test:rules
npm.cmd run test:admin
npm.cmd run test:connected
```

Emulator checks require the existing Firebase CLI, Java and local emulator files. Ask before installing software. `npm.cmd run open` uses real Google authentication. `tests/garden-probe.mjs` writes to the live database during initial commissioning and must stay out of routine tests.

## Design and behavior

- Keep the book, flower and spark recognizable across the favicon, header, footer and loader. Continue each page’s illustrated background through long content without covering controls.
- Preserve keyboard navigation, screen-reader labels, zoom, reduced motion, high contrast and Minimal mode. Check phone and desktop widths.
- Show the loader only for foreground waits exceeding 260 ms. Clear it on completion, errors, sign-out and offline transitions. Background polling stays silent. Never invent progress percentages.

## Data and deployment boundaries

- Verify identity and authorize each operation on the server. Keep class and family threads separate. Recheck access after unlinking, unsharing, deletion and retries. Preserve restricted case continuity without restoring removed content.
- The verified operator handles reports and reconsideration. Keep conflicts excluded and disclose the absence of independent appeals. Never grant moderation based on client input.
- Keep credentials, tokens and private configuration out of source, output and logs. Leave local Firebase config files alone. Keep the database session server-only and hosted AI key submission disabled.
- Only the dedicated server identity may access the live `bloomDemoV1` branch. Never deploy the root emulator rules over live rules. Do not use real student data.
- For authorized publication, use the Sites skill with the existing `sites/bloom-garden` checkout. Preserve its project ID and audience. Build from the workspace root before packaging the checkout. Confirm deployed assets and run `node tests/browser.js --garden --live-garden` for the public landing page.
- Report which checks ran, which used fixtures and what remains unverified. A landing-page check does not establish that authenticated journeys work.
