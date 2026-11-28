import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, shadows } from '../../config/theme';
import api from '../../config/api';
import { formatDate } from '../../utils/format';

export default function AdminApprovalsScreen({ navigation }) {
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'leaves' | 'fees' | 'workflows'
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [items, setItems] = useState([]);
  const [processingId, setProcessingId] = useState(null);

  const loadPendingApprovals = useCallback(async () => {
    try {
      const [leaveRes, workflowRes] = await Promise.allSettled([
        api.get('/leave/all', { params: { status: 'pending' } }),
        api.get('/workflows', { params: { status: 'pending' } })
      ]);

      const merged = [];

      if (leaveRes.status === 'fulfilled' && leaveRes.value?.data?.success) {
        const leaves = leaveRes.value.data.data || [];
        leaves.forEach(l => {
          merged.push({
            id: l._id,
            type: 'leave',
            title: `Leave: ${l.applicant?.name || l.user?.name || 'Staff Member'}`,
            subtitle: `${l.leaveType || 'General Leave'} (${formatDate(l.startDate)} - ${formatDate(l.endDate)})`,
            reason: l.reason || 'No specific reason stated',
            createdAt: l.createdAt,
            raw: l
          });
        });
      }

      if (workflowRes.status === 'fulfilled' && workflowRes.value?.data?.success) {
        const wfs = workflowRes.value.data.data || [];
        wfs.forEach(w => {
          merged.push({
            id: w._id,
            type: w.module || 'workflow',
            title: w.title || 'Administrative Approval',
            subtitle: `${w.module?.toUpperCase() || 'GENERAL'} • Priority: ${w.priority || 'Normal'}`,
            reason: w.description || w.justification || 'Pending executive approval',
            createdAt: w.createdAt,
            raw: w
          });
        });
      }

      setItems(merged);
    } catch (e) {
      console.warn('Could not load approvals:', e?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPendingApprovals();
  }, [loadPendingApprovals]);

  const handleAction = async (item, action) => {
    Alert.alert(
      `${action === 'approved' ? 'Approve' : 'Reject'} Request`,
      `Are you sure you want to ${action === 'approved' ? 'approve' : 'reject'} this ${item.type} request?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: action === 'approved' ? 'Approve' : 'Reject',
          style: action === 'approved' ? 'default' : 'destructive',
          onPress: async () => {
            setProcessingId(item.id);
            try {
              if (item.type === 'leave') {
                await api.put(`/leave/${item.id}/status`, { status: action });
              } else {
                await api.post(`/workflows/${item.id}/${action === 'approved' ? 'approve' : 'reject'}`);
              }
              Alert.alert('Updated', `Request marked as ${action}.`);
              loadPendingApprovals();
            } catch (err) {
              Alert.alert('Action Failed', err.response?.data?.message || err.message || 'Error occurred');
            } finally {
              setProcessingId(null);
            }
          }
        }
      ]
    );
  };

  const filteredItems = items.filter(it => {
    if (activeTab === 'all') return true;
    if (activeTab === 'leaves') return it.type === 'leave';
    return it.type !== 'leave';
  });

  return (
    <View style={styles.container}>
      {/* Category Tabs */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'all' && styles.tabBtnActive]}
          onPress={() => setActiveTab('all')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'all' && styles.tabBtnTextActive]}>
            All Pending ({items.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'leaves' && styles.tabBtnActive]}
          onPress={() => setActiveTab('leaves')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'leaves' && styles.tabBtnTextActive]}>
            Staff Leaves
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'workflows' && styles.tabBtnActive]}
          onPress={() => setActiveTab('workflows')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'workflows' && styles.tabBtnTextActive]}>
            Workflows & ERP
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Fetching pending school approvals...</Text>
        </View>
      ) : filteredItems.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="checkmark-done-circle-outline" size={54} color={colors.secondary} />
          <Text style={styles.emptyTitle}>All Caught Up!</Text>
          <Text style={styles.emptySubtitle}>There are no pending approval requests at this moment.</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadPendingApprovals(); }} />}
        >
          {filteredItems.map(it => {
            const isProcessing = processingId === it.id;
            return (
              <View key={it.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={[styles.typeBadge, it.type === 'leave' ? styles.leaveBadge : styles.wfBadge]}>
                    <Text style={[styles.typeText, it.type === 'leave' ? styles.leaveText : styles.wfText]}>
                      {it.type.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.timeText}>{formatDate(it.createdAt)}</Text>
                </View>

                <Text style={styles.cardTitle}>{it.title}</Text>
                <Text style={styles.cardSubtitle}>{it.subtitle}</Text>

                {it.reason ? (
                  <View style={styles.reasonBox}>
                    <Text style={styles.reasonLabel}>Reason / Remarks:</Text>
                    <Text style={styles.reasonText}>{it.reason}</Text>
                  </View>
                ) : null}

                {/* Actions */}
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.rejectBtn]}
                    onPress={() => handleAction(it, 'rejected')}
                    disabled={isProcessing}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="close" size={16} color={colors.danger} />
                    <Text style={styles.rejectBtnText}>Reject</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, styles.approveBtn]}
                    onPress={() => handleAction(it, 'approved')}
                    disabled={isProcessing}
                    activeOpacity={0.7}
                  >
                    {isProcessing ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <>
                        <Ionicons name="checkmark" size={16} color="#ffffff" />
                        <Text style={styles.approveBtnText}>Approve</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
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
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: colors.primary,
  },
  tabBtnText: {
    fontSize: 12,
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
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  leaveBadge: {
    backgroundColor: colors.accentLight,
  },
  leaveText: {
    color: colors.accent,
    fontWeight: '700',
    fontSize: 10,
  },
  wfBadge: {
    backgroundColor: colors.primaryLight + '20',
  },
  wfText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 10,
  },
  timeText: {
    fontSize: 11,
    color: colors.textMuted,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 8,
  },
  reasonBox: {
    backgroundColor: colors.surface,
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  reasonLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 2,
  },
  reasonText: {
    fontSize: 13,
    color: colors.text,
    lineHeight: 18,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  rejectBtn: {
    backgroundColor: colors.dangerLight,
    borderWidth: 1,
    borderColor: colors.danger + '30',
  },
  rejectBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.danger,
  },
  approveBtn: {
    backgroundColor: colors.secondary,
  },
  approveBtnText: {
    fontSize: 13,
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
