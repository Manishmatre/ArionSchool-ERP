import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, shadows } from '../../config/theme';
import api from '../../config/api';

export default function TeacherDashboardView({
  navigation,
  user,
  unreadNotifs = 0
}) {
  const [refreshing, setRefreshing] = useState(false);
  const [classes, setClasses] = useState([]);
  const [homeworkCount, setHomeworkCount] = useState(0);

  const loadTeacherOverview = useCallback(async () => {
    try {
      const [classRes, hwRes] = await Promise.allSettled([
        api.get('/academic-master/classes'),
        api.get('/homework')
      ]);

      if (classRes.status === 'fulfilled' && classRes.value?.data?.success) {
        setClasses(classRes.value.data.data || []);
      }
      if (hwRes.status === 'fulfilled' && hwRes.value?.data?.success) {
        setHomeworkCount(Array.isArray(hwRes.value.data.data) ? hwRes.value.data.data.length : 0);
      }
    } catch (e) {
      console.warn('Teacher dashboard load error:', e?.message);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadTeacherOverview();
  }, [loadTeacherOverview]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadTeacherOverview(); }} />}
    >
      {/* ── 1. Top Faculty Hero Banner ── */}
      <LinearGradient colors={['#0f172a', '#1e3a8a', '#1d4ed8']} style={styles.banner}>
        <View style={styles.bannerHeader}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.greeting}>Faculty & Teacher Portal</Text>
            <Text style={styles.userName} numberOfLines={1}>{user?.name || 'Academic Faculty'}</Text>
            <Text style={styles.campusName} numberOfLines={1}>
              {user?.franchise?.name || 'ArionSchool Campus'}
            </Text>
          </View>

          <View style={styles.headerIcons}>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => navigation.navigate('Notices')}
              activeOpacity={0.8}
            >
              <Ionicons name="notifications" size={20} color="#ffffff" />
              {unreadNotifs > 0 && (
                <View style={styles.notifBadge}>
                  <Text style={styles.notifText}>{unreadNotifs > 9 ? '9+' : unreadNotifs}</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => navigation.navigate('ProfileTab')}
              activeOpacity={0.8}
            >
              <Ionicons name="person-circle" size={26} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Faculty Quick KPI Bar ── */}
        <View style={styles.kpiBar}>
          <View style={styles.kpiItem}>
            <Text style={styles.kpiVal}>{classes.length}</Text>
            <Text style={styles.kpiLabel}>Assigned Classes</Text>
          </View>
          <View style={styles.kpiDivider} />
          <View style={styles.kpiItem}>
            <Text style={styles.kpiVal}>{homeworkCount}</Text>
            <Text style={styles.kpiLabel}>Active Homework</Text>
          </View>
          <View style={styles.kpiDivider} />
          <View style={styles.kpiItem}>
            <Text style={[styles.kpiVal, { color: '#38bdf8' }]}>On Duty</Text>
            <Text style={styles.kpiLabel}>Faculty Shift</Text>
          </View>
        </View>
      </LinearGradient>

      {/* ── 2. Primary Fast Action Hero Cards (2x2 Grid) ── */}
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>PRIMARY ACTIONS</Text>
        <View style={styles.actionGrid}>
          {/* Card 1: Mark Class Attendance */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate('TeacherAttendance')}
            activeOpacity={0.85}
          >
            <LinearGradient colors={['#ecfdf5', '#d1fae5']} style={styles.actionCardGrad}>
              <View style={[styles.actionIconBox, { backgroundColor: '#a7f3d0' }]}>
                <Ionicons name="checkbox" size={24} color="#059669" />
              </View>
              <Text style={styles.actionCardTitle}>Mark Attendance</Text>
              <Text style={styles.actionCardSub}>1-tap student register for your class</Text>
            </LinearGradient>
          </TouchableOpacity>

          {/* Card 2: Post Homework */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate('TeacherHomework')}
            activeOpacity={0.85}
          >
            <LinearGradient colors={['#eff6ff', '#dbeafe']} style={styles.actionCardGrad}>
              <View style={[styles.actionIconBox, { backgroundColor: '#bfdbfe' }]}>
                <Ionicons name="document-text" size={24} color="#2563eb" />
              </View>
              <Text style={styles.actionCardTitle}>Post Homework</Text>
              <Text style={styles.actionCardSub}>Assign coursework to classes</Text>
            </LinearGradient>
          </TouchableOpacity>

          {/* Card 3: Class Timetable */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate('Timetable')}
            activeOpacity={0.85}
          >
            <LinearGradient colors={['#fef3c7', '#fde68a']} style={styles.actionCardGrad}>
              <View style={[styles.actionIconBox, { backgroundColor: '#fcd34d' }]}>
                <Ionicons name="calendar" size={24} color="#d97706" />
              </View>
              <Text style={styles.actionCardTitle}>Class Timetable</Text>
              <Text style={styles.actionCardSub}>Periods & lecture routine</Text>
            </LinearGradient>
          </TouchableOpacity>

          {/* Card 4: Leave Application */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate('EventsCalendar')}
            activeOpacity={0.85}
          >
            <LinearGradient colors={['#f5f3ff', '#ede9fe']} style={styles.actionCardGrad}>
              <View style={[styles.actionIconBox, { backgroundColor: '#ddd6fe' }]}>
                <Ionicons name="sparkles" size={24} color="#7c3aed" />
              </View>
              <Text style={styles.actionCardTitle}>Academic Calendar</Text>
              <Text style={styles.actionCardSub}>Term events & holidays</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── 3. Assigned Classes & Roster ── */}
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>YOUR ACTIVE CLASSES ({classes.length})</Text>
        {classes.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="school-outline" size={32} color={colors.textMuted} />
            <Text style={styles.emptyText}>Loading assigned classes...</Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.classChipsScroll}>
            {classes.map(c => (
              <TouchableOpacity
                key={c._id}
                style={styles.classCard}
                onPress={() => navigation.navigate('TeacherAttendance')}
                activeOpacity={0.8}
              >
                <View style={styles.classHeader}>
                  <Text style={styles.className}>{c.name}</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                </View>
                <Text style={styles.classSections}>
                  {c.sections?.length ? `${c.sections.length} Sections` : 'Standard Grade'}
                </Text>
                <View style={styles.classPill}>
                  <Text style={styles.classPillText}>Take Attendance</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>

      {/* ── 4. Notice Board & Staff Circulars ── */}
      <View style={styles.section}>
        <View style={styles.noticesCard}>
          <View style={styles.noticesHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="megaphone" size={18} color={colors.primary} />
              <Text style={styles.noticesTitle}>School Circulars & Staff Notices</Text>
            </View>
            <TouchableOpacity onPress={() => navigation.navigate('Notices')}>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.noticesSub}>
            Stay informed with official memos, exam duty schedules, and campus announcements.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contentContainer: {
    paddingBottom: 40,
  },
  banner: {
    paddingTop: 48,
    paddingBottom: 22,
    paddingHorizontal: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  bannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  greeting: {
    fontSize: 12,
    fontWeight: '700',
    color: '#93c5fd',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  userName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
    marginTop: 2,
  },
  campusName: {
    fontSize: 12,
    color: '#bfdbfe',
    marginTop: 2,
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: colors.danger,
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  notifText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#ffffff',
  },
  kpiBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  kpiItem: {
    flex: 1,
    alignItems: 'center',
  },
  kpiVal: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#bfdbfe',
    marginTop: 2,
  },
  kpiDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  section: {
    paddingHorizontal: 16,
    marginTop: 18,
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  actionCard: {
    width: '48%',
    borderRadius: 16,
    overflow: 'hidden',
    ...shadows.sm,
  },
  actionCardGrad: {
    padding: 14,
    minHeight: 120,
    justifyContent: 'space-between',
  },
  actionIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  actionCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  actionCardSub: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 15,
  },
  classChipsScroll: {
    flexDirection: 'row',
    gap: 10,
  },
  classCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    width: 160,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  classHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  className: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  classSections: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: 10,
  },
  classPill: {
    backgroundColor: colors.primaryLight + '18',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  classPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    padding: 24,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 8,
  },
  noticesCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  noticesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  noticesTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  viewAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  noticesSub: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
});
