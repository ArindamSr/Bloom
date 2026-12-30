# Bloom test matrix

## Independent release candidate

Use `node --test tests/release.test.js` for the policy fingerprint, approved HTTPS destinations, linked static build isolation, expiry, blocking and profile removal. Run `npm.cmd run test:admin` to exercise the Admin SDK against fictional Google identities and a real loopback RTDB emulator. Run `npm.cmd run test:release` for release screens in isolated Chrome with a simulated HTTPS origin and local identity shim. Neither test uses a hosted domain or TLS certificate.

The Admin exercise checks disabled creation and refusal to overwrite, required reviewer staffing, email mismatch, unauthorized educator claims, guardian verification, cohort isolation, replay, concurrent writes, quota denial, 12 parallel reads, separate review duties, guardian withdrawal, deletion, expiry cleanup and a snapshot round-trip to an isolated emulator path. This is a small synthetic workload. It does not establish throughput, distributed rate limiting, backup durability or disaster recovery. The operator still needs to review external account verification, policy and staging evidence.

## Public-facing cover

Run `npm.cmd run test:sites` to build and test the closed preview against the local file allowlist. Chrome checks five widths, loaded artwork, keyboard changes to the fictional journal, the FAQ and absence of app forms and scripts. `npm.cmd run test:open` separately exercises Google-style emulator identities and the illustrated profile picker. See [launch review](PUBLIC_LAUNCH.md) for the deployment boundary.

## Independent registration

### Journal on port 48328

The personalization and BYOK run passed 41 Node tests (including 14 in `npm.cmd run test:ai`), 8 Admin emulator tests, 14 policy and RTDB rules tests, and both connected Chrome journeys. Browser tests used fictional identities in the Auth emulator and disposable RTDB data.

| Check | Evidence |
| --- | --- |
| Provider gateway | Synthetic transports for all ten catalog and generation formats. Pagination, repeated cursors, model filtering, credential placement, invalid parameters, error redaction, key echo rejection and throttling covered. |
| Authorization | Nonmember blocked before gateway dispatch. Member allowed through a stub gateway. Profile rejects an extra key field, persists an allowed theme, omits it for another member and supports reset. |
| Open Chrome | All eight setup panels fit at 320px. Saved theme survived sign-out and a new login. Synthetic model selection, disabled non-chat option, prior successful reply filter, literal markup rendering, plan and game imports, disconnect, teacher prompt isolation and Escape dismissal passed. |
| Google launcher | Local landing page and AI assets returned 200. Anonymous AI POST returned 401. This smoke check did not complete a new Google sign-in or contact an AI vendor. |

Still manual or untested here are paid generation, real catalogs and entitlements, provider-specific retention and billing, accessibility with assistive technologies, all theme and size combinations, and review of handling sensitive data before any public use. No production deployment or live RTDB tests.

The expanded student interface is covered by `npm.cmd run test:open`. Chrome uses synthetic identities and temporary emulators. Checks include solving number and letter rounds, turning over cards, mirrored pixel edits and undo, opening a private reflection draft, creating a checklist and moving it with the selector, switching focus theme, parking a thought, comparing entries, family prompts and audience filtering. The harness checks overflow at narrow and wide sizes. Native file saving, physical touch devices and a complete screen reader audit remain manual.

The journal rerun passed 8 Admin tests, 14 rules and policy tests, 27 local/model/HTTP checks and two connected Chrome journeys. Coverage includes feedback requests, invisible private ancestors and plans, malformed moments and references, rejection of another user's plan update, thread-specific helpful acknowledgements, a focus reflection returning to a private draft, challenge responses and a story page with private entries unchecked. Chrome emulated print media and checked CSS exclusion of unchecked content. No physical print or PDF file was verified. The live login page and assets returned HTTP 200 and an anonymous view received 401. The interactive Google sign-in journey remains untested on this port.

### Earlier registration build

The latest local run passed 8 Admin emulator tests, 14 policy and rules tests, 27 HTTP, local and model tests, and both the open and school connected Chrome journeys. The open test uses Auth emulator identities. It covers direct registration without a school, private work, linked attempts, feedback, challenges, timer controls, family request and disconnection, moderation with two reviewers, and unsharing. The API test rejects staff profile forgery, switching an existing profile, unauthorized private replies and school endpoints. At localhost:48326 the real Google launcher started, the landing page included Google sign-in without a school input, anonymous view returned 401 and the school route returned 404. The real popup and multi-account walkthrough remain manual.

## Admin SDK and connected site

Local runs use fictional accounts. No production verification, live database, real sign-in or deployment in these runs.

| Command | Evidence | Limits |
|---|---|---|
| npm.cmd run test:admin | 6 passed. Operator bootstrap and overwrite denial, wrong account and school, expired invitation cleanup, forged role, notice mismatch, cancellation, withdrawal, replay, disabled applicant at approval. Production override rejection, invalid tokens, emulator Google provider, revoked and disabled accounts, transactions, concurrent conflict, replay, admissions, linkage, notice renewal without resharing, reviewer separation, suspension, missing notice and disconnect after a successful read | Auth emulator tokens do not exercise real Google signatures or production IAM |
| npm.cmd run test:connected | Chrome passed at 320 and 1280 CSS pixels. Invitation, role-specific registration and approval for student, teacher, guardian and two moderators. Roster, consent, private and linked attempts, replies, challenges, different appeal reviewers, unsharing, withdrawal, offline recovery, Enter, Tab and accessible field name | Harness replaces Google popup module with Auth emulator identity. No complete assistive technology audit or real mobile device test |
| npm.cmd run test:rules | 14 passed. Includes policy and lab checks, direct-read experimental rules, denial matrix, listener revocation and removed case continuity | Separate schema from the connected server. No deployed rules |
| npm.cmd run test:lab and npm.cmd run test:browser | Both Chrome runs passed. Six widths, keyboard checks, role journeys and isolated placeholder diagnostic. Lab persisted work across reload | Account switching is intentionally simulated |

The project owner separately observed successful localhost Google login and a denied live membership read in the diagnostic. This does not establish connected-site authorization.

The default startup command was tested in an empty environment. It exited with an error and did not open a demo listener. The 24 local, HTTP, policy and model checks passed. No live startup was attempted.

## Offline HTTP boundary

Ten tests passed with `npm.cmd run test:http`. They use a real temporary HTTP listener and fictional verifier and storage doubles. The new handler has no active production listener. [Contract and next steps](TRUSTED_HTTP.md)

| Area | Mock HTTP evidence | Outstanding |
|---|---|---|
| Request handling | Exact origin and host, canonical routes, media type, malformed UTF-8, duplicate fields, payload limits, constant errors | Real TLS and proxy behavior, timeouts, abuse controls |
| Identity and access | Missing dependencies, revoked and expired tokens, disabled identities, verifier outage, forged roles, cross-school, class and guardian access, consent withdrawal | Google ID token signature and revocation verification, real identity mapping |
| Transactions | Scoped reference, committed snapshot, conflict, replay and authorization changes during a simulated retry | Production contention, interrupted writes and bounded receipts |
| Moderation | Reporter redaction, review and appeal, removal, reshare isolation, expiry filtering and idempotent cleanup retry | Real reviewer staffing, worker scheduling, deletion monitoring and backup policy |

Earlier suite details follow. The connected run above supersedes earlier statements about outstanding emulator coverage.

All roles and content are fictional. Node and Chrome checks concern the local demo and isolated logic only. Ten RTDB tests passed using emulator 4.11.2 with synthetic identities. The matrix covers 10 identities including unauthenticated access across 12 read paths. No live project was exercised.

| Scenario | Local evidence | Remaining evidence |
|---|---|---|
| Encoding, dedicated port, no exposure of server files | Node tests inspect UTF-8, README URL, response headers and asset allowlist. Chrome checks rendered characters and icons. | Reopen the dedicated URL in the user's normal profile. The previous origin is untouched. |
| Private first attempt and shared update | Browser and model tests check that the earlier body stays private. | Test trusted link resolution against real emulator accounts. |
| Cross-school, class, parent and child paths | Class and guardian commands reject invalid selections. | Emulator checks passed for anonymous, broad, other school, other class and wrong child requests. Verify production provisioning separately. |
| Role escalation and consent | Node tests check server identity, absent roles and inactive consent. | Emulator denied forged roles, family links, consent edits and raw writes. Verify actual token revocation. |
| Replies and unsharing | Browser and model tests separate threads. Local transaction model tests remove one projection and its replies. | Emulator denied removed shares and cancelled a live guardian listener. Check other listeners, reactivation and cache clearing. |
| Report, review, appeal | Chrome exercises a hidden post and successful appeal. Model tests exercise a comment appeal. | Raw report access was denied in the emulator. Build protected server workflows and test redaction, conflicts, repeated reports, retaliation and independent review. |
| Validation | Model tests reject blank or excessive text. Trusted logic rejects invalid paths, audiences and identities. | Exercise all payloads on the eventual authenticated server, including abusive request rates. |
| Retry and deletion | Node tests check replay, stale revisions, projections, thread removal and local reference cleanup. | Run real concurrent transactions, interrupted writes, deletion requests, retention and backup expiry tests. |
| Navigation and failure modes | Chrome checks role changes, timer clearing, empty filters and exit from simulated loading, error, offline and revoked states. | Exercise actual reconnects, quota failures and multi-device use. |
| Accessibility and layout | Chrome checks skip link, Enter, Escape, focus return, control labels, four role landing pages at six widths and a small dialog. | Manual keyboard journeys, zoom, text spacing, screen readers, touch devices and contrast audit. |
| Firebase browser integration | Chrome loaded the local SDKs and confirmed no initialized Firebase apps in placeholder mode. HTTP tests verified localhost Host checks, rejected other origins and limited assets. | Actual Google login, OAuth redirects, authorized school reads and logout after real token expiry remain untested. |
| Trusted transitions | Emulator fixtures exercised private, both, parent, replay, unlinking and deletion through the pure command function with privileged test writes. | This does not exercise Admin SDK transaction retries or deployed endpoints. |

## Connected emulator workspace

The combined suite ran 14 tests, including the ten rules checks above, three community policy checks and one loopback API check. The API test runs against a separate synthetic namespace. Policy-only assertions and simulated clocks do not constitute production evidence.

| Area | Verified locally | Remaining gap |
|---|---|---|
| Trust boundary | Server rejects forged role and school fields, missing session and foreign Origin. Anonymous room GET and PUT denied. Policy rejects other classes, unrelated guardians and missing school membership. | Anyone on the device can select fictional identities and access the emulator owner interface. Test actual Google verification and separate host permissions. |
| Persistence and browser | Connected Chrome journey through reload with empty localStorage, private predecessor, both audiences, separate feedback, teacher challenge, hide, appeal, restore, delete, link reset, new consent and offline recovery. Keyboard Enter, Escape, focus return and landing page overflow checks across six widths. Standalone demo rerun separately. | Restart durability, real assistive technology, prolonged network disruption and simultaneous live tabs. |
| Conflict handling | Real conditional writes produced one success and one conflict. Identical command replay preserved version. Changed payload with reused ID failed. | Crash recovery, sustained load, bounded receipts and reconciliation after lost responses. |
| Case continuity | Removed class comment retains pending case. Family appeal survives deletion, unshare, guardian and consent withdrawal in policy tests. RTDB preserved an appeal across unshare and reshare. No restored reply. Simulated future sweep deleted the case. | Review quoted material in notes, multiple related reports, enforce retention for active cases, audit and independently test production cleanup. |
