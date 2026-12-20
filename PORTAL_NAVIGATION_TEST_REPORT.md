# Navigation checks • v2.0.188

**COMPLETED AND VERIFIED** • `node --test backend/tests/portalNavigation.test.js` passed both registry checks. 249 distinct ERP guarded declarations matched page and role references. 15 report paths under two namespaces give 30 nested destinations. 139 unique ERP menu URLs across 17 role labels were checked for destination, grants, title, parent, active state, tabs and breadcrumb access. The company console check covers 18 route declarations and 17 menu links. These are structural checks, not 156 browser click tests.

**COMPLETED AND VERIFIED** • Built the ERP and company console with Vite. The desktop Chrome school workflow exercised sidebar collapse/expand, classes, subjects, reload, back, forward, the fee counter, direct collection URL and dashboard return. The phone workflow exercised horizontal scrolling, search, account dropdown and the mobile menu. Both use a disposable school and real local API and MongoDB for admission, bulk registration, transfer and promotion through academic year close.

Reproduce from backend with the local MongoDB executable in MONGOD_BIN, ARION_BROWSER_TEST=1 and production bundles built. Run `node scripts/isolated-check.js tests/schoolLifecycleBrowser.test.js tests/portalNavigation.test.js`. A cold start during the native C++ build hit the harness readiness timeout. Rerun separately.

**IN PROGRESS** • Rendering and interacting with every screen behind each grant in a browser is wider than the automated menu checks. The role matrix does not certify every page action.
