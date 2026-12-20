import { useFocusEffect } from '@react-navigation/native';
import React, { useState, useCallback } from 'react';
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
import { colors, shadows } from '../../config/theme';
import { useAuth } from '../../context/AuthContext';
import api from '../../config/api';

export default function AdminDashboardView({ navigation }) {
  const { user } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const refreshing = !!result && attempt !== result.attempt;

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    const date = new Date();
    const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    const fetchSummary = async path => {
      try {
        const { data } = await api.get(path, { signal: controller.signal });
        return data.success ? data : null;
      } catch { return null; }
    };
    Promise.all([
      '/reports/dashboard-stats', '/leaves?status=pending', '/visitor-pass?status=inside',
      '/attendance/stats?date=' + day, '/notifications/unread/count'
    ].map(fetchSummary)).then(([school, leaves, visitors, attendance, notifications]) => {
      if (controller.signal.aborted) return;
      const summary = attendance?.data;
      setResult({
        attempt,
        failed: !school || !leaves || !visitors || !summary || !notifications,
        totalStudents: school?.data?.quickStats?.totalStudents ?? '—',
        pendingLeaves: leaves?.count ?? '—',
        activeVisitors: visitors?.count ?? '—',
        attendanceRate: summary?.totalRecords ? summary.overallPercentage + '%' : '—',
        unread: notifications?.data?.unreadCount ?? notifications?.unreadCount ?? 0,
      });
    });
    return () => controller.abort();
  }, [attempt]));

  if (!result) return <ActivityIndicator accessibilityLabel="Loading school summary" color={colors.primary} />;
  const stats = result;
  const unreadNotifs = stats.unread;
  const refresh = () => setAttempt(previous => previous + 1);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      {stats.failed && <TouchableOpacity accessibilityRole="button" onPress={refresh} style={{ padding: 14 }}>
        <Text accessibilityRole="alert">Some figures are unavailable. Tap to retry.</Text>
      </TouchableOpacity>}
      {/* ── 1. Executive Top Hero Banner ── */}
      <LinearGradient colors={['#0f172a', '#1e293b', '#1e3a8a']} style={styles.banner}>
        <View style={styles.bannerHeader}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <View style={styles.roleTag}>
              <Text style={styles.roleTagText}>
                {user?.role ? user.role.toUpperCase().replace('_', ' ') : 'CAMPUS EXECUTIVE'}
              </Text>
            </View>
            <Text style={styles.userName} numberOfLines={1}>{user?.name || 'Administrator'}</Text>
            <Text style={styles.campusName} numberOfLines={1}>
              {user?.franchise?.name || 'School dashboard'}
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

        {/* ── 4-Grid Campus KPI Row ── */}
        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiNum}>{stats.totalStudents}</Text>
            <Text style={styles.kpiTitle}>Enrolled Students</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiNum, { color: '#38bdf8' }]}>{stats.attendanceRate}</Text>
            <Text style={styles.kpiTitle}>Daily Attendance</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiNum, { color: colors.warning }]}>{stats.pendingLeaves}</Text>
            <Text style={styles.kpiTitle}>Pending Leaves</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiNum, { color: colors.secondary }]}>{stats.activeVisitors}</Text>
            <Text style={styles.kpiTitle}>Visitors On Campus</Text>
          </View>
        </View>
      </LinearGradient>

      {/* ── 2. Executive Operations Command Hub ── */}
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>CAMPUS COMMAND & OPERATIONS</Text>
        <View style={styles.actionGrid}>
          {/* Card 1: Approvals Hub */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate('ApprovalsTab')}
            activeOpacity={0.85}
          >
            <LinearGradient colors={['#fffbeb', '#fef3c7']} style={styles.actionCardGrad}>
              <View style={[styles.actionIconBox, { backgroundColor: '#fde68a' }]}>
                <Ionicons name="checkmark-circle" size={24} color="#d97706" />
              </View>
              <View>
                <Text style={styles.actionCardTitle}>Approvals Hub</Text>
                <Text style={styles.actionCardSub}>Staff leaves & concessions</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Card 2: Gate Pass & Security Desk */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate('GatePassTab')}
            activeOpacity={0.85}
          >
            <LinearGradient colors={['#eff6ff', '#dbeafe']} style={styles.actionCardGrad}>
              <View style={[styles.actionIconBox, { backgroundColor: '#bfdbfe' }]}>
                <Ionicons name="shield-checkmark" size={24} color="#2563eb" />
              </View>
              <View>
                <Text style={styles.actionCardTitle}>Gate Pass Desk</Text>
                <Text style={styles.actionCardSub}>Security & live visitor log</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Card 3: School Attendance Register */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate('AdminAttendanceTab')}
            activeOpacity={0.85}
          >
            <LinearGradient colors={['#ecfdf5', '#d1fae5']} style={styles.actionCardGrad}>
              <View style={[styles.actionIconBox, { backgroundColor: '#a7f3d0' }]}>
                <Ionicons name="people" size={24} color="#059669" />
              </View>
              <View>
                <Text style={styles.actionCardTitle}>Attendance Log</Text>
                <Text style={styles.actionCardSub}>Campus daily punch analytics</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Card 4: Fleet & Live GPS */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate('BusTrack')}
            activeOpacity={0.85}
          >
            <LinearGradient colors={['#f5f3ff', '#ede9fe']} style={styles.actionCardGrad}>
              <View style={[styles.actionIconBox, { backgroundColor: '#ddd6fe' }]}>
                <Ionicons name="bus" size={24} color="#7c3aed" />
              </View>
              <View>
                <Text style={styles.actionCardTitle}>Fleet & GPS</Text>
                <Text style={styles.actionCardSub}>School bus telemetry & routes</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── 3. Quick Links & Academic Services ── */}
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>ADMINISTRATIVE QUICK SERVICES</Text>
        <View style={styles.quickLinksCard}>
          <TouchableOpacity
            style={styles.quickLinkRow}
            onPress={() => navigation.navigate('Fees')}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name="cash-outline" size={20} color="#059669" />
              <Text style={styles.quickLinkTitle}>School Fee Collections & Dues</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={styles.quickLinkDivider} />

          <TouchableOpacity
            style={styles.quickLinkRow}
            onPress={() => navigation.navigate('EventsCalendar')}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name="calendar-outline" size={20} color="#2563eb" />
              <Text style={styles.quickLinkTitle}>Academic Calendar & Campus Events</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={styles.quickLinkDivider} />

          <TouchableOpacity
            style={styles.quickLinkRow}
            onPress={() => navigation.navigate('Notices')}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name="megaphone-outline" size={20} color="#9333ea" />
              <Text style={styles.quickLinkTitle}>Broadcast Notice & Campus Circulars</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </TouchableOpacity>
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
  roleTag: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  roleTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  userName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
  },
  campusName: {
    fontSize: 12,
    color: '#94a3b8',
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
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  kpiCard: {
    width: '48%',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  kpiNum: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
  },
  kpiTitle: {
    fontSize: 10,
    fontWeight: '600',
    color: '#94a3b8',
    marginTop: 2,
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
    minHeight: 110,
    justifyContent: 'space-between',
  },
  actionIconBox: {
    width: 40,
    height: 40,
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
    lineHeight: 14,
  },
  quickLinksCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  quickLinkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
  },
  quickLinkTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  quickLinkDivider: {
    height: 1,
    backgroundColor: colors.border,
  },
});
