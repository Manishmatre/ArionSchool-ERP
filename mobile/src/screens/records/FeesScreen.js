import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Page, Card, Note, Field, Status, useRecords, displayName, today } from '../../components/SchoolDesk';

const money = n => '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function SchoolReport() {
  const daily = useRecords('/school-fees/reports/daily-collection?date=' + today());
  const outstanding = useRecords('/school-fees/defaulters');
  const [search, find] = useState('');
  return <Page title="Fee collections" records={{ ...daily, refresh: () => { daily.refresh(); outstanding.refresh(); } }}>
    {daily.data && <Card title="Collected today"><Note>{money(daily.data.totalCollected)} · {daily.data.count} receipts</Note>
      {Object.entries(daily.data.byPaymentMethod).map(([method, amount]) => <Note key={method}>{method} · {money(amount)}</Note>)}
    </Card>}
    <Card title="Outstanding dues">
      <Status state={outstanding} />
      <Field label="Search by name or student ID" value={search} set={find} />
      {outstanding.data?.length === 0 && <Note>No outstanding dues.</Note>}
      {outstanding.data?.filter(({ student }) => [displayName(student), student.studentId].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
        .map(({ student, totalPending }) => <Note key={student._id}>{displayName(student)} · {student.studentId} · {money(totalPending)}</Note>)}
    </Card>
  </Page>;
}

export default function FeesScreen() {
  const { student, isAdmin } = useAuth();
  const records = useRecords(student?._id && '/school-fees/student/' + student._id);
  if (isAdmin) return <SchoolReport />;
  const data = records.data;
  return <Page title="Fees and receipts" records={records}>
    {!student && <Note>Select a student first.</Note>}
    {data && <>
      <Card title={displayName(student)}>
        <Note>Total due · {money(data.summary.totalDue)}</Note>
        <Note>Paid · {money(data.summary.totalPaid)}</Note>
        <Note>Outstanding · {money(data.summary.totalPending)}</Note>
      </Card>
      <Card title="Charges">
        {!data.obligations.length && <Note>No charges posted.</Note>}
        {data.obligations.map(row => <Note key={row._id}>{row.component} · {money(row.amountPending)} pending {row.dueDate && 'by ' + row.dueDate.slice(0, 10)}</Note>)}
      </Card>
      <Card title="Receipts">
        {!data.receipts.length && <Note>No receipts issued.</Note>}
        {data.receipts.map(row => <Note key={row._id}>{row.receiptNumber} · {money(row.amount)} · {row.paymentMethod} · {row.paidAt?.slice(0, 10)}</Note>)}
      </Card>
      {!!data.concessions.length && <Card title="Approved concessions">
        {data.concessions.map(row => <Note key={row._id}>{row.applicableComponent} · {row.concessionType === 'percentage' ? row.value + '%' : money(row.value)}</Note>)}
      </Card>}
    </>}
  </Page>;
}
