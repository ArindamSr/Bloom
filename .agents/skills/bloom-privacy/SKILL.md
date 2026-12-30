---
name: bloom-privacy
description: Review changes to Bloom sharing, family links, account erasure, server-side claims, moderation or the hosted Worker. Use when checking whether a user can see or change another person’s data.
---

# Trace an audience change

Start at the affected operation in `community.js`. Trace the input fields through `trusted-http.js` and the shipped request handler in `sites/bloom-garden/backend.js`. The latter embeds a subset of the HTTP source via `build-garden.js`. The local Node server and deployed Worker do not share every check.

- Check both the command and the projected response. Derive identity from the verifier and recheck the current room, invitation target, membership, blocks and audience. The UI cannot authorize sharing.
- With fictional identities, compare a private attempt, class-only, family-only and both. Try an unrelated parent and a teacher in the wrong thread. Revoke, reconnect a different parent and re-share. Check that old comments and linked private attempts do not reappear.
- For removals, inspect `drop`, `pruneCases` and `removeProfile`. Check pending cases, reviewer conflicts, appeals, projected text and expiry. Distinguish filtered records from physical deletion.
- Rebuild with `node build-garden.js`. Run `node --test tests/garden.test.js tests/trusted.test.js tests/http.test.js tests/release.test.js`. Add a failing fictional-data regression case when fixing a confirmed bug.

Report the role, action, expected and observed visibility, test name and source location. Never print tokens, use a live session, or run `garden-probe.mjs` during this check.
