import React, { useState } from 'react';
import api from '../../config/api';
import { Page, Card, Button, Note, Field, Row, Status, useRecords, useAction, displayName } from '../../components/SchoolDesk';

function Decision({ row, kind, decided }) {
  const leave = kind === 'leave';
  const action = useAction();
  const [remarks, set] = useState('');
  const [decision, choose] = useState('');
  const review = () => action.run(() => leave
    ? api.put(`/leaves/${row._id}/review`, { status: decision === 'approve' ? 'approved' : 'rejected', reviewRemarks: remarks })
    : api.post('/workflows/action', { moduleType: kind, itemId: row._id, action: decision, remarks }),
  'Decision saved', decided);
  return <Card title={row.fullName || displayName(row.student || row.staff)}>
    {leave ? <Note>{row.leaveType} leave · {row.startDate.slice(0, 10)} – {row.endDate.slice(0, 10)}</Note>
      : kind === 'admission' ? <Note>{row.schoolClass?.name || row.course} · Documents verified. Approval advances to fees.</Note>
      : <Note>{row.applicableComponent} concession · {row.concessionType === 'percentage' ? row.value + '%' : '₹' + row.value}</Note>}
    {!!row.reason && <Note>{row.reason}</Note>}
    <Field label="Review note" value={remarks} set={set} maxLength={2000} />
    <Status state={action} />
    {decision ? <Row>
      <Button label={'Confirm ' + decision} disabled={action.busy} onPress={review} />
      <Button label="Cancel" secondary disabled={action.busy} onPress={() => choose('')} />
    </Row> : <Row>
      <Button label="Approve" onPress={() => choose('approve')} />
      <Button label="Reject" secondary onPress={() => choose('reject')} />
    </Row>}
  </Card>;
}

export default function AdminApprovalsScreen() {
  const [kind, set] = useState('leave');
  const leave = kind === 'leave';
  const records = useRecords(leave ? '/leaves?status=pending' : '/workflows/pending');
  const rows = leave ? records.data : records.data?.[kind + 's'];
  return <Page title="Awaiting review" records={records}>
    <Row>
      <Button label="Leave" secondary={!leave} onPress={() => set('leave')} />
      <Button label="Fee concessions" secondary={kind !== 'concession'} onPress={() => set('concession')} />
      <Button label="Admissions" secondary={kind !== 'admission'} onPress={() => set('admission')} />
    </Row>
    {rows?.length === 0 && <Note>No pending requests.</Note>}
    {rows?.map(row => <Decision key={row._id} row={row} kind={kind} decided={records.refresh} />)}
  </Page>;
}
