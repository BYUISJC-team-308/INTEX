import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as Network from 'expo-network';
import { Image } from 'expo-image';
import { useSQLiteContext } from 'expo-sqlite';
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
import { apiUrl } from '@/auth/cognito';
import { useStaffAuth } from '@/auth/useStaffAuth';
import { OfflineReportEdits } from '@/components/OfflineReportEdits';
import { colors, radius, size, spacing, type } from '@/theme';
import { entryTypes, fieldLabels, localReportDate, metricFields, metrics, photoLimit, pillars, reportFormError, reportSchemaVersion } from '../../../server/lib/report-fields.mjs';
import type { EntryType, Pillar } from '../../../server/lib/report-fields.mjs';

type ReviewStatus = 'pending' | 'approved' | 'rejected';
type SyncStatus = 'pending' | 'syncing' | 'synced' | 'local-only' | 'blocked' | 'conflict';
type PhotosStatus = 'pending' | 'uploaded' | 'none' | 'local-only';
type Photo = { uri: string; fileName: string | null; names: string };
const emptyMetrics = { peopleServed: '', employees: '', hours: '', revenue: '' };
const reportColumns = `id, project, community, visit_date AS visitDate, pillar, entry_type AS entryType,
  created_at AS createdAt, payload, sync_status AS syncStatus, photos_status AS photosStatus`;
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

// Re-encode a bounded review copy using the image module already in the preview APK.
async function reviewPhoto(uri: string) {
  for (const edge of [1280, 800, 448]) {
    const key = uri + '?field-review=' + edge;
    let path = await Image.getCachePathAsync(key);
    if (!path) {
      const bitmap = await Image.loadAsync(uri, { maxWidth: edge, maxHeight: edge });
      try { await Image.writeToCacheAsync(bitmap, key); } finally { bitmap.release(); }
      path = await Image.getCachePathAsync(key);
    }
    if (!path) throw new Error('Photo preview unavailable');
    const localUri = path.startsWith('file:') ? path : 'file://' + path;
    const response = await fetch(localUri);
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > 0 && bytes.byteLength <= 921600) return bytes;
  }
  throw new Error('Photo preview is too large');
}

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

const historyTabs = { waiting: 'Waiting to sync', synced: 'In database' } as const;
type HistoryTab = keyof typeof historyTabs;

const entryChoices = Object.keys(entryTypes);

function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline = false,
  keyboardType = 'default',
  required = false,
  maxLength = 160,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'numbers-and-punctuation';
  required?: boolean;
  maxLength?: number;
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
        maxLength={maxLength}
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
  const { isSignedIn, isLoading: isAuthLoading, staffSubject, error: authError, signIn, signOut, getAccessToken, isConfigured, emailMfaCheck } = useStaffAuth();
  const [project, setProject] = useState('');
  const [community, setCommunity] = useState('');
  const [visitDate, setVisitDate] = useState(localReportDate);
  const [values, setValues] = useState(emptyMetrics);
  const [notes, setNotes] = useState('');
  const [storyNames, setStoryNames] = useState('');
  const [pillar, setPillar] = useState<Pillar | ''>('');
  const [otherPillar, setOtherPillar] = useState('');
  const [entryType, setEntryType] = useState<EntryType>('Visit');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [consent, setConsent] = useState(false);
  const [coordinates, setCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [storageError, setStorageError] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [historyTab, setHistoryTab] = useState<HistoryTab>('waiting');
  const [historyLimit, setHistoryLimit] = useState(20);
  const network = Network.useNetworkState();
  const online = network.isConnected === true && network.isInternetReachable !== false;
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null);
  const syncInProgress = useRef(false);
  const activeStaff = useRef(staffSubject);
  const locating = useRef(false);
  const locationRequest = useRef(0);
  const saving = useRef(false);
  const pickingPhotos = useRef(false);
  useEffect(() => { activeStaff.current = staffSubject; }, [staffSubject]);
  const requiresConsent = photos.length > 0 || entryType === 'Story';
  const historyGroups = useMemo(() => {
    const groups: Record<HistoryTab, ReportRow[]> = { waiting: [], synced: [] };
    for (const report of reports) {
      const complete = report.syncStatus === 'synced' && (report.photosStatus === 'uploaded' || report.photosStatus === 'none');
      groups[complete ? 'synced' : 'waiting'].push(report);
    }
    return groups;
  }, [reports]);

  const refreshReports = useCallback(async () => {
    const rows = staffSubject ? await db.getAllAsync<StoredReportRow>(
      `SELECT ${reportColumns} FROM field_reports WHERE owner_id = ? ORDER BY created_at DESC`, staffSubject,
    ) : [];
    if (activeStaff.current === staffSubject) setReports(rows.map(withReviewStatus));
  }, [db, staffSubject]);

  useEffect(() => {
    void refreshReports().catch(() => setStorageError(true));
  }, [refreshReports]);

  const syncPendingReports = useCallback(async () => {
    if (!staffSubject || !apiUrl || syncInProgress.current) return;
    syncInProgress.current = true;
    try {
      const accessToken = await getAccessToken();
      if (!accessToken) return;
      setIsSyncing(true);
      const waiting = await db.getAllAsync<StoredReportRow>(
        `SELECT ${reportColumns} FROM field_reports WHERE owner_id = ?
         AND (sync_status IN ('pending', 'syncing') OR (sync_status = 'synced' AND photos_status IN ('pending', 'local-only'))) ORDER BY created_at ASC`, staffSubject,
      );
      for (const report of waiting) {
        if (activeStaff.current !== staffSubject) break;
        const { photoUris = [], ...payload } = JSON.parse(report.payload);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12000);
        const response = await fetch(`${apiUrl}/api/field/reports`, {
          method: 'POST',
          signal: controller.signal,
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: report.id, ownerId: staffSubject, createdAt: report.createdAt, project: report.project,
            community: report.community, visitDate: report.visitDate, pillar: report.pillar,
            entryType: report.entryType, photoCount: photoUris.length, photoSync: true, payload,
          }),
        }).finally(() => clearTimeout(timeout));
        if (response.status === 401 || response.status === 403) {
          setFeedback({ tone: 'info', text: 'Staff access could not be verified for sync. Sign in again when connected.' });
          break;
        }
        if (response.status >= 500 || response.status === 429) break;
        if (response.status === 409) {
          await db.runAsync("UPDATE field_reports SET sync_status = 'conflict' WHERE id = ?", report.id);
          continue;
        }
        if (!response.ok) {
          await db.runAsync("UPDATE field_reports SET sync_status = 'blocked' WHERE id = ?", report.id);
          continue;
        }
        const result: { report?: { id?: string; review_status?: ReviewStatus; uploaded?: number[] } } = await response.json();
        if (result.report?.id !== report.id) break;
        // Resume at the first unconfirmed slot so retries use less data and preserve the original report ID.
        let complete = true;
        for (const [index, uri] of photoUris.entries()) {
          if (result.report.uploaded?.includes(index + 1)) continue;
          if (activeStaff.current !== staffSubject) { complete = false; break; }
          try {
            const body = await reviewPhoto(uri);
            if (activeStaff.current !== staffSubject) { complete = false; break; }
            const uploadController = new AbortController();
            const uploadTimeout = setTimeout(() => uploadController.abort(), 45000);
            const response = await fetch(apiUrl + '/api/field/reports/' + report.id + '/photos/' + (index + 1), {
              method: 'PUT', body, signal: uploadController.signal,
              headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': new Uint8Array(body)[0] === 0x89 ? 'image/png' : 'image/jpeg' },
            }).finally(() => clearTimeout(uploadTimeout));
            if (!response.ok) { complete = false; break; }
          } catch { complete = false; break; }
        }
        await db.runAsync(
          "UPDATE field_reports SET sync_status = 'synced', photos_status = ?, synced_at = ?, payload = ? WHERE id = ?",
          photoUris.length ? (complete ? 'uploaded' : 'pending') : 'none', Date.now(),
          JSON.stringify({ ...payload, photoUris, reviewStatus: result.report.review_status ?? 'pending' }), report.id,
        );
      }
    } catch {
      // New reports keep the same queue ID after a disconnect or interrupted sync.
    } finally {
      await refreshReports().catch(() => {});
      syncInProgress.current = false;
      setIsSyncing(false);
    }
  }, [db, getAccessToken, refreshReports, staffSubject]);

  useEffect(() => {
    if (!online || !isSignedIn || !apiUrl) return;
    const start = setTimeout(() => void syncPendingReports(), 0);
    const retry = setInterval(() => void syncPendingReports(), 30000);
    const active = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncPendingReports();
    });
    return () => { clearTimeout(start); clearInterval(retry); active.remove(); };
  }, [isSignedIn, online, syncPendingReports]);

  const communities = useMemo(() => [...new Set(reports.map((report) => report.community))]
    .sort((a, b) => a.localeCompare(b)), [reports]);
  const tabReports = historyGroups[historyTab];
  const visibleReports = tabReports.filter((report) => (
    (!dateFilter || report.visitDate === dateFilter.trim())
    && (!locationFilter || report.community === locationFilter)
    && [report.project, report.community, report.entryType, report.id].some((value) => value.toLowerCase().includes(search.trim().toLowerCase()))
  ));

  const addPhotos = async () => {
    if (!consent || photos.length >= photoLimit || pickingPhotos.current) return;
    pickingPhotos.current = true;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: photoLimit - photos.length,
        quality: 0.72,
      });
      if (!result.canceled) {
        setPhotos((current) => [...current, ...result.assets.map((asset) => ({
          uri: asset.uri, fileName: asset.fileName ?? null, names: '',
        }))].slice(0, photoLimit));
      }
    } catch {
      setFeedback({ tone: 'error', text: 'Could not open photos. Check the device photo access setting and try again.' });
    } finally {
      pickingPhotos.current = false;
    }
  };

  const captureLocation = useCallback(async (requestPermission: boolean) => {
    if (locating.current) return;
    locating.current = true;
    const request = ++locationRequest.current;
    try {
      const permission = requestPermission ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
      if (request !== locationRequest.current) return;
      if (!permission.granted) {
        if (requestPermission) setFeedback({ tone: 'info', text: 'Location permission is unavailable. You can save with a community.' });
        return;
      }
      setIsLocating(true);
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (request === locationRequest.current) setCoordinates({ latitude: position.coords.latitude, longitude: position.coords.longitude });
    } catch {
      if (requestPermission) setFeedback({ tone: 'info', text: 'GPS is unavailable. You can still save with a community.' });
    } finally {
      if (request === locationRequest.current) {
        locating.current = false;
        setIsLocating(false);
      }
    }
  }, []);

  const resetForm = () => {
    locationRequest.current++;
    locating.current = false;
    setIsLocating(false);
    setProject('');
    setCommunity('');
    setVisitDate(localReportDate());
    setValues(emptyMetrics);
    setNotes('');
    setStoryNames('');
    setPillar('');
    setOtherPillar('');
    setEntryType('Visit');
    setPhotos([]);
    setConsent(false);
    setCoordinates(null);
    setShowForm(false);
  };

  const saveReport = async () => {
    if (!staffSubject || saving.current || pickingPhotos.current) return;
    setFeedback(null);
    const details = { project: project.trim(), community: community.trim(), visitDate: visitDate.trim(), pillar, entryType };
    const payload = {
      schemaVersion: reportSchemaVersion,
      ...Object.fromEntries(metricFields[entryType].map((key) => [key, values[key].trim()])),
      notes: notes.trim(),
      otherPillar: otherPillar.trim(),
      storyNames: storyNames.trim(),
      photoNames: photos.map((photo) => photo.names.trim()),
      consent: requiresConsent ? consent : null,
      coordinates,
      reviewStatus: 'pending',
    };
    const error = reportFormError(details, payload, photos.length);
    if (error) {
      setFeedback({ tone: 'error', text: error });
      return;
    }

    saving.current = true;
    setIsSaving(true);
    let photoDirectory: Directory | undefined;
    try {
      const createdAt = Date.now();
      const id = `${createdAt}-${Math.random().toString(36).slice(2, 8)}`;
      // Copy picker files into durable app storage before SQLite records their paths for offline retry.
      const photoUris = photos.map((photo, index) => {
        photoDirectory ??= new Directory(Paths.document, 'field-photos', id);
        photoDirectory.create({ intermediates: true, idempotent: true });
        const source = new File(photo.uri);
        const target = new File(photoDirectory, `${index + 1}${source.extension || '.jpg'}`);
        source.copy(target);
        return target.uri;
      });
      await db.runAsync(
        'INSERT INTO field_reports (id, created_at, project, community, visit_date, pillar, entry_type, payload, status, sync_status, photos_status, owner_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id, createdAt, details.project, details.community, details.visitDate, pillar, entryType,
        JSON.stringify({ ...payload, photoUris }), 'on-device', 'pending', photos.length ? 'pending' : 'none', staffSubject,
      );
    } catch {
      try { photoDirectory?.delete(); } catch { /* Preserving the original save error. */ }
      setFeedback({ tone: 'error', text: 'Could not save the report. Your entries are still here; try again when storage is available.' });
      return;
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
    resetForm();
    setFeedback({ tone: 'success', text: 'Report saved on this phone.' });
    await refreshReports().catch(() => setStorageError(true));
    if (online) void syncPendingReports();
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <View style={styles.intro}>
          <Text style={styles.eyebrow} selectable>SOLOMON RISE & CARE</Text>
          <Text style={styles.title} selectable>SR&C Field Notes</Text>
          <Text style={styles.introText} selectable>Capture a visit, impact metric, or story while you’re on site.</Text>
          <View style={styles.localNotice}><View style={styles.statusDot} /><Text style={styles.localNoticeText}>{online ? 'Online' : 'Offline'}</Text></View>
          <View style={styles.accountRow}>
            <View style={styles.accountCopy}>
              <Text style={styles.accountTitle} selectable>{isAuthLoading ? 'Checking staff sign-in…' : isSignedIn ? 'Staff signed in' : 'Sign in to create reports'}</Text>
              <Text style={styles.accountDetail} selectable>
                {!isConfigured ? 'AWS sign-in setup is not finished yet.'
                  : !apiUrl ? 'Report sync is not set up yet. Reports stay on this phone.'
                  : isSyncing ? 'Syncing saved reports…'
                  : isSignedIn ? `${historyGroups.waiting.length} waiting to sync` : 'Use your staff account. An admin can invite you if you need access.'}
              </Text>
            </View>
            <Pressable style={({ pressed }) => [styles.authButton, pressed && styles.pressedSurface, isAuthLoading && styles.buttonDisabled]} onPress={isSignedIn ? () => { resetForm(); setFeedback(null); void signOut(); } : signIn} disabled={isAuthLoading} accessibilityRole="button">
              <Text style={styles.authButtonText}>{isSignedIn ? 'Sign out' : 'Staff sign-in'}</Text>
            </Pressable>
          </View>
          {authError ? <Text style={styles.authError} selectable>{authError}</Text> : null}
          {emailMfaCheck ? <Text style={styles.accountDetail} selectable>{emailMfaCheck}</Text> : null}
        </View>

        {isSignedIn && !showForm ? <Pressable style={styles.saveButton} accessibilityRole="button" onPress={() => { setFeedback(null); setShowForm(true); void captureLocation(false); }}>
          <Text style={styles.saveButtonText}>New field report</Text>
        </Pressable> : null}
        {isSignedIn && showForm ? <View style={styles.formCard}>
          <SectionTitle number="01" title="Visit details" detail="Start with where and when." />
          <Field label={fieldLabels.project} value={project} onChange={setProject} placeholder="e.g. Kavoa Garden Project" required />
          <Field label={fieldLabels.community} value={community} onChange={setCommunity} placeholder="Village or community" required />
          <Field label={fieldLabels.visitDate} value={visitDate} onChange={setVisitDate} placeholder="YYYY-MM-DD" required keyboardType="numbers-and-punctuation" />
          <Choice label={fieldLabels.pillar} value={pillar} choices={[...pillars]} onChange={(value) => setPillar(value as Pillar)} placeholder="Choose a pillar" />
          {pillar === 'Other' ? <Field label={fieldLabels.otherPillar} value={otherPillar} onChange={setOtherPillar} required /> : null}
          <Pressable style={({ pressed }) => [styles.locationButton, pressed && styles.pressedSurface]} onPress={() => void captureLocation(true)} disabled={isLocating} accessibilityRole="button">
            <View style={styles.locationMark}><Text style={styles.locationMarkText}>⌖</Text></View>
            <View style={styles.locationCopy}>
              <Text style={styles.locationTitle} selectable>{coordinates ? 'Visit coordinates captured' : 'Add visit coordinates'}</Text>
              <Text style={styles.locationDetail} selectable>{coordinates ? [community.trim(), `${coordinates.latitude.toFixed(5)}, ${coordinates.longitude.toFixed(5)}`].filter(Boolean).join(' · ') : 'GPS optional when unavailable'}</Text>
            </View>
            {isLocating ? <ActivityIndicator color={colors.brand} /> : <Text style={styles.actionArrow}>→</Text>}
          </Pressable>

          <View style={styles.divider} />
          <SectionTitle number="02" title="What happened?" detail="Choose the type of update and add notes." />
          <Choice label={fieldLabels.entryType} value={entryType} choices={entryChoices} onChange={(value) => setEntryType(value as EntryType)} />
          <Text style={styles.consentHint} selectable>{entryTypes[entryType]}</Text>
          {metricFields[entryType].length ? <View style={styles.metricsCard}>
            {metricFields[entryType].map((key) => <Field key={key} label={metrics[key].label}
              value={values[key]} onChange={(value) => setValues((current) => ({ ...current, [key]: value }))}
              placeholder="0" maxLength={32} keyboardType={metrics[key].whole ? 'numeric' : 'decimal-pad'}
              required={key === 'peopleServed'} />)}
          </View> : null}
          <Field label={fieldLabels.notes} value={notes} onChange={setNotes} placeholder="What happened? What should the team follow up on?" multiline maxLength={3000} />

          <View style={styles.divider} />
          <SectionTitle number="03" title="Photos & permission" detail="Confirm permission before sharing people's images or stories." />
          <View style={styles.consentCard}>
            <Pressable style={({ pressed }) => [styles.consentToggle, pressed && styles.pressedSurface]} onPress={() => setConsent((current) => !current)} accessibilityRole="checkbox" accessibilityState={{ checked: consent }}>
              <View style={[styles.checkbox, consent && styles.checkboxChecked]}>{consent ? <Text style={styles.checkboxMark}>✓</Text> : null}</View>
              <Text style={styles.consentLabel}>{fieldLabels.consent}</Text>
            </Pressable>
            {entryType === 'Story' ? <Field label={fieldLabels.storyNames} value={storyNames} onChange={setStoryNames} multiline maxLength={600} required /> : null}
          </View>
          <Pressable style={({ pressed }) => [styles.photoButton, pressed && styles.pressedSurface, (!consent || photos.length >= photoLimit) && styles.buttonDisabled]}
            onPress={addPhotos} disabled={!consent || photos.length >= photoLimit} accessibilityRole="button">
            <Text style={styles.photoPlus}>＋</Text>
            <View style={styles.photoButtonCopy}><Text style={styles.photoButtonTitle}>{fieldLabels.photos}</Text><Text style={styles.photoButtonDetail}>
              {consent ? `Optional · up to ${photoLimit} images` : 'Confirm permission first'}
            </Text></View>
          </Pressable>
          {photos.map((photo, index) => (
            <View key={`${photo.uri}-${index}`} style={styles.consentCard}>
              <Image source={{ uri: photo.uri }} style={styles.photoThumbnail} contentFit="cover" accessibilityLabel={`Selected photo ${index + 1}`} />
              <Field label={`Photo ${index + 1} · ${fieldLabels.photoNames}`} value={photo.names}
                onChange={(names) => setPhotos((current) => current.map((item, itemIndex) => index === itemIndex ? { ...item, names } : item))}
                placeholder="Enter “No people shown” if applicable" multiline maxLength={600} required />
              <Pressable onPress={() => setPhotos((current) => current.filter((_, itemIndex) => index !== itemIndex))} accessibilityRole="button">
                <Text style={styles.removePhoto}>Remove photo {index + 1}</Text>
              </Pressable>
            </View>
          ))}

          <View style={styles.formFoot}><Text style={styles.requiredHint}>* Required fields</Text><Text style={styles.recorderHint}>Recorder: <Text style={styles.recorderStrong}>{isSignedIn ? 'signed in' : 'sign-in pending'}</Text></Text></View>
          <Pressable style={({ pressed }) => [styles.saveButton, pressed && !isSaving && styles.saveButtonPressed, isSaving && styles.buttonDisabled]} onPress={saveReport} disabled={isSaving} accessibilityRole="button">
            {isSaving ? <ActivityIndicator color={colors.onBrand} /> : <><Text style={styles.saveButtonText}>Save field report</Text><Text style={styles.saveArrow}>→</Text></>}
          </Pressable>
          <Text style={styles.saveHint} selectable>Reports and photos sync after sign-in when a connection is available.</Text>
        </View> : null}
        {feedback ? <View style={[styles.feedback, feedback.tone === 'error' ? styles.feedbackError : feedback.tone === 'success' ? styles.feedbackSuccess : styles.feedbackInfo]}><Text style={styles.feedbackText} selectable>{feedback.text}</Text></View> : null}
        {isSignedIn ? <>
        {staffSubject ? <OfflineReportEdits key={staffSubject} owner={staffSubject}
          online={online} getAccessToken={getAccessToken} /> : null}
        <View style={styles.queueHeader}>
          <View><Text style={styles.eyebrow} selectable>THIS DEVICE</Text><Text style={styles.queueTitle} selectable>Saved reports</Text></View>
        </View>
        <View style={styles.historyTabs} accessibilityRole="tablist">
          {(Object.keys(historyTabs) as HistoryTab[]).map((tab) => (
            <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected: historyTab === tab }}
              onPress={() => { setHistoryTab(tab); setHistoryLimit(20); }}
              style={[styles.historyTab, historyTab === tab && styles.historyTabSelected]}>
              <Text style={[styles.historyTabText, historyTab === tab && styles.historyTabTextSelected]}>
                {historyTabs[tab]} ({historyGroups[tab].length})
              </Text>
            </Pressable>
          ))}
        </View>
        {storageError ? <Text style={styles.storageError} selectable>Local storage could not be opened. Reports may not load or save on this device.</Text> : null}
        {reports.length ? <>
          <Field label="Search reports" value={search} onChange={(value) => { setSearch(value); setHistoryLimit(20); }} />
          <Field label="Visit date filter" value={dateFilter} onChange={(value) => { setDateFilter(value); setHistoryLimit(20); }} placeholder="YYYY-MM-DD" maxLength={10} />
          <Choice label="Location filter" value={locationFilter || 'All locations'} choices={['All locations', ...communities]}
            onChange={(value) => { setLocationFilter(value === 'All locations' ? '' : value); setHistoryLimit(20); }} />
        </> : null}
        {visibleReports.length ? visibleReports.slice(0, historyLimit).map((report) => (
          <View style={styles.reportRow} key={report.id}>
            <View style={styles.reportMain}>
              <Text style={styles.reportProject} selectable>{report.project}</Text>
              <Text style={styles.reportMeta} selectable>{report.entryType} · {report.community} · {report.visitDate}</Text>
              <Text style={styles.reportReview} selectable>{reviewStatusLabel[report.reviewStatus]}</Text>
              {report.photosStatus === 'uploaded' && <Text style={styles.reportMeta} selectable>Photos synced for admin review</Text>}
              {report.photosStatus === 'pending' || report.photosStatus === 'local-only' ? <Text style={styles.reportMeta} selectable>Photos waiting to sync</Text> : null}
              {report.syncStatus === 'synced' ? <Text style={styles.reportMeta} selectable>Report ID: {report.id}</Text> : null}
            </View>
            <View style={styles.reportActions}>
              <Text style={styles.reportStatus} selectable>{historyTab === 'synced' ? 'In team database'
                : report.syncStatus === 'synced' ? 'Report received'
                : report.syncStatus === 'local-only' ? 'Saved on this device'
                : report.syncStatus === 'conflict' ? 'Conflict sent to admin review'
                : report.syncStatus === 'blocked' ? 'Saved locally · sync needs attention' : 'Waiting to sync'}</Text>
            </View>
          </View>
        )) : <Text style={styles.emptyQueue} selectable>{tabReports.length ? 'No reports match these filters.'
          : historyTab === 'waiting' ? 'No reports waiting to sync.' : 'Fully synced reports will appear here.'}</Text>}
        {visibleReports.length > historyLimit ? <Pressable style={styles.queueButton} accessibilityRole="button" onPress={() => setHistoryLimit((limit) => limit + 20)}>
          <Text style={styles.queueButtonText}>Show more reports</Text>
        </Pressable> : null}
        </> : null}
        <Text style={styles.safetyNote} selectable>Use fictional reports and photos for the preview.</Text>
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
  formCard: { gap: spacing.lg, padding: spacing.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator, borderRadius: radius.lg, backgroundColor: colors.surface },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  step: { width: size.step, height: size.step, borderRadius: radius.md, backgroundColor: colors.goldSurface, alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' },
  stepText: { ...type.micro, color: colors.goldInk, fontWeight: '700' },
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
  metricsCard: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.canvas },
  photoButton: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator, borderStyle: 'dashed', borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.surface, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  photoPlus: { width: size.step, height: size.step, borderRadius: radius.md, backgroundColor: colors.surfaceSoft, textAlign: 'center', textAlignVertical: 'center', color: colors.brandMuted, ...type.heading, overflow: 'hidden' },
  photoButtonCopy: { flex: 1, gap: spacing.xs },
  photoButtonTitle: { ...type.label, color: colors.text, fontWeight: '600' },
  photoButtonDetail: { ...type.caption, color: colors.muted },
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
  historyTabs: { flexDirection: 'row', gap: spacing.xs },
  historyTab: { flex: 1, minHeight: size.control, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: colors.separator, padding: spacing.sm },
  historyTabSelected: { borderBottomColor: colors.brand, backgroundColor: colors.surfaceSoft },
  historyTabText: { ...type.caption, color: colors.muted, textAlign: 'center' },
  historyTabTextSelected: { color: colors.brand, fontWeight: '700' },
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
