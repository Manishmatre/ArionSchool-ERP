import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../config/api';
import { Page, Card, Button, Note, Choices, Field, Status, useRecords, useAction, today, displayName } from '../../components/SchoolDesk';

export default function LeaveScreen() {
  const { isTeacher, student } = useAuth();
  const records = useRecords(isTeacher ? '/leaves' : student?._id && '/leaves?student=' + student._id);
  const action = useAction();
  const [leaveType, choose] = useState('casual');
  const [startDate, start] = useState(today);
  const [endDate, end] = useState(today);
  const [reason, change] = useState('');
  const apply = () => action.run(() => api.post('/leaves/apply', {
    applicantType: isTeacher ? 'staff' : 'student', studentId: student?._id, leaveType, startDate, endDate, reason: reason.trim()
  }), 'Leave requested', () => { change(''); records.refresh(); });
  return <Page title="Leave requests" records={records}>
    {isTeacher || student ? <Card title={isTeacher ? 'Staff leave' : displayName(student)}>
      <Choices values={['casual', 'medical', 'other']} value={leaveType} choose={choose} />
      <Field label="From (YYYY-MM-DD)" value={startDate} set={start} maxLength={10} />
      <Field label="Until (YYYY-MM-DD)" value={endDate} set={end} maxLength={10} />
      <Field label="Reason" value={reason} set={change} multiline maxLength={2000} />
      <Status state={action} />
      <Button label="Request leave" disabled={!reason.trim() || action.busy} onPress={apply} />
    </Card> : <Note>Select a student first.</Note>}
    {records.data?.map(row => <Card key={row._id} title={row.reason}>
      <Note>{row.leaveType} · {row.startDate.slice(0, 10)} – {row.endDate.slice(0, 10)}</Note>
      <Note>{row.status}</Note>
      {!!row.reviewRemarks && <Note>{row.reviewRemarks}</Note>}
    </Card>)}
    {records.data?.length === 0 && <Note>No requests yet.</Note>}
  </Page>;
}
