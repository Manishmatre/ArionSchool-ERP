# Portal navigation • v2.0.188

## v2.0.190 • Runtime findings

The API returns `moduleAccess` with the login, Google sign-in and current-user payloads. The same subscription and campus switch evaluation used by the API now filters navigation, search and direct page entry. Unscoped group administrators no longer open school-specific homework, leave or communication endpoints. School administrators retain those actions. Disabled campus modules show an explanation on direct entry. The server still enforces its own permissions.

Teacher timetable, leave and homework pickers previously requested the complete protected employee directory. `GET /api/staff/choices` returns identifiers and names only, with school scope and a self-only filter for teaching and general staff. The full staff API remains restricted. The leave view now distinguishes pending self-service requests from resolved ones. Teachers no longer see timetable mutations. The profile uses the enrolled-course and generated-certificate endpoints.

The AI page checks configuration before requesting insights. Missing credentials give an explicit setup message. Generated images skip optional cloud caching when the provider is absent. Required uploads still fail explicitly. The company plan catalog now has separate empty, loading and retry states.

The school portal mixed separate path lists in the sidebar, top tabs, search, breadcrumbs and router. Prefix matching could select a sibling. The router contained 41 duplicate declarations including a transfer-certificate redirect to its own URL. A collection tab could be selected without rendering a payment desk.

## Sources of truth

- `frontend/src/navigation/routes.mjs` records each guarded page, permitted roles and nested report paths. App.jsx uses these grants for direct URLs. Old supported URLs can still resolve without duplicating a menu entry.
- `frontend/src/navigation/portal.mjs` defines the role's sections, canonical links, active page, breadcrumbs, related tabs and search destinations. Unknown roles receive no menu. Backend authorization remains mandatory.
- Company operations live in `platform-admin/src/portal.mjs`. ConsoleLayout and AuthContext share the same explicit path and grant checks. Customer support remains separate.
- School administration uses /admin and campus management uses /school. Academic setup, admissions and collection now follow the location. Teaching staff keep a classroom menu on shared school pages. Student records use /student. Parent links use the selected child's workspace and section anchors.
- Dashboard, admissions, students, academics, examinations, attendance, finance, staff, communication, documents, operations, reports and settings are separate groups. Management and generation links remain distinct. Desktop collapse state survives page changes. Mobile closes the sidebar on selection.

See [test scope](PORTAL_NAVIGATION_TEST_REPORT.md) for coverage.
