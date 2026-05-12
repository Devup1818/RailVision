import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';

type Inspection = {
  id: string;
  coach_number: string;
  axle_number: number;
  side: string;
  measurement_mm: number;
  status: string;
  measurement_method: string;
  inspector_name: string;
  inspected_at: string;
};

type CoachSummary = {
  coach: string;
  total: number;
  pass: number;
  warning: number;
  fail: number;
  latest: string | null;
  items: Inspection[];
};

export default function ReportScreen() {
  const [records, setRecords] = useState<Inspection[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchRecords = async () => {
    const { data, error } = await supabase
      .from('inspections')
      .select('*')
      .order('inspected_at', { ascending: false })
      .limit(200);

    if (error) {
      Alert.alert('Database Error', error.message);
    } else {
      setRecords(data || []);
    }

    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  const summary = useMemo(() => {
    const total = records.length;
    const pass = records.filter((r) => r.status === 'PASS').length;
    const warning = records.filter((r) => r.status === 'WARNING').length;
    const fail = records.filter((r) => r.status === 'FAIL').length;
    const coaches = new Set(records.map((r) => r.coach_number)).size;
    const latest = records[0]?.inspected_at || null;

    const avg =
      total > 0
        ? (
            records.reduce((sum, item) => sum + Number(item.measurement_mm || 0), 0) / total
          ).toFixed(1)
        : '0.0';

    return {
      total,
      pass,
      warning,
      fail,
      coaches,
      latest,
      avg,
    };
  }, [records]);

  const coachSummaries = useMemo<CoachSummary[]>(() => {
    const grouped = new Map<string, Inspection[]>();

    records.forEach((item) => {
      const list = grouped.get(item.coach_number) || [];
      list.push(item);
      grouped.set(item.coach_number, list);
    });

    return Array.from(grouped.entries()).map(([coach, items]) => ({
      coach,
      total: items.length,
      pass: items.filter((i) => i.status === 'PASS').length,
      warning: items.filter((i) => i.status === 'WARNING').length,
      fail: items.filter((i) => i.status === 'FAIL').length,
      latest: items[0]?.inspected_at || null,
      items,
    }));
  }, [records]);

  const recentFailures = useMemo(() => {
    return records.filter((r) => r.status === 'FAIL').slice(0, 10);
  }, [records]);

  const recentWarnings = useMemo(() => {
    return records.filter((r) => r.status === 'WARNING').slice(0, 10);
  }, [records]);

  const formatDate = (iso?: string | null) => {
    if (!iso) return '—';
    const d = new Date(iso);
    return (
      d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }) +
      '  ' +
      d.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      })
    );
  };

  const statusColor = (status: string) => {
    if (status === 'PASS') return '#4ade80';
    if (status === 'WARNING') return '#fbbf24';
    return '#f87171';
  };

  const statusIcon = (status: string) => {
    if (status === 'PASS') return '✅';
    if (status === 'WARNING') return '⚠️';
    return '🚨';
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchRecords();
  };

  return (
    <SafeAreaView style={styles.container}>
      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backBtnText}>← Back</Text>
      </TouchableOpacity>

      <View style={styles.header}>
        <Text style={styles.title}>📄 Inspection Report</Text>
        <TouchableOpacity
          style={styles.refreshBtn}
          onPress={() => {
            setLoading(true);
            fetchRecords();
          }}
        >
          <Text style={styles.refreshBtnText}>↻ Refresh</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#38bdf8" />
          <Text style={styles.loadingText}>Loading report data...</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#38bdf8"
            />
          }
        >
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statNum}>{summary.total}</Text>
              <Text style={styles.statLabel}>Total Inspections</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statNum}>{summary.coaches}</Text>
              <Text style={styles.statLabel}>Coaches Covered</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={[styles.statNum, { color: '#4ade80' }]}>{summary.pass}</Text>
              <Text style={styles.statLabel}>Pass</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={[styles.statNum, { color: '#fbbf24' }]}>{summary.warning}</Text>
              <Text style={styles.statLabel}>Warning</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={[styles.statNum, { color: '#f87171' }]}>{summary.fail}</Text>
              <Text style={styles.statLabel}>Condemn</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statNum}>{summary.avg}</Text>
              <Text style={styles.statLabel}>Avg Thickness (mm)</Text>
            </View>
          </View>

          <View style={styles.infoCard}>
            <Text style={styles.sectionTitle}>LATEST INSPECTION</Text>
            <Text style={styles.infoValue}>{formatDate(summary.latest)}</Text>
          </View>

          <Text style={styles.sectionTitle}>CRITICAL FAILURES</Text>
          {recentFailures.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>✅</Text>
              <Text style={styles.emptyText}>No recent condemn cases</Text>
            </View>
          ) : (
            recentFailures.map((item) => (
              <View key={item.id} style={[styles.alertCard, { borderLeftColor: '#f87171' }]}>
                <View style={styles.alertTop}>
                  <Text style={styles.alertCoach}>{item.coach_number}</Text>
                  <Text style={styles.alertStatus}>🚨 FAIL</Text>
                </View>
                <Text style={styles.alertText}>
                  Axle {item.axle_number} • {item.side === 'L' ? 'Left' : 'Right'} • {item.measurement_mm} mm
                </Text>
                <Text style={styles.alertSub}>
                  {item.inspector_name} • {formatDate(item.inspected_at)}
                </Text>
              </View>
            ))
          )}

          <Text style={styles.sectionTitle}>WARNING CASES</Text>
          {recentWarnings.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>📭</Text>
              <Text style={styles.emptyText}>No warning cases found</Text>
            </View>
          ) : (
            recentWarnings.map((item) => (
              <View key={item.id} style={[styles.alertCard, { borderLeftColor: '#fbbf24' }]}>
                <View style={styles.alertTop}>
                  <Text style={styles.alertCoach}>{item.coach_number}</Text>
                  <Text style={[styles.alertStatus, { color: '#fbbf24' }]}>⚠️ WARNING</Text>
                </View>
                <Text style={styles.alertText}>
                  Axle {item.axle_number} • {item.side === 'L' ? 'Left' : 'Right'} • {item.measurement_mm} mm
                </Text>
                <Text style={styles.alertSub}>
                  {item.inspector_name} • {formatDate(item.inspected_at)}
                </Text>
              </View>
            ))
          )}

          <Text style={styles.sectionTitle}>COACH-WISE REPORT</Text>
          {coachSummaries.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>📭</Text>
              <Text style={styles.emptyText}>No inspection records available</Text>
              <Text style={styles.emptyHint}>Save inspection data to populate this report.</Text>
            </View>
          ) : (
            coachSummaries.map((coach) => (
              <View key={coach.coach} style={styles.coachCard}>
                <View style={styles.coachHeader}>
                  <View>
                    <Text style={styles.coachName}>{coach.coach}</Text>
                    <Text style={styles.coachMeta}>
                      {coach.total} inspections • Latest: {formatDate(coach.latest)}
                    </Text>
                  </View>
                </View>

                <View style={styles.badgeRow}>
                  <View style={[styles.badge, { backgroundColor: '#4ade8020', borderColor: '#4ade80' }]}>
                    <Text style={[styles.badgeText, { color: '#4ade80' }]}>PASS {coach.pass}</Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: '#fbbf2420', borderColor: '#fbbf24' }]}>
                    <Text style={[styles.badgeText, { color: '#fbbf24' }]}>WARN {coach.warning}</Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: '#f8717120', borderColor: '#f87171' }]}>
                    <Text style={[styles.badgeText, { color: '#f87171' }]}>FAIL {coach.fail}</Text>
                  </View>
                </View>

                {coach.items.slice(0, 5).map((item) => (
                  <View key={item.id} style={styles.recordRow}>
                    <View style={styles.recordLeft}>
                      <Text style={styles.recordMain}>
                        {statusIcon(item.status)} Axle {item.axle_number} • {item.side === 'L' ? 'Left' : 'Right'}
                      </Text>
                      <Text style={styles.recordSub}>
                        {item.measurement_mm} mm • {item.measurement_method} • {item.inspector_name}
                      </Text>
                    </View>
                    <Text style={[styles.recordStatus, { color: statusColor(item.status) }]}>
                      {item.status}
                    </Text>
                  </View>
                ))}
              </View>
            ))
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 20 },
  backBtn: { marginBottom: 12 },
  backBtnText: { color: '#38bdf8', fontSize: 16 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: { fontSize: 20, fontWeight: 'bold', color: '#f1f5f9' },
  refreshBtn: {
    backgroundColor: '#1e293b',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  refreshBtnText: { color: '#38bdf8', fontSize: 13 },

  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 80,
  },
  loadingText: { color: '#64748b', marginTop: 12 },

  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 18,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  statNum: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#f1f5f9',
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
    fontWeight: '600',
  },

  infoCard: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#334155',
  },
  sectionTitle: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginBottom: 10,
    marginTop: 4,
  },
  infoValue: {
    color: '#f1f5f9',
    fontSize: 15,
    fontWeight: '600',
  },

  emptyCard: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 16,
  },
  emptyIcon: { fontSize: 36, marginBottom: 8 },
  emptyText: { color: '#94a3b8', fontSize: 14, fontWeight: '600' },
  emptyHint: { color: '#475569', fontSize: 12, marginTop: 6 },

  alertCard: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderLeftWidth: 4,
  },
  alertTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  alertCoach: {
    color: '#f1f5f9',
    fontSize: 15,
    fontWeight: '700',
  },
  alertStatus: {
    color: '#f87171',
    fontSize: 12,
    fontWeight: '700',
  },
  alertText: {
    color: '#94a3b8',
    fontSize: 13,
  },
  alertSub: {
    color: '#64748b',
    fontSize: 11,
    marginTop: 6,
  },

  coachCard: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  coachHeader: {
    marginBottom: 10,
  },
  coachName: {
    color: '#38bdf8',
    fontSize: 16,
    fontWeight: '700',
  },
  coachMeta: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 3,
  },

  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
    flexWrap: 'wrap',
  },
  badge: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },

  recordRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#0f172a',
    paddingVertical: 10,
  },
  recordLeft: {
    flex: 1,
    paddingRight: 8,
  },
  recordMain: {
    color: '#f1f5f9',
    fontSize: 13,
    fontWeight: '600',
  },
  recordSub: {
    color: '#64748b',
    fontSize: 11,
    marginTop: 3,
  },
  recordStatus: {
    fontSize: 12,
    fontWeight: '700',
  },
});