import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { Page, Card, Row, Button, Note, Status, displayName, useRecords } from '../../components/SchoolDesk';

/** @type {[string, string, React.ComponentProps<typeof Ionicons>["name"]][]} */
const teacherTools = [
  ['Class register', 'TeacherAttendanceTab', 'checkbox'], ['Assignments', 'TeacherHomeworkTab', 'book'],
  ['My schedule', 'TimetableTab', 'time'], ['Staff leave', 'Leave', 'calendar'],
  ['School notices', 'Notices', 'mail'], ['Events', 'EventsCalendar', 'today']
];
/** @type {[string, string, React.ComponentProps<typeof Ionicons>["name"]][]} */
const familyTools = [
  ['Homework', 'Homework', 'book'], ['Attendance', 'Attendance', 'checkbox'],
  ['Timetable', 'Timetable', 'time'], ['Leave requests', 'Leave', 'calendar'],
  ['Fees and receipts', 'Fees', 'wallet'], ['Report cards', 'Marksheets', 'stats-chart'],
  ['Certificates', 'Certificates', 'ribbon'], ['School ID', 'IdCard', 'card'],
  ['School notices', 'Notices', 'mail'], ['Events', 'EventsCalendar', 'today']
];
/** @type {[string, string, React.ComponentProps<typeof Ionicons>["name"]][]} */
const learning = [
  ['Online exams', 'OnlineExams', 'document-text'], ['Practice tests', 'TakeTest', 'pencil'],
  ['Online classes', 'OnlineClasses', 'videocam'], ['My reviews', 'StudentReviews', 'star']
];

export default function DashboardScreen({ navigation }) {
  const { isTeacher, isParent, isStudent, user, student, parentChildren, switchChild, fetchParentChildren } = useAuth();
  const { top } = useSafeAreaInsets();
  const tools = isTeacher ? teacherTools : student ? [...familyTools, ...(isStudent ? learning : [])] : [];
  const records = useRecords(isTeacher ? '/homework/groups' : student?._id && '/homework?student=' + student._id);
  const open = isTeacher ? records.data?.length : records.data?.filter(r => !r.mySubmission || r.mySubmission.status === 'resubmit_required').length;
  return <Page>
    <View style={[s.banner, { marginTop: top }]}>
      <Text style={s.kicker}>{isTeacher ? 'Teacher' : isParent ? 'Parent' : 'Student'} workspace</Text>
      <Text style={s.name}>{user.name}</Text>
      {!!user.franchise?.name && <Text style={s.school}>{user.franchise.name}</Text>}
    </View>
    {isParent && <Card title="Your children">
      <Row>{parentChildren.map(child => <Button key={child._id} label={displayName(child)}
        secondary={child._id !== student?._id} onPress={() => switchChild(child)} />)}</Row>
      {!student && <><Note>No linked students available.</Note>
        <Button label="Reload children" onPress={() => fetchParentChildren(user)} /></>}
    </Card>}
    {isTeacher || student ? <>
      <Status state={records} />
      {records.data && <Card title={isTeacher ? 'Teaching groups' : displayName(student)}>
        <Note>{isTeacher ? `${open} assigned sections` : `${open} assignments to complete`}</Note>
        {!isTeacher && <Note>{[student.studentId, student.schoolClass?.name, student.section?.name].filter(Boolean).join(' · ')}</Note>}
      </Card>}
      <View style={s.grid}>
        {tools.map(([title, route, icon], index) => <Pressable key={route} accessibilityRole="button"
          accessibilityLabel={title} onPress={() => navigation.navigate(route)}
          style={({ pressed }) => [s.tile, pressed && s.pressed]}>
          <Ionicons name={icon} size={23} color={index % 3 === 1 ? '#068179' : '#2556cf'} />
          <Text style={s.link}>{title}</Text>
        </Pressable>)}
      </View>
    </> : !isParent && <Note>No student linked to this account. Contact the school office.</Note>}
  </Page>;
}
const s = StyleSheet.create({
  banner: { backgroundColor: '#244ec2', padding: 22, borderRadius: 22, gap: 6 },
  kicker: { color: '#cfe4ff', fontWeight: '700', textTransform: 'uppercase', fontSize: 12, letterSpacing: 1.4 },
  name: { color: 'white', fontWeight: '800', fontSize: 25 },
  school: { color: '#eff6ff', fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  tile: { width: '48%', borderRadius: 16, padding: 16, gap: 12, backgroundColor: 'white', borderWidth: 1, borderColor: '#dfe6f1' },
  link: { color: '#173464', fontWeight: '700', fontSize: 15 },
  pressed: { backgroundColor: '#e6efff' }
});
