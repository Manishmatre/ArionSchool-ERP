import React, { useState } from 'react';
import api from '../../config/api';
import { useAuth } from '../../context/AuthContext';
import { Page, Card, Button, Note, Field, Status, useRecords, useAction } from '../../components/SchoolDesk';

function Assignment({ row, studentId, canSubmit, refresh }) {
  const answer = row.mySubmission;
  const [text, set] = useState(answer?.studentNotes || '');
  const action = useAction();
  const submit = () => action.run(() => api.post('/homework/submit', {
    homeworkId: row._id, studentId, studentNotes: text.trim()
  }), 'Answer submitted', refresh);
  return <Card title={row.title}>
    <Note>{row.subject?.name} · Due {row.dueDate.slice(0, 10)}</Note>
    {!!row.description && <Note>{row.description}</Note>}
    <Note>{!answer ? 'Awaiting submission' : answer.status === 'evaluated'
      ? `${answer.marksObtained} / ${row.maxMarks} marks` : answer.status === 'submitted' ? 'Submitted' : 'Revision requested'}</Note>
    {!!answer?.teacherFeedback && <Note>{answer.teacherFeedback}</Note>}
    {canSubmit && (!answer || answer.status === 'resubmit_required') ? <>
      <Field label="Your answer" multiline value={text} set={set} />
      <Status state={action} />
      <Button label={answer ? 'Submit revision' : 'Submit answer'} disabled={!text.trim() || action.busy} onPress={submit} />
    </> : !!answer?.studentNotes && <Note>{answer.studentNotes}</Note>}
  </Card>;
}

export default function HomeworkScreen() {
  const { student, isStudent } = useAuth();
  const records = useRecords(student?._id && '/homework?student=' + student._id);
  return <Page title="Homework" records={records}>
    {!student && <Note>Select a student first.</Note>}
    {records.data?.length === 0 && <Note>No assignments for this section.</Note>}
    {records.data?.map(row => <Assignment key={row._id} row={row} studentId={student._id}
      canSubmit={isStudent} refresh={records.refresh} />)}
  </Page>;
}
