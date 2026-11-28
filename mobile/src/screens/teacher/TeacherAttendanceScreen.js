import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Image
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, shadows } from '../../config/theme';
import { useAuth } from '../../context/AuthContext';
import api, { getHostUrl } from '../../config/api';

export default function TeacherAttendanceScreen({ navigation }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState(null);
  const [sections, setSections] = useState([]);
  const [selectedSection, setSelectedSection] = useState(null);

  const [students, setStudents] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({}); // { [studentId]: 'present' | 'absent' | 'late' | 'leave' }

  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate] = useState(todayStr);

  // 1. Fetch Teacher Classes
  const loadClasses = useCallback(async () => {
    try {
      const res = await api.get('/academic-master/classes');
      if (res.data?.success && Array.isArray(res.data.data)) {
        setClasses(res.data.data);
        if (res.data.data.length > 0) {
          const firstClass = res.data.data[0];
          setSelectedClass(firstClass);
          if (Array.isArray(firstClass.sections) && firstClass.sections.length > 0) {
            setSections(firstClass.sections);
            setSelectedSection(firstClass.sections[0]);
          }
        }
      }
    } catch (e) {
      console.warn('Failed to load classes:', e?.message);
    }
  }, []);

  // 2. Fetch Students for Selected Class & Section
  const loadStudents = useCallback(async () => {
    if (!selectedClass?._id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const params = { schoolClass: selectedClass._id };
      if (selectedSection?._id) {
        params.section = selectedSection._id;
      }
      const res = await api.get('/students', { params });
      if (res.data?.success && Array.isArray(res.data.data)) {
        const studentList = res.data.data;
        setStudents(studentList);

        // Fetch existing daily attendance if recorded today
        try {
          const attRes = await api.get('/attendance/school-daily', {
            params: {
              date: selectedDate,
              schoolClass: selectedClass._id,
              section: selectedSection?._id
            }
          });
          const existingRecords = attRes.data?.data?.records || attRes.data?.records || [];
          const initialMap = {};

          studentList.forEach(s => {
            const match = existingRecords.find(r => (r.student?._id || r.student) === s._id);
            initialMap[s._id] = match ? match.status : 'present'; // Default to present
          });
          setAttendanceMap(initialMap);
        } catch (attErr) {
          // Default all to present
          const initialMap = {};
          studentList.forEach(s => { initialMap[s._id] = 'present'; });
          setAttendanceMap(initialMap);
        }
      }
    } catch (err) {
      console.warn('Failed to load students for attendance:', err?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedClass, selectedSection, selectedDate]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  useEffect(() => {
    if (selectedClass) {
      loadStudents();
    }
  }, [selectedClass, selectedSection, loadStudents]);

  const onSelectClass = (cls) => {
    setSelectedClass(cls);
    if (Array.isArray(cls.sections) && cls.sections.length > 0) {
      setSections(cls.sections);
      setSelectedSection(cls.sections[0]);
    } else {
      setSections([]);
      setSelectedSection(null);
    }
  };

  const setStatus = (studentId, status) => {
    setAttendanceMap(prev => ({
      ...prev,
      [studentId]: status
    }));
  };

  const markAll = (status) => {
    const updated = {};
    students.forEach(s => {
      updated[s._id] = status;
    });
    setAttendanceMap(updated);
  };

  const handleSaveAttendance = async () => {
    if (!selectedClass?._id) {
      Alert.alert('Notice', 'Please select a class first.');
      return;
    }
    if (students.length === 0) {
      Alert.alert('Notice', 'No students in this class.');
      return;
    }

    setSaving(true);
    try {
      const records = students.map(s => ({
        student: s._id,
        status: attendanceMap[s._id] || 'present'
      }));

      const payload = {
        date: selectedDate,
        schoolClass: selectedClass._id,
        section: selectedSection?._id,
        records
      };

      const res = await api.post('/attendance/school-daily', payload);
      if (res.data?.success) {
        Alert.alert(
          'Attendance Saved',
          `Daily attendance for ${selectedClass.name}${selectedSection ? ` - ${selectedSection.name}` : ''} recorded successfully.`
        );
      } else {
        Alert.alert('Error', res.data?.message || 'Failed to submit attendance.');
      }
    } catch (err) {
      Alert.alert('Submission Error', err.response?.data?.message || err.message || 'Network error');
    } finally {
      setSaving(false);
    }
  };

  // Metrics
  const presentCount = Object.values(attendanceMap).filter(v => v === 'present').length;
  const absentCount = Object.values(attendanceMap).filter(v => v === 'absent').length;
  const lateCount = Object.values(attendanceMap).filter(v => v === 'late').length;

  return (
    <View style={styles.container}>
      {/* Header bar / Class Picker */}
      <View style={styles.topSelectorContainer}>
        <Text style={styles.selectorLabel}>Class & Grade</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
          {classes.map(cls => {
            const isSelected = selectedClass?._id === cls._id;
            return (
              <TouchableOpacity
                key={cls._id}
                onPress={() => onSelectClass(cls)}
                style={[styles.chip, isSelected && styles.chipActive]}
              >
                <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                  {cls.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {sections.length > 1 && (
          <View style={{ marginTop: 8 }}>
            <Text style={styles.selectorLabel}>Section</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
              {sections.map(sec => {
                const isSelected = selectedSection?._id === sec._id;
                return (
                  <TouchableOpacity
                    key={sec._id}
                    onPress={() => setSelectedSection(sec)}
                    style={[styles.chip, isSelected && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                      Section {sec.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>

      {/* Quick Summary Pill Bar */}
      <View style={styles.kpiBar}>
        <View style={styles.kpiItem}>
          <Text style={styles.kpiNum}>{students.length}</Text>
          <Text style={styles.kpiLabel}>Total</Text>
        </View>
        <View style={styles.kpiItem}>
          <Text style={[styles.kpiNum, { color: colors.secondary }]}>{presentCount}</Text>
          <Text style={styles.kpiLabel}>Present</Text>
        </View>
        <View style={styles.kpiItem}>
          <Text style={[styles.kpiNum, { color: colors.danger }]}>{absentCount}</Text>
          <Text style={styles.kpiLabel}>Absent</Text>
        </View>
        <View style={styles.kpiItem}>
          <Text style={[styles.kpiNum, { color: colors.warning }]}>{lateCount}</Text>
          <Text style={styles.kpiLabel}>Late</Text>
        </View>

        {/* Bulk Action Buttons */}
        <TouchableOpacity
          onPress={() => markAll('present')}
          style={styles.bulkBtn}
          activeOpacity={0.7}
        >
          <Ionicons name="checkmark-done" size={16} color="#ffffff" />
          <Text style={styles.bulkBtnText}>All Present</Text>
        </TouchableOpacity>
      </View>

      {/* Student List */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading class student roster...</Text>
        </View>
      ) : students.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="people-outline" size={48} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>No students enrolled</Text>
          <Text style={styles.emptySubtitle}>Select a different class or section from above.</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContainer}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadStudents(); }} />}
        >
          {students.map((student, idx) => {
            const currentStatus = attendanceMap[student._id] || 'present';
            const name = `${student.personalInfo?.firstName || ''} ${student.personalInfo?.lastName || ''}`.trim() || student.studentId;
            const rollNo = student.rollNumber || `R-${idx + 1}`;
            const photo = student.personalInfo?.photo;
            const photoUrl = photo ? (photo.startsWith('http') ? photo : `${getHostUrl()}${photo.startsWith('/') ? '' : '/'}${photo}`) : null;

            return (
              <View key={student._id} style={styles.studentCard}>
                <View style={styles.studentLeft}>
                  {photoUrl ? (
                    <Image source={{ uri: photoUrl }} style={styles.studentAvatar} />
                  ) : (
                    <View style={styles.avatarPlaceholder}>
                      <Text style={styles.avatarInitial}>{name.charAt(0).toUpperCase()}</Text>
                    </View>
                  )}
                  <View style={styles.nameBlock}>
                    <Text style={styles.studentName} numberOfLines={1}>{name}</Text>
                    <Text style={styles.studentRoll}>Roll #{rollNo} • ID: {student.studentId}</Text>
                  </View>
                </View>

                {/* Status Toggle Buttons */}
                <View style={styles.statusButtons}>
                  <TouchableOpacity
                    onPress={() => setStatus(student._id, 'present')}
                    style={[
                      styles.statusPill,
                      currentStatus === 'present' && styles.statusPresentActive
                    ]}
                  >
                    <Text style={[
                      styles.statusPillText,
                      currentStatus === 'present' && styles.statusPillTextActive
                    ]}>P</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setStatus(student._id, 'absent')}
                    style={[
                      styles.statusPill,
                      currentStatus === 'absent' && styles.statusAbsentActive
                    ]}
                  >
                    <Text style={[
                      styles.statusPillText,
                      currentStatus === 'absent' && styles.statusPillTextActive
                    ]}>A</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setStatus(student._id, 'late')}
                    style={[
                      styles.statusPill,
                      currentStatus === 'late' && styles.statusLateActive
                    ]}
                  >
                    <Text style={[
                      styles.statusPillText,
                      currentStatus === 'late' && styles.statusPillTextActive
                    ]}>L</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* Bottom Save Action Bar */}
      {students.length > 0 && (
        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            onPress={handleSaveAttendance}
            disabled={saving}
            activeOpacity={0.8}
          >
            {saving ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Ionicons name="cloud-upload" size={20} color="#ffffff" style={{ marginRight: 8 }} />
                <Text style={styles.saveBtnText}>Submit Attendance to ERP</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topSelectorContainer: {
    backgroundColor: '#ffffff',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  selectorLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  chipScroll: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  chipTextActive: {
    color: '#ffffff',
  },
  kpiBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  kpiItem: {
    alignItems: 'center',
  },
  kpiNum: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  bulkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.secondary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  bulkBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  listContainer: {
    padding: 16,
    paddingBottom: 90,
  },
  studentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  studentLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  studentAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginRight: 12,
  },
  avatarPlaceholder: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primaryLight + '25',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarInitial: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary,
  },
  nameBlock: {
    flex: 1,
  },
  studentName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  studentRoll: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  statusButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  statusPill: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  statusPresentActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.secondary,
  },
  statusAbsentActive: {
    backgroundColor: colors.danger,
    borderColor: colors.danger,
  },
  statusLateActive: {
    backgroundColor: colors.warning,
    borderColor: colors.warning,
  },
  statusPillTextActive: {
    color: '#ffffff',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    ...shadows.md,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: colors.textSecondary,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
});
