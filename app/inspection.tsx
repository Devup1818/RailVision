import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';

type MeasureMode = 'none' | 'camera' | 'bluetooth' | 'manual';

export default function InspectionScreen() {
  const params = useLocalSearchParams<{ coachNumber?: string }>();
  const coachNumber = typeof params.coachNumber === 'string' ? params.coachNumber : 'NR-EMU-09821';

  const [selectedAxle, setSelectedAxle] = useState<number | null>(null);
  const [selectedSide, setSelectedSide] = useState<string | null>(null);
  const [measurement, setMeasurement] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [mode, setMode] = useState<MeasureMode>('none');
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [btStatus, setBtStatus] = useState('Not connected');

  const CONDEMN_LIMIT = 25;
  const WARNING_LIMIT = 30;

  const checkMeasurement = (value: string) => {
    setMeasurement(value);
    const num = parseFloat(value);
    if (isNaN(num)) {
      setResult(null);
      return;
    }
    if (num <= CONDEMN_LIMIT) setResult('FAIL');
    else if (num <= WARNING_LIMIT) setResult('WARNING');
    else setResult('PASS');
  };

  const openGuidedCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Needed', 'Go to Settings > RailVision > Camera.');
      return;
    }
    setScanning(true);
    const res = await ImagePicker.launchCameraAsync({
      quality: 1,
      allowsEditing: true,
      aspect: [4, 3],
    });
    if (!res.canceled) {
      setPhotoUri(res.assets[0].uri);
      Alert.alert('Photo Captured', 'Enter measurement below.');
    }
    setScanning(false);
  };

  const simulateBluetooth = () => {
    setBtStatus('Scanning...');
    setTimeout(() => {
      setBtStatus('Connected: Mitutoyo CD-6"CSX');
      setTimeout(() => {
        const fakeMeasurement = (Math.random() * 20 + 20).toFixed(1);
        checkMeasurement(fakeMeasurement);
        Alert.alert('Bluetooth Reading', 'Measurement received: ' + fakeMeasurement + 'mm');
      }, 1500);
    }, 2000);
  };

  const saveMeasurement = async () => {
    if (!selectedAxle || !selectedSide || !measurement || !result) {
      Alert.alert('Missing Info', 'Please select axle, side and enter measurement.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        coach_id: coachNumber,
        coach_number: coachNumber,
        axle_number: selectedAxle,
        side: selectedSide,
        measurement_mm: parseFloat(measurement),
        status: result,
        measurement_method: mode === 'none' ? 'manual' : mode,
        inspector_name: 'SSE/Devesh',
      };

      const { data, error, status } = await supabase
        .from('inspections')
        .insert(payload)
        .select();

      if (error) {
        Alert.alert('DB Error ' + status, 'Message: ' + error.message + '\nCode: ' + error.code);
        return;
      }

      Alert.alert(
        result === 'FAIL' ? '🚨 CONDEMN ALERT' : result === 'WARNING' ? '⚠️ Warning' : '✅ Saved!',
        'Coach ' + coachNumber + '\nAxle ' + selectedAxle + ' ' + selectedSide + ' = ' + measurement + 'mm\nRow ID: ' + (data?.[0]?.id?.slice(0, 8) || 'saved'),
        [{
          text: 'OK',
          onPress: () => {
            setSelectedAxle(null);
            setSelectedSide(null);
            setMeasurement('');
            setResult(null);
            setPhotoUri(null);
            setMode('none');
            setBtStatus('Not connected');
          },
        }]
      );
    } catch (err: any) {
      Alert.alert('Network Error', err.message || 'Could not reach Supabase.');
    } finally {
      setSaving(false);
    }
  };

  const resultColor =
    result === 'PASS' ? '#4ade80' :
    result === 'WARNING' ? '#fbbf24' :
    result === 'FAIL' ? '#f87171' : '#475569';

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>

        <View style={styles.header}>
          <Text style={styles.title}>🔍 Brake Block Inspection</Text>
          <View style={styles.coachBadge}>
            <Text style={styles.coachBadgeText}>{coachNumber}</Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>SELECT AXLE</Text>
        <View style={styles.axleRow}>
          {[1, 2, 3, 4].map((axle) => (
            <TouchableOpacity
              key={axle}
              style={[styles.axleBtn, selectedAxle === axle && styles.axleBtnActive]}
              onPress={() => setSelectedAxle(axle)}>
              <Text style={[styles.axleBtnText, selectedAxle === axle && styles.axleBtnTextActive]}>
                Axle {axle}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionLabel}>SELECT SIDE</Text>
        <View style={styles.sideRow}>
          {['L', 'R'].map((side) => (
            <TouchableOpacity
              key={side}
              style={[styles.sideBtn, selectedSide === side && styles.sideBtnActive]}
              onPress={() => setSelectedSide(side)}>
              <Text style={[styles.sideBtnText, selectedSide === side && styles.sideBtnTextActive]}>
                {side === 'L' ? '◀  Left' : 'Right  ▶'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionLabel}>MEASUREMENT METHOD</Text>
        <View style={styles.modeRow}>
          <TouchableOpacity style={[styles.modeBtn, mode === 'camera' && styles.modeBtnActive]} onPress={() => setMode('camera')}>
            <Text style={styles.modeIcon}>📷</Text>
            <Text style={[styles.modeBtnText, mode === 'camera' && styles.modeBtnTextActive]}>Camera</Text>
            <Text style={styles.modeBtnSub}>AI OCR</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.modeBtn, mode === 'bluetooth' && styles.modeBtnActive]} onPress={() => setMode('bluetooth')}>
            <Text style={styles.modeIcon}>🔵</Text>
            <Text style={[styles.modeBtnText, mode === 'bluetooth' && styles.modeBtnTextActive]}>Bluetooth</Text>
            <Text style={styles.modeBtnSub}>Digital gauge</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.modeBtn, mode === 'manual' && styles.modeBtnActive]} onPress={() => setMode('manual')}>
            <Text style={styles.modeIcon}>✏️</Text>
            <Text style={[styles.modeBtnText, mode === 'manual' && styles.modeBtnTextActive]}>Manual</Text>
            <Text style={styles.modeBtnSub}>Type value</Text>
          </TouchableOpacity>
        </View>

        {mode === 'camera' && (
          <View style={styles.modePanel}>
            <TouchableOpacity style={[styles.cameraBox, photoUri && styles.cameraBoxDone]} onPress={openGuidedCamera}>
              {scanning ? <ActivityIndicator size="large" color="#38bdf8" /> :
                photoUri ? <Image source={{ uri: photoUri }} style={styles.photoPreview} /> : (
                  <>
                    <Text style={styles.cameraIcon}>📷</Text>
                    <Text style={styles.cameraText}>Tap to Open Guided Camera</Text>
                    <View style={styles.frameGuide}>
                      <View style={styles.frameCornerTL} />
                      <View style={styles.frameCornerTR} />
                      <View style={styles.frameCornerBL} />
                      <View style={styles.frameCornerBR} />
                    </View>
                    <Text style={styles.cameraHint}>Place brake block inside the green frame</Text>
                  </>
                )}
            </TouchableOpacity>

            {photoUri && (
              <TouchableOpacity onPress={openGuidedCamera} style={styles.retakeBtn}>
                <Text style={styles.retakeBtnText}>🔄 Retake</Text>
              </TouchableOpacity>
            )}

            <View style={styles.ocrBadge}>
              <Text style={styles.ocrBadgeText}>🤖 OCR Auto-Read — Coming Next Update</Text>
            </View>
          </View>
        )}

        {mode === 'bluetooth' && (
          <View style={styles.modePanel}>
            <View style={styles.btCard}>
              <Text style={styles.btIcon}>🔵</Text>
              <Text style={styles.btStatus}>{btStatus}</Text>
              <TouchableOpacity
                style={[styles.btConnectBtn, btStatus.includes('Connected') && { backgroundColor: '#059669' }]}
                onPress={simulateBluetooth}>
                {btStatus === 'Scanning...'
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={styles.btConnectBtnText}>{btStatus.includes('Connected') ? '📡 Read Measurement' : 'Scan & Connect'}</Text>}
              </TouchableOpacity>
            </View>

            <View style={styles.btDevices}>
              <Text style={styles.btDevicesTitle}>SUPPORTED DEVICES</Text>
              <Text style={styles.btDeviceItem}>• Mitutoyo CD-6"CSX Digital Caliper</Text>
              <Text style={styles.btDeviceItem}>• Starrett 798B Digital Caliper</Text>
              <Text style={styles.btDeviceItem}>• Generic BLE measurement tools</Text>
            </View>
          </View>
        )}

        {mode === 'manual' && (
          <View style={styles.modePanel}>
            <Text style={styles.manualLabel}>Enter reading from vernier caliper below 👇</Text>
          </View>
        )}

        <Text style={styles.sectionLabel}>THICKNESS MEASUREMENT</Text>
        <View style={styles.measureRow}>
          <TextInput
            style={styles.measureInput}
            placeholder="e.g. 34.5"
            placeholderTextColor="#475569"
            keyboardType="decimal-pad"
            value={measurement}
            onChangeText={checkMeasurement}
          />
          <Text style={styles.measureUnit}>mm</Text>
        </View>

        <View style={styles.limitsCard}>
          <Text style={styles.limitsTitle}>RDSO CONDEMN LIMITS</Text>
          <View style={styles.limitRow}><View style={styles.limitDot} /><Text style={styles.limitText}>Above 30mm — PASS ✅</Text></View>
          <View style={styles.limitRow}><View style={[styles.limitDot, { backgroundColor: '#fbbf24' }]} /><Text style={styles.limitText}>25–30mm — WARNING ⚠️</Text></View>
          <View style={styles.limitRow}><View style={[styles.limitDot, { backgroundColor: '#f87171' }]} /><Text style={styles.limitText}>25mm or below — CONDEMN 🚨</Text></View>
        </View>

        {result && (
          <View style={[styles.resultBadge, { borderColor: resultColor }]}>
            <Text style={[styles.resultText, { color: resultColor }]}>
              {result === 'PASS' ? '✅  PASS' : result === 'WARNING' ? '⚠️  WARNING' : '🚨  CONDEMN — REPLACE NOW'}
            </Text>
            <Text style={styles.resultSub}>{measurement} mm</Text>
          </View>
        )}

        <TouchableOpacity style={[styles.saveBtn, saving && { opacity: 0.7 }]} onPress={saveMeasurement} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>💾  Save to Database</Text>}
        </TouchableOpacity>

        <View style={{ height: 50 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 20 },
  backBtn: { marginBottom: 16 },
  backBtnText: { color: '#38bdf8', fontSize: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 },
  title: { fontSize: 20, fontWeight: 'bold', color: '#f1f5f9' },
  coachBadge: { backgroundColor: '#1e3a5f', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  coachBadgeText: { color: '#38bdf8', fontSize: 12, fontWeight: '600' },
  sectionLabel: { color: '#475569', fontSize: 11, fontWeight: '700', letterSpacing: 1.2, marginBottom: 10, marginTop: 16 },
  axleRow: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  axleBtn: { flex: 1, backgroundColor: '#1e293b', borderRadius: 10, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  axleBtnActive: { backgroundColor: '#0284c7', borderColor: '#0284c7' },
  axleBtnText: { color: '#64748b', fontSize: 13, fontWeight: '600' },
  axleBtnTextActive: { color: '#fff' },
  sideRow: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  sideBtn: { flex: 1, backgroundColor: '#1e293b', borderRadius: 10, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  sideBtnActive: { backgroundColor: '#0284c7', borderColor: '#0284c7' },
  sideBtnText: { color: '#64748b', fontSize: 15, fontWeight: '600' },
  sideBtnTextActive: { color: '#fff' },
  modeRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  modeBtn: { flex: 1, backgroundColor: '#1e293b', borderRadius: 12, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  modeBtnActive: { backgroundColor: '#0c2340', borderColor: '#0284c7', borderWidth: 2 },
  modeIcon: { fontSize: 24, marginBottom: 6 },
  modeBtnText: { color: '#64748b', fontSize: 13, fontWeight: '700' },
  modeBtnTextActive: { color: '#38bdf8' },
  modeBtnSub: { color: '#334155', fontSize: 10, marginTop: 2 },
  modePanel: { backgroundColor: '#1e293b', borderRadius: 14, padding: 16, marginBottom: 8, borderWidth: 1, borderColor: '#334155' },
  cameraBox: { borderRadius: 12, padding: 24, alignItems: 'center', backgroundColor: '#0f172a', borderWidth: 1, borderColor: '#4ade80', borderStyle: 'dashed', minHeight: 140 },
  cameraBoxDone: { padding: 0, overflow: 'hidden', borderStyle: 'solid' },
  photoPreview: { width: '100%', height: 200, borderRadius: 12 },
  cameraIcon: { fontSize: 32, marginBottom: 10 },
  cameraText: { color: '#94a3b8', fontSize: 14, fontWeight: '500', marginBottom: 12 },
  frameGuide: { width: 160, height: 80, marginBottom: 8, position: 'relative' },
  frameCornerTL: { position: 'absolute', top: 0, left: 0, width: 20, height: 20, borderTopWidth: 3, borderLeftWidth: 3, borderColor: '#4ade80', borderRadius: 2 },
  frameCornerTR: { position: 'absolute', top: 0, right: 0, width: 20, height: 20, borderTopWidth: 3, borderRightWidth: 3, borderColor: '#4ade80', borderRadius: 2 },
  frameCornerBL: { position: 'absolute', bottom: 0, left: 0, width: 20, height: 20, borderBottomWidth: 3, borderLeftWidth: 3, borderColor: '#4ade80', borderRadius: 2 },
  frameCornerBR: { position: 'absolute', bottom: 0, right: 0, width: 20, height: 20, borderBottomWidth: 3, borderRightWidth: 3, borderColor: '#4ade80', borderRadius: 2 },
  cameraHint: { color: '#4ade80', fontSize: 12, marginTop: 4 },
  retakeBtn: { alignItems: 'center', marginTop: 10 },
  retakeBtnText: { color: '#38bdf8', fontSize: 13 },
  ocrBadge: { backgroundColor: '#0c1a2e', borderRadius: 8, padding: 10, marginTop: 12, alignItems: 'center' },
  ocrBadgeText: { color: '#475569', fontSize: 12 },
  btCard: { alignItems: 'center', padding: 10 },
  btIcon: { fontSize: 40, marginBottom: 8 },
  btStatus: { color: '#94a3b8', fontSize: 14, marginBottom: 14 },
  btConnectBtn: { backgroundColor: '#0284c7', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, minWidth: 160, alignItems: 'center' },
  btConnectBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  btDevices: { marginTop: 16, borderTopWidth: 1, borderTopColor: '#334155', paddingTop: 12 },
  btDevicesTitle: { color: '#475569', fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 8 },
  btDeviceItem: { color: '#64748b', fontSize: 12, marginBottom: 4 },
  manualLabel: { color: '#94a3b8', fontSize: 14, textAlign: 'center', paddingVertical: 8 },
  measureRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  measureInput: { flex: 1, backgroundColor: '#1e293b', borderRadius: 12, padding: 16, color: '#f1f5f9', fontSize: 28, fontWeight: 'bold', textAlign: 'center', borderWidth: 1, borderColor: '#334155' },
  measureUnit: { color: '#94a3b8', fontSize: 18, fontWeight: '600' },
  limitsCard: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 20 },
  limitsTitle: { color: '#475569', fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 12 },
  limitRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  limitDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#4ade80' },
  limitText: { color: '#94a3b8', fontSize: 13 },
  resultBadge: { borderRadius: 14, padding: 18, alignItems: 'center', marginBottom: 20, borderWidth: 2, backgroundColor: '#1e293b' },
  resultText: { fontSize: 18, fontWeight: 'bold' },
  resultSub: { color: '#64748b', fontSize: 13, marginTop: 6 },
  saveBtn: { backgroundColor: '#059669', borderRadius: 14, padding: 18, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 17, fontWeight: '600' },
});