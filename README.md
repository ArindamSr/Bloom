# Bloom

![Bloom logo](bloom-logo.svg)

**A learning journal for progress beyond marks.** Students can connect a first try to a later attempt, ask for a hint and share selected work with family. Teachers offer feedback and optional challenges. Families have a separate conversation. The focus timer is private and never used to rank students.

[Try Bloom](https://bloom-learning-garden.purelute1025.chatgpt.site) · [Architecture and operations](GARDEN.md) · [Test matrix](TEST_MATRIX.md) · [Contributor guide](AGENTS.md)

[![Bloom checks](https://github.com/ArindamSr/Bloom/actions/workflows/bloom.yml/badge.svg)](https://github.com/ArindamSr/Bloom/actions/workflows/bloom.yml)

## Reviews and automation

The [GitHub workflow](.github/workflows/bloom.yml) checks pushes to main and pull requests. It scans tracked paths and text for common credential patterns, builds the Worker and runs regression and keyboard tests with fictional data. It has read-only repository permissions and no deployment step. Monday runs at 02:17 UTC and manual runs also check the dependency lockfile for advisories. GitHub may delay scheduled runs.

### Review and test evidence

| Change | Review request | Passing GitHub Actions run |
| --- | --- | --- |
| [#1 · Hide unavailable AI controls in hosted workspaces](https://github.com/ArindamSr/Bloom/pull/1) | [`@codex review`](https://github.com/ArindamSr/Bloom/pull/1#issuecomment-8218828333) | [396e7a3](https://github.com/ArindamSr/Bloom/actions/runs/52770163560) |
| [#2 · Check family thread privacy after unlinking](https://github.com/ArindamSr/Bloom/pull/2) | [`@codex review`](https://github.com/ArindamSr/Bloom/pull/2#issuecomment-8218848870) | [1b35734](https://github.com/ArindamSr/Bloom/actions/runs/52770167235) |

These requests cover each PR's changes. See the PR conversations for any completed reviews and [AGENTS.md](AGENTS.md) for the review criteria.

The [first manual audit](https://github.com/ArindamSr/Bloom/actions/runs/52738359746) flagged a transitive gRPC dependency. After the [lockfile fix](https://github.com/ArindamSr/Bloom/commit/45d4cd7), the [manual rerun passed](https://github.com/ArindamSr/Bloom/actions/runs/52770117557). At that revision, 52 local Node tests passed alongside browser checks at six widths. These checks use fictional data and do not exercise live Google sign-in or production Firebase.

Two separate ChatGPT tasks are scheduled to check public site availability daily and review repository changes on Mondays. Their execution history is private.

### Codex skills

| Repository skill | Example request |
| --- | --- |
| [Privacy](.agents/skills/bloom-privacy/SKILL.md) | `$bloom-privacy` Check what a new parent can see after relinking. |
| [Design](.agents/skills/bloom-design/SKILL.md) | `$bloom-design` Check keyboard focus and reduced motion. |
| [Testing](.agents/skills/bloom-testing/SKILL.md) | `$bloom-testing` Reproduce the failing CI step locally. |

## Quick start for a fresh clone

Use Node.js 24 and npm. Run the following from the repository root. The browser checks use Chrome. Set `BLOOM_CHROME` to the Chrome executable if it is outside the default Windows location.

```sh
npm ci --ignore-scripts
node scripts/check-public-files.js
node build-garden.js
node sites/bloom-garden/scripts/validate-artifact.mjs
npm run test:ci
node tests/browser.js --garden
node tests/browser.js --loader
```

These checks use fictional data and require no live Firebase credentials. For the separate offline simulation, use `npm run demo` and open the address printed by the server. The hosted experience uses Google sign-in. Its server secrets, local configuration, deployment target and private conversation exports are excluded from this repository.

The public source imports six historical Sites snapshots under `sites/bloom-garden/` with GitHub no-reply attribution. The root build generates the Worker from shared sources. Use `node build-garden.js` before testing the Worker. The nested Sites starter instructions describe the hosting scaffold only. A clean clone has no linked deployment target.

## Public demo and local development

[Open the public demo](https://bloom-learning-garden.purelute1025.chatgpt.site). See [demo operations](GARDEN.md) for the deployed Sites Worker, Google sign-in, live RTDB and solo moderation. Use adult test accounts and fictional learning content. The [India release plan](PUBLIC_LAUNCH.md) and `npm.cmd run check:release` cover a separate, undeployed real-school architecture. The localhost instructions below cover development variants.

## Open registration with Google

Use [Bloom at localhost:48328](http://localhost:48328/) for the new journal. No school ID, invitation, sample accounts or roster approval. See [interactive setup](GOOGLE_TEST.md) to restart. Older ports use separate temporary data. The school-specific app is a different site on port 48325.

### Personalization and AI studio

Start with **My Bloom**. Quick start uses defaults. The eight optional steps cover goals, interests, a sample explanation, routines, focus length, companion style, appearance and privacy. Students can pin or hide home sections. Reminders appear on Home during the chosen time window. They do not schedule device notifications. Language choices affect AI requests when preferences are included. The interface remains in English.

1. Choose **Sprout · AI** (or your renamed shortcut) and select the provider. Use only a restricted, low-budget test key in the password field. Keep it out of chat, source files, Firebase and screenshots.
2. Check the destination, then click **List models**. Search the returned IDs. Non-chat labels use available metadata and name heuristics. A catalog can be partial. A listed model can still require a different endpoint, credits or permission. **Replied with this key** only includes models that returned text during this connection. No automatic generation probes run.
3. Choose a model and a role-specific tool, review the prompt and click **Send**. For example, try **Make a game** with fictional astronomy terms, review the pairs and shuffle them in Challenges. **Build a plan** can import up to six short lines into Next steps for this tab. Teacher and parent tools draft feedback and conversation ideas. Review all suggestions. Bloom never publishes them automatically.
4. **Clear chat** removes the current conversation in Bloom. **Disconnect & clear**, refresh or sign out to release the key. Reset preferences under My Bloom → Privacy. Neither action can delete material already received by a provider.

The open localhost app supports OpenAI, Google Gemini, Anthropic Claude, OpenRouter, Groq, Mistral, DeepSeek, Together AI, xAI and Cerebras. Provider selection is explicit. Keys are never tested against multiple vendors. Arbitrary URLs and credentials for other services are unsupported. Catalog references include [OpenAI](https://platform.openai.com/docs/api-reference/models/list), [Gemini](https://ai.google.dev/api/models), [Claude](https://platform.claude.com/docs/en/api/models/list) and [OpenRouter](https://openrouter.ai/docs/api_reference/models).

**Testing boundary.** The open launcher uses real Google Auth and a temporary local RTDB. Use adult test accounts and fictional text. Preferences are private to the member projection and reset with the emulator. The AI feature is optional. Provider calls are real when you connect your own key. The browser hands the key to the loopback process over local HTTP in X-Bloom-Key. That process forwards it over HTTPS to the selected fixed destination. The application keeps the active key in memory, outside the journal, Web Storage and command receipts. The browser, extensions, operating system and local server must be trusted. Avoid shared computers, tracing and header logging.

The AI route checks a Google token, current membership and accepted notice. The gateway limits each account to one concurrent request and 12 requests per minute in this process. Catalog pagination may generate multiple upstream requests. Providers control pricing, quota, data handling and retention. Review their policies and configure spending limits before testing. A timeout or cancellation may still incur fees. No automatic retries. Preferences and one own attempt require explicit inclusion. Optional chat memory includes excerpts from up to two earlier turns with the same provider, even after a model switch. Use the prompt preview.

Before wider use, review provider terms, age eligibility, consent, safeguarding, error and abuse handling, data transfer and retention, isolation of secrets, TLS, distributed quotas and billing controls. Validate each provider with authorized restricted keys. This local feature is disabled on school and production routes.

### Try the learning journey

Open **Discover** as a student to try three activities without AI.

- **Flight lab** asks for a landing prediction, simulates a projectile over level ground without drag and compares six recent launches. Try 30° and 60° at the same speed. Keep an observation by reviewing the private draft and saving it in the journal.
- **Recall deck** turns a selection from a typed note or a copy of your own visible attempt into a fill-in-the-gap card. Use Shift and the arrow keys to select text, then Hide selection. Reveal compares spelling after normalizing case and spaces. Decide whether to repeat each card yourself.
- **Idea mixer** combines six concepts, six settings and six formats into 216 project prompts. Lock pieces, spin the others and add one to Next steps or draft a reflection.

Activity data and Next steps tasks live in this tab until refresh or sign-out. A copied note is independent of the original. Reset Recall deck to discard copies. A saved draft follows normal journal sharing and emulator retention. These activities do not call an AI service.

The student workspace is available after starting the open journal at [localhost:48328](http://localhost:48328/). Refresh the page to load changes. Save any unfinished text first. Choose an adult test account registered as Student.

- Home prioritizes unfinished Today tasks and their next unchecked step. Jump into Focus, compare journal attempts, open Discover, or search the current feed by author or attempt text.
- Challenges has arithmetic, concept matching, word and pixel-art activities. Open **Build a matching game from your notes** and enter two to eight lines like `square = four equal sides and four right angles`. Pixel press supports drawing with touch, a mouse or the arrow keys and Space, plus mirror drawing and PNG export.
- My journey maps the six latest filtered attempts. Select any entry in Field notes, compare it to a second attempt and make a story page.
- Next steps combines quick tasks and private plans. Use the move selector or drag a task to Today. Break a task into checkboxes, switch to Focus, and reflect afterward.
- Focus has three landscapes, a moving sun, four presets and a custom 1–90 minute timer. Quiet view hides the notes. Taking a break pauses the session. Back to focus restores its remaining time and waits for you to start or resume. Switching duration resets the session. The timer is local and makes no judgement about effort.
- Open a task in Focus to work through the same checklist used by Next steps. Park a thought, move it to a new task or draft a private reflection. The timer, intention, parked thoughts, outline and checklist last in the current tab. Refreshing clears them.
- Family creates a note on an existing family-shared attempt. The privacy check shows the student’s own posts by audience and supports changes to sharing.

### Teacher and parent workspaces

Teachers can filter feedback requests by the type of support requested and revisit their own replies. Prep room combines a private timer with a lesson outline. Review as a challenge opens an editable draft. Challenge studio also includes four editable starters. Only Publish challenge shares the activity.

Parents can filter by linked changes and unanswered moments, search shared text and rotate conversation cards for listening, celebrating or getting unstuck. These questions stay on screen. Sending encouragement is a separate action in the family thread. The Changes filter requires both linked attempts to be visible to the parent.

These tools run in the independent Google test at localhost:48328. They do not grant any additional access. Switching pages or a feed refresh can discard unsent form text. Review drafts before submitting.

Game state, custom decks, unsaved drawings, checklist items, quick tasks and board positions only last in the current tab until refresh or sign-out. Journal plans, saved attempts and family messages use the temporary emulator. A downloaded image is a separate file on your device. No images are uploaded.

1. As a student, save an attempt privately. Add one optional next step. Choose **Focus on this** or try a subject-specific experiment from the Strategy lab.
2. Write a short reflection and turn it into a draft. It starts private even if the original was shared. To get feedback, choose a request and a sharing audience. A request on a private post stays private.
3. As a teacher, filter by **Requests** to see requests you have not answered. Add one useful reply. Publish a challenge and check only attempts visible to your profile. Students can mark replies helpful. Only the learner and the reply author see this acknowledgement.
4. As a linked parent, use **Changes** to find attempts with a visible earlier step. Compare them and add encouragement in the family thread. Unshared steps, the learner’s next step and community replies stay out of this view.
5. Under **My journey**, choose **Make a story page** to select your own attempts and add a takeaway. Private attempts start unchecked. Check the print preview before saving. Exporting creates an independent copy outside Bloom. A later unshare cannot recall it.

The focus timer, reflection draft and story takeaway live only in the current tab. Saving a journal attempt or a private plan writes to the temporary emulator. None of these is a score or evidence of effort.

Bloom helps students show what they tried, what changed and where they need support. A post or a focus session can start a conversation. Neither measures effort.

**Development only. Use fictional identities.** The standalone demo and RTDB lab allow account switching. The separate connected site has no account selector or mock login. It has only been exercised locally with a test identity module and both emulators.

## Primary entry and sign-up

For an interactive test of the connected roles with real Google accounts and a temporary school, use the [localhost Google test guide](GOOGLE_TEST.md). Opening index.html directly always loads the older simulation.

`npm.cmd start` now selects only the connected app in `app-server.js`. It refuses missing configuration. There is no role switcher or sample data on this route. The original simulation and lab are isolated development commands. Never serve this repository as a static site. Its root index is the old simulation.

The school office verifies the person, creates an invitation in **Roster approvals**, then gives the school ID and current notice to that person outside Bloom. No email is sent. The applicant enters the school ID, continues with the invited Google address, checks the role, supplies a display name and acknowledges the role-specific notice. They can withdraw while waiting. The administrator checks the request against the school record and approves or declines it. Staff and students receive an assigned class. For family access, admit the student first, invite the verified guardian, confirm the link and obtain guardian consent separately.

See [server prerequisites and registration protocol](TRUSTED_HTTP.md). The production process has not been started. There is no public link.

## Offline trusted HTTP development

Run `npm.cmd run test:http` for isolated loopback requests with an injected mock verifier and in-memory store. This suite requires no client configuration, credentials or cloud access. The new handler in `trusted-http.js` starts no listener by itself. The [HTTP contract and production plan](TRUSTED_HTTP.md) covers request validation, verification, transactions, moderation retention and remaining gates.

## Connected site with the Admin SDK

Run `npm.cmd run test:admin` for Auth and RTDB adapter tests, then `npm.cmd run test:connected` for an isolated Chrome journey against both emulators. These temporary harnesses stop after the run. They require the installed global Firebase CLI's bundled Auth emulator, local RTDB JAR, Java, Node and Chrome. Tests use fictional identities or stub the diagnostic configuration loader. They do not need the local Firebase config.

The connected frontend in `connected.html` and `src/connected.js` uses in-memory Google sign-in through `src/google-identity.js` and same-origin HTTP commands. Only the Chrome harness substitutes an Auth emulator identity. `connected-server.js` exports a site factory with no running listener. `admin-sdk.js` verifies ID tokens and checks revocation, then uses privileged transactions under `rooms/{school}`. Direct browser database access stays denied. The server checks the current roster and consent for each operation. Students explicitly share private text attempts. Class and family replies have separate visibility. The connected app polls every four seconds while active. Revocation can take time to clear a displayed page.

See [server configuration, admissions and launch blockers](TRUSTED_HTTP.md) and [test evidence](TEST_MATRIX.md). The lab below uses a separate server and simpler policies.

## Run the account-switching RTDB lab

Run `npm.cmd run lab` from this folder, then open [Bloom with RTDB](http://127.0.0.1:48324). Look for **RTDB emulator** in the top strip. This starts the previously downloaded RTDB JAR on a temporary IPv4 loopback port and the app on a separate origin. Stop with Ctrl+C. Refreshing starts as Aanya and keeps saved work in the same running emulator. Restarting the emulator discards this fictional workspace. There is no disk export or automatic migration.

1. As Aanya, save a private attempt. Link a later attempt and share that update with both audiences. Check the teacher and parent accounts. Each can reply only in their respective thread. Switch back to Aanya to read them. The teacher can publish optional challenges.
2. Report a class post as the teacher. Review it as the moderator. Hide it with an explanation, submit an appeal as the author in Safety, then reconsider it as the moderator. Nobody contacts parents automatically.
3. **Test admin → Roster** controls one preselected fictional student, class and guardian. Revoke the link and verify that Riya has no child feed. Approve the link again and grant simulated consent as Riya. Previously removed shares remain private. Use **Account → Withdraw test consent** as Riya to pause access. This exercise does not verify identity, age, guardianship or real consent.
4. The roster models a conservative reset. Removing class access clears class shares and that student's class replies. Changing the family link or withdrawing consent clears both audiences and the student's class replies. Private source attempts remain. Re-enrollment or new consent never republishes them automatically.

### Data and moderation limits

The RTDB app uses **only** the server-private `/rooms/S` tree in the synthetic namespace `demo-bloom-slice`. It is separate from the older direct-read experiment under `/schools`. Default rules deny direct client reads and writes to rooms. The browser sends JSON commands to the same loopback origin. The mock session endpoint maps a chosen fictional account to an opaque session. Anyone on the computer can switch fixtures, including to staff. The emulator's owner interface can bypass its rules locally. Never expose it to a network or run this fixture endpoint in production.

`community.js` checks current membership, assignment, consent, relationships, authorship and audience for each operation. Replies live in separate class and family collections. Each response projects permitted items and visible earlier attempts. The UI checks for changes about every 2.5 seconds. Another tab's change can close a form. Offline or denied requests clear the view. A failed response can leave the outcome uncertain, so refresh before resubmitting. There is no draft recovery or offline queue. Existing copies or screenshots cannot be revoked.

`lab.js` uses RTDB conditional writes with an ETag, a room version and per-actor request receipts. Identical retries with the same ID do not repeat a committed change. Reused IDs with changed commands and competing stale writes fail with a conflict. The UI makes a new request ID on manual resubmission. Whole-room reads, contention, unbounded receipts, in-memory sessions and fixed presentation aliases limit this design to a small test workspace.

Deleting a post or dropping a thread removes its replies. For a removed report target the server deletes the source snapshot, retains the case ID, participant and target IDs, status, review notes and pending appeal, and prevents decisions from restoring the source. Moderators can still see submitted notes, which may quote removed material. The reporter and eligible author get restricted status views. **Never put personal information in notes.** Removed cases expire after seven days at most. Resolved appeals and cleared concerns expire within 24 hours or the original deadline, whichever comes first. Reads exclude expired cases immediately. Commands prune them and a minute-based cleanup attempts physical deletion while running. Service failure or contention can delay deletion. Cases on still-present items have no automatic expiry. The standalone browser demo below retains its simpler reset and deletion behavior.

### Test commands and production boundary

- `npm.cmd test` runs local checks.
- `npm.cmd run test:rules` runs both the original rules suite and the new policy and emulator API tests. Negative requests emit expected permission warnings.
- `npm.cmd run test:lab` runs Chrome with a temporary profile, an isolated RTDB emulator and fictional accounts. `npm.cmd run test:browser` covers the separate browser demo.

Keep the lab isolated from every non-test database. Its fictional identity controls must never be mounted on the connected site.

## Open the standalone simulation

From the workspace directory, run `node server.js` with Node.js installed. Leave that terminal running and open [Bloom at http://127.0.0.1:48321](http://127.0.0.1:48321). Stop the server with Ctrl+C in that terminal. There is no install or build step.

Bloom uses a dedicated loopback port to avoid a previously occupied origin. Existing data on the old origin stays there. This server allows only the demo assets, sends UTF-8 and no-store headers, and blocks workers and outgoing connections through its content security policy. It never unregisters another site's service worker or clears other storage.

If the port is busy, set `$env:BLOOM_PORT = '48322'` in this PowerShell session, then run `node server.js` and use the address the server prints. Each port has separate browser storage. Use **Demo tools → Reset Bloom examples** to reset only Bloom's local sample data on the current origin.

## Walk through the demo

Use the account selector in the header to switch fictional roles. Roles use a single browser storage key, `bloom-local-v2`. Use one tab for testing. Concurrent tabs can overwrite each other's changes. If storage fails, a warning explains that the current session may be temporary.

1. As Aanya, select **New post**. Leave the audience at **Private**. Save and check **My journey**. The post should be absent from the class and family feeds.
2. Use **Later attempt** to link an update. Choose **Class & parent**. The earlier text appears only for viewers who can already see it. The pencil opens **Manage post**. Removing an audience deletes its demo replies. Deleting a post removes its local threads and demo cases, and later attempts become standalone posts.
3. As the teacher, give selective feedback or create an optional challenge. As Riya, encourage Aanya in the separate family thread. Return to Aanya to compare the threads.
4. As the teacher, report one of Aanya's class posts. Switch to the moderator to review it and give a reason. If hidden, Aanya can use **Safety → Appeal decision**. Revisit the moderator queue to decide the appeal. Only the moderator and reporter views show the report text. No allegation goes to a parent automatically. One test reviewer plays both review stages.
5. Try the private Focus timer. It resets on refresh or role change. **Demo tools** also previews loading, offline, error and revoked states. These simulate interface behavior. There is no network sync or offline publishing queue.

Posts are text only. Photos and videos are deferred. There are no scores, public rankings, surveillance or automated punishments.

## Checks

- `node --test tests/demo.test.js tests/trusted.test.js tests/local.test.js` runs the Node tests without packages.
- `node tests/browser.js` uses Node 24 and the installed Chrome in a new temporary profile on a random loopback port. Set `BLOOM_CHROME` to the local Chrome executable if it is elsewhere. Set `BLOOM_SHOTS` to `1` for temporary screenshots. No Playwright download is needed.
- [Test matrix](TEST_MATRIX.md) separates executed checks from remaining gaps. A full assistive technology audit is still needed.

Save files as UTF-8. In Windows PowerShell, use an explicit encoding such as `Get-Content -Encoding UTF8 README.md` when reading text. A default legacy encoding can corrupt punctuation when text is written back.

## Earlier read-only Firebase diagnostic

According to the project owner, Learning Journey Web was registered for `learning-journey-93f5f`, Google sign-in was enabled and the approved localhost sign-in succeeded. The locked Singapore RTDB denied school access as expected. No application rules were deployed. This was a diagnostic check. The new connected site has not been tested against live services.

- The local server excludes the Firebase adapter, rules, tests and server logic from its asset list. The browser role selector must never become an authorization mechanism.
- The separate integration uses the locally installed SDK bundles. Run `npm.cmd run integration` and open [Firebase development](http://localhost:48323). It binds to IPv4 loopback only and accepts the exact localhost host and port. Direct IP access to that server is intentionally denied. No authorized domain changes are needed for the supplied localhost setup.
- Populate the ignored workspace file `firebase.local.json` only with the registered web app's public fields in strict JSON. Copy `apiKey`, `authDomain`, `projectId`, `databaseURL` and `appId` as strings, using the exact Singapore RTDB URL. Keep the keys quoted. Omit JS declarations, comments, trailing commas, tokens, service accounts and private keys. Use the existing placeholder as the template. If the instance name differs from the two allowed project-based names in `integration.js`, confirm it separately before changing the allowlist. Reload the page after editing. An incomplete configuration disables sign-in.
- Opening the page does not initiate sign-in. Only after separate authorization, use a designated test Google identity and enter an assigned school ID. Google sign-in may create a Firebase Auth account. The client requests in-memory Auth persistence and watches its own active school membership. The role comes from that record. A school ID is only a lookup key. The read-only explorer requests up to 20 posts using the signed-in UID and assigned IDs. The current locked database should deny membership. Access requires separately provisioned synthetic memberships, rules and data. No privileged operations or simulation fallback are available on this origin.
- `database.rules.json` proposes default denial and no client writes. Within `schools/{school}`, trusted code maintains `members/{uid}` with role and active status, `classes/{class}/{uid}` and `guardians/{student}/{parent}` with boolean membership, and `consent/{student}/active`. Keep member records minimal. The client can read its own active member record.
- The student source is `privatePosts/{student}/{post}`. Class copies use `classFeed/{class}/{student}/{post}`. Guardian copies use `parentFeed/{parent}/{student}/{post}`. Separate `classThreads` and `parentThreads` follow the same paths plus a reply ID. Rules check current school, class or guardian access, student consent and the existence of the corresponding share for thread reads. Collections are indexed by `createdAt`. Avoid broad reads. A future trusted discovery endpoint must supply authorized feed paths and bounded pagination.
- `trusted.js` is an unconnected reference for an Admin SDK host. It verifies a token, derives the actor from it and checks current school data inside a transaction. The example handles publishing, audience removal, deletion and guardian unlinking. It tracks request IDs and revisions to handle retries. Admin access bypasses client rules. Never ship privileged credentials to a browser. A whole-school transaction and unbounded request history are development choices that need replacement before scaling.
- These older paths and read rules are experimental. The new connected site uses only the HTTP API. Do not publish the experimental rules to enable it.

## Dependencies and gates

1. Installed from npm with lifecycle scripts disabled, `firebase-admin@14.7.0`, `firebase@11.10.0` and `@firebase/rules-unit-testing@4.0.1` plus their dependency trees. The existing global Firebase CLI 15.33.0 downloaded only Google's RTDB emulator 4.11.2 into `.emulators/`. No local firebase-tools dependency. The CLI launcher requires Java 21, so `tests/emulator.js` verifies the JAR against the CLI metadata SHA-256 and starts the JAR directly using the installed Java 17 on an ephemeral loopback port. It closes the emulator after the tests.
2. Run `npm.cmd run test:rules` for synthetic project `demo-bloom-rules`. Expect permission-denied warnings from negative tests. The test SDK simulates Auth identities. No Google popup, Auth emulator or live service is used. The separate Admin suite runs both emulators. Verify signed tokens, popup, CSP, transport and IAM in a separately approved environment.
3. Review roster evidence, administrator appointments, family authority, consent notices, retention, account deletion, abuse controls and moderation staffing. The prototype implements only the local workflow described in the server contract.
4. Before any pilot, arrange independent security, accessibility, privacy and safeguarding review. Establish accountable human reviewers, support, response procedures, guardian verification, applicable child consent and deletion policies. Keep all testing fictional until these gates have been met and a pilot has been explicitly authorized.
5. Check current costs for Auth, RTDB storage, downloads and listeners, server execution, logging, backups and eventual hosting. Fan-out copies and retries add traffic. Future media would need separate storage, bandwidth and review. Allow for human moderation and support time. Budget alerts do not cap spending. The disconnected demo incurs no Firebase usage. Hosting comes last, with separate approval.
