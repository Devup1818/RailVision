import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';

export default function HomeScreen() {
  const [counts, setCounts] = useState({
    total: 0,
    pass: 0,
    fail: 0,
    warning: 0,
  });

  useEffect(() => {
    fetchTodayCounts();
  }, []);

  const fetchTodayCounts = async () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data } = await supabase
      .from('inspections')
      .select('status')
      .gte('inspected_at', today.toISOString());

    if (data) {
      setCounts({
        total: data.length,
        pass: data.filter((r: any) => r.status === 'PASS').length,
        fail: data.filter((r: any) => r.status === 'FAIL').length,
        warning: data.filter((r: any) => r.status === 'WARNING').length,
      });
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.logo}>🚂 RailVision</Text>
          <Text style={styles.subtitle}>Railway Inspection System</Text>
          <Text style={styles.version}>Northern Railway · GZB Shed</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Today's Inspections</Text>
          <Text style={styles.cardValue}>{counts.total}</Text>
          <Text style={styles.cardLabel}>Brake blocks checked</Text>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{counts.pass}</Text>
            <Text style={styles.statLabel}>Pass ✅</Text>
          </View>

          <View style={styles.statBox}>
            <Text style={styles.statValueRed}>{counts.fail}</Text>
            <Text style={styles.statLabel}>Fail ❌</Text>
          </View>

          <View style={styles.statBox}>
            <Text style={styles.statValueYellow}>{counts.warning}</Text>
            <Text style={styles.statLabel}>Warning ⚠️</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.primaryBtn}
          activeOpacity={0.8}
          onPress={() => router.push('/rfid-scan')}
        >
          <Text style={styles.primaryBtnText}>📡  Scan Coach RFID</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryBtn}
          activeOpacity={0.8}
          onPress={() => router.push('/inspection')}
        >
          <Text style={styles.secondaryBtnText}>🔍  Start Inspection</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.historyBtn}
          activeOpacity={0.8}
          onPress={() => router.push('/history')}
        >
          <Text style={styles.historyBtnText}>📋  View Inspection History</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.reportBtn}
          activeOpacity={0.8}
          onPress={() => router.push('/report')}
        >
          <Text style={styles.reportBtnText}>📄  Open Report</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.diagramBtn}
          activeOpacity={0.8}
          onPress={() => router.push('/coach-diagram')}
        >
          <Text style={styles.diagramBtnText}>🚆  Open Coach Diagram</Text>
        </TouchableOpacity>

        <Text style={styles.footer}>Logged in as: SSE/Devesh · NR</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },

  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },

  header: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 30,
  },
  logo: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#38bdf8',
  },
  subtitle: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 4,
  },
  version: {
    fontSize: 11,
    color: '#475569',
    marginTop: 4,
  },

  card: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
  },
  cardTitle: {
    color: '#94a3b8',
    fontSize: 14,
    marginBottom: 8,
  },
  cardValue: {
    color: '#38bdf8',
    fontSize: 64,
    fontWeight: 'bold',
  },
  cardLabel: {
    color: '#64748b',
    fontSize: 13,
    marginTop: 4,
  },

  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 24,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#4ade80',
  },
  statValueRed: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#f87171',
  },
  statValueYellow: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fbbf24',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 4,
  },

  primaryBtn: {
    backgroundColor: '#0284c7',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryBtnText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },

  secondaryBtn: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  secondaryBtnText: {
    color: '#94a3b8',
    fontSize: 17,
  },

  historyBtn: {
    backgroundColor: '#1e3a5f',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#0284c7',
  },
  historyBtnText: {
    color: '#38bdf8',
    fontSize: 17,
    fontWeight: '600',
  },

  reportBtn: {
    backgroundColor: '#14532d',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#22c55e',
  },
  reportBtnText: {
    color: '#86efac',
    fontSize: 17,
    fontWeight: '600',
  },

  diagramBtn: {
    backgroundColor: '#312e81',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#818cf8',
  },
  diagramBtnText: {
    color: '#c7d2fe',
    fontSize: 17,
    fontWeight: '600',
  },

  footer: {
    textAlign: 'center',
    color: '#334155',
    fontSize: 12,
  },
});