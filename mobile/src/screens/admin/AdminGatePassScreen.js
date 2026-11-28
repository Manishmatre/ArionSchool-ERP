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
  Modal,
  TextInput
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, shadows } from '../../config/theme';
import api from '../../config/api';
import { formatDate } from '../../utils/format';

export default function AdminGatePassScreen({ navigation }) {
  const [activeTab, setActiveTab] = useState('onCampus'); // 'onCampus' | 'checkedOut'
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [passes, setPasses] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [issuing, setIssuing] = useState(false);

  // New Pass Form
  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [purpose, setPurpose] = useState('');
  const [whomToMeet, setWhomToMeet] = useState('');

  const loadPasses = useCallback(async () => {
    try {
      const res = await api.get('/visitor-pass');
      if (res.data?.success && Array.isArray(res.data.data)) {
        setPasses(res.data.data);
      }
    } catch (e) {
      console.warn('Could not load visitor passes:', e?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPasses();
  }, [loadPasses]);

  const handleCheckout = async (passId) => {
    Alert.alert('Visitor Check-Out', 'Mark this visitor as exited campus?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm Check-Out',
        onPress: async () => {
          try {
            await api.put(`/visitor-pass/${passId}/checkout`);
            Alert.alert('Success', 'Visitor checked out successfully.');
            loadPasses();
          } catch (err) {
            Alert.alert('Error', err.response?.data?.message || err.message || 'Check-out failed');
          }
        }
      }
    ]);
  };

  const handleIssuePass = async () => {
    if (!visitorName.trim() || !purpose.trim()) {
      Alert.alert('Required', 'Please enter visitor name and purpose of visit.');
      return;
    }

    setIssuing(true);
    try {
      const payload = {
        name: visitorName.trim(),
        phone: visitorPhone.trim(),
        purpose: purpose.trim(),
        whomToMeet: whomToMeet.trim() || 'Principal / School Admin',
      };
      const res = await api.post('/visitor-pass', payload);
      if (res.data?.success) {
        Alert.alert('Gate Pass Issued', `Pass issued for ${visitorName}.`);
        setVisitorName('');
        setVisitorPhone('');
        setPurpose('');
        setWhomToMeet('');
        setShowModal(false);
        loadPasses();
      }
    } catch (err) {
      Alert.alert('Issue Failed', err.response?.data?.message || err.message || 'Error occurred');
    } finally {
      setIssuing(false);
    }
  };

  const onCampusList = passes.filter(p => p.status === 'checked_in');
  const checkedOutList = passes.filter(p => p.status === 'checked_out');
  const displayed = activeTab === 'onCampus' ? onCampusList : checkedOutList;

  return (
    <View style={styles.container}>
      {/* Top Tabs */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'onCampus' && styles.tabBtnActive]}
          onPress={() => setActiveTab('onCampus')}
        >
          <Ionicons
            name="shield-checkmark"
            size={16}
            color={activeTab === 'onCampus' ? colors.primary : colors.textSecondary}
          />
          <Text style={[styles.tabBtnText, activeTab === 'onCampus' && styles.tabBtnTextActive]}>
            On Campus ({onCampusList.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'checkedOut' && styles.tabBtnActive]}
          onPress={() => setActiveTab('checkedOut')}
        >
          <Ionicons
            name="time-outline"
            size={16}
            color={activeTab === 'checkedOut' ? colors.primary : colors.textSecondary}
          />
          <Text style={[styles.tabBtnText, activeTab === 'checkedOut' && styles.tabBtnTextActive]}>
            Checked Out Log
          </Text>
        </TouchableOpacity>
      </View>

      {/* Floating or Top Register Pass Action */}
      <View style={styles.topActionBar}>
        <Text style={styles.deskSummary}>Security Desk • Live Gate Control</Text>
        <TouchableOpacity
          style={styles.addPassBtn}
          onPress={() => setShowModal(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="person-add" size={14} color="#ffffff" />
          <Text style={styles.addPassText}>Issue Gate Pass</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Fetching visitor log...</Text>
        </View>
      ) : displayed.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="shield-outline" size={48} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>
            {activeTab === 'onCampus' ? 'No Visitors Currently on Campus' : 'No Exit Records Today'}
          </Text>
          <Text style={styles.emptySubtitle}>
            {activeTab === 'onCampus' ? 'All visitor checkouts are complete.' : 'Exit passes will be logged here.'}
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadPasses(); }} />}
        >
          {displayed.map((p) => {
            const entryTime = p.checkInTime || p.createdAt;
            const isOnCampus = p.status === 'checked_in';

            return (
              <View key={p._id} style={styles.passCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.badgeNumberBox}>
                    <Text style={styles.badgeNumberText}>#{p.passNumber || p._id.slice(-5).toUpperCase()}</Text>
                  </View>
                  <View style={[styles.statusBadge, isOnCampus ? styles.statusActive : styles.statusExited]}>
                    <Text style={[styles.statusText, isOnCampus ? styles.statusActiveText : styles.statusExitedText]}>
                      {isOnCampus ? 'ON CAMPUS' : 'EXITED'}
                    </Text>
                  </View>
                </View>

                <Text style={styles.visitorName}>{p.name || p.visitorName}</Text>
                <Text style={styles.visitorDetail}>
                  Phone: {p.phone || p.visitorPhone || '—'}
                </Text>
                <Text style={styles.visitorDetail}>
                  Meeting: <Text style={{ fontWeight: '700', color: colors.text }}>{p.whomToMeet || 'School Admin'}</Text>
                </Text>
                <Text style={styles.visitorDetail}>
                  Purpose: {p.purpose}
                </Text>

                <View style={styles.footerRow}>
                  <Text style={styles.entryTimeText}>
                    In: {formatDate(entryTime)}
                  </Text>
                  {isOnCampus && (
                    <TouchableOpacity
                      style={styles.checkOutBtn}
                      onPress={() => handleCheckout(p._id)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="exit-outline" size={14} color="#ffffff" />
                      <Text style={styles.checkOutText}>Check Out</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* Modal to Register Walk-In Visitor */}
      <Modal visible={showModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Issue Visitor Gate Pass</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>Visitor Full Name</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Ramesh Kumar"
              value={visitorName}
              onChangeText={setVisitorName}
              placeholderTextColor={colors.textMuted}
            />

            <Text style={styles.modalLabel}>Visitor Phone Number</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="10-digit mobile number"
              keyboardType="phone-pad"
              value={visitorPhone}
              onChangeText={setVisitorPhone}
              placeholderTextColor={colors.textMuted}
            />

            <Text style={styles.modalLabel}>Whom to Meet</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Principal / Class 9 Teacher"
              value={whomToMeet}
              onChangeText={setWhomToMeet}
              placeholderTextColor={colors.textMuted}
            />

            <Text style={styles.modalLabel}>Purpose of Visit</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Parent Inquiry / Fee Deposit / Vendor Delivery"
              value={purpose}
              onChangeText={setPurpose}
              placeholderTextColor={colors.textMuted}
            />

            <TouchableOpacity
              style={[styles.modalSubmitBtn, issuing && styles.modalSubmitDisabled]}
              onPress={handleIssuePass}
              disabled={issuing}
              activeOpacity={0.8}
            >
              {issuing ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <Ionicons name="shield-checkmark" size={16} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.modalSubmitText}>Generate Gate Pass</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  tabRow: {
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
    paddingVertical: 12,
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
  topActionBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  deskSummary: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  addPassBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  addPassText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  passCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  badgeNumberBox: {
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeNumberText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusActive: {
    backgroundColor: colors.secondary + '20',
  },
  statusActiveText: {
    color: colors.secondary,
    fontWeight: '700',
    fontSize: 10,
  },
  statusExited: {
    backgroundColor: colors.surface,
  },
  statusExitedText: {
    color: colors.textMuted,
    fontWeight: '600',
    fontSize: 10,
  },
  visitorName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  visitorDetail: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
  },
  entryTimeText: {
    fontSize: 11,
    color: colors.textMuted,
  },
  checkOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.danger,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 4,
  },
  checkOutText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  modalLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  modalInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: colors.text,
    marginBottom: 12,
  },
  modalSubmitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 6,
  },
  modalSubmitDisabled: {
    opacity: 0.6,
  },
  modalSubmitText: {
    fontSize: 14,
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
