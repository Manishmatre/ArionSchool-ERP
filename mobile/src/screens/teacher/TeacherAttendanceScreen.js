import React, { useState } from 'react';
import api from '../../config/api';
import { Page, Card, Button, Note, Choices, Field, Row, Status, useRecords, useAction, today } from '../../components/SchoolDesk';

const statuses = ['present', 'absent', 'late', 'half_day', 'leave'];

function Register({ group, date }) {
  const { schoolClass, section } = group;
  const roster = useRecords(`/attendance/school-daily?schoolClass=${schoolClass}&section=${section}&date=${date}`);
  const [changes, set] = useState({});
  const action = useAction();
  const students = roster.data || [];
  const records = students.map(({ studentId, status, remarks }) => ({ studentId, status: changes[studentId] || status, remarks }));
  const remaining = records.filter(row => !statuses.includes(row.status)).length;
  const save = () => action.run(() => api.post('/attendance/school-daily', { schoolClass, section, date, records }),
    'Attendance saved', () => { set({}); roster.refresh(); });
  return <>
    <Status state={roster} />
    {roster.data && !students.length && <Note>No active students in this section.</Note>}
    {!!students.length && <>
      <Note>{students.length} enrolled · {remaining} unmarked</Note>
      {!!remaining && <Button secondary label="Mark remaining present" onPress={() =>
        set({ ...changes, ...Object.fromEntries(records.filter(r => r.status === 'unmarked').map(r => [r.studentId, 'present'])) })} />}
      {students.map((student, i) => <Card key={student.studentId} title={student.name}>
        <Note>{student.studentCode} · {records[i].status.replace('_', ' ')}</Note>
        <Choices values={statuses} value={records[i].status} choose={value => set({ ...changes, [student.studentId]: value })} />
      </Card>)}
      <Button label="Save attendance" disabled={remaining > 0 || action.busy || !Object.keys(changes).length} onPress={save} />
    </>}
    <Status state={action} />
  </>;
}

export default function TeacherAttendanceScreen() {
  const groups = useRecords('/homework/groups');
  const [selected, choose] = useState('');
  const [date, setDate] = useState(today);
  const group = groups.data?.find(item => item.section === selected) || groups.data?.[0];
  return <Page title="Class register" records={groups}>
    {groups.data?.length === 0 && <Note>No active sections assigned.</Note>}
    {group && <>
      <Row>{groups.data.map(g => <Button key={g.section} label={g.name} secondary={group !== g} onPress={() => choose(g.section)} />)}</Row>
      <Field label="Date (YYYY-MM-DD)" value={date} set={setDate} maxLength={10} />
      {/^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date)
        ? <Register key={group.section + date} date={date} group={group} /> : <Note>Enter a valid attendance date.</Note>}
    </>}
  </Page>;
}
