import Layout from '../components/Layout';
import DashboardAiInsights from '../components/ai/DashboardAiInsights';

export default function AiInsightsPage() {
  return (
    <Layout title="AI Insights" breadcrumbs="School / AI Insights">
      <div className="space-y-4">
        <section className="rounded-2xl border border-primary-100 bg-gradient-to-r from-primary-50 via-white to-indigo-50 p-5 sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">School intelligence</p>
          <h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">AI Operational Insights</h1>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
            Review attendance, fee trends, operational alerts, and recommended actions in one place.
          </p>
        </section>
        <DashboardAiInsights />
      </div>
    </Layout>
  );
}
