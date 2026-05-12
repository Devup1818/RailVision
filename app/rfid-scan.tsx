import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet, Text,
    TextInput,
    TouchableOpacity,
    Vibration,
    View
} from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';

type CoachInfo = {
  id: string;
  coach_number: string;
  coach_type: string;
  rake_number: string;
  last_poh_date: string;
  next_poh_due: string;
  home_shed: string;
  total_inspections: number;
};

const MOCK_COACHES: Record<string, CoachInfo> = {
  'NR-EMU-09821': {
    id: 'rfid-001',
    coach_number: 'NR-EMU-09821',
    coach_type: 'EMU Motor Coach',
    rake_number: 'RAKE-GZB-07',
    last_poh_date: '2024-11-15',
    next_poh_due: '2025-11-15',
    home_shed: 'GZB Electric Loco Shed',
    total_inspections: 0,
  },
  'NR-EMU-09822': {
    id: 'rfid-002',
    coach_number: 'NR-EMU-09822',
    coach_type: 'EMU Trailer Coach',
    rake_number: 'RAKE-GZB-07',
    last_poh_date: '2024-11-15',
    next_poh_due: '2025-11-15',
    home_shed: 'GZB Electric Loco Shed',
    total_inspections: 0,
  },
  'NR-EMU-09823': {
    id: 'rfid-003',
    coach_number: 'NR-EMU-09823',
    coach_type: 'EMU Driving Trailer',
    rake_number: 'RAKE-GZB-08',
    last_poh_date: '2025-01-20',
    next_poh_due: '2026-01-20',
    home_shed: 'GZB Electric Loco Shed',
    total_inspections: 0,
  },
};

type ScanState = 'idle' | 'scanning' | 'found' | 'not_found' | 'manual';

export default function RFIDScanScreen() {
  const [scanState, setScanState] = useState<ScanState>('idle');
  const [coachInfo, setCoachInfo] = useState<CoachInfo | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [lastInspections, setLastInspections] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0.7);
  const scanLineY = useSharedValue(0);

  useEffect(() => {
    if (scanState === 'scanning') {
      pulseScale.value = withRepeat(
        withSequence(
          withTiming(1.3, { duration: 700, easing: Easing.out(Easing.ease) }),
          withTiming(1.0, { duration: 700, easing: Easing.in(Easing.ease) })
        ), -1, false
      );
      pulseOpacity.value = withRepeat(
        withSequence(
          withTiming(0.2, { duration: 700 }),
          withTiming(0.7, { duration: 700 })
        ), -1, false
      );
      scanLineY.value = withRepeat(
        withTiming(160, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
        -1, true
      );
    } else {
      pulseScale.value = withTiming(1);
      pulseOpacity.value = withTiming(0.7);
    }
  }, [scanState]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: pulseOpacity.value,
  }));

  const scanLineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scanLineY.value }],
  }));

  const fetchCoachHistory = async (coachNumber: string) => {
    setLoadingHistory(true);
    const { data } = await supabase
      .from('inspections')
      .select('*')
      .eq('coach_number', coachNumber)
      .order('inspected_at', { ascending: false })
      .limit(5);
    if (data) setLastInspections(data);
    setLoadingHistory(false);
  };

  const simulateRFIDScan = () => {
    setScanState('scanning');
    setCoachInfo(null);
    setLastInspections([]);

    setTimeout(() => {
      // Simulate finding a tag
      const coaches = Object.keys(MOCK_COACHES);
      const randomCoach = coaches[Math.floor(Math.random() * coaches.length)];
      const found = MOCK_COACHES[randomCoach];

      Vibration.vibrate([0, 100, 50, 100]);
      setScanState('found');
      setCoachInfo(found);
      fetchCoachHistory(found.coach_number);
    }, 2500);
  };

  const lookupManual = () => {
    const trimmed = manualInput.trim().toUpperCase();
    if (!trimmed) {
      Alert.alert('Enter Coach Number', 'Please type a coach number first.');
      return;
    }
    const found = MOCK_COACHES[trimmed];
    if (found) {
      setCoachInfo(found);
      setScanState('found');
      fetchCoachHistory(found.coach_number);
    } else {
      // Still allow proceeding with unknown coach
      const unknown: CoachInfo = {
        id: 'manual-' + Date.now(),
        coach_number: trimmed,
        coach_type: 'Unknown',
        rake_number: '—',
        last_poh_date: '—',
        next_poh_due: '—',
        home_shed: '—',
        total_inspections: 0,
      };
      setCoachInfo(unknown);
      setScanState('found');
      fetchCoachHistory(trimmed);
    }
  };

  const reset = () => {
    setScanState('idle');
    setCoachInfo(null);
    setManualInput('');
    setLastInspections([]);
  };

  const statusColor = (s: string) =>
    s === 'PASS' ? '#4ade80' : s === 'WARNING' ? '#fbbf24' : '#f87171';

  const pohDaysLeft = (dueDate: string) => {
    if (dueDate === '—') return null;
    const diff = Math.ceil((new Date(dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return diff;
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>
        <View style={styles.header}>
          <Text style={styles.title}>📡 RFID Coach Scan</Text>
          <Text style={styles.subtitle}>GZB Shed · Northern Railway</Text>
        </View>

        {/* IDLE STATE */}
        {scanState === 'idle' && (
          <View style={styles.idleContainer}>
            <View style={styles.rfidCard}>
              <Text style={styles.rfidIcon}>📡</Text>
              <Text style={styles.rfidTitle}>Scan Coach RFID Tag</Text>
              <Text style={styles.rfidHint}>Hold phone near the RFID tag{'\n'}on the coach bogie frame</Text>
              <TouchableOpacity style={styles.scanBtn} onPress={simulateRFIDScan}>
                <Text style={styles.scanBtnText}>▶  Start Scan</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>OR</Text>
              <View style={styles.dividerLine} />
            </View>

            <View style={styles.manualCard}>
              <Text style={styles.manualTitle}>Enter Manually</Text>
              <View style={styles.manualRow}>
                <TextInput
                  style={styles.manualInput}
                  placeholder="e.g. NR-EMU-09821"
                  placeholderTextColor="#475569"
                  value={manualInput}
                  onChangeText={setManualInput}
                  autoCapitalize="characters"
                  returnKeyType="search"
                  onSubmitEditing={lookupManual}
                />
                <TouchableOpacity style={styles.manualBtn} onPress={lookupManual}>
                  <Text style={styles.manualBtnText}>Go</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.recentCoachesCard}>
              <Text style={styles.recentTitle}>QUICK SELECT — GZB RAKE-07</Text>
              {Object.values(MOCK_COACHES).map((c) => (
                <TouchableOpacity
                  key={c.id}
                  style={styles.recentCoachRow}
                  onPress={() => {
                    setCoachInfo(c);
                    setScanState('found');
                    fetchCoachHistory(c.coach_number);
                  }}>
                  <View>
                    <Text style={styles.recentCoachNumber}>{c.coach_number}</Text>
                    <Text style={styles.recentCoachType}>{c.coach_type}</Text>
                  </View>
                  <Text style={styles.recentCoachArrow}>›</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* SCANNING STATE */}
        {scanState === 'scanning' && (
          <View style={styles.scanningContainer}>
            <View style={styles.scanArea}>
              <Animated.View style={[styles.scanPulse, pulseStyle]} />
              <View style={styles.scanFrame}>
                <View style={styles.scanCornerTL} />
                <View style={styles.scanCornerTR} />
                <View style={styles.scanCornerBL} />
                <View style={styles.scanCornerBR} />
                <Animated.View style={[styles.scanLine, scanLineStyle]} />
                <Text style={styles.scanAreaIcon}>📡</Text>
              </View>
            </View>
            <Text style={styles.scanningText}>Scanning for RFID tag...</Text>
            <Text style={styles.scanningHint}>Hold steady near bogie frame</Text>
            <TouchableOpacity style={styles.cancelBtn} onPress={reset}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* FOUND STATE */}
        {scanState === 'found' && coachInfo && (
          <View style={styles.foundContainer}>
            <View style={styles.foundBadge}>
              <Text style={styles.foundIcon}>✅</Text>
              <Text style={styles.foundLabel}>Coach Identified</Text>
            </View>

            {/* Coach Info Card */}
            <View style={styles.coachCard}>
              <View style={styles.coachCardHeader}>
                <Text style={styles.coachNumber}>{coachInfo.coach_number}</Text>
                <View style={styles.coachTypeBadge}>
                  <Text style={styles.coachTypeBadgeText}>{coachInfo.coach_type}</Text>
                </View>
              </View>

              <View style={styles.infoGrid}>
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>RAKE</Text>
                  <Text style={styles.infoValue}>{coachInfo.rake_number}</Text>
                </View>
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>HOME SHED</Text>
                  <Text style={styles.infoValue}>{coachInfo.home_shed}</Text>
                </View>
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>LAST POH</Text>
                  <Text style={styles.infoValue}>{coachInfo.last_poh_date}</Text>
                </View>
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>NEXT POH DUE</Text>
                  {(() => {
                    const days = pohDaysLeft(coachInfo.next_poh_due);
                    return (
                      <Text style={[styles.infoValue, days !== null && days < 30 ? { color: '#f87171' } : days !== null && days < 90 ? { color: '#fbbf24' } : {}]}>
                        {coachInfo.next_poh_due}
                        {days !== null ? `  (${days}d)` : ''}
                      </Text>
                    );
                  })()}
                </View>
              </View>
            </View>

            {/* Last 5 Inspections */}
            <Text style={styles.sectionLabel}>LAST 5 INSPECTIONS</Text>
            <View style={styles.historyCard}>
              {loadingHistory ? (
                <ActivityIndicator color="#38bdf8" style={{ padding: 16 }} />
              ) : lastInspections.length === 0 ? (
                <View style={styles.noHistory}>
                  <Text style={styles.noHistoryIcon}>📭</Text>
                  <Text style={styles.noHistoryText}>No inspections yet for this coach</Text>
                </View>
              ) : (
                lastInspections.map((item, i) => (
                  <View key={item.id} style={[styles.historyRow, i < lastInspections.length - 1 && styles.historyRowBorder]}>
                    <View>
                      <Text style={styles.historyAxle}>Axle {item.axle_number} · {item.side === 'L' ? '◀ Left' : 'Right ▶'}</Text>
                      <Text style={styles.historyDate}>{new Date(item.inspected_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.historyMm, { color: statusColor(item.status) }]}>{item.measurement_mm} mm</Text>
                      <Text style={[styles.historyStatus, { color: statusColor(item.status) }]}>{item.status}</Text>
                    </View>
                  </View>
                ))
              )}
            </View>

            {/* Action Buttons */}
            <TouchableOpacity
              style={styles.inspectBtn}
              onPress={() => router.push({ pathname: '/inspection', params: { coachNumber: coachInfo.coach_number } })}>
              <Text style={styles.inspectBtnText}>🔍  Start Inspection for This Coach</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.rescanBtn} onPress={reset}>
              <Text style={styles.rescanBtnText}>📡  Scan Different Coach</Text>
            </TouchableOpacity>

            <View style={{ height: 40 }} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 20 },
  backBtn: { marginBottom: 12 },
  backBtnText: { color: '#38bdf8', fontSize: 16 },
  header: { marginBottom: 28 },
  title: { fontSize: 22, fontWeight: 'bold', color: '#f1f5f9' },
  subtitle: { color: '#475569', fontSize: 12, marginTop: 4 },

  // IDLE
  idleContainer: { gap: 16 },
  rfidCard: { backgroundColor: '#1e293b', borderRadius: 16, padding: 28, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  rfidIcon: { fontSize: 52, marginBottom: 12 },
  rfidTitle: { color: '#f1f5f9', fontSize: 18, fontWeight: '700', marginBottom: 8 },
  rfidHint: { color: '#64748b', fontSize: 13, textAlign: 'center', lineHeight: 20, marginBottom: 24 },
  scanBtn: { backgroundColor: '#0284c7', borderRadius: 12, paddingHorizontal: 36, paddingVertical: 14 },
  scanBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#1e293b' },
  dividerText: { color: '#475569', fontSize: 12, fontWeight: '600' },
  manualCard: { backgroundColor: '#1e293b', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#334155' },
  manualTitle: { color: '#64748b', fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 12 },
  manualRow: { flexDirection: 'row', gap: 10 },
  manualInput: { flex: 1, backgroundColor: '#0f172a', borderRadius: 10, padding: 14, color: '#f1f5f9', fontSize: 15, borderWidth: 1, borderColor: '#334155' },
  manualBtn: { backgroundColor: '#0284c7', borderRadius: 10, paddingHorizontal: 20, justifyContent: 'center' },
  manualBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  recentCoachesCard: { backgroundColor: '#1e293b', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#334155' },
  recentTitle: { color: '#475569', fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 12 },
  recentCoachRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#0f172a' },
  recentCoachNumber: { color: '#f1f5f9', fontSize: 14, fontWeight: '700' },
  recentCoachType: { color: '#475569', fontSize: 11, marginTop: 2 },
  recentCoachArrow: { color: '#38bdf8', fontSize: 22 },

  // SCANNING
  scanningContainer: { alignItems: 'center', paddingTop: 20 },
  scanArea: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center', marginBottom: 28 },
  scanPulse: { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: '#0284c7' },
  scanFrame: { width: 180, height: 180, borderRadius: 16, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  scanCornerTL: { position: 'absolute', top: 10, left: 10, width: 24, height: 24, borderTopWidth: 3, borderLeftWidth: 3, borderColor: '#38bdf8', borderRadius: 4 },
  scanCornerTR: { position: 'absolute', top: 10, right: 10, width: 24, height: 24, borderTopWidth: 3, borderRightWidth: 3, borderColor: '#38bdf8', borderRadius: 4 },
  scanCornerBL: { position: 'absolute', bottom: 10, left: 10, width: 24, height: 24, borderBottomWidth: 3, borderLeftWidth: 3, borderColor: '#38bdf8', borderRadius: 4 },
  scanCornerBR: { position: 'absolute', bottom: 10, right: 10, width: 24, height: 24, borderBottomWidth: 3, borderRightWidth: 3, borderColor: '#38bdf8', borderRadius: 4 },
  scanLine: { position: 'absolute', top: 10, left: 16, right: 16, height: 2, backgroundColor: '#38bdf8', shadowColor: '#38bdf8', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 6 },
  scanAreaIcon: { fontSize: 48 },
  scanningText: { color: '#f1f5f9', fontSize: 18, fontWeight: '700', marginBottom: 8 },
  scanningHint: { color: '#475569', fontSize: 13, marginBottom: 32 },
  cancelBtn: { backgroundColor: '#1e293b', borderRadius: 12, paddingHorizontal: 32, paddingVertical: 12 },
  cancelBtnText: { color: '#64748b', fontSize: 15 },

  // FOUND
  foundContainer: { gap: 14 },
  foundBadge: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#0f2b1f', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#4ade80' },
  foundIcon: { fontSize: 24 },
  foundLabel: { color: '#4ade80', fontSize: 16, fontWeight: '700' },
  coachCard: { backgroundColor: '#1e293b', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#334155' },
  coachCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  coachNumber: { color: '#38bdf8', fontSize: 20, fontWeight: 'bold' },
  coachTypeBadge: { backgroundColor: '#0c2340', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  coachTypeBadgeText: { color: '#38bdf8', fontSize: 11, fontWeight: '600' },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  infoItem: { width: '47%' },
  infoLabel: { color: '#475569', fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 4 },
  infoValue: { color: '#94a3b8', fontSize: 13, fontWeight: '500' },
  sectionLabel: { color: '#475569', fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  historyCard: { backgroundColor: '#1e293b', borderRadius: 14, padding: 4, borderWidth: 1, borderColor: '#334155' },
  noHistory: { padding: 24, alignItems: 'center' },
  noHistoryIcon: { fontSize: 32, marginBottom: 8 },
  noHistoryText: { color: '#475569', fontSize: 13 },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14 },
  historyRowBorder: { borderBottomWidth: 1, borderBottomColor: '#0f172a' },
  historyAxle: { color: '#94a3b8', fontSize: 13, fontWeight: '600' },
  historyDate: { color: '#475569', fontSize: 11, marginTop: 2 },
  historyMm: { fontSize: 16, fontWeight: 'bold' },
  historyStatus: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  inspectBtn: { backgroundColor: '#059669', borderRadius: 14, padding: 18, alignItems: 'center' },
  inspectBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  rescanBtn: { backgroundColor: '#1e293b', borderRadius: 14, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  rescanBtnText: { color: '#38bdf8', fontSize: 15 },
});