import { randomUUID } from 'expo-crypto';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { apiUrl } from '@/auth/cognito';
import { colors, radius, size, spacing, type } from '@/theme';
import { fieldLabels, metricFields, metrics, pillars } from '../../../server/lib/report-fields.mjs';
import type { EntryType } from '../../../server/lib/report-fields.mjs';

type Metric = keyof typeof metrics;
type Fields = Record<Metric | 'project' | 'community' | 'visitDate' | 'pillar' | 'otherPillar' | 'notes', string>;
type Snapshot = {
  id: string;
  fields: Fields;
  entryType: EntryType;
  revision: number;
  editable: boolean;
  conflictStatus: 'open' | 'resolved_existing' | 'resolved_incoming' | null;
};
type EditForm = Snapshot & { blockedOperationId?: string };
type CachedEdit = {
  report_id: string;
  snapshot: string;
  draft: string | null;
  operation_id: string | null;
  edit_status: 'queued' | 'conflict' | 'blocked' | null;
};
type Props = {
  owner: string;
  online: boolean;
  getAccessToken: () => Promise<string | null>;
};

async function request(id: string, token: string, options?: RequestInit, operation?: string | null) {
  const query = operation ? '?operationId=' + encodeURIComponent(operation) : '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(apiUrl + '/api/field/reports/' + encodeURIComponent(id) + '/edit' + query, {
      ...options,
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      signal: controller.signal,
    });
    return { status: response.status, body: await response.json() };
  } finally {
    clearTimeout(timer);
  }
}

function EditButton({ label, onPress, disabled = false }: {
  label: string; onPress: () => void; disabled?: boolean;
}) {
  return <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
    style={[styles.button, disabled && styles.disabled]}><Text style={styles.buttonText}>{label}</Text></Pressable>;
}

export function OfflineReportEdits({ owner, online, getAccessToken }: Props) {
  const db = useSQLiteContext();
  const [rows, setRows] = useState<CachedEdit[]>([]);
  const [reportId, setReportId] = useState('');
  const [editing, setEditing] = useState<EditForm | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const refresh = useCallback(async () => {
    const cached = await db.getAllAsync<CachedEdit>('SELECT * FROM field_report_edits WHERE owner_id = ? ORDER BY report_id DESC', owner);
    if (mounted.current) setRows(cached);
  }, [db, owner]);
  useEffect(() => {
    void refresh().catch(() => setMessage('Could not open offline report storage.'));
  }, [refresh]);

  const sync = useCallback(async () => {
    if (!online || !apiUrl || running.current) return;
    running.current = true;
    try {
      const token = await getAccessToken();
      if (!token || !mounted.current) return;
      const queued = await db.getAllAsync<CachedEdit>(
        "SELECT * FROM field_report_edits WHERE owner_id = ? AND edit_status = 'queued'", owner,
      );
      for (const row of queued) {
        if (!mounted.current) break;
        const snapshot: Snapshot = JSON.parse(row.snapshot);
        if (!row.draft || !row.operation_id) continue;
        const fields: Fields = JSON.parse(row.draft);
        const { status, body } = await request(row.report_id, token, {
          method: 'PATCH', body: JSON.stringify({ operationId: row.operation_id, baseRevision: snapshot.revision, fields }),
        });
        if (status === 200 && Number.isInteger(body.revision)) {
          await db.runAsync(`
            UPDATE field_report_edits SET snapshot = ?, draft = NULL, operation_id = NULL, edit_status = NULL
            WHERE owner_id = ? AND report_id = ? AND operation_id = ?
          `, JSON.stringify({ ...snapshot, fields, revision: body.revision }), owner, row.report_id, row.operation_id);
        } else if (status === 409 && body.error === 'report_edit_conflict') {
          await db.runAsync("UPDATE field_report_edits SET edit_status = 'conflict' WHERE owner_id = ? AND report_id = ? AND operation_id = ?",
            owner, row.report_id, row.operation_id);
        } else if ([400, 404, 409, 422].includes(status)) {
          await db.runAsync("UPDATE field_report_edits SET edit_status = 'blocked' WHERE owner_id = ? AND report_id = ? AND operation_id = ?",
            owner, row.report_id, row.operation_id);
        } else {
          break;
        }
      }
    } catch {
      // The same operation ID is retried when the connection returns.
    } finally {
      running.current = false;
      await refresh().catch(() => {});
    }
  }, [db, getAccessToken, online, owner, refresh]);

  useEffect(() => {
    if (!online) return;
    void sync();
    const retry = setInterval(() => void sync(), 30000);
    const resume = AppState.addEventListener('change', state => {
      if (state === 'active') void sync();
    });
    return () => { clearInterval(retry); resume.remove(); };
  }, [online, sync]);

  const load = async (id: string, row?: CachedEdit) => {
    if (busy || editing) return;
    if (!online) {
      setMessage('Connect to download or refresh a report for offline editing.');
      return;
    }
    if (!/^[A-Za-z0-9_-]{8,100}$/.test(id)) {
      setMessage('Enter the report ID shown in the synced report history.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const token = await getAccessToken();
      if (!token) {
        setMessage('Sign in online to download the report.');
        return;
      }
      const { status, body } = await request(id, token, undefined, row?.operation_id);
      if (status !== 200 || body.id !== id) {
        setMessage(status === 404 ? 'This report is unavailable to this staff account.' : 'Could not download the report. Try again when connected.');
        return;
      }
      const snapshot: Snapshot = body;
      if (row?.edit_status === 'conflict' && !snapshot.conflictStatus?.startsWith('resolved_')) {
        setMessage('Admin review is still pending. Your offline edit is saved.');
        return;
      }
      const result = await db.runAsync(`
        INSERT INTO field_report_edits (owner_id, report_id, snapshot) VALUES (?, ?, ?)
        ON CONFLICT(owner_id, report_id) DO UPDATE
        SET snapshot = excluded.snapshot, draft = NULL, operation_id = NULL, edit_status = NULL
        WHERE field_report_edits.operation_id IS ?
      `, owner, id, JSON.stringify(snapshot), row?.operation_id ?? null);
      await refresh();
      if (result.changes) {
        setReportId('');
        setMessage(snapshot.editable ? 'Report saved for offline editing.' : 'Report downloaded. Review has already started.');
      } else {
        setMessage('An offline edit is already saved for this report.');
      }
    } catch {
      setMessage('Could not download the report. Your saved edits are still on this device.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!editing || busy) return;
    const { id, fields } = editing;
    const date = new Date(fields.visitDate + 'T00:00:00Z');
    if (!fields.project.trim() || !fields.community.trim()
      || !/^\d{4}-\d{2}-\d{2}$/.test(fields.visitDate) || !Number.isFinite(date.getTime())
      || date.toISOString().slice(0, 10) !== fields.visitDate) {
      setMessage('Enter the project, community, and a valid visit date.');
      return;
    }
    const requiredMetrics = metricFields[editing.entryType];
    if (requiredMetrics.length && !requiredMetrics.some(key => fields[key].trim())) {
      setMessage('Enter at least one report metric.');
      return;
    }
    for (const key of requiredMetrics) {
      const value = fields[key].trim();
      const pattern = metrics[key].whole ? /^\d+$/ : /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/;
      if (value && (!pattern.test(value) || Number(value) > 9999999999.99)) {
        setMessage('Enter a valid value for ' + metrics[key].label + '.');
        return;
      }
    }
    if (fields.pillar === 'Other' && !fields.otherPillar.trim()) {
      setMessage('Describe the other impact pillar.');
      return;
    }
    setBusy(true);
    try {
      const result = await db.runAsync(`
        UPDATE field_report_edits SET draft = ?, operation_id = ?, edit_status = 'queued'
        WHERE owner_id = ? AND report_id = ? AND operation_id IS ?
          AND (edit_status IS NULL OR edit_status = 'blocked')
      `, JSON.stringify(Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value.trim()]))),
      randomUUID(), owner, id, editing.blockedOperationId ?? null);
      if (!result.changes) {
        setMessage('This report already has a saved edit.');
        return;
      }
      setEditing(null);
      setMessage('Edit saved on this device.');
      await refresh();
      void sync();
    } catch {
      setMessage('Could not save the edit. Try again when storage is available.');
    } finally {
      setBusy(false);
    }
  };

  const input = (key: keyof Fields, label: string, maxLength: number, multiline = false) => editing && (
    <View key={key}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} style={styles.input} value={editing.fields[key]} maxLength={maxLength}
        multiline={multiline} onChangeText={value => setEditing({ ...editing, fields: { ...editing.fields, [key]: value } })} />
    </View>
  );

  return <View style={styles.panel}>
    <Text style={styles.title}>Offline report editing</Text>
    {editing ? <>
      {input('project', fieldLabels.project, 160)}
      {input('community', fieldLabels.community, 160)}
      {input('visitDate', fieldLabels.visitDate, 10)}
      <Text style={styles.label}>{fieldLabels.pillar}</Text>
      <View style={styles.pillars}>{pillars.map(pillar => (
        <Pressable key={pillar} style={[styles.pillar, editing.fields.pillar === pillar && styles.selected]}
          accessibilityRole="button" accessibilityState={{ selected: editing.fields.pillar === pillar }}
          onPress={() => setEditing({ ...editing, fields: { ...editing.fields, pillar } })}>
          <Text style={styles.label}>{pillar}</Text>
        </Pressable>
      ))}</View>
      {editing.fields.pillar === 'Other' ? input('otherPillar', fieldLabels.otherPillar, 160) : null}
      {(metricFields[editing.entryType] ?? []).map(key => input(key, metrics[key].label, 32))}
      {input('notes', fieldLabels.notes, 3000, true)}
      <EditButton label="Save offline edit" onPress={() => void save()} disabled={busy} />
      <EditButton label="Cancel edit" onPress={() => setEditing(null)} disabled={busy} />
    </> : <>
      <Text style={styles.label}>Download a synced report by ID before going offline.</Text>
      <TextInput accessibilityLabel="Report ID" placeholder="Report ID" placeholderTextColor={colors.placeholder}
        style={styles.input} value={reportId} onChangeText={setReportId} autoCapitalize="none" autoCorrect={false} maxLength={100} />
      <EditButton label="Download report" onPress={() => {
        const id = reportId.trim();
        const row = rows.find(item => item.report_id === id);
        if (row?.edit_status) setMessage('An offline edit is already saved for this report.');
        else void load(id, row);
      }} disabled={busy || !online} />
      {rows.map(row => {
        const snapshot: Snapshot = JSON.parse(row.snapshot);
        const draft: Fields | null = row.draft ? JSON.parse(row.draft) : null;
        return <View key={row.report_id} style={styles.report}>
          <Text style={styles.title}>{draft?.project ?? snapshot.fields.project}</Text>
          <Text style={styles.label}>{row.report_id}</Text>
          {row.edit_status === 'queued' ? <Text style={styles.label}>Edit waiting to sync</Text> : null}
          {row.edit_status === 'conflict' ? <>
            <Text style={styles.label}>Conflict sent to admin review</Text>
            <EditButton label="Check conflict resolution" onPress={() => void load(row.report_id, row)} disabled={busy || !online} />
          </> : null}
          {row.edit_status === 'blocked' ? <Text style={styles.label}>Edit saved locally. Sync needs attention.</Text> : null}
          {row.edit_status === 'blocked' && draft && row.operation_id ? <EditButton label="Revise saved edit" onPress={() => {
            setMessage('');
            setEditing({ ...snapshot, fields: draft, blockedOperationId: row.operation_id ?? undefined });
          }} disabled={busy} /> : null}
          {draft && row.edit_status !== 'queued' ? <Text style={styles.label} selectable>{draft.notes}</Text> : null}
          {!row.edit_status && snapshot.editable ? <EditButton label="Edit report" onPress={() => {
            setMessage('');
            setEditing(snapshot);
          }} disabled={busy} /> : null}
          {!row.edit_status ? <EditButton label="Refresh report" onPress={() => void load(row.report_id, row)} disabled={busy || !online} /> : null}
        </View>;
      })}
    </>}
    {message ? <Text style={styles.label} accessibilityLiveRegion="polite">{message}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  panel: { backgroundColor: colors.surface, borderColor: colors.separator, borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  title: { ...type.heading, color: colors.brand },
  label: { ...type.body, color: colors.text },
  input: { ...type.body, color: colors.text, borderColor: colors.separator, borderWidth: 1, borderRadius: radius.sm, minHeight: size.control, padding: spacing.sm },
  button: { backgroundColor: colors.brand, minHeight: size.control, borderRadius: radius.sm, justifyContent: 'center', paddingHorizontal: spacing.md },
  buttonText: { ...type.button, color: colors.onBrand },
  disabled: { opacity: 0.5 },
  report: { borderTopWidth: 1, borderTopColor: colors.separator, paddingTop: spacing.sm, gap: spacing.sm },
  pillars: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  pillar: { borderColor: colors.separator, borderWidth: 1, borderRadius: radius.sm, minHeight: size.control, justifyContent: 'center', paddingHorizontal: spacing.sm },
  selected: { backgroundColor: colors.surfaceSoft, borderColor: colors.brand },
});
