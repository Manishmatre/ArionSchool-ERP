import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Card, Choices, Field, Note, Page, displayName, useRecords } from '../../components/SchoolDesk';

export default function AttendanceScreen() {
  const { student } = useAuth();
  const [filter, choose] = useState('all');
  const [search, find] = useState('');
  const records = useRecords(student?._id && '/attendance/student/' + student._id);
  const data = records.data;
  const entries = data?.records || [];
  const stats = data?.statistics;
  const shown = entries.filter(item => (filter === 'all' || item.status === filter)
    && [item.date?.slice(0, 10), item.remarks, item.course?.title].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  return <Page title="Attendance history" records={records}>
    {!student && <Note>Select a student first.</Note>}
    {data && <>
      <Card title={displayName(student)}>
        {stats?.totalDays > 0 ? <>
          <Note>{stats.presentDays} present · {stats.absentDays} absent · {stats.lateDays} late</Note>
          <Note>{stats.percentage}% marked present across {stats.totalDays} records</Note>
        </> : <Note>No attendance recorded.</Note>}
      </Card>
      {!!entries.length && <>
        <Field label="Find date, course or note" value={search} set={find} />
        <Choices values={['all', 'present', 'absent', 'late', 'half_day', 'leave']} value={filter} choose={choose} />
        {!shown.length && <Note>No matching records.</Note>}
        {shown.map(item => <Card key={item._id} title={item.date.slice(0, 10)}>
          <Note>{item.status.replace('_', ' ')} · {item.session?.replace('_', ' ')}</Note>
          {!!item.course?.title && <Note>{item.course.title}</Note>}
          {!!item.remarks && <Note>{item.remarks}</Note>}
        </Card>)}
      </>}
    </>}
  </Page>;
}
