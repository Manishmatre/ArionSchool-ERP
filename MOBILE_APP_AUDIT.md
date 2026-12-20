# Android and iOS application audit

## v1.0.57 build 58 · paired API v2.0.187 · local Chrome and API verification

### What changed

The mobile app uses the current child's student record for family requests. Staff and administrators open the register rather than a student history page. Teachers can save each status or mark remaining students present, publish an assignment, withdraw an unanswered assignment and review text responses. A returned answer can be resubmitted. A completed grade is read-only. Parents can see results, check dues, switch children and request leave. The fee report uses recorded charges, receipts and daily totals. A missing bus location is shown as unavailable. Live device telemetry is outside the test scope.

Administrators can review leave, pending concessions and verified applications. Approval sends the application to fee review. Seat assignment still occurs in the admissions workflow. Gate staff can issue, search for and check out visitor passes. The web approval screen shows the applicant, grade and phone from the admission record and the student or staff name on leave requests.

### API and database

- GET /api/homework/groups returns the teacher's active sections and subjects or all sections available to the school administrator. GET /api/homework and /api/timetable accept the linked student ID. Homework creation resolves the signed-in teacher. Submission, evaluation, withdrawal and listing enforce campus and ownership. The existing unique submission index is reused.
- GET /api/leaves, POST /api/leaves/apply and PUT /api/leaves/:id/review share school and applicant checks. The alternative /api/workflows/action route uses the same leave review handler. Only pending decisions can be made. Approval and attendance are written in a MongoDB transaction. Existing attendance takes precedence if approval would erase a recorded presence. A daily register cannot overwrite approved leave.
- LeaveApplication.reservedDays holds one key per school, applicant and date. The unique sparse index prevents concurrent overlaps. Rejection releases the keys. Legacy applications are covered by the range query. No data backfill is required. Install the reservedDays_1 index before enabling concurrent applications on a deployment with automatic index creation disabled. Transactions require a replica set. FeeConcession.reviewRemarks stores the decision note separately from the original reason.
- GET /api/workflows/pending reads verified Admission records, pending leave and concessions. Actions match the school and current status. GET /api/transport/live-fleet, /vehicles, /routes and /allocations restrict family reads to active allocations. Fee, notice, school record and visitor workflows use their existing APIs.

### Reproduction and limits

Run `npx expo lint`, `npx tsc --noEmit`, `npx expo-doctor`, `npx expo install --check` and `npx expo export --platform all --max-workers 2 --output-dir dist/verified187` from mobile. In backend, configure MONGOD_BIN for the local test binary and run `node scripts/isolated-check.js scripts/check-mobile-session.cjs`. The export location in this entry supersedes the v1.0.56 instructions. The tests create isolated school records. Chrome uses the exported web application and the actual HTTP server. The script rejects unexpected HTTP failures and browser exceptions. Its negative authorization checks use separate HTTP calls.

Android, iOS and web bundles built. Expo Doctor passed 21/21. Full JavaScript type checking and mobile lint passed. The mobile suite passed 6/6 including seven role and concurrency scenarios inside its Chrome test. Academic screens without assigned content were checked for successful loading and truthful empty states. No claim of running a live class, sitting a timed exam or sharing a file on hardware. Physical devices, signed packages, camera, platform file handoff, notification delivery and provider callbacks remain pending. The optional iOS Google button requires EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID and a registered callback. Keep the installed application identifiers stable. No signed package or store listing was published.

## v1.0.56 build 57 · paired API v2.0.185 · IN PROGRESS

### Sessions

The app discards legacy plaintext credentials, cached profile and selected pupil on startup. Existing mobile users sign in again once. On Android and iOS the app keeps the credential, account identity, school API origin and selected child in expo-secure-store. A separate non-secret installation marker prevents restoration when only a keychain entry survives. Expo web uses memory. The server profile check must succeed before rendering an authenticated session. A failed connection leaves the sign-in screen available. A revoked session clears storage, while an unrelated provider 401 triggers identity verification first. Password and Google login share the same session handler. The API currently issues one expiring token. Automatic token renewal remains open. See the [SDK 57 storage reference](https://docs.expo.dev/versions/v57.0.0/sdk/securestore.md).

### School records and dashboard

The administrator home tab now requests reports, daily attendance, pending leave, visitors on campus and unread notices. Empty attendance is unknown. Counts no longer default to 240 pupils or 97% attendance. The school-bound session remounts navigation when a parent switches children. The three record screens request the selected child's metadata and keep credentials out of download and share links. Native save and share pass a temporary file to the platform sheet. File handoff and cleanup need device checks. Removed generated ID numbers, grades, dates and the external ID QR request. Official ID images remain available through the school API.

The existing /api/id-cards, /api/student-certificates and /api/marksheets routes now check the actual pupil and issuing school on /my, /preview/:id and /download/:id. A family needs a verified link. Mobile number matches alone grant no access. Legacy rows without a school field use the student relationship. Revoked cards and certificates are excluded, list responses omit raw files and storage URLs and reads are marked private, no-store. Marksheet deletion uses the same scope. Existing records are retained. Ensure school offices verify missing family links before rollout.

### Evidence and limitations

Build from mobile with `npx expo export --platform all --max-workers 2 --output-dir dist/verified185`. With a disposable mongod executable configured, run `node scripts/isolated-check.js scripts/check-mobile-session.cjs` in backend. The suite exercises the shared client against the API, uses in-memory test adapters for device persistence and loads the real Expo web bundle in Chrome at 390 × 844. Browser traffic stays inside the harness. It checks login, the school identity, authenticated dashboard requests and loss of the in-memory web session on reload. The provider failure case simulates one upstream failure. The additional API suite is backend/tests/schoolDocumentsHttp.test.js.

No Android device was attached. No iOS archive, signed APK, AAB, store listing, notification delivery or native camera run was produced. Retained the existing package IDs for upgrade compatibility. Gate both stores on account provisioning, privacy review, actual device acceptance of secure persistence and file sharing, background behavior, provider login, offline policy and full parent, student, teacher and school role journeys.

### Repeatable mobile checks

In mobile, run `npx expo install --check` followed by `npx expo lint`. Full lint still fails in other screens and services. The targeted commands used for this JavaScript codebase are below. The TypeScript check covers the shared session and document service layer and AuthContext with implicit JavaScript types allowed. It does not certify the entire application.

```powershell
npx.cmd tsc --noEmit --noImplicitAny false --useUnknownInCatchVariables false --allowJs --checkJs --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --jsx react-jsx src/services/schoolSession.mjs src/services/schoolFiles.js src/services/deliver.native.js src/services/deliver.js src/services/vault.native.js src/services/vault.js src/services/useSchoolDocuments.js src/config/api.js src/context/AuthContext.js
npx.cmd eslint src/config/api.js src/context/AuthContext.js src/navigation/AppNavigator.js src/screens/records/CertificatesScreen.js src/screens/records/MarksheetsScreen.js src/screens/records/IdCardScreen.js src/services/deliver*.js src/services/schoolFiles.js src/services/schoolSession.mjs src/services/useSchoolDocuments.js src/services/vault*.js src/screens/dashboard/AdminDashboardView.js src/navigation/StudentTabNavigator.js
npm.cmd audit --omit=dev
```

The mobile production audit went from 12 findings (one critical, five high, six moderate) to three moderate findings after compatible updates and SDK 57 alignment. The remaining chain is minimatch, @expo/fingerprint and expo. Evaluate a supported update and retest before release. Do not apply the suggested breaking SDK downgrade.

## Baseline before this checkpoint

The single Expo SDK 57 app is v1.0.55 build 56. AppNavigator and StudentTabNavigator already have parent, teacher, school admin and student branches despite the student-only README. The parent branch has child selection, fees, bus and notices. Teacher tabs include attendance, homework and timetable. Admin tabs include approvals and gate passes. Student tabs expose courses, QR and ID cards. A route alone is not acceptance evidence.

AuthContext and config/api.js use AsyncStorage for session information, API host and selected child. Prioritize native secure storage, expiry, host and account isolation. Check the notification service against real device token registration, consent and revocation. Review offline data retention, queued work conflicts, accessibility, QR camera permissions, files, deep links and slow network behavior per role.

Prior tracker evidence covers Expo exports and Android prebuild. No signed APK, AAB or iOS archive is verified for this cycle. Legacy installers are excluded from releases. Require approved signing identities, store accounts, actual devices, provider delivery, privacy disclosures and provisioning. iOS archiving requires a Mac or authorized cloud build. No store submission is authorized.
