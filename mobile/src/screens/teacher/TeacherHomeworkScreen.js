import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, shadows } from '../../config/theme';
import api from '../../config/api';
import { formatDate } from '../../utils/format';

export default function TeacherHomeworkScreen({ navigation }) {
  const [activeTab, setActiveTab] = useState('list'); // 'list' | 'create'
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [homeworkList, setHomeworkList] = useState([]);

  // Form states
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState(null);
  const [subject, setSubject] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().split('T')[0];
  });

  const loadClasses = useCallback(async () => {
    try {
      const res = await api.get('/academic-master/classes');
      if (res.data?.success && Array.isArray(res.data.data)) {
        setClasses(res.data.data);
        if (res.data.data.length > 0 && !selectedClass) {
          setSelectedClass(res.data.data[0]);
        }
      }
    } catch (e) {
      console.warn('Could not load classes:', e?.message);
    }
  }, [selectedClass]);

  const loadHomework = useCallback(async () => {
    try {
      const res = await api.get('/homework');
      if (res.data?.success && Array.isArray(res.data.data)) {
        setHomeworkList(res.data.data);
      }
    } catch (e) {
      console.warn('Could not load homework list:', e?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadClasses();
    loadHomework();
  }, [loadClasses, loadHomework]);

  const handleCreateHomework = async () => {
    if (!title.trim()) {
      Alert.alert('Required', 'Please enter a homework assignment title.');
      return;
    }
    if (!subject.trim()) {
      Alert.alert('Required', 'Please enter the subject.');
      return;
    }
    if (!selectedClass?._id) {
      Alert.alert('Required', 'Please select a target class.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        subject: subject.trim(),
        schoolClass: selectedClass._id,
        dueDate: dueDate || new Date(Date.now() + 86400000 * 2).toISOString(),
      };

      const res = await api.post('/homework', payload);
      if (res.data?.success) {
        Alert.alert('Success', 'Homework published to students and parents!');
        setTitle('');
        setDescription('');
        setSubject('');
        setActiveTab('list');
        loadHomework();
      } else {
        Alert.alert('Error', res.data?.message || 'Failed to create homework.');
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || err.message || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Top Navigation Tabs */}
      <View style={styles.tabsRow}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'list' && styles.tabBtnActive]}
          onPress={() => setActiveTab('list')}
        >
          <Ionicons
            name="document-text"
            size={16}
            color={activeTab === 'list' ? colors.primary : colors.textSecondary}
          />
          <Text style={[styles.tabBtnText, activeTab === 'list' && styles.tabBtnTextActive]}>
            Active Assignments ({homeworkList.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'create' && styles.tabBtnActive]}
          onPress={() => setActiveTab('create')}
        >
          <Ionicons
            name="add-circle"
            size={16}
            color={activeTab === 'create' ? colors.primary : colors.textSecondary}
          />
          <Text style={[styles.tabBtnText, activeTab === 'create' && styles.tabBtnTextActive]}>
            Post Homework
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'list' ? (
        loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading assigned homework...</Text>
          </View>
        ) : homeworkList.length === 0 ? (
          <View style={styles.center}>
            <Ionicons name="folder-open-outline" size={48} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No Homework Assigned Yet</Text>
            <Text style={styles.emptySubtitle}>Tap "Post Homework" above to assign coursework.</Text>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.listContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadHomework(); }} />}
          >
            {homeworkList.map((hw) => {
              const className = hw.schoolClass?.name || 'All Classes';
              const formattedDue = hw.dueDate ? formatDate(hw.dueDate) : 'No deadline';
              const submissionCount = Array.isArray(hw.submissions) ? hw.submissions.length : 0;

              return (
                <View key={hw._id} style={styles.hwCard}>
                  <View style={styles.hwHeader}>
                    <View style={styles.subjectBadge}>
                      <Text style={styles.subjectText}>{hw.subject || 'General'}</Text>
                    </View>
                    <View style={styles.classBadge}>
                      <Text style={styles.classText}>{className}</Text>
                    </View>
                  </View>

                  <Text style={styles.hwTitle}>{hw.title}</Text>
                  {hw.description ? (
                    <Text style={styles.hwDesc} numberOfLines={3}>{hw.description}</Text>
                  ) : null}

                  <View style={styles.hwFooter}>
                    <View style={styles.dateBlock}>
                      <Ionicons name="calendar-outline" size={14} color={colors.textSecondary} />
                      <Text style={styles.dateText}>Due: {formattedDue}</Text>
                    </View>
                    <View style={styles.subCountBadge}>
                      <Ionicons name="people" size={14} color={colors.primary} />
                      <Text style={styles.subCountText}>{submissionCount} Submitted</Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        )
      ) : (
        /* Create Homework Form */
        <ScrollView contentContainerStyle={styles.formContent}>
          <Text style={styles.formTitle}>Assign New Coursework</Text>

          <Text style={styles.fieldLabel}>Select Class</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.classChipRow}>
            {classes.map((cls) => {
              const isSelected = selectedClass?._id === cls._id;
              return (
                <TouchableOpacity
                  key={cls._id}
                  style={[styles.classChip, isSelected && styles.classChipActive]}
                  onPress={() => setSelectedClass(cls)}
                >
                  <Text style={[styles.classChipText, isSelected && styles.classChipTextActive]}>
                    {cls.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={styles.fieldLabel}>Subject Name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Mathematics, Science, English..."
            value={subject}
            onChangeText={setSubject}
            placeholderTextColor={colors.textMuted}
          />

          <Text style={styles.fieldLabel}>Assignment Title</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Chapter 4 Practice Questions 1 to 10"
            value={title}
            onChangeText={setTitle}
            placeholderTextColor={colors.textMuted}
          />

          <Text style={styles.fieldLabel}>Instructions / Details</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Provide clear steps, page numbers, or guidelines for students..."
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            placeholderTextColor={colors.textMuted}
          />

          <Text style={styles.fieldLabel}>Due Date (YYYY-MM-DD)</Text>
          <TextInput
            style={styles.input}
            placeholder="YYYY-MM-DD"
            value={dueDate}
            onChangeText={setDueDate}
            placeholderTextColor={colors.textMuted}
          />

          <TouchableOpacity
            style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
            onPress={handleCreateHomework}
            disabled={submitting}
            activeOpacity={0.8}
          >
            {submitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={18} color="#ffffff" style={{ marginRight: 6 }} />
                <Text style={styles.submitBtnText}>Publish Homework to ERP</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    gap: 6,
  },
  tabBtnActive: {
    borderBottomColor: colors.primary,
  },
  tabBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabBtnTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  hwCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  hwHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  subjectBadge: {
    backgroundColor: colors.primaryLight + '20',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  subjectText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  classBadge: {
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  classText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  hwTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
  },
  hwDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: 12,
  },
  hwFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  dateBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dateText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  subCountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  subCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
  formContent: {
    padding: 16,
    paddingBottom: 40,
  },
  formTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  classChipRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  classChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8,
  },
  classChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  classChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  classChipTextActive: {
    color: '#ffffff',
  },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
    marginBottom: 14,
  },
  textArea: {
    height: 90,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 8,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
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
    marginTop: 10,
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
