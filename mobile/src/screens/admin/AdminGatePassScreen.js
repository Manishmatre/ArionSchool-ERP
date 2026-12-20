import React, { useState } from 'react';
import api from '../../config/api';
import { Page, Card, Button, Note, Field, Row, Status, useRecords, useAction } from '../../components/SchoolDesk';

export default function AdminGatePassScreen() {
  const [visitorName, name] = useState('');
  const [purpose, reason] = useState('');
  const [mobileNumber, phone] = useState('');
  const [inside, show] = useState(true);
  const [search, find] = useState('');
  const [confirm, choose] = useState('');
  const action = useAction();
  const records = useRecords('/visitor-pass?status=' + (inside ? 'inside' : 'checked_out'));
  const filtered = records.data?.filter(row => [row.visitorName, row.mobileNumber, row.passNumber]
    .some(v => v?.toLowerCase().includes(search.trim().toLowerCase())));
  const checkIn = () => action.run(() => api.post('/visitor-pass', {
    visitorName, purpose, mobileNumber, visitingPersonType: 'general'
  }), 'Visitor checked in', () => { name(''); phone(''); reason(''); find(''); records.refresh(); });
  return <Page title="Visitor register" records={records}>
    <Row><Button secondary={!inside} label="Inside" onPress={() => show(true)} />
      <Button secondary={inside} label="Checked out" onPress={() => show(false)} /></Row>
    {inside && <Card title="New visitor">
      <Field label="Visitor name" value={visitorName} set={name} />
      <Field label="Mobile number" value={mobileNumber} keyboardType="phone-pad" set={phone} maxLength={15} />
      <Field label="Purpose of visit" value={purpose} set={reason} />
      <Button label="Check in" disabled={action.busy || !visitorName.trim() || !purpose.trim() || !/^\+?\d{7,14}$/.test(mobileNumber)}
        onPress={checkIn} />
    </Card>}
    <Status state={action} />
    <Field label="Find visitor or pass" value={search} set={find} />
    {filtered?.length === 0 && <Note>No matching visitors.</Note>}
    {filtered?.map(row => <Card key={row._id} title={row.visitorName}>
      <Note>{row.passNumber} · {row.purpose}</Note>
      <Note>In · {new Date(row.checkInTime).toLocaleString()}</Note>
      {row.checkOutTime && <Note>Out · {new Date(row.checkOutTime).toLocaleString()}</Note>}
      {inside && (confirm === row._id ? <Row>
        <Button label="Confirm checkout" disabled={action.busy} onPress={() => action.run(() =>
          api.put(`/visitor-pass/${row._id}/checkout`, {}), 'Visitor checked out', () => { choose(''); records.refresh(); })} />
        <Button label="Cancel" secondary onPress={() => choose('')} />
      </Row> : <Button secondary label="Check out" onPress={() => choose(row._id)} />)}
    </Card>)}
  </Page>;
}
