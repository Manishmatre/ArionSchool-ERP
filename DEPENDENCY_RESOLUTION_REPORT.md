# Mobile dependencies · 1.0.58 build 59

## v1.0.59 build 60 • COMPLETED AND VERIFIED

The scoped override remains in place. Both audits returned zero findings again. Android Gradle debug assembly, installation, Android and iOS JavaScript exports, Expo web export, dependency alignment, Expo lint and TypeScript passed. The deployed AVD package reported versionCode 60 and versionName 1.0.59. [Device and role checks](MOBILE_E2E_TEST_REPORT.md) include the Android channel correction and the remaining external services.

## COMPLETED AND VERIFIED

The three moderate npm findings were a single dependency chain in the mobile production graph. The affected package was minimatch 10.2.6. The second finding was its direct consumer @expo/fingerprint 0.20.17. The third was the parent Expo SDK 57 package. npm classified the latter two through the dependency chain. This affects file matching in Expo build and fingerprint tooling. None of the three required native or external credentials.

The override in mobile/package.json pins only the fingerprint tool's minimatch to 11.0.19, already used by the project's glob package. The lockfile preserves ESLint's separate major. Node 22.19.0 satisfies the package engine. Recheck this override when the upstream tool updates its declared range. npm's forced resolution proposed an Expo 52 downgrade.

Advisories consulted were [glob matching](https://github.com/advisories/GHSA-g3hv-75wg-m249) and [escaping](https://github.com/advisories/GHSA-c859-jr93-m5j4).

A clean npm ci installed 781 packages. Both npm audit and npm audit --omit=dev reported zero findings. The Expo fingerprint operation processed 120 sources. Expo Doctor passed 21/21. SDK alignment, lint, TypeScript, Android prebuild, Android/iOS/web exports and six isolated session and browser checks passed. See MOBILE_E2E_TEST_REPORT.md for the separate device checks.

## BLOCKED — EXTERNAL DEPENDENCY

Provider testing still needs registered Google clients and redirect settings, payment merchant and webhook credentials, messaging sender and approved template credentials, and push delivery credentials. Store distribution requires signing access and Apple Developer or Play Console accounts. No account, payment or production change was made.
