const getMarksheetNumberForStudent = (student, fallbackYear = new Date().getFullYear(), certificateNumber = '') => {
  const certificateMatch = String(certificateNumber || '').trim().match(/^(?:SES|ARION)-CERT-(\d{4})-(\d+)$/i);
  if (certificateMatch) {
    return `ARION-MARKS-${certificateMatch[1]}-${certificateMatch[2]}`;
  }

  const candidates = [student?.enrollmentNumber, student?.studentId];
  for (const candidate of candidates) {
    const match = String(candidate || '').trim().match(/(?:SES|ARION)-(?:ENR|STU)-(\d{4})-(\d+)$/i);
    if (match) return `ARION-MARKS-${match[1]}-${match[2]}`;
  }

  const id = String(student?._id || '');
  const serial = id.slice(-4).replace(/\D/g, '').padStart(4, '0').slice(-4);
  return `ARION-MARKS-${fallbackYear}-${serial}`;
};

module.exports = { getMarksheetNumberForStudent };
