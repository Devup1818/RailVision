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

type CellState = {
  status: 'PASS' | 'WARNING' | 'FAIL' | 'PENDING';
  measurement: string;
  inspectedAt: string;
  coach: string;
};

const AXLES = [1, 2, 3, 4];
const SIDES = ['L', 'R'] as const;

export default function CoachDiagramScreen() {
  const [records, setRecords] = useState<Inspection[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCoach, setSelectedCoach] = useState<string>('ALL');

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

  const onRefresh = () => {
    setRefreshing(true);
    fetchRecords();
  };

  const coachOptions = useMemo(() => {
    const unique = Array.from(new Set(records.map((r) => r.coach_number).filter(Boolean)));
    return ['ALL', ...unique];
  }, [records]);

  const filteredRecords = useMemo(() => {
    if (selectedCoach === 'ALL') return records;
    return records.filter((r) => r.coach_number === selectedCoach);
  }, [records, selectedCoach]);

  const latestMap = useMemo(() => {
    const map: Record<string, CellState> = {};

    AXLES.forEach((axle) => {
      SIDES.forEach((side) => {
        map[`${axle}-${side}`] = {
          status: 'PENDING',
          measurement: '—',
          inspectedAt: '—',
          coach: selectedCoach === 'ALL' ? 'Mixed' : selectedCoach,
        };
      });
    });

    filteredRecords.forEach((item) => {
      const key = `${item.axle_number}-${item.side}`;
      if (map[key].status === 'PENDING') {
        map[key] = {
          status:
            item.status === 'PASS'
              ? 'PASS'
              : item.status === 'WARNING'
              ? 'WARNING'
              : 'FAIL',
          measurement: `${item.measurement_mm} mm`,
          inspectedAt: formatShortDate(item.inspected_at),
          coach: item.coach_number,
        };
      }
    });

    return map;
  }, [filteredRecords, selectedCoach]);

  const totals = useMemo(() => {
    const values = Object.values(latestMap);
    return {
      pass: values.filter((v) => v.status === 'PASS').length,
      warning: values.filter((v) => v.status === 'WARNING').length,
      fail: values.filter((v) => v.status === 'FAIL').length,
      pending: values.filter((v) => v.status === 'PENDING').length,
    };
  }, [latestMap]);

  const latestInspectionTime = useMemo(() => {
    return filteredRecords[0]?.inspected_at || null;
  }, [filteredRecords]);

  function formatShortDate(iso?: string | null) {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
    });
  }

  function formatFullDate(iso?: string | null) {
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
  }

  const statusColors = (status: CellState['status']) => {
    if (status === 'PASS') {
      return {
        border: '#4ade80',
        bg: '#052e1a',
        text: '#4ade80',
      };
    }
    if (status === 'WARNING') {
      return {
        border: '#fbbf24',
        bg: '#3a2a05',
        text: '#fbbf24',
      };
    }
    if (status === 'FAIL') {
      return {
        border: '#f87171',
        bg: '#3a0d12',
        text: '#f87171',
      };
    }
    return {
      border: '#334155',
      bg: '#1e293b',
      text: '#94a3b8',
    };
  };

  return (
    <SafeAreaView style={styles.container}>
      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backBtnText}>← Back</Text>
      </TouchableOpacity>

      <View style={styles.header}>
        <Text style={styles.title}>🚆 Coach Diagram</Text>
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
          <Text style={styles.loadingText}>Loading coach status...</Text>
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
          <Text style={styles.sectionLabel}>SELECT COACH</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipScroll}
            style={{ marginBottom: 16 }}
          >
            {coachOptions.map((coach) => (
              <TouchableOpacity
                key={coach}
                style={[
                  styles.chip,
                  selectedCoach === coach && styles.chipActive,
                ]}
                onPress={() => setSelectedCoach(coach)}
              >
                <Text
                  style={[
                    styles.chipText,
                    selectedCoach === coach && styles.chipTextActive,
                  ]}
                >
                  {coach}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Text style={[styles.summaryNum, { color: '#4ade80' }]}>{totals.pass}</Text>
              <Text style={styles.summaryLabel}>Pass</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={[styles.summaryNum, { color: '#fbbf24' }]}>{totals.warning}</Text>
              <Text style={styles.summaryLabel}>Warning</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={[styles.summaryNum, { color: '#f87171' }]}>{totals.fail}</Text>
              <Text style={styles.summaryLabel}>Fail</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={[styles.summaryNum, { color: '#94a3b8' }]}>{totals.pending}</Text>
              <Text style={styles.summaryLabel}>Pending</Text>
            </View>
          </View>

          <View style={styles.infoCard}>
            <Text style={styles.sectionLabel}>LATEST UPDATE</Text>
            <Text style={styles.infoValue}>{formatFullDate(latestInspectionTime)}</Text>
            <Text style={styles.infoSub}>
              {selectedCoach === 'ALL'
                ? 'Showing latest available entry for each axle-side across all coaches'
                : `Showing latest inspection status for ${selectedCoach}`}
            </Text>
          </View>

          <View style={styles.diagramCard}>
            <Text style={styles.diagramTitle}>
              {selectedCoach === 'ALL' ? 'Combined Coach View' : selectedCoach}
            </Text>
            <Text style={styles.diagramSub}>Brake block condition by axle and side</Text>

            <View style={styles.coachShell}>
              <View style={styles.coachRoof} />

              {AXLES.map((axle) => {
                const left = latestMap[`${axle}-L`];
                const right = latestMap[`${axle}-R`];
                const leftTheme = statusColors(left.status);
                const rightTheme = statusColors(right.status);

                return (
                  <View key={axle} style={styles.axleRow}>
                    <View
                      style={[
                        styles.sideCard,
                        {
                          borderColor: leftTheme.border,
                          backgroundColor: leftTheme.bg,
                        },
                      ]}
                    >
                      <Text style={[styles.sideLabel, { color: leftTheme.text }]}>LEFT</Text>
                      <Text style={styles.sideMeasurement}>{left.measurement}</Text>
                      <Text style={styles.sideStatus}>{left.status}</Text>
                      <Text style={styles.sideDate}>{left.inspectedAt}</Text>
                    </View>

                    <View style={styles.axleCenter}>
                      <Text style={styles.axleTitle}>AXLE {axle}</Text>
                      <View style={styles.wheelLine} />
                      <View style={styles.wheelPair}>
                        <View style={styles.wheel} />
                        <View style={styles.wheel} />
                      </View>
                    </View>

                    <View
                      style={[
                        styles.sideCard,
                        {
                          borderColor: rightTheme.border,
                          backgroundColor: rightTheme.bg,
                        },
                      ]}
                    >
                      <Text style={[styles.sideLabel, { color: rightTheme.text }]}>RIGHT</Text>
                      <Text style={styles.sideMeasurement}>{right.measurement}</Text>
                      <Text style={styles.sideStatus}>{right.status}</Text>
                      <Text style={styles.sideDate}>{right.inspectedAt}</Text>
                    </View>
                  </View>
                );
              })}

              <View style={styles.coachFloor} />
            </View>
          </View>

          <View style={styles.legendCard}>
            <Text style={styles.sectionLabel}>LEGEND</Text>

            <View style={styles.legendRow}>
              <View style={[styles.legendDot, { backgroundColor: '#4ade80' }]} />
              <Text style={styles.legendText}>PASS — above 30 mm</Text>
            </View>

            <View style={styles.legendRow}>
              <View style={[styles.legendDot, { backgroundColor: '#fbbf24' }]} />
              <Text style={styles.legendText}>WARNING — 25 to 30 mm</Text>
            </View>

            <View style={styles.legendRow}>
              <View style={[styles.legendDot, { backgroundColor: '#f87171' }]} />
              <Text style={styles.legendText}>FAIL / CONDEMN — 25 mm or below</Text>
            </View>

            <View style={styles.legendRow}>
              <View style={[styles.legendDot, { backgroundColor: '#64748b' }]} />
              <Text style={styles.legendText}>PENDING — no inspection available</Text>
            </View>
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    padding: 20,
  },

  backBtn: {
    marginBottom: 12,
  },
  backBtnText: {
    color: '#38bdf8',
    fontSize: 16,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#f1f5f9',
  },
  refreshBtn: {
    backgroundColor: '#1e293b',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  refreshBtnText: {
    color: '#38bdf8',
    fontSize: 13,
  },

  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 80,
  },
  loadingText: {
    color: '#64748b',
    marginTop: 12,
  },

  sectionLabel: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginBottom: 10,
  },

  chipScroll: {
    paddingRight: 10,
  },
  chip: {
    backgroundColor: '#1e293b',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#334155',
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: '#0c2340',
    borderColor: '#0284c7',
  },
  chipText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
  },
  chipTextActive: {
    color: '#38bdf8',
  },

  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  summaryNum: {
    fontSize: 22,
    fontWeight: 'bold',
  },
  summaryLabel: {
    color: '#64748b',
    fontSize: 11,
    marginTop: 4,
    fontWeight: '600',
  },

  infoCard: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 16,
  },
  infoValue: {
    color: '#f1f5f9',
    fontSize: 15,
    fontWeight: '600',
  },
  infoSub: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 6,
    lineHeight: 18,
  },

  diagramCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 16,
  },
  diagramTitle: {
    color: '#f1f5f9',
    fontSize: 18,
    fontWeight: '700',
  },
  diagramSub: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 4,
    marginBottom: 18,
  },

  coachShell: {
    backgroundColor: '#0f172a',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  coachRoof: {
    height: 10,
    borderRadius: 10,
    backgroundColor: '#334155',
    marginBottom: 14,
  },
  coachFloor: {
    height: 10,
    borderRadius: 10,
    backgroundColor: '#334155',
    marginTop: 14,
  },

  axleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },

  sideCard: {
    width: '36%',
    minHeight: 104,
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 12,
    justifyContent: 'center',
  },
  sideLabel: {
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 6,
    letterSpacing: 0.6,
  },
  sideMeasurement: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
  },
  sideStatus: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  sideDate: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 6,
  },

  axleCenter: {
    width: '22%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  axleTitle: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 8,
  },
  wheelLine: {
    width: 6,
    height: 14,
    backgroundColor: '#475569',
    borderRadius: 4,
    marginBottom: 8,
  },
  wheelPair: {
    flexDirection: 'row',
    gap: 8,
  },
  wheel: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 3,
    borderColor: '#64748b',
  },

  legendCard: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 10,
  },
  legendText: {
    color: '#94a3b8',
    fontSize: 13,
  },
});