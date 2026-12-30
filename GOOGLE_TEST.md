# Interactive Google test on localhost

## Open registration · recommended for independent testing

For personalization and BYOK use the open launcher below. After joining, select **My Bloom** or **Sprout · AI**. Read the [key handling and test limitations](README.md#personalization-and-ai-studio) first. No provider key is needed for ordinary journal use or automated tests.

The separate open app uses the same registered Google client, local operator profile and server authentication prerequisites below. The operator is a designated report reviewer, with no automatic student or teacher profile. Start it from PowerShell in the project folder.

```powershell
$env:GOOGLE_CLOUD_PROJECT = 'learning-journey-93f5f'
$env:BLOOM_ALLOW_GOOGLE_TEST = 'yes'
npm.cmd run open
```

Open [localhost:48328](http://localhost:48328/) on this computer. Use different adult test accounts in separate browser profiles to see all roles side by side. Sign in, enter a display name and choose Student, Teacher or Parent. One profile is bound to each account for this run. Student and teacher accounts see attempts deliberately shared to the learning feed. Teacher is a self-description and carries no verified educator status. A parent sees work only after a student sends an in-app request to the correct Google address, the parent accepts and the student explicitly shares. Disconnecting removes family replies. This tests mutual sharing, not legal guardian verification.

This instance uses real Firebase Auth, with temporary local database content. It has no school endpoint. Use fictional content. No public hosting or real youth participation. The adult checkbox is a self-declaration. The default single reviewer cannot decide cases they filed, cases about their work or their own appeals. Additional independent reviewers, age and safeguarding controls, abuse prevention, retention, ongoing moderation and durable storage are outstanding.

## Separate school-based test on port 48325

Use this only for authorized adult test accounts on a trusted, single-user development machine. Firebase Authentication is live. Signing in may create a real Firebase Auth account. The RTDB emulator has temporary data and privileged local access. Never use actual student records. Closing the server discards school records, including invitations and approvals. It does not delete Auth accounts.

## Prerequisites

- Keep VS Code Live Server off. Do not open index.html. Use Node in the project terminal.
- Use the existing registered Learning Journey Web app and one approved Google test account that has already signed in to the same Firebase project. Confirm its UID and email in Firebase Authentication. The operator selects this account to administer the temporary school only.
- Firebase Admin requires authorized Application Default Credentials on this machine for user lookup and revocation checks. Browser login, a Firebase web API key and Firebase CLI login do not supply these credentials to this server. Ask the project owner to provision an approved identity with Firebase Authentication user read access for the project. No cloud database access is needed for this test. Do not download keys into this repository or put secrets in chat. Without an approved server identity, stop here.
- Use the installed Node packages, Java and existing RTDB emulator JAR. No deploy, live rules change, static web server or Auth emulator is needed. Start in a fresh PowerShell session without Firebase emulator environment overrides.

## Run

The test launcher loads the registered app's projectId, authDomain, apiKey and appId from ignored `google-web.local.json`. The live database URL is intentionally excluded. If either web environment override is set, supply both BLOOM_API_KEY and BLOOM_APP_ID or start in a fresh terminal. Enter the approved account's UID and email locally. Do not enter a password or a service account key.

On this Windows machine the launcher reads the temporary administrator's UID and email from `%LOCALAPPDATA%\Bloom\google-admin.local.json` outside the web directory. To override that selection, set both BLOOM_TEST_ADMIN_UID and BLOOM_TEST_ADMIN_EMAIL in the terminal. Remove the profile file to forget that selection. The server still requires Application Default Credentials and verifies the account before creating the temporary room.

```powershell
$env:BLOOM_ALLOW_GOOGLE_TEST = 'yes'
npm.cmd run test:google
```

Wait for the listening message, then open [Bloom](http://localhost:48325/) using localhost exactly. School TEST is prefilled. Select Continue with Google using the administrator account. The first screen should say Roster approvals. If startup refuses access, check credentials, the matching verified Google account, Java and port availability. A school access denial after login means the account has no active membership or matching invitation. Never open database rules to resolve this.

## Walkthrough

1. Use separate browser profiles for different approved adult test accounts or sign out between roles. Sessions are in memory. After refreshing, sign in again. No role switcher is provided.
2. As administrator, open Invite a school member. Create a student invitation with an invented roster label and class ID A. No email is sent. Use the page above for every account.
3. Sign in as that student, complete registration and return as administrator to approve. Invite a parent for the admitted child, then approve the registration and confirm the link. Sign in as the parent and grant test consent. Use the temporary notice identifier local-1 only for testing.
4. Repeat for a teacher assigned to A and two separate moderators. To test peer replies add another student with a different guardian and repeat the consent steps.
5. Post privately, verify absence from teacher and parent views, link a later attempt and share it with both audiences. Check isolated replies, optional challenges, reports, moderation and an appeal with a second reviewer. Unshare and revoke access. Confirm old threads do not return.
6. Stop with Ctrl+C and close the terminal. Do not leave the emulator running on a shared machine.

This path exercises the connected interface. The old standalone simulation has additional UI such as the focus timer. This test does not exercise a live RTDB, hosting, production IAM isolation or durable cleanup.
