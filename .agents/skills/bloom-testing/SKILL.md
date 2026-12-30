---
name: bloom-testing
description: Build and test Bloom locally or diagnose its GitHub Actions results. Use for repeatable Worker, role and browser regression checks before a PR. Excludes deployments and live sign-in.
---

# Run the regression suite

Use the repository root with Node 24 and existing locked dependencies. Check `git status --short` first. Build in a clean checkout when generated Sites files contain unrelated changes.

1. Run `node scripts/check-public-files.js`. This checks tracked paths and text patterns. It cannot certify credentials are absent.
2. Run `node build-garden.js` and `node sites/bloom-garden/scripts/validate-artifact.mjs`. Worker tests import the generated artifact and can otherwise exercise stale code.
3. Run `npm run test:ci` followed by `node tests/browser.js --garden` and `node tests/browser.js --loader`. On Linux set `BLOOM_CHROME` to the installed Chrome executable. Record the command, commit and failed assertion. Retry after identifying the cause.
4. For rules or Admin changes, consult `TEST_MATRIX.md` and use the existing emulators with `npm run test:rules` or `npm run test:admin` when available. Report missing tools as skipped. Keep real Google and live RTDB out of these checks.

For a remote failure compare the run head SHA and event with the checkout. The weekly and manually dispatched workflows include the dependency audit. Distinguish registry errors from reported advisories. Return counts and run links without dumping logs or silently changing dependency versions.
