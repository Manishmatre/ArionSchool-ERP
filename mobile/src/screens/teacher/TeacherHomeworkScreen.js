import React, { useState } from 'react';
import api from '../../config/api';
import { Page, Card, Button, Note, Field, Row, Status, useRecords, useAction, today, displayName } from '../../components/SchoolDesk';

function Publish({ group, published }) {
  const [subject, choose] = useState('');
  const [title, setTitle] = useState('');
  const [description, describe] = useState('');
  const [dueDate, due] = useState(today);
  const [maxMarks, maximum] = useState('10');
  const action = useAction();
  const selected = group.subjects.find(item => item._id === subject) || group.subjects[0];
  if (!selected) return <Note>No subjects assigned to this section.</Note>;
  const save = () => action.run(() => api.post('/homework', { schoolClass: group.schoolClass, section: group.section,
    subject: selected._id, title: title.trim(), description, dueDate, assignedDate: today(), maxMarks: Number(maxMarks) }),
  'Homework published', published);
  return <>
    <Row>{group.subjects.map(s => <Button key={s._id} label={s.name} secondary={s !== selected} onPress={() => choose(s._id)} />)}</Row>
    <Field label="Assignment title" value={title} set={setTitle} maxLength={200} />
    <Field multiline label="Instructions" value={description} set={describe} />
    <Field label="Due date (YYYY-MM-DD)" value={dueDate} set={due} maxLength={10} />
    <Field label="Maximum marks" value={maxMarks} set={maximum} keyboardType="decimal-pad" />
    <Status state={action} />
    <Button label="Publish homework" disabled={!title.trim() || !dueDate || !(Number(maxMarks) > 0) || action.busy} onPress={save} />
  </>;
}

function Review({ submission, maxMarks, refresh }) {
  const [marks, setMarks] = useState('');
  const [feedback, setFeedback] = useState('');
  const action = useAction();
  const decide = status => action.run(() => api.put(`/homework/submissions/${submission._id}/evaluate`,
    { status, teacherFeedback: feedback.trim(), marksObtained: marks }), 'Review saved', refresh);
  const valid = marks.trim() && Number(marks) >= 0 && Number(marks) <= maxMarks;
  return <Card title={displayName(submission.student)}>
    <Note>{submission.studentNotes}</Note>
    {submission.status === 'submitted' ? <>
      <Field label={`Marks out of ${maxMarks}`} keyboardType="decimal-pad" value={marks} set={setMarks} />
      <Field label="Feedback" multiline value={feedback} set={setFeedback} />
      <Status state={action} />
      <Button label="Save grade" disabled={!valid || action.busy} onPress={() => decide('evaluated')} />
      <Button secondary label="Request revision" disabled={!feedback.trim() || action.busy} onPress={() => decide('resubmit_required')} />
    </> : <>
      <Note>{submission.status === 'evaluated' ? `${submission.marksObtained} / ${maxMarks} marks` : 'Revision requested'}</Note>
      {!!submission.teacherFeedback && <Note>{submission.teacherFeedback}</Note>}
    </>}
  </Card>;
}

function Answers({ row, removed }) {
  const answers = useRecords(`/homework/${row._id}/submissions`);
  const action = useAction();
  const [confirm, set] = useState(false);
  return <>
    <Status state={answers} />
    {answers.data?.map(s => <Review key={s._id} submission={s} maxMarks={row.maxMarks} refresh={answers.refresh} />)}
    {answers.data?.length === 0 && <>
      <Note>No submissions yet.</Note>
      {confirm ? <Row>
        <Button label="Confirm removal" disabled={action.busy} onPress={() =>
          action.run(() => api.delete('/homework/' + row._id), 'Removed', removed)} />
        <Button secondary label="Cancel" onPress={() => set(false)} />
      </Row> : <Button secondary label="Remove assignment" onPress={() => set(true)} />}
      <Status state={action} />
    </>}
  </>;
}

export default function TeacherHomeworkScreen() {
  const groups = useRecords('/homework/groups');
  const assignments = useRecords('/homework');
  const [section, choose] = useState('');
  const [creating, toggle] = useState(false);
  const [open, expand] = useState('');
  const group = groups.data?.find(g => g.section === section) || groups.data?.[0];
  return <Page title="Assignments" records={assignments}>
    <Status state={groups} />
    {groups.data?.length === 0 && <Note>No active classes assigned for publishing.</Note>}
    {group && <Button label={creating ? 'Cancel assignment' : 'Post homework'} onPress={() => toggle(!creating)} />}
    {creating && group && <Card title="New assignment">
      <Row>{groups.data.map(g => <Button key={g.section} label={g.name} secondary={group !== g} onPress={() => choose(g.section)} />)}</Row>
      <Publish key={group.section} group={group} published={() => { toggle(false); assignments.refresh(); }} />
    </Card>}
    {assignments.data?.length === 0 && <Note>No published assignments.</Note>}
    {assignments.data?.map(row => <Card key={row._id} title={row.title}>
      <Note>{row.schoolClass?.name} · {row.section?.name} · {row.subject?.name}</Note>
      <Note>Due {row.dueDate.slice(0, 10)} · {row.maxMarks} marks</Note>
      {!!row.description && <Note>{row.description}</Note>}
      <Button secondary label={open === row._id ? 'Close submissions' : 'Review submissions'}
        onPress={() => expand(open === row._id ? '' : row._id)} />
      {open === row._id && <Answers row={row} removed={assignments.refresh} />}
    </Card>)}
  </Page>;
}
