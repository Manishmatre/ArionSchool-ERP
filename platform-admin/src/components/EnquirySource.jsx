export default function EnquirySource({ lead }) {
  const enquiry = lead.enquiry;
  if (!enquiry?.intent) return null;
  const label = { demo: 'Demo request', contact: 'Contact request', quote: 'Quote request' }[enquiry.intent];
  return <p className="mt-1 break-words text-xs text-slate-600">
    <strong className="text-brand-700">{label}</strong>
    {' · '}{[lead.offerCode === 'SCHOOL_FIRST_YEAR' ? 'First-Year Launch Offer' : enquiry.plan, enquiry.page, enquiry.channel, enquiry.medium, enquiry.campaign].filter(Boolean).join(' · ')}
  </p>;
}
