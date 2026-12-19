const names = {
  fees: 'Fees and receipts', exams: 'Exams and results', attendance: 'Attendance', aiCopilot: 'AI assistant',
  certificates: 'Certificates', seating: 'Seating', library: 'Library', transport: 'Transport',
  lms: 'Online classes and homework', hostel: 'Hostel', payroll: 'Payroll', parentPortal: 'Parent portal'
};
export const moduleName = key => names[key] || key;
