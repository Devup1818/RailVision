import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, RefreshControl,
  ScrollView,
  StyleSheet, Text,
  TouchableOpacity,
  View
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

export default function HistoryScreen() {
  const [records, setRecords] = useState<Inspection[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'ALL' | 'PASS' | 'WARNING' | 'FAIL'>('ALL');

  const fetchRecords = async () => {
    const { data, error } = await supabase
      .from('inspections')
      .select('*')
      .order('inspected_at', { ascending: false })
      .limit(100);
    if (!error && data) setRecords(data);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => { fetchRecords(); }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchRecords();
  }, []);

  const filtered = filter === 'ALL' ? records : records.filter(r => r.status === filter);

  const counts = {
    ALL: records.length,
    PASS: records.filter(r => r.status === 'PASS').length,
    WARNING: records.filter(r => r.status === 'WARNING').length,
    FAIL: records.filter(r => r.status === 'FAIL').length,
  };

  const statusColor = (s: string) =>
    s === 'PASS' ? '#4ade80' : s === 'WARNING' ? '#fbbf24' : '#f87171';

  const statusIcon = (s: string) =>
    s === 'PASS' ? '✅' : s === 'WARNING' ? '⚠️' : '🚨';

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) +
      '  ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  };

  const methodIcon = (m: string) =>
    m === 'camera' ? '📷' : m === 'bluetooth' ? '🔵' : '✏️';

  return (
    <SafeAreaView style={styles.container}>
      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backBtnText}>← Back</Text>
      </TouchableOpacity>

      <View style={styles.header}>
        <Text style={styles.title}>📋 Inspection History</Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={fetchRecords}>
          <Text style={styles.refreshBtnText}>↻ Refresh</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.statsRow}>
        <View style={[styles.statCard, { borderColor: '#334155' }]}>
          <Text style={styles.statNum}>{counts.ALL}</Text>
          <Text style={styles.statLabel}>Total</Text>
        </View>
        <View style={[styles.statCard, { borderColor: '#4ade80' }]}>
          <Text style={[styles.statNum, { color: '#4ade80' }]}>{counts.PASS}</Text>
          <Text style={styles.statLabel}>Pass</Text>
        </View>
        <View style={[styles.statCard, { borderColor: '#fbbf24' }]}>
          <Text style={[styles.statNum, { color: '#fbbf24' }]}>{counts.WARNING}</Text>
          <Text style={styles.statLabel}>Warning</Text>
        </View>
        <View style={[styles.statCard, { borderColor: '#f87171' }]}>
          <Text style={[styles.statNum, { color: '#f87171' }]}>{counts.FAIL}</Text>
          <Text style={styles.statLabel}>Condemn</Text>
        </View>
      </View>

      <View style={styles.filterRow}>
        {(['ALL', 'PASS', 'WARNING', 'FAIL'] as const).map(f => (
          <TouchableOpacity
            key={f}
            style={[styles.filterBtn, filter === f && styles.filterBtnActive]}
            onPress={() => setFilter(f)}>
            <Text style={[styles.filterBtnText, filter === f && styles.filterBtnTextActive]}>
              {f === 'ALL' ? 'All' : f === 'PASS' ? '✅ Pass' : f === 'WARNING' ? '⚠️ Warn' : '🚨 Fail'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#38bdf8" />
          <Text style={styles.loadingText}>Loading records...</Text>
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyIcon}>📭</Text>
          <Text style={styles.emptyText}>No records found</Text>
          <Text style={styles.emptyHint}>Complete an inspection to see records here</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#38bdf8" />}>
          {filtered.map((item) => (
            <View key={item.id} style={[styles.recordCard, { borderLeftColor: statusColor(item.status) }]}>
              <View style={styles.recordTop}>
                <View style={styles.recordLeft}>
                  <Text style={styles.recordCoach}>{item.coach_number}</Text>
                  <Text style={styles.recordAxle}>
                    Axle {item.axle_number} • {item.side === 'L' ? '◀ Left' : 'Right ▶'} • {methodIcon(item.measurement_method)}
                  </Text>
                </View>
                <View style={[styles.recordBadge, { backgroundColor: statusColor(item.status) + '22', borderColor: statusColor(item.status) }]}>
                  <Text style={[styles.recordBadgeText, { color: statusColor(item.status) }]}>
                    {statusIcon(item.status)} {item.status}
                  </Text>
                </View>
              </View>
              <View style={styles.recordBottom}>
                <Text style={styles.recordMeasurement}>{item.measurement_mm} mm</Text>
                <Text style={styles.recordDate}>{formatDate(item.inspected_at)}</Text>
              </View>
              <Text style={styles.recordInspector}>👤 {item.inspector_name}</Text>
            </View>
          ))}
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
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  title: { fontSize: 20, fontWeight: 'bold', color: '#f1f5f9' },
  refreshBtn: { backgroundColor: '#1e293b', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  refreshBtnText: { color: '#38bdf8', fontSize: 13 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard: { flex: 1, backgroundColor: '#1e293b', borderRadius: 12, padding: 12, alignItems: 'center', borderWidth: 1 },
  statNum: { fontSize: 22, fontWeight: 'bold', color: '#f1f5f9' },
  statLabel: { fontSize: 10, color: '#64748b', marginTop: 2, fontWeight: '600' },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  filterBtn: { flex: 1, backgroundColor: '#1e293b', borderRadius: 8, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  filterBtnActive: { backgroundColor: '#0c2340', borderColor: '#0284c7' },
  filterBtnText: { color: '#64748b', fontSize: 11, fontWeight: '700' },
  filterBtnTextActive: { color: '#38bdf8' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 80 },
  loadingText: { color: '#64748b', marginTop: 12 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { color: '#94a3b8', fontSize: 16, fontWeight: '600' },
  emptyHint: { color: '#475569', fontSize: 13, marginTop: 6 },
  recordCard: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 12, borderLeftWidth: 4 },
  recordTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  recordLeft: { flex: 1 },
  recordCoach: { color: '#f1f5f9', fontSize: 15, fontWeight: '700' },
  recordAxle: { color: '#64748b', fontSize: 12, marginTop: 3 },
  recordBadge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },
  recordBadgeText: { fontSize: 12, fontWeight: '700' },
  recordBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  recordMeasurement: { color: '#38bdf8', fontSize: 22, fontWeight: 'bold' },
  recordDate: { color: '#475569', fontSize: 11 },
  recordInspector: { color: '#475569', fontSize: 11, marginTop: 8 },
});