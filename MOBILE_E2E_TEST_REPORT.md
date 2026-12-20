# Android and mobile acceptance • v1.0.59 build 60

## COMPLETED AND VERIFIED

The separate Android grading run passed 2/2 including its parent test. It created the assignment and submission through authenticated local API requests, then the teacher opened the answer in the app, entered 9 out of 10 and feedback, and saved. MongoDB contained the matching score and feedback. The student reopened the app after a force-stop, restored the signed-in account, saw the same grade and comment, then signed out and restarted to the login screen. These are homework grades. Exam marks entry is tracked separately below.

## COMPLETED AND VERIFIED

The four roles share one Expo SDK 57 application. A clean Android prebuild in an isolated local build directory produced an x86_64 debug APK. Installed on ArionQA188, a Pixel 5 Android 15 API 35 emulator with WHPX. The login form, actions, navigation, keyboard, status text and screenshots came from the running native app via ADB. The real school API used a new temporary loopback MongoDB replica set for each run. Only isolated test accounts were used.

| Experience | 720 × 1440 at 300 dpi | 840 × 1680 at 280 dpi |
| --- | --- | --- |
| Teacher | Login, classroom register, record attendance, publish an assignment, verify attendance and teacher IDs in MongoDB | Assigned Monday subject, notices, staff leave request and pending database record |
| Student | Login, answer the teacher’s assignment, verify the persisted submission, Android Back and Home, resume | Attendance, fees, report cards, online exams, practice, online classes, course access and profile |
| Parent | Login, switch between linked children, verify fee balance and the teacher’s attendance, disconnect API, refresh, reconnect and retry, file leave and confirm pending status | Timetable and matching subject, homework, report cards, certificates and school notices |
| School administrator | Login, open approvals, review and reject the parent’s request, verify the same record changed in MongoDB | Fee summary, approve a concession and a verified admission, verify the payment stage and absence of premature student conversion |

All four users signed out and reopened to the login screen in the wider run. The connected workflow passed 1/1 and the four additional cases and their parent test passed 5/5. The initial test caught an Android notification issue where Expo looked for three nonexistent custom sounds. Omitted the custom sound setting so the channels use the platform default. The rerun showed no missing sound errors.

On the exported mobile web build 6/6 session and role checks passed. The suite covers device-store adapters, session restoration and revocation, stale responses, school switching, child isolation, invalid leave dates and conflicts, rejected unauthorized actions, assignment removal and revision, resubmission and grading, concessions, attendance synchronization and visitor check-in and release. Teacher staff choices are restricted to their own identifier and name. Teacher access to the full directory and family access to staff choices were denied.

## Reproducibility

From the backend, run `node scripts/isolated-check.js scripts/android-school.cjs` with the disposable ArionQA188 emulator on port 5568 and the debug APK installed. Start Expo Metro on 8188 with `EXPO_PUBLIC_API_HOST=http://127.0.0.1:5188` and no live credentials. The test verifies the emulator name and disposable database before changing state. It clears only this test app on the designated emulator between users. Set `ARION_DEVICE_CHECKS=office,teaching,family,study` for the wider run. Set it to `grading` for the independent grading check. The test stores screenshots under ignored backend/logs. Use the local MongoDB binary via MONGOD_BIN. The Expo web suite uses the current export in the historical dist/verified187 test path.

## IN PROGRESS

- Blank lists for notices, courses, scheduled exams, reports and certificates exercise the empty state only. Verify populated exam schedules, teacher marks entry, student results and opening actual issued report cards on Android.
- Session restoration rechecks the current account. A separate refresh-token exchange is not implemented. Reconnection used an explicit Retry. Offline record access, queued edits and background synchronization have not been verified.
- Verify physical camera and duplicate QR scans, two-way messaging, populated payment history and receipt files. Verify account changes during expiry. Real device, iOS and long-running background behavior are outside this emulator run.
- The native administrator workspace supports daily operations and approvals. Full student and employee editing, teacher allocation, class setup, timetable editing, examinations, reports and school settings remain web workflows. The native checks do not certify those functions.
- Emulator startup showed a system UI timeout. One ADB session lost its connection and a later host clock jump interrupted a run. Repeated the affected tasks without weakening assertions. UI automation occasionally reported an empty tree while starting an activity and retried. The app handled a version-check network warning during test service transitions.

## BLOCKED — EXTERNAL DEPENDENCY

Real Google sign-in, online payment and webhook settlement, push, SMS, WhatsApp, live email delivery, remote file storage, production signing and store distribution require the respective external accounts and configuration. No real charges, delivery or store releases occurred.
