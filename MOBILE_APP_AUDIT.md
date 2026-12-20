# Android and iOS application audit

The single Expo SDK 57 app is v1.0.55 build 56. AppNavigator and StudentTabNavigator already have parent, teacher, school admin and student branches despite the student-only README. The parent branch has child selection, fees, bus and notices. Teacher tabs include attendance, homework and timetable. Admin tabs include approvals and gate passes. Student tabs expose courses, QR and ID cards. A route alone is not acceptance evidence.

AuthContext and config/api.js use AsyncStorage for session information, API host and selected child. Prioritize native secure storage, expiry, host and account isolation. Check the notification service against real device token registration, consent and revocation. Review offline data retention, queued work conflicts, accessibility, QR camera permissions, files, deep links and slow network behavior per role.

Prior tracker evidence covers Expo exports and Android prebuild. No signed APK, AAB or iOS archive is verified for this cycle. Legacy installers are excluded from releases. Require approved signing identities, store accounts, actual devices, provider delivery, privacy disclosures and provisioning. iOS archiving requires a Mac or authorized cloud build. No store submission is authorized.
