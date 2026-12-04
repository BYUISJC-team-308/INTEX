import { DefaultTheme, ThemeProvider, Stack } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { colors, type } from '@/theme';

const initializeDatabase = async (db: SQLiteDatabase) => {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS field_reports (
      id TEXT PRIMARY KEY NOT NULL,
      created_at INTEGER NOT NULL,
      project TEXT NOT NULL,
      community TEXT NOT NULL,
      visit_date TEXT NOT NULL,
      pillar TEXT NOT NULL,
      entry_type TEXT NOT NULL,
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'on-device',
      sync_status TEXT NOT NULL DEFAULT 'local-only',
      photos_status TEXT NOT NULL DEFAULT 'local-only',
      synced_at INTEGER,
      owner_id TEXT
    );
    CREATE TABLE IF NOT EXISTS field_report_edits (
      owner_id TEXT NOT NULL,
      report_id TEXT NOT NULL,
      snapshot TEXT NOT NULL,
      draft TEXT,
      operation_id TEXT,
      edit_status TEXT,
      PRIMARY KEY (owner_id, report_id)
    );
  `);

  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(field_reports)');
  const existingColumns = new Set(columns.map((column) => column.name));
  if (!existingColumns.has('owner_id')) {
    await db.execAsync("ALTER TABLE field_reports ADD COLUMN owner_id TEXT");
  }
  if (!existingColumns.has('sync_status')) {
    await db.execAsync("ALTER TABLE field_reports ADD COLUMN sync_status TEXT NOT NULL DEFAULT 'local-only'");
  }
  if (!existingColumns.has('photos_status')) {
    await db.execAsync("ALTER TABLE field_reports ADD COLUMN photos_status TEXT NOT NULL DEFAULT 'local-only'");
  }
  if (!existingColumns.has('synced_at')) {
    await db.execAsync('ALTER TABLE field_reports ADD COLUMN synced_at INTEGER');
  }
};

export default function RootLayout() {
  return (
    <ThemeProvider value={DefaultTheme}>
      <SQLiteProvider databaseName="srca-field-notes.db" onInit={initializeDatabase}>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.brand },
            headerTintColor: colors.onBrand,
            headerTitle: 'SR AND C FIELD NOTES',
            headerTitleStyle: type.navigation,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.canvas },
          }}
        />
      </SQLiteProvider>
    </ThemeProvider>
  );
}
