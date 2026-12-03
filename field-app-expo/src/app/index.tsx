import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as Network from 'expo-network';
import { Image } from 'expo-image';
import { useSQLiteContext } from 'expo-sqlite';
import SyncStorage from 'expo-sqlite/kv-store';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { apiUrl, checkEmailMfa } from '@/auth/cognito';
import { useStaffAuth } from '@/auth/useStaffAuth';
import { colors, radius, size, spacing, type } from '@/theme';

type EntryType = 'Visit' | 'People served' | 'Business metrics' | 'Story';
type ReviewStatus = 'pending' | 'approved' | 'rejected';
type SyncStatus = 'pending' | 'syncing' | 'synced' | 'local-only';
const previewManualSync = process.env.EXPO_PUBLIC_M20_MANUAL_SYNC === 'true';
const inboxTestProject = 'TEST - Android inbox PR 97';
const previewQueueKey = 'srca.preview.approved-report';
type PhotosStatus = 'pending' | 'uploaded' | 'none' | 'local-only';
type Pillar = 'Education' | 'Basic human needs' | 'Job creation' | 'Community development' | 'Other' | '';
type Photo = { uri: string; fileName: string | null };
type ReportRow = {
  id: string;
  project: string;
  community: string;
  visitDate: string;
  pillar: string;
  entryType: string;
  createdAt: number;
  reviewStatus: ReviewStatus;
  syncStatus: SyncStatus;
  photosStatus: PhotosStatus;
};
type StoredReportRow = Omit<ReportRow, 'reviewStatus'> & { payload: string };

const readReviewStatus = (payload: string): ReviewStatus => {
  try {
    const status: unknown = JSON.parse(payload).reviewStatus;
    return status === 'approved' || status === 'rejected' ? status : 'pending';
  } catch {
    return 'pending';
  }
};
const withReviewStatus = ({ payload, ...report }: StoredReportRow): ReportRow => ({ ...report, reviewStatus: readReviewStatus(payload) });
const reviewStatusLabel: Record<ReviewStatus, string> = { pending: 'Pending review', approved: 'Approved', rejected: 'Rejected' };

const pillars: Pillar[] = ['Education', 'Basic human needs', 'Job creation', 'Community development', 'Other'];
const entryTypes: EntryType[] = ['Visit', 'People served', 'Business metrics', 'Story'];
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline = false,
  keyboardType = 'default',
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'numbers-and-punctuation';
  required?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label} selectable>{label}{required ? ' *' : ''}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        selectionColor={colors.brand}
        accessibilityLabel={label}
        keyboardType={keyboardType}
        autoCapitalize="sentences"
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[styles.textInput, multiline && styles.multilineInput]}
      />
    </View>
  );
}

function SectionTitle({ number, title, detail }: { number: string; title: string; detail: string }) {
  return (
    <View style={styles.sectionTitle}>
      <View style={styles.step}><Text style={styles.stepText}>{number}</Text></View>
      <View style={styles.sectionCopy}>
        <Text style={styles.sectionHeading} selectable>{title}</Text>
        <Text style={styles.sectionDetail} selectable>{detail}</Text>
      </View>
    </View>
  );
}

function Choice({
  label,
  value,
  choices,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  choices: string[];
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label} selectable>{label} *</Text>
      <Pressable style={({ pressed }) => [styles.choiceFrame, pressed && styles.pressedSurface]} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${label}: ${value || placeholder || ''}`} accessibilityState={{ expanded: open }}>
        <Text style={[styles.choiceText, !value && styles.choicePlaceholder]} numberOfLines={1}>{value || placeholder}</Text>
        <Text style={styles.choiceCaret}>⌄</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.modalRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityLabel="Close options" />
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{label}</Text>
              <Pressable onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel="Close options"><Text style={styles.closeText}>Close</Text></Pressable>
            </View>
            <FlatList
              data={choices}
              keyExtractor={(choice) => choice}
              renderItem={({ item }) => (
                <Pressable style={({ pressed }) => [styles.optionRow, pressed && styles.pressedSurface]} onPress={() => { onChange(item); setOpen(false); }} accessibilityRole="button" accessibilityState={{ selected: value === item }}>
                  <Text style={styles.optionText}>{item}</Text>
                  {value === item ? <Text style={styles.optionSelected}>✓</Text> : null}
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

export default function FieldReportScreen() {
  const db = useSQLiteContext();
  const { isSignedIn, isLoading: isAuthLoading, error: authError, signIn, signOut, getAccessToken, isConfigured, emailMfaCheck } = useStaffAuth();
  const [project, setProject] = useState('');
  const [community, setCommunity] = useState('');
  const [visitDate, setVisitDate] = useState(today());
  const [peopleServed, setPeopleServed] = useState('');
  const [employees, setEmployees] = useState('');
  const [workHours, setWorkHours] = useState('');
  const [revenue, setRevenue] = useState('');
  const [notes, setNotes] = useState('');
  const [peopleNames, setPeopleNames] = useState('');
  const [pillar, setPillar] = useState<Pillar>('');
  const [entryType, setEntryType] = useState<EntryType>('Visit');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [consent, setConsent] = useState(false);
  const [coordinates, setCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [storageError, setStorageError] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<{ reportId: string; text: string } | null>(null);
  const [previewQueuedReportId, setPreviewQueuedReportId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null);
  const syncInProgress = useRef(false);
  const requiresConsent = photos.length > 0 || entryType === 'Story';
  const pendingCount = reports.filter((report) => report.syncStatus === 'pending' || report.syncStatus === 'syncing').length;

  const refreshReports = useCallback(async () => {
    const rows = await db.getAllAsync<StoredReportRow>(
      'SELECT id, project, community, visit_date AS visitDate, pillar, entry_type AS entryType, created_at AS createdAt, payload, sync_status AS syncStatus, photos_status AS photosStatus FROM field_reports ORDER BY created_at DESC'
    );
    setReports(rows.map(withReviewStatus));
  }, [db]);

  useEffect(() => {
    let active = true;
    db.getAllAsync<StoredReportRow>(
      'SELECT id, project, community, visit_date AS visitDate, pillar, entry_type AS entryType, created_at AS createdAt, payload, sync_status AS syncStatus, photos_status AS photosStatus FROM field_reports ORDER BY created_at DESC'
    ).then((rows) => {
      if (active) setReports(rows.map(withReviewStatus));
    }).catch((error: unknown) => {
      console.error('Could not load local field reports:', error);
      if (active) setStorageError(true);
    });
    return () => { active = false; };
  }, [db]);

  const syncPendingReports = useCallback(async (selectedReportId = '') => {
    if (!isSignedIn || !apiUrl || syncInProgress.current) return;
    let reportId = selectedReportId;
    const showResult = (text: string) => {
      if (reportId) setSyncResult({ reportId, text });
    };
    syncInProgress.current = true;
    let step = 'checking staff sign-in';
    let synced = 0;
    let message: { tone: 'error' | 'info'; text: string } | null = null;

    try {
      if (previewManualSync && !reportId) {
        reportId = await SyncStorage.getItemAsync(previewQueueKey) || '';
        if (!reportId) return;
      }
      setIsSyncing(true);
      if (reportId) setFeedback(null);
      const accessToken = await getAccessToken();
      if (!accessToken) {
        message = { tone: 'info', text: 'Your sign-in expired. Sign in again to sync saved reports.' };
        showResult('No current staff access token. Sign in again while online.');
        return;
      }
      step = 'reading the local report queue';
      const queued = await db.getAllAsync<StoredReportRow>(
        `SELECT id, project, community, visit_date AS visitDate, pillar, entry_type AS entryType,
                created_at AS createdAt, payload, sync_status AS syncStatus, photos_status AS photosStatus
         FROM field_reports
         WHERE (sync_status IN ('pending', 'syncing')
           OR (? <> '' AND sync_status = 'local-only')
           OR (sync_status = 'synced' AND id = ? AND project = ?))
           AND (? = '' OR id = ?)
         ORDER BY created_at ASC`,
        reportId, reportId, previewManualSync ? inboxTestProject : '', reportId, reportId
      );
      if (reportId && !queued.length) showResult('This report is no longer queued. Check its status on this card.');

      for (const report of queued) {
        step = 'reading the saved test report';
        const replaying = report.syncStatus === 'synced';
        if (!replaying) {
          await db.runAsync("UPDATE field_reports SET sync_status = 'syncing' WHERE id = ?", report.id);
        }
        const localPayload = JSON.parse(report.payload) as Record<string, unknown>;
        const localPhotoUris = Array.isArray(localPayload.photoUris) ? localPayload.photoUris : [];
        const payload = { ...localPayload };
        delete payload.photoUris;
        delete payload.recorder;
        step = 'contacting the Oregon API';
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12000);
        const { response, result } = await fetch(`${apiUrl}/api/field/reports`, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': report.id,
          },
          body: JSON.stringify({
            id: report.id,
            createdAt: report.createdAt,
            project: report.project,
            community: report.community,
            visitDate: report.visitDate,
            pillar: report.pillar,
            entryType: report.entryType,
            photoCount: localPhotoUris.length,
            payload,
          }),
        }).then(async (response) => ({
          response,
          result: await response.json().catch(() => ({})) as { report?: { id?: string }; duplicate?: boolean; error?: string },
        })).finally(() => clearTimeout(timeout));
        if (reportId) {
          const errorCode = typeof result.error === 'string' && /^[a-z][a-z0-9_]{0,47}$/.test(result.error)
            ? ` (${result.error})` : '';
          const accepted = response.ok && result.report?.id === report.id;
          if (!accepted) {
            showResult(`${replaying ? 'Retry failed' : 'Report still queued'}. HTTP ${response.status}${errorCode}.`);
          }
        }
        if (!response.ok || result.report?.id !== report.id) {
          if (!replaying) {
            await db.runAsync("UPDATE field_reports SET sync_status = 'pending' WHERE id = ?", report.id);
          }
          if (response.status === 403) {
            message = { tone: 'error', text: 'This staff account is not assigned field-report access. Ask an administrator to add the field staff role.' };
          } else if (response.status === 401) {
            message = { tone: 'info', text: 'Sign-in expired. Sign in again; saved reports will remain on this phone.' };
          } else if (response.status >= 500) {
            message = { tone: 'info', text: 'The team server is unavailable. Your report is safe on this phone and will retry.' };
          } else {
            message = { tone: 'error', text: 'The team server could not accept this report. It remains saved on this phone.' };
          }
          break;
        }
        step = 'saving the server receipt on this phone';
        if (!replaying) {
          await db.runAsync(
            "UPDATE field_reports SET sync_status = 'synced', photos_status = ?, synced_at = ? WHERE id = ?",
            localPhotoUris.length ? 'pending' : 'none', Date.now(), report.id,
          );
          synced += 1;
        }
        if (previewManualSync && await SyncStorage.getItemAsync(previewQueueKey) === report.id) {
          await SyncStorage.removeItemAsync(previewQueueKey);
          setPreviewQueuedReportId(null);
        }
        showResult(`${result.duplicate ? 'Existing report confirmed' : 'Report received'}. HTTP ${response.status}.`);
      }
    } catch {
      await db.runAsync("UPDATE field_reports SET sync_status = 'pending' WHERE sync_status = 'syncing'").catch(() => {});
      message = { tone: 'info', text: 'Could not reach the team server. Reports remain saved on this phone and will retry when connected.' };
      showResult(`Sync stopped while ${step}. The report is still saved on this phone.`);
    } finally {
      await refreshReports().catch(() => {});
      syncInProgress.current = false;
      setIsSyncing(false);
      if (message) setFeedback(message);
      else if (synced > 0) setFeedback({ tone: 'success', text: `${synced} ${synced === 1 ? 'report' : 'reports'} saved to the team database.` });
    }
  }, [db, getAccessToken, isSignedIn, refreshReports]);

  useEffect(() => {
    if (!previewManualSync) return;
    let active = true;
    void SyncStorage.getItemAsync(previewQueueKey).then((id) => {
      if (active) setPreviewQueuedReportId(id);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!isSignedIn) return;
    let active = true;
    void Network.getNetworkStateAsync().then((state) => {
      if (active && state.isConnected && state.isInternetReachable !== false) void syncPendingReports();
    }).catch(() => {});
    return () => { active = false; };
  }, [isSignedIn, syncPendingReports]);

  useEffect(() => {
    const networkSubscription = Network.addNetworkStateListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) void syncPendingReports();
    });
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void Network.getNetworkStateAsync().then((network) => {
        if (network.isConnected && network.isInternetReachable !== false) void syncPendingReports();
      }).catch(() => {});
    });
    return () => {
      networkSubscription.remove();
      appStateSubscription.remove();
    };
  }, [syncPendingReports]);

  const queueOldReport = async (id: string) => {
    await db.runAsync("UPDATE field_reports SET sync_status = 'pending' WHERE id = ? AND sync_status = 'local-only'", id);
    await refreshReports();
    void syncPendingReports();
  };

  const approvePreviewReport = async (reportId: string) => {
    try {
      await SyncStorage.setItemAsync(previewQueueKey, reportId);
      setPreviewQueuedReportId(reportId);
      setSyncResult({ reportId, text: 'Queued for automatic sync when connected.' });
    } catch {
      setSyncResult({ reportId, text: 'Could not queue this report. It is still saved on this phone.' });
      return;
    }
    const network = await Network.getNetworkStateAsync().catch(() => null);
    if (network?.isConnected && network.isInternetReachable !== false) void syncPendingReports();
  };

  const photoNames = useMemo(() => photos.map((photo, index) => photo.fileName || `Photo ${index + 1}`), [photos]);

  const addPhotos = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 4,
        quality: 0.72,
      });
      if (!result.canceled) {
        setPhotos((current) => [...current, ...result.assets.map((asset) => ({ uri: asset.uri, fileName: asset.fileName ?? null }))].slice(0, 4));
      }
    } catch {
      setFeedback({ tone: 'error', text: 'Could not open photos. Check the device photo access setting and try again.' });
    }
  };

  const captureLocation = async () => {
    setIsLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setFeedback({ tone: 'info', text: 'Location was not shared. You can still save this report without coordinates.' });
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCoordinates({ latitude: position.coords.latitude, longitude: position.coords.longitude });
      setFeedback(null);
    } catch {
      setFeedback({ tone: 'info', text: 'Location is unavailable. You can still save without coordinates.' });
    } finally {
      setIsLocating(false);
    }
  };

  const saveReport = async () => {
    setFeedback(null);
    const values = {
      project: project.trim(),
      community: community.trim(),
      visitDate: visitDate.trim(),
      peopleServed: peopleServed.trim(),
      employees: employees.trim(),
      hours: workHours.trim(),
      revenue: revenue.trim(),
      notes: notes.trim(),
      peopleNames: peopleNames.trim(),
    };
    if (!values.project || !values.community || !/^\d{4}-\d{2}-\d{2}$/.test(values.visitDate) || !pillar) {
      setFeedback({ tone: 'error', text: 'Add the project, community, a date in YYYY-MM-DD format, and an impact pillar.' });
      return;
    }
    const isNonNegativeNumber = (value: string) => value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0;
    if (entryType === 'People served' && (!isNonNegativeNumber(values.peopleServed) || !Number.isInteger(Number(values.peopleServed)))) {
      setFeedback({ tone: 'error', text: 'Enter a whole number of people served (zero or more).' });
      return;
    }
    if (entryType === 'Business metrics') {
      const metrics = [values.employees, values.hours, values.revenue];
      if (!metrics.some((value) => value !== '')) {
        setFeedback({ tone: 'error', text: 'Add at least one business metric.' });
        return;
      }
      if (metrics.some((value) => value !== '' && !isNonNegativeNumber(value)) || (values.employees !== '' && !Number.isInteger(Number(values.employees)))) {
        setFeedback({ tone: 'error', text: 'Enter valid non-negative metrics; employees and jobs must be whole numbers.' });
        return;
      }
    }
    if (requiresConsent && (!consent || !values.peopleNames)) {
      setFeedback({ tone: 'error', text: 'Confirm permission and identify the people shown in photos or stories.' });
      return;
    }

    setIsSaving(true);
    try {
      const createdAt = Date.now();
      const id = `${createdAt}-${Math.random().toString(36).slice(2, 8)}`;
      const payload = JSON.stringify({
        ...values,
        reviewStatus: 'pending',
        consent: requiresConsent ? consent : null,
        coordinates,
        photoUris: photos.map((photo) => photo.uri),
      });
      await db.runAsync(
        'INSERT INTO field_reports (id, created_at, project, community, visit_date, pillar, entry_type, payload, status, sync_status, photos_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id, createdAt, values.project, values.community, values.visitDate, pillar, entryType, payload, 'on-device', 'pending', photos.length ? 'pending' : 'none'
      );
      await refreshReports();
      setProject('');
      setCommunity('');
      setVisitDate(today());
      setPeopleServed('');
      setEmployees('');
      setWorkHours('');
      setRevenue('');
      setNotes('');
      setPeopleNames('');
      setPillar('');
      setEntryType('Visit');
      setPhotos([]);
      setConsent(false);
      setCoordinates(null);
      setFeedback({ tone: 'success', text: 'Report saved on this phone. It will sync to the team when signed in and connected.' });
      if (isSignedIn) void syncPendingReports();
    } catch {
      setFeedback({ tone: 'error', text: 'Could not save the report. Your entries are still here; try again when storage is available.' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <View style={styles.intro}>
          <Text style={styles.eyebrow} selectable>SOLOMON RISE & CARE</Text>
          <Text style={styles.title} selectable>New field report</Text>
          <Text style={styles.introText} selectable>Capture a visit, impact metric, or story while you’re on site.</Text>
          <Text style={styles.introText} selectable>{previewManualSync ? 'Preview · Queue a saved report' : checkEmailMfa ? 'Preview · sign-in and scope check' : 'App updates · Preview 01'}</Text>
          <View style={styles.localNotice}><View style={styles.statusDot} /><Text style={styles.localNoticeText}>Offline-ready · saves on this device</Text></View>
          <View style={styles.accountRow}>
            <View style={styles.accountCopy}>
              <Text style={styles.accountTitle} selectable>{isAuthLoading ? 'Checking staff sign-in…' : isSignedIn ? 'Staff signed in' : 'Sign in to sync reports'}</Text>
              <Text style={styles.accountDetail} selectable>
                {!isConfigured ? 'AWS sign-in setup is not finished yet.'
                  : !apiUrl ? 'Report sync is not set up yet. Reports stay on this phone.'
                  : isSyncing ? 'Syncing saved reports…'
                  : isSignedIn ? `${pendingCount} waiting to sync` : 'Reports stay on this phone until you sign in.'}
              </Text>
            </View>
            <Pressable style={({ pressed }) => [styles.authButton, pressed && styles.pressedSurface, isAuthLoading && styles.buttonDisabled]} onPress={isSignedIn ? signOut : signIn} disabled={isAuthLoading} accessibilityRole="button">
              <Text style={styles.authButtonText}>{isSignedIn ? 'Sign out' : 'Staff sign-in'}</Text>
            </Pressable>
          </View>
          {authError ? <Text style={styles.authError} selectable>{authError}</Text> : null}
          {emailMfaCheck ? <Text style={styles.accountDetail} selectable>{emailMfaCheck}</Text> : null}
        </View>

        <View style={styles.formCard}>
          <SectionTitle number="01" title="Visit details" detail="Start with where and when." />
          <Field label="Project or business" value={project} onChange={setProject} placeholder="e.g. Kavoa Garden Project" required />
          <Field label="Community / location" value={community} onChange={setCommunity} placeholder="Village or community" required />
          <Field label="Date of visit" value={visitDate} onChange={setVisitDate} placeholder="YYYY-MM-DD" required keyboardType="numbers-and-punctuation" />
          <Choice label="Impact pillar" value={pillar} choices={pillars.filter(Boolean)} onChange={(value) => setPillar(value as Pillar)} placeholder="Choose a pillar" />
          <Pressable style={({ pressed }) => [styles.locationButton, pressed && styles.pressedSurface]} onPress={captureLocation} disabled={isLocating} accessibilityRole="button">
            <View style={styles.locationMark}><Text style={styles.locationMarkText}>⌖</Text></View>
            <View style={styles.locationCopy}>
              <Text style={styles.locationTitle} selectable>{coordinates ? 'Visit coordinates captured' : 'Add visit coordinates'}</Text>
              <Text style={styles.locationDetail} selectable>{coordinates ? `${coordinates.latitude.toFixed(5)}, ${coordinates.longitude.toFixed(5)}` : 'Optional · only requested when you tap'}</Text>
            </View>
            {isLocating ? <ActivityIndicator color={colors.brand} /> : <Text style={styles.actionArrow}>→</Text>}
          </Pressable>

          <View style={styles.divider} />
          <SectionTitle number="02" title="What happened?" detail="Choose the type of update and add notes." />
          <Choice label="Entry type" value={entryType} choices={entryTypes} onChange={(value) => setEntryType(value as EntryType)} />
          {entryType === 'People served' || entryType === 'Business metrics' ? (
            <View style={styles.metricsCard}>
              {entryType === 'People served' ? <Field label="People served" value={peopleServed} onChange={setPeopleServed} placeholder="0" keyboardType="numeric" /> : null}
              {entryType === 'Business metrics' ? <>
                <Field label="Employees / jobs" value={employees} onChange={setEmployees} placeholder="0" keyboardType="numeric" />
                <Field label="Work hours created" value={workHours} onChange={setWorkHours} placeholder="0" keyboardType="decimal-pad" />
                <Field label="Monthly revenue (SBD)" value={revenue} onChange={setRevenue} placeholder="0" keyboardType="decimal-pad" />
              </> : null}
            </View>
          ) : null}
          <Field label="Visit notes" value={notes} onChange={setNotes} placeholder="What happened? What should the team follow up on?" multiline />

          <View style={styles.divider} />
          <SectionTitle number="03" title="Photos & permission" detail="Confirm permission before sharing people's images or stories." />
          <Pressable style={({ pressed }) => [styles.photoButton, pressed && styles.pressedSurface]} onPress={addPhotos} accessibilityRole="button">
            <Text style={styles.photoPlus}>＋</Text>
            <View style={styles.photoButtonCopy}><Text style={styles.photoButtonTitle} selectable>Add photos</Text><Text style={styles.photoButtonDetail} selectable>Optional · up to 4 images</Text></View>
            <Text style={styles.actionArrow}>→</Text>
          </Pressable>
          {photos.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoStrip}>
              {photos.map((photo, index) => (
                <Pressable key={`${photo.uri}-${index}`} onPress={() => setPhotos((current) => current.filter((_, itemIndex) => itemIndex !== index))} accessibilityLabel={`Remove ${photoNames[index]}`}>
                  <Image source={{ uri: photo.uri }} style={styles.photoThumbnail} contentFit="cover" />
                  <Text style={styles.removePhoto}>Remove</Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
          {requiresConsent ? (
            <View style={styles.consentCard}>
              <Text style={styles.label} selectable>Consent confirmation *</Text>
              <Pressable style={({ pressed }) => [styles.consentToggle, pressed && styles.pressedSurface]} onPress={() => setConsent((current) => !current)} accessibilityRole="checkbox" accessibilityState={{ checked: consent }}>
                <View style={[styles.checkbox, consent && styles.checkboxChecked]}>{consent ? <Text style={styles.checkboxMark}>✓</Text> : null}</View>
                <Text style={styles.consentLabel}>I have permission to share the people and stories shown.</Text>
              </Pressable>
              <Field label="Names of people shown" value={peopleNames} onChange={setPeopleNames} placeholder="List names or identify who gave consent" required />
            </View>
          ) : (
            <Text style={styles.consentHint} selectable>Stories and photos will ask you to confirm permission and identify people shown.</Text>
          )}

          <View style={styles.formFoot}><Text style={styles.requiredHint}>* Required fields</Text><Text style={styles.recorderHint}>Recorder: <Text style={styles.recorderStrong}>{isSignedIn ? 'signed in' : 'sign-in pending'}</Text></Text></View>
          <Pressable style={({ pressed }) => [styles.saveButton, pressed && !isSaving && styles.saveButtonPressed, isSaving && styles.buttonDisabled]} onPress={saveReport} disabled={isSaving} accessibilityRole="button">
            {isSaving ? <ActivityIndicator color={colors.onBrand} /> : <><Text style={styles.saveButtonText}>Save field report</Text><Text style={styles.saveArrow}>→</Text></>}
          </Pressable>
          <Text style={styles.saveHint} selectable>Reports sync after sign-in and when a connection is available. Photos need a separate upload step.</Text>
          {feedback ? <View style={[styles.feedback, feedback.tone === 'error' ? styles.feedbackError : feedback.tone === 'success' ? styles.feedbackSuccess : styles.feedbackInfo]}><Text style={styles.feedbackText} selectable>{feedback.text}</Text></View> : null}
        </View>

        <View style={styles.queueHeader}>
          <View><Text style={styles.eyebrow} selectable>THIS DEVICE</Text><Text style={styles.queueTitle} selectable>Saved reports</Text></View>
          <Text style={styles.queueCount} selectable>{reports.length} {reports.length === 1 ? 'report' : 'reports'}</Text>
        </View>
        {storageError ? <Text style={styles.storageError} selectable>Local storage could not be opened. Reports may not load or save on this device.</Text> : null}
        {reports.length ? reports.map((report) => (
          <View style={styles.reportRow} key={report.id}>
            <View style={styles.reportMain}>
              <Text style={styles.reportProject} selectable>{report.project}</Text>
              <Text style={styles.reportMeta} selectable>{report.entryType} · {report.community} · {report.visitDate}</Text>
              <Text style={styles.reportReview} selectable>{reviewStatusLabel[report.reviewStatus]}</Text>
              {report.photosStatus === 'pending' || report.photosStatus === 'local-only' ? <Text style={styles.reportMeta} selectable>Photos still on this phone</Text> : null}
              {previewManualSync && previewQueuedReportId === report.id && report.syncStatus !== 'synced' ? <Text style={styles.reportMeta} selectable>Queued for automatic sync</Text> : null}
              {previewManualSync && syncResult?.reportId === report.id ? <Text style={styles.feedbackText} selectable accessibilityLiveRegion="polite">{syncResult.text} Report ID: {report.id}</Text> : null}
            </View>
            <View style={styles.reportActions}>
              <Text style={styles.reportStatus} selectable>{report.syncStatus === 'synced' ? 'In team database' : report.syncStatus === 'syncing' ? 'Syncing' : report.syncStatus === 'pending' ? 'Waiting to sync' : 'On this phone'}</Text>
              {previewManualSync && isSignedIn && (report.syncStatus !== 'synced' || report.project === inboxTestProject) ? (
                <Pressable style={[styles.queueButton, isSyncing && styles.buttonDisabled]} onPress={() => void (report.syncStatus === 'synced' ? syncPendingReports(report.id) : approvePreviewReport(report.id))} disabled={isSyncing} accessibilityRole="button">
                  <Text style={styles.queueButtonText}>{report.syncStatus === 'synced' ? 'Retry same report' : previewQueuedReportId === report.id ? 'Retry queued report' : 'Queue this report to sync'}</Text>
                </Pressable>
              ) : null}
              {!previewManualSync && report.syncStatus === 'local-only' ? <Pressable style={({ pressed }) => [styles.queueButton, pressed && styles.pressedSurface]} onPress={() => void queueOldReport(report.id)} accessibilityRole="button"><Text style={styles.queueButtonText}>Queue to send</Text></Pressable> : null}
            </View>
          </View>
        )) : <Text style={styles.emptyQueue} selectable>Your saved field notes will appear here.</Text>}
        <Text style={styles.safetyNote} selectable>Prototype only. Do not enter real beneficiary information until staff sign-in, encryption, and team sync are ready.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { alignSelf: 'center', width: '100%', maxWidth: size.contentMax, paddingHorizontal: spacing.lg, paddingTop: spacing.twoXl, paddingBottom: spacing.fiveXl, gap: spacing.twoXl },
  intro: { paddingHorizontal: spacing.xs, gap: spacing.sm },
  eyebrow: { ...type.micro, color: colors.brandMuted, fontWeight: '700', letterSpacing: 1.1 },
  title: { ...type.title, color: colors.brand },
  introText: { ...type.body, color: colors.muted, maxWidth: 520 },
  localNotice: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surfaceSoft, borderRadius: radius.capsule, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  statusDot: { width: size.dot, height: size.dot, borderRadius: radius.capsule, backgroundColor: colors.success },
  localNoticeText: { ...type.caption, color: colors.brandMuted, fontWeight: '600' },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
  accountCopy: { flex: 1, gap: spacing.xs },
  accountTitle: { ...type.label, color: colors.text, fontWeight: '600' },
  accountDetail: { ...type.caption, color: colors.muted },
  authButton: { minHeight: 38, justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator, borderRadius: radius.md, paddingHorizontal: spacing.md, backgroundColor: colors.surface },
  authButtonText: { ...type.caption, color: colors.brand, fontWeight: '700' },
  authError: { ...type.caption, color: colors.danger, lineHeight: 18 },
  formCard: { gap: spacing.lg, paddingHorizontal: spacing.xs },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  step: { width: size.step, height: size.step, borderRadius: radius.md, backgroundColor: colors.surfaceSoft, alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' },
  stepText: { ...type.micro, color: colors.brandMuted, fontWeight: '700' },
  sectionCopy: { flex: 1, gap: spacing.xs },
  sectionHeading: { ...type.heading, color: colors.brand },
  sectionDetail: { ...type.caption, color: colors.muted },
  field: { gap: spacing.sm },
  label: { ...type.caption, color: colors.text, fontWeight: '600' },
  textInput: { minHeight: size.control, paddingHorizontal: spacing.md, paddingVertical: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.inputSurface, color: colors.text, ...type.body },
  multilineInput: { minHeight: size.noteInput, textAlignVertical: 'top' },
  choiceFrame: { minHeight: size.control, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.surface },
  choiceText: { ...type.body, flex: 1, color: colors.text },
  choicePlaceholder: { color: colors.placeholder },
  choiceCaret: { ...type.heading, color: colors.muted, paddingLeft: spacing.sm },
  pressedSurface: { backgroundColor: colors.surfacePressed },
  modalRoot: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim },
  modalSheet: { maxHeight: '72%', backgroundColor: colors.surface, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, borderCurve: 'continuous', paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing.fourXl },
  sheetHandle: { alignSelf: 'center', width: spacing.fourXl, height: spacing.xs, borderRadius: radius.capsule, backgroundColor: colors.separator, marginBottom: spacing.md },
  modalHeader: { minHeight: size.control, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { ...type.heading, color: colors.text },
  closeText: { ...type.label, color: colors.brand, fontWeight: '600' },
  optionRow: { minHeight: size.control, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator, paddingHorizontal: spacing.sm },
  optionText: { ...type.body, color: colors.text },
  optionSelected: { ...type.label, color: colors.success, fontWeight: '700' },
  locationButton: { minHeight: size.control, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
  locationMark: { width: size.step, height: size.step, borderRadius: radius.capsule, backgroundColor: colors.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  locationMarkText: { ...type.heading, color: colors.brandMuted },
  locationCopy: { flex: 1, gap: spacing.xs },
  locationTitle: { ...type.label, color: colors.text, fontWeight: '600' },
  locationDetail: { ...type.caption, color: colors.muted },
  actionArrow: { ...type.heading, color: colors.brandMuted },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, marginVertical: spacing.sm },
  metricsCard: { gap: spacing.md },
  photoButton: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator, borderStyle: 'dashed', borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.surface, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  photoPlus: { width: size.step, height: size.step, borderRadius: radius.md, backgroundColor: colors.surfaceSoft, textAlign: 'center', textAlignVertical: 'center', color: colors.brandMuted, ...type.heading, overflow: 'hidden' },
  photoButtonCopy: { flex: 1, gap: spacing.xs },
  photoButtonTitle: { ...type.label, color: colors.text, fontWeight: '600' },
  photoButtonDetail: { ...type.caption, color: colors.muted },
  photoStrip: { gap: spacing.md, paddingVertical: spacing.xs },
  photoThumbnail: { width: size.thumbnail, height: size.thumbnail, borderRadius: radius.md, backgroundColor: colors.surfaceSoft },
  removePhoto: { ...type.micro, color: colors.muted, textAlign: 'center', paddingTop: spacing.xs },
  consentCard: { gap: spacing.md, paddingVertical: spacing.sm },
  consentToggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.control },
  checkbox: { width: size.checkbox, height: size.checkbox, borderRadius: radius.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.muted, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: colors.brand, borderColor: colors.brand },
  checkboxMark: { ...type.label, color: colors.onBrand, fontWeight: '700' },
  consentLabel: { ...type.caption, flex: 1, color: colors.muted },
  consentHint: { ...type.caption, color: colors.muted },
  formFoot: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm },
  requiredHint: { ...type.micro, color: colors.muted },
  recorderHint: { ...type.micro, color: colors.muted },
  recorderStrong: { color: colors.text, fontWeight: '600' },
  saveButton: { minHeight: size.control, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.brand, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  saveButtonPressed: { backgroundColor: colors.brandPressed },
  buttonDisabled: { opacity: 0.65 },
  saveButtonText: { ...type.button, color: colors.onBrand },
  saveArrow: { ...type.heading, color: colors.onBrand },
  saveHint: { ...type.caption, color: colors.muted, textAlign: 'center' },
  feedback: { borderRadius: radius.md, borderCurve: 'continuous', paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  feedbackError: { backgroundColor: colors.dangerSurface },
  feedbackSuccess: { backgroundColor: colors.successSurface },
  feedbackInfo: { backgroundColor: colors.surfaceSoft },
  feedbackText: { ...type.caption, color: colors.text },
  queueHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: spacing.xs },
  queueTitle: { ...type.heading, color: colors.brand },
  queueCount: { ...type.caption, color: colors.muted, paddingBottom: spacing.xs, fontVariant: ['tabular-nums'] },
  reportRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
  reportMain: { flex: 1, gap: spacing.xs },
  reportProject: { ...type.label, color: colors.text, fontWeight: '600' },
  reportMeta: { ...type.caption, color: colors.muted },
  reportReview: { ...type.caption, color: colors.success },
  reportActions: { alignItems: 'flex-end', gap: spacing.xs },
  reportStatus: { ...type.micro, color: colors.success, backgroundColor: colors.successSurface, borderRadius: radius.capsule, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, textAlign: 'center' },
  queueButton: { minHeight: 30, justifyContent: 'center', paddingHorizontal: spacing.sm },
  queueButtonText: { ...type.micro, color: colors.brand, fontWeight: '700' },
  emptyQueue: { ...type.caption, color: colors.muted, paddingHorizontal: spacing.xs },
  storageError: { ...type.caption, color: colors.danger, backgroundColor: colors.dangerSurface, borderRadius: radius.md, padding: spacing.md, lineHeight: 18 },
  safetyNote: { ...type.micro, color: colors.safety, lineHeight: 16, paddingHorizontal: spacing.xs },
});
