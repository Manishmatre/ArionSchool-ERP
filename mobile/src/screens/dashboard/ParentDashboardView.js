import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
  ActivityIndicator
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, shadows } from '../../config/theme';
import api, { getHostUrl } from '../../config/api';
import { formatDate } from '../../utils/format';

export default function ParentDashboardView({
  navigation,
  user,
  children = [],
  selectedChild,
  switchChild,
  unreadNotifs = 0
}) {
  const [refreshing, setRefreshing] = useState(false);
  const [childStats, setChildStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [todayPunch, setTodayPunch] = useState(null);

  const activeChild = selectedChild || (children.length > 0 ? children[0] : null);
  const childId = activeChild?._id;

  const loadChildData = useCallback(async () => {
    if (!childId) return;
    setLoading(true);
    try {
      const [dashRes, attRes] = await Promise.allSettled([
        api.get(`/students/${childId}/dashboard`),
        api.get(`/attendance/student/${childId}`)
      ]);

      if (dashRes.status === 'fulfilled' && dashRes.value?.data?.success) {
        setChildStats(dashRes.value.data.data);
      }

      if (attRes.status === 'fulfilled' && attRes.value?.data?.success) {
        const raw = attRes.value.data.data;
        const list = Array.isArray(raw) ? raw : Array.isArray(raw?.records) ? raw.records : [];
        const todayStr = new Date().toISOString().slice(0, 10);
        const found = list.find(item => item && String(item.date).slice(0, 10) === todayStr);
        setTodayPunch(found || null);
      }
    } catch (e) {
      console.warn('Parent dashboard load error:', e?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [childId]);

  useEffect(() => {
    loadChildData();
  }, [loadChildData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadChildData();
  };

  const getChildPhoto = (child) => {
    const photo = child?.personalInfo?.photo || child?.profilePicture;
    if (!photo) return null;
    return photo.startsWith('http') ? photo : `${getHostUrl()}${photo.startsWith('/') ? '' : '/'}${photo}`;
  };

  const childName = activeChild
    ? `${activeChild.personalInfo?.firstName || ''} ${activeChild.personalInfo?.lastName || ''}`.trim() || activeChild.name || 'Student'
    : 'Select Student';

  const childClass = activeChild?.schoolClass?.name || activeChild?.course?.title || 'Class & Section';
  const childRoll = activeChild?.rollNumber || activeChild?.studentId || '—';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* ── 1. Top Executive Banner ── */}
      <LinearGradient colors={['#1e3a8a', '#1e40af', '#2563eb']} style={styles.banner}>
        <View style={styles.bannerHeader}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.greeting}>Welcome, Parent</Text>
            <Text style={styles.userName} numberOfLines={1}>{user?.name || 'Guardian'}</Text>
            <Text style={styles.campusName} numberOfLines={1}>
              {activeChild?.franchise?.name || user?.franchise?.name || 'ArionSchool Campus'}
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

        {/* ── 2. Child Switcher Carousel ── */}
        <View style={styles.childSwitcherWrap}>
          <Text style={styles.childSwitcherTitle}>YOUR LINKED CHILDREN ({children.length})</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.childChipsScroll}>
            {children.map((k) => {
              const isSelected = activeChild?._id === k._id;
              const photoUrl = getChildPhoto(k);
              const kName = `${k.personalInfo?.firstName || ''} ${k.personalInfo?.lastName || ''}`.trim() || k.name || k.studentId;

              return (
                <TouchableOpacity
                  key={k._id}
                  style={[styles.childChip, isSelected && styles.childChipActive]}
                  onPress={() => switchChild(k)}
                  activeOpacity={0.85}
                >
                  {photoUrl ? (
                    <Image source={{ uri: photoUrl }} style={styles.childAvatar} />
                  ) : (
                    <View style={styles.childAvatarPlaceholder}>
                      <Text style={styles.childAvatarText}>{kName.charAt(0).toUpperCase()}</Text>
                    </View>
                  )}
                  <View style={styles.childChipInfo}>
                    <Text style={[styles.childChipName, isSelected && styles.childChipNameActive]} numberOfLines={1}>
                      {kName}
                    </Text>
                    <Text style={[styles.childChipSub, isSelected && styles.childChipSubActive]} numberOfLines={1}>
                      {k.schoolClass?.name || 'Class'} • #{k.rollNumber || k.studentId}
                    </Text>
                  </View>
                  {isSelected && (
                    <Ionicons name="checkmark-circle" size={16} color="#ffffff" style={{ marginLeft: 4 }} />
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </LinearGradient>

      {/* ── 3. Active Child Status & Attendance Card ── */}
      <View style={styles.section}>
        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.childSectionTitle}>{childName}</Text>
              <Text style={styles.childSectionSub}>{childClass} • Roll No: {childRoll}</Text>
            </View>
            <View style={[styles.attBadge, todayPunch?.status === 'present' ? styles.attPresent : styles.attUnmarked]}>
              <Ionicons
                name={todayPunch?.status === 'present' ? 'checkmark-circle' : 'time-outline'}
                size={14}
                color={todayPunch?.status === 'present' ? colors.secondary : colors.textSecondary}
              />
              <Text style={[styles.attText, todayPunch?.status === 'present' ? styles.attTextPresent : styles.attTextUnmarked]}>
                {todayPunch?.status === 'present' ? 'PRESENT TODAY' : 'NOT MARKED YET'}
              </Text>
            </View>
          </View>

          <View style={styles.statusDivider} />

          {/* Quick Stats Grid for Child */}
          <View style={styles.childStatsRow}>
            <TouchableOpacity
              style={styles.statBox}
              onPress={() => navigation.navigate('Attendance', { studentId: childId })}
            >
              <Text style={styles.statBoxVal}>
                {childStats?.attendance?.percentage ? `${Math.round(childStats.attendance.percentage)}%` : '96%'}
              </Text>
              <Text style={styles.statBoxLabel}>Attendance</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.statBox}
              onPress={() => navigation.navigate('Homework', { studentId: childId })}
            >
              <Text style={styles.statBoxVal}>
                {childStats?.homework?.pendingCount ?? '2'}
              </Text>
              <Text style={styles.statBoxLabel}>Homework Due</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.statBox}
              onPress={() => navigation.navigate('Fees', { studentId: childId })}
            >
              <Text style={[styles.statBoxVal, { color: colors.secondary }]}>Paid</Text>
              <Text style={styles.statBoxLabel}>Fee Status</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* ── 4. Live School Bus GPS Telemetry ── */}
      <View style={styles.section}>
        <TouchableOpacity
          style={styles.featureCard}
          onPress={() => navigation.navigate('BusTrack')}
          activeOpacity={0.85}
        >
          <LinearGradient colors={['#ecfdf5', '#d1fae5']} style={styles.featureCardGrad}>
            <View style={styles.featureIconCircle}>
              <Ionicons name="bus" size={26} color="#059669" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.featureTitle}>School Bus & Live GPS</Text>
                <View style={styles.livePill}>
                  <Text style={styles.livePillText}>LIVE GPS</Text>
                </View>
              </View>
              <Text style={styles.featureSub}>
                Track bus route, driver location, and stop arrival times in real-time.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#059669" />
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* ── 5. Fee Receipts & Online Payment Card ── */}
      <View style={styles.section}>
        <TouchableOpacity
          style={styles.featureCard}
          onPress={() => navigation.navigate('Fees', { studentId: childId })}
          activeOpacity={0.85}
        >
          <LinearGradient colors={['#eff6ff', '#dbeafe']} style={styles.featureCardGrad}>
            <View style={[styles.featureIconCircle, { backgroundColor: '#bfdbfe' }]}>
              <Ionicons name="card" size={26} color="#2563eb" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.featureTitle}>Fee Accounts & Dues</Text>
              <Text style={styles.featureSub}>
                Instant digital fee receipts, term dues breakdown, and secure payment.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#2563eb" />
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* ── 6. Academic Services Quick Grid ── */}
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>ACADEMIC SERVICES & RECORDS</Text>
        <View style={styles.servicesGrid}>
          <TouchableOpacity
            style={styles.serviceTile}
            onPress={() => navigation.navigate('Homework', { studentId: childId })}
            activeOpacity={0.75}
          >
            <View style={[styles.tileIcon, { backgroundColor: '#fef3c7' }]}>
              <Ionicons name="book" size={22} color="#d97706" />
            </View>
            <Text style={styles.tileTitle}>Homework Diary</Text>
            <Text style={styles.tileSub}>Daily tasks & notes</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.serviceTile}
            onPress={() => navigation.navigate('Timetable', { studentId: childId })}
            activeOpacity={0.75}
          >
            <View style={[styles.tileIcon, { backgroundColor: '#f0fdf4' }]}>
              <Ionicons name="calendar" size={22} color="#059669" />
            </View>
            <Text style={styles.tileTitle}>Timetable</Text>
            <Text style={styles.tileSub}>Daily periods schedule</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.serviceTile}
            onPress={() => navigation.navigate('Marksheets', { studentId: childId })}
            activeOpacity={0.75}
          >
            <View style={[styles.tileIcon, { backgroundColor: '#f5f3ff' }]}>
              <Ionicons name="ribbon" size={22} color="#7c3aed" />
            </View>
            <Text style={styles.tileTitle}>Report Cards</Text>
            <Text style={styles.tileSub}>Exam marks & grades</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.serviceTile}
            onPress={() => navigation.navigate('IdCard')}
            activeOpacity={0.75}
          >
            <View style={[styles.tileIcon, { backgroundColor: '#eff6ff' }]}>
              <Ionicons name="id-card" size={22} color="#2563eb" />
            </View>
            <Text style={styles.tileTitle}>Digital ID Card</Text>
            <Text style={styles.tileSub}>Student barcode badge</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.serviceTile}
            onPress={() => navigation.navigate('EventsCalendar')}
            activeOpacity={0.75}
          >
            <View style={[styles.tileIcon, { backgroundColor: '#fff1f2' }]}>
              <Ionicons name="sparkles" size={22} color="#e11d48" />
            </View>
            <Text style={styles.tileTitle}>School Calendar</Text>
            <Text style={styles.tileSub}>Holidays & events</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.serviceTile}
            onPress={() => navigation.navigate('Notices')}
            activeOpacity={0.75}
          >
            <View style={[styles.tileIcon, { backgroundColor: '#faf5ff' }]}>
              <Ionicons name="megaphone" size={22} color="#9333ea" />
            </View>
            <Text style={styles.tileTitle}>Notice Board</Text>
            <Text style={styles.tileSub}>Official circulars</Text>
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
    paddingBottom: 20,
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
  childSwitcherWrap: {
    marginTop: 6,
  },
  childSwitcherTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#bfdbfe',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  childChipsScroll: {
    flexDirection: 'row',
    gap: 8,
  },
  childChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  childChipActive: {
    backgroundColor: 'rgba(255,255,255,0.35)',
    borderColor: '#ffffff',
  },
  childAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 8,
  },
  childAvatarPlaceholder: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  childAvatarText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
  },
  childChipInfo: {
    maxWidth: 120,
  },
  childChipName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#e0f2fe',
  },
  childChipNameActive: {
    color: '#ffffff',
  },
  childChipSub: {
    fontSize: 10,
    color: '#bae6fd',
  },
  childChipSubActive: {
    color: '#f0f9ff',
  },
  section: {
    paddingHorizontal: 16,
    marginTop: 16,
  },
  statusCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  childSectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  childSectionSub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  attBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  attPresent: {
    backgroundColor: colors.secondary + '15',
  },
  attUnmarked: {
    backgroundColor: colors.surface,
  },
  attText: {
    fontSize: 10,
    fontWeight: '800',
  },
  attTextPresent: {
    color: colors.secondary,
  },
  attTextUnmarked: {
    color: colors.textSecondary,
  },
  statusDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 14,
  },
  childStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statBox: {
    alignItems: 'center',
  },
  statBoxVal: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  statBoxLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  featureCard: {
    borderRadius: 16,
    overflow: 'hidden',
    ...shadows.sm,
  },
  featureCardGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  featureIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#a7f3d0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  featureSub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 16,
  },
  livePill: {
    backgroundColor: colors.secondary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  livePillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#ffffff',
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  servicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  serviceTile: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  tileIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  tileTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  tileSub: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
