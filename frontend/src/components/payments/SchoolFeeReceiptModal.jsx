import React, { useRef } from 'react';
import { FiPrinter, FiX, FiCheckCircle } from 'react-icons/fi';
import { TbCurrencyRupee } from 'react-icons/tb';
import { Button, Badge } from '../ui';
import { formatCurrency } from '../../utils/dashboard';

// Helper to convert number to Indian currency words
function numberToWords(num) {
  if (!num || isNaN(num)) return 'Zero Rupees Only';
  const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const n = ('000000000' + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
  if (!n) return '';
  let str = '';
  str += (n[1] != 0) ? (a[Number(n[1])] || b[n[1][0]] + ' ' + a[n[1][1]]) + 'Crore ' : '';
  str += (n[2] != 0) ? (a[Number(n[2])] || b[n[2][0]] + ' ' + a[n[2][1]]) + 'Lakh ' : '';
  str += (n[3] != 0) ? (a[Number(n[3])] || b[n[3][0]] + ' ' + a[n[3][1]]) + 'Thousand ' : '';
  str += (n[4] != 0) ? (a[Number(n[4])] || b[n[4][0]] + ' ' + a[n[4][1]]) + 'Hundred ' : '';
  str += (n[5] != 0) ? ((str != '') ? 'and ' : '') + (a[Number(n[5])] || b[n[5][0]] + ' ' + a[n[5][1]]) : '';
  return str.trim() + ' Rupees Only';
}

const SingleReceiptSlip = ({ receipt, copyTitle }) => {
  const student = receipt.student || {};
  const personal = student.personalInfo || {};
  const parent = student.parentInfo || student.guardianInfo || {};
  const className = receipt.schoolClass?.name || student.schoolClass?.name || 'Class 10';
  const sectionName = student.section?.name || 'A';
  const sessionName = receipt.academicSession?.sessionName || '2026 - 2027';
  const campus = receipt.franchise || {};
  const breakdown = receipt.breakdown && receipt.breakdown.length > 0
    ? receipt.breakdown
    : [{ component: 'Tuition & Academic Term Fee', amount: receipt.amount }];

  const amountInWords = numberToWords(receipt.amount);

  return (
    <div className="border-2 border-slate-800 p-4 sm:p-5 rounded-lg bg-white text-slate-900 font-sans text-xs relative">
      {/* Top Banner with Copy Badge */}
      <div className="flex items-start justify-between border-b-2 border-slate-900 pb-2 mb-3">
        <div className="flex items-center gap-3">
          {campus.logo ? (
            <img src={campus.logo} alt="School Logo" className="w-10 h-10 object-contain rounded" />
          ) : (
            <div className="w-10 h-10 rounded bg-primary-800 text-white flex items-center justify-center font-black text-sm">
              <img src="/arionschool.svg" alt="ArionSchool ERP" className="w-full h-full" />
            </div>
          )}
          <div>
            <h2 className="text-sm sm:text-base font-black tracking-tight uppercase text-slate-900">
              {campus.name || 'ArionSchool ERP'}
            </h2>
            <p className="text-[10px] text-slate-600 font-medium leading-tight">
              {campus.address || 'Institutional Campus, Knowledge Park, Jabalpur, M.P.'}
            </p>
            <p className="text-[9px] text-slate-500">
              CBSE Affiliation No: 24108 · School Code: 1042 · Ph: +91 98765 43210
            </p>
          </div>
        </div>

        <div className="text-right">
          <span className="inline-block bg-slate-900 text-white font-bold text-[10px] uppercase px-2.5 py-0.5 rounded tracking-wider">
            {copyTitle}
          </span>
          <p className="font-mono text-xs font-bold text-slate-900 mt-1">
            {receipt.receiptNumber}
          </p>
          <p className="text-[10px] text-slate-500">
            {receipt.paidAt ? new Date(receipt.paidAt).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN')}
          </p>
        </div>
      </div>

      {/* Student Details Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-2.5 rounded border border-slate-200 mb-3 text-[11px]">
        <div>
          <span className="text-slate-500 block text-[9px] uppercase font-bold">Student Name</span>
          <span className="font-bold text-slate-900">
            {personal.firstName} {personal.lastName || ''}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block text-[9px] uppercase font-bold">Admission No / ID</span>
          <span className="font-mono font-semibold text-slate-900">
            {student.admissionNumber || student.studentId || 'ARN-STU-1024'}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block text-[9px] uppercase font-bold">Class &amp; Section</span>
          <span className="font-bold text-slate-900">
            {className} - {sectionName} {student.rollNumber ? `(Roll: ${student.rollNumber})` : ''}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block text-[9px] uppercase font-bold">Father / Guardian</span>
          <span className="font-semibold text-slate-800">
            {parent.fatherName || parent.guardianName || 'Rajesh Sharma'}
          </span>
        </div>
      </div>

      {/* Itemized Table */}
      <table className="w-full text-left text-[11px] border border-slate-300 border-collapse mb-2.5">
        <thead className="bg-slate-100 font-bold uppercase text-[9px] text-slate-700">
          <tr>
            <th className="border border-slate-300 px-2 py-1 w-8 text-center">#</th>
            <th className="border border-slate-300 px-2 py-1">Fee Particulars / Category</th>
            <th className="border border-slate-300 px-2 py-1 text-right w-28">Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          {breakdown.map((item, idx) => (
            <tr key={idx} className="even:bg-slate-50/50">
              <td className="border border-slate-300 px-2 py-1 text-center font-mono text-[10px]">{idx + 1}</td>
              <td className="border border-slate-300 px-2 py-1 font-medium text-slate-800">{item.component}</td>
              <td className="border border-slate-300 px-2 py-1 text-right font-mono font-semibold text-slate-900">
                {formatCurrency(item.amount)}
              </td>
            </tr>
          ))}
          {receipt.lateFinePaid > 0 && (
            <tr className="bg-amber-50/40">
              <td className="border border-slate-300 px-2 py-1 text-center font-mono text-[10px]">*</td>
              <td className="border border-slate-300 px-2 py-1 font-medium text-amber-900">Late Payment Surcharge / Fine</td>
              <td className="border border-slate-300 px-2 py-1 text-right font-mono font-semibold text-amber-900">
                +{formatCurrency(receipt.lateFinePaid)}
              </td>
            </tr>
          )}
          {receipt.concessionApplied > 0 && (
            <tr className="bg-emerald-50/40">
              <td className="border border-slate-300 px-2 py-1 text-center font-mono text-[10px]">*</td>
              <td className="border border-slate-300 px-2 py-1 font-medium text-emerald-900">Less: Approved Scholarship / Concession</td>
              <td className="border border-slate-300 px-2 py-1 text-right font-mono font-semibold text-emerald-900">
                -{formatCurrency(receipt.concessionApplied)}
              </td>
            </tr>
          )}
          <tr className="bg-slate-100 font-black text-xs text-slate-900">
            <td colSpan={2} className="border border-slate-300 px-2 py-1.5 text-right uppercase">
              Total Amount Received:
            </td>
            <td className="border border-slate-300 px-2 py-1.5 text-right font-mono text-sm font-black text-primary-800">
              {formatCurrency(receipt.amount)}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Amount in words & payment details */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 bg-slate-50 p-2 rounded border border-slate-200 text-[10px] mb-4">
        <div>
          <span className="text-slate-500 font-bold uppercase text-[9px]">Amount in Words: </span>
          <span className="font-bold text-slate-900 italic">{amountInWords}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-500 font-bold uppercase text-[9px]">Mode:</span>
          <Badge variant="primary" size="xs" className="uppercase font-bold">
            {receipt.paymentMethod || 'Cash'}
          </Badge>
          {receipt.gatewayPaymentId && (
            <span className="font-mono text-[9px] text-slate-600">
              Ref: {receipt.gatewayPaymentId}
            </span>
          )}
        </div>
      </div>

      {/* Signatures Row */}
      <div className="grid grid-cols-3 gap-4 pt-3 border-t border-dashed border-slate-400 text-center text-[10px] text-slate-600">
        <div>
          <div className="h-6"></div>
          <div className="border-t border-slate-400 pt-0.5 font-bold text-slate-800">Depositor Signature</div>
        </div>
        <div>
          <div className="h-6"></div>
          <div className="border-t border-slate-400 pt-0.5 font-bold text-slate-800">Cashier / Fee Desk</div>
        </div>
        <div>
          <div className="h-6"></div>
          <div className="border-t border-slate-400 pt-0.5 font-black text-slate-900">Authorized Signatory / Seal</div>
        </div>
      </div>
    </div>
  );
};

const SchoolFeeReceiptModal = ({ isOpen, onClose, receipt }) => {
  const printRef = useRef(null);

  if (!isOpen || !receipt) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Modal Controls Toolbar */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between no-print">
          <div className="flex items-center gap-2">
            <TbCurrencyRupee className="w-5 h-5 text-emerald-600" />
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Official School Fee Receipt — {receipt.receiptNumber}
              </h3>
              <p className="text-[11px] text-slate-500">
                Triple-copy voucher (Student Copy, School Copy, Bank Copy)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="primary" size="xs" icon={FiPrinter} onClick={handlePrint}>
              Print / Save PDF
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
            >
              <FiX className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Receipt Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6" ref={printRef} id="printable-receipt">
          {/* Copy 1: Student Copy */}
          <SingleReceiptSlip receipt={receipt} copyTitle="Student Copy" />

          {/* Perforated Divider */}
          <div className="relative flex items-center justify-center my-3">
            <div className="border-t-2 border-dashed border-slate-300 w-full"></div>
            <span className="absolute bg-white px-3 text-[10px] text-slate-400 font-bold uppercase tracking-wider">
              ✂ Perforate Here / Tear Off
            </span>
          </div>

          {/* Copy 2: School Copy */}
          <SingleReceiptSlip receipt={receipt} copyTitle="School / Accounts Copy" />

          {/* Perforated Divider */}
          <div className="relative flex items-center justify-center my-3">
            <div className="border-t-2 border-dashed border-slate-300 w-full"></div>
            <span className="absolute bg-white px-3 text-[10px] text-slate-400 font-bold uppercase tracking-wider">
              ✂ Perforate Here / Bank Copy
            </span>
          </div>

          {/* Copy 3: Bank Copy */}
          <SingleReceiptSlip receipt={receipt} copyTitle="Bank / Audit Copy" />
        </div>
      </div>
    </div>
  );
};

export default SchoolFeeReceiptModal;
