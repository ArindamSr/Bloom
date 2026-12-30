# Bloom trusted HTTP boundary

## Server setup and trust

Development only. No live listener, credentials or deployment are provided. The connected site is separate from the lab, standalone demo and read-only diagnostic. Only the test harness replaces the identity module. No browser role selection is accepted.

A future reviewed HTTPS host can call `connectedSite({projectId,databaseURL,origin,authDomain,apiKey,appId})` from `connected-server.js`, mount its `handle` and call `close` on shutdown. Provide registered public web fields, a canonical HTTPS origin and the approved Singapore database URL explicitly. Only the public web fields go to the browser. Use server-side Application Default Credentials from a dedicated managed workload identity. No local config discovery. Do not run against the live project during this phase.

`productionBoundary` pins the project and allowed database URLs and rejects emulator environment overrides and FIREBASE_CONFIG. `sdkAdapters` uses Firebase Admin with revocation checks, checks Google provider, verified email, issuer, subject, audience and tenant exclusion. The store requires a current notice version and checks RTDB connectivity. Failure to verify identity or read the school cannot confer access. A timeout does not cancel a pending commit. A disconnected client may still have previously displayed data.

## Roster and consent

### Connected server prerequisites

The default Node entry expects `BLOOM_RUNTIME=connected`, `BLOOM_UPSTREAM_PORT` from 1024 through 65535, `BLOOM_ORIGIN` as a canonical HTTPS origin, `BLOOM_PROJECT_ID`, `BLOOM_DATABASE_URL`, `BLOOM_AUTH_DOMAIN`, `BLOOM_APP_ID` and `BLOOM_API_KEY`. Provision approved values through the runtime outside the repository. No local JSON file is loaded. The process binds IPv4 loopback only. A separately approved TLS proxy must preserve the exact external Host and Origin, strip untrusted forwarding headers and enforce rate and request limits. Confirm the Google authorized domain and popup behavior before enabling users.

### Invitation and approval

Use `bootstrapSchool({db,verifier},school,{uid,alias,email,noticeVersion})` only in a restricted operator process after independent approval. It checks the existing Google account and creates a room only if absent. There is no first-login promotion. Staff issuing invitations must independently verify the Google address and assignment. Administrators can invite students, teachers, guardians and moderators, never another administrator.

Invitations expire after 24 hours, including time spent pending. The room stores a lowercase address digest, roster label and assignment. Digests are guessable personal data. Protect them like the address. No invitation email is sent. The school must provide the school ID and versioned notice outside the app. An invited account sees its own registration status only. Submitting adds its verified UID, alias and acknowledgement time to the queue. Approval rechecks the current Firebase account before the transaction and binds the result to the pending UID and address. A concurrent Auth change can still race the database commit. The operator-only staging helper below bypasses the form and is reserved for independently verified assignments.

Use a protected scheduled worker to call `sweepExpiredCases` for each school. It also removes expired invitations and pending applications. No scheduler has been deployed. Cancelled and withdrawn records are removed immediately. Revoking school access does not delete the Firebase Auth account.

### School policy

1. An independently authorized operator must bootstrap a versioned room with a school notice and an active administrator. No self-registration as staff. Bootstrap governance and identity evidence are outside the app.
2. After independent school and guardian checks, the server-only `stageAdmission` helper checks the Firebase account and stages a fixed UID, alias and role for up to 24 hours. Student and teacher proposals include a class. A guardian proposal identifies an existing child. No public staging route exists.
3. An active school administrator approves an unexpired entry, manages assignment, confirms the guardian link or suspends access. The model supports one assigned class and one guardian per child. A linked guardian can grant or withdraw consent for the current notice. Changing the notice blocks student access until renewal. Renewal clears old shares. Use unique, never reused notice versions.
4. Students control sharing. Revoking family linkage or consent removes both audiences from affected work. Class removal clears class sharing. Removed threads do not return on resharing. These controls cannot recall previously seen text.
5. Moderators receive reported material. A different moderator must decide an appeal in versioned rooms. Removed targets lose their snapshot. Restricted notes can quote content and expire with removed cases after at most seven days, shortened to at most one day for cleared or resolved cases. Expired records are filtered on read. Commands prune records, but the connected service has no scheduled deletion worker.

## Request contract

Use `createTrustedHandler({origin, verifier, store})` as a same-origin Node request handler. Use a fixed canonical HTTPS origin without a trailing slash. HTTP loopback is supported for local tests. Requests require matching Host and Origin, an Authorization header containing a Bearer Firebase ID token, and application/json with UTF-8. There is no CORS fallback. Origin checks alone cannot authenticate a caller. Only POST is supported. No query string, fixture header or client-selected actor is accepted.

| Route | Request | Response |
|---|---|---|
| `/v1/schools/{school}/registration` | `op=register`, entry, notice, alias, accept true, or `op=withdraw`, entry and notice | Own pending status or withdrawal confirmation. Repeating the same registration while pending does not duplicate it |
| `/v1/schools/{school}/view` | Empty JSON object | Current role-specific projection under `data` |
| `/v1/schools/{school}/command` | Flat JSON object up to 8192 bytes | Fresh projection of the committed school state under `data` |

Commands require `op`, a unique `requestId` and integer `version` from the last view. The operation fields come from `community.js`. IDs use 1–128 ASCII letters, digits, underscores or hyphens and exclude inherited object keys. Omit unset optionals. A new attempt without a share value stays private.

| Operation | Additional fields |
|---|---|
| create | body, category, optional share and previousId |
| share / delete | post, plus share for sharing changes |
| reply | post, thread, body |
| challenge | title, category, body |
| report | post, reason, optional commentId |
| review / appeal | caseId, reason, plus decision for review |
| link / enroll | child, enable |
| consent | enable, notice in versioned rooms |
| admit | entry |
| invite | email, label, assignment and either classId for student or teacher, child for parent, or neither for moderator |
| cancel | entry for invitation or pending admission |
| suspend | account |

Use a new request ID for a genuinely new action. Retry an ambiguous result with the **same ID and same payload**, including the original version. A matching receipt returns the caller's current projection without applying the action twice. A stale version or a different payload under the same ID returns 409. Refresh and explicitly reconcile conflicts. Receipts are scoped to the actor and school. They are currently unbounded.

Errors have one constant `error` code. Status 400, 413, 415 and 422 indicate rejected input. Status 401 requires authentication. Status 403 means denied. Status 503 means unavailable and can include an unknown write outcome. Clear displayed private state on lost authority. Never display backend exceptions or store tokens, report notes or request bodies in logs.

## Implementation and evidence

The verifier contract is `verifyIdToken(token, true)`. Tests exercise revocation checking arguments, expired, revoked, disabled, malformed and unavailable verifier behavior. The handler checks matching UID and subject, expiry and Google provider. The verifier must perform authentic signature, issuer, project and revocation verification. Role claims are ignored. Verification is per HTTP request. A token revoked during an in-flight transaction can race that transaction.

The store supplies `read(school)` and `transact(school, apply)`. The latter must call the pure update function against each latest snapshot and return the committed flag and snapshot value. `transactionStore(db)` adapts an explicitly supplied privileged RTDB interface to `rooms/{school}`. The callback rechecks membership, classroom assignments, guardian relationships, consent, action rights and version. The response uses the policy projection. Reads and writes currently operate on an entire room. The old direct-read experiment under `schools` is a different schema.


## Remaining gates in order

- Verify school authority, invitation delivery, administrator recovery, account rechecks at approval, guardian disputes, age-appropriate notices, assent and withdrawal with accountable reviewers. Specify transfers, multiple guardians and reinstatement.
- Staff moderation and independent appeals. Define duplicate case handling, escalation to trained humans, abuse limits, audit access, deletion requests and retention for active cases, receipts, expired admissions and backups. Schedule and monitor idempotent cleanup.
- Test production-signed tokens, disabled and revoked accounts, popup, CSP, TLS proxy behavior, IAM isolation and credential rotation in a separately approved environment. Admin operations bypass RTDB rules. Keep client paths denied. Verify outage recovery, late commits and reconciliation. The UI refreshes on conflicts and does not persist an ambiguous command for automatic replay.
- Load-test school-wide transactions and four-second polling. Budget for bandwidth, storage, Auth checks, compute and cleanup. Set limits and alerts. Complete independent safeguarding, privacy, accessibility and security reviews before a pilot. Hosting comes last.

See [test matrix](TEST_MATRIX.md) for emulator limits.
