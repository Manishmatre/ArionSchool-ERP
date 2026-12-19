# ArionexTech delivery tracker

The 19 December 2026 company-first directive supersedes the next-task ordering in earlier trackers. Baseline 7956086 has a separate console, a shared Express API and MongoDB, plus Expo and school clients. The last run established onboarding evidence for the super administrator. A page or endpoint by itself does not establish a verified workflow.

| Feature | Platform | Role | Frontend | Backend | Database | Logic | Permissions | Tests | Build | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|
| Company dashboard and reports | Company web | Super administrator | Partial | Partial | Existing | Missing date bounds, renewals, support and storage | Super admin only | Pending | Prior | DashboardPage, platformAdminController |
| Tenant management | Company web | Super administrator | Partial | Partial | Existing | Provisioning and deactivation | Partial | Onboarding passed | Prior | sessionBrowser, onboardingHttp |
| Plans and subscriptions | Company web | Finance | Partial | Partial | Existing | Lifecycle and limits incomplete | Super admin only | Partial | Prior | SchoolSubscription |
| Company finance | Company web | Finance | Partial | Partial | Embedded invoices | Payment replay and reversals pending | Super admin only | Pending | Prior | BillingPage |
| Employee permissions | Company web | Company owner | Global account list | Partial | User | No separate employee scope | Missing | Pending | Prior | UsersPage |
| CRM | Company web | Sales | Partial | Partial | PlatformLead | Conversion verified, assignment and follow-up incomplete | Super admin only | Partial | Prior | LeadsPage |
| Support | Company web | Support | Missing | Missing | Missing | Missing | Missing | Pending | Pending | School maintenance is a separate workflow |
| Communication | Company web | Operations | Partial | Partial | Notification | Campaign scheduling and delivery pending | Super admin only | Pending | Prior | SettingsPage |
| Integrations | Company web | Technical | Partial | Partial | PlatformConfig | Provider checks pending | Super admin only | Pending | Prior | DomainsPage |
| Monitoring | Company web | Technical | Partial | Partial | LoginActivity | Alerts and job history pending | Super admin only | Partial | Prior | Local encrypted database restore verified |
| Settings | Company web | Owner | Partial | Partial | PlatformConfig | Configuration validation pending | Super admin only | Pending | Prior | SettingsPage |
| School ERP | School web | School roles | Partial | Partial | Existing | See development tracker | Partial | Prior evidence | Prior | Resume after company phase |
| Parent, teacher, student and school administrator | Android and iOS | School roles | Partial | Partial | Existing | Role journeys pending | Partial | No device acceptance | Android JS only | Awaiting stable API |
| Release | All | Operators | Pending | Pending | Pending | No production deployment | Review required | Pending | Pending | See RELEASE_READINESS.md |
