# Bloom public demo · 30 December 2026

[Open Bloom](https://bloom-learning-garden.purelute1025.chatgpt.site). The journal exercise runs in the page and clears on reload. Google sign-in creates a real Firebase Auth account. Choose one self-described profile per adult test account and enter an alias. Only use fictional work. There is no verification of age, family relationship or educator qualifications. There is no school affiliation check.

## Testing

1. In a student account create a private entry, then add a later attempt. Sign out and back in to check persistence. A reload may require Google again.
2. In another browser profile use a different adult account as a teacher. Confirm the private entry is absent. Share it to the learning feed from the student account, then refresh and leave feedback. The feed includes every student and teacher in this demo.
3. Use a third account as a parent. Invite the parent from the student account using the parent’s Google email. Accept, share with family and check both threads. Unshare and confirm the corresponding replies disappear.
4. The operator and support address is arindamsrivastava0704@gmail.com. Sign in with the matching verified Google account, choose a profile, then open Help & safety. Test reports between two other accounts. The same moderator handles reconsideration. Reports involving the moderator as author or reporter cannot be decided by that moderator. No independent appeal is available.
5. Delete test content. Journal erasure leaves the Google/Firebase identity. Ask the operator to remove the Auth account separately. Expired reports are filtered during use and pruned on subsequent changes. No scheduled physical purge is running.

## Operations

The public HTTPS endpoint uses a Sites Worker and an isolated live RTDB branch named bloomDemoV1 in learning-journey-93f5f. Google identity is checked through [Firebase account lookup](https://firebase.google.com/docs/reference/rest/auth). The Worker uses [conditional RTDB writes](https://firebase.google.com/docs/database/rest/save-data) with ETags. Web configuration contains public Firebase identifiers. Keep BLOOM_DATABASE_SESSION server-only. The stored Firebase Auth session belongs to one dedicated anonymous-provider UID. Anonymous registration was enabled during provisioning and disabled again. Do not remove that UID during test account cleanup.

Live RTDB rules require the dedicated UID and anonymous provider at that branch only. All other reads and writes are denied. The root database.rules.json is a separate emulator policy. Never publish it over the demo rules. For emergency shutdown set both root permissions false with no child grants, revoke the technical session in Firebase and remove the secret in Sites, then redeploy. Avoid logging token-bearing URLs or request headers. Rotate the service identity and update the rule and secret together if exposed.

Build with node build-garden.js from the workspace root. Only sites/bloom-garden is the Sites checkout. The generated worker/index.js embeds the selected frontend assets, local Firebase SDK files and shared command policy. Do not deploy the workspace root. Run node --test tests/garden.test.js and node tests/browser.js --garden. Add --live-garden only for the public browser smoke test. Worker REST tests use fictional responses. The hosted browser test checks the Google button loads and the journal exercise works without completing an account login.

The demo fetches a whole room per authenticated operation, with a 1 MiB application limit on ordinary writes, per-account mutation limits and one-minute visible-tab polling. Read traffic can exhaust quota. Monitor Firebase usage, Auth users and Sites logs. AI key submission is disabled. No managed backup, capacity certification, child privacy review or incident coverage is implied. Keep real student records out.
