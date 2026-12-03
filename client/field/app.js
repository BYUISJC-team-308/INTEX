import './style.css';
import {
  entryTypes, fieldLabels, localReportDate, metricFields, metrics, photoLimit, pillars, reportFormError, reportSchemaVersion,
} from '../../server/lib/report-fields.mjs';
import { openReports } from './storage.js';

const byId = (id) => document.getElementById(id);
const form = byId('reportForm');
const fields = form.elements;
const sessionKey = 'srca.field.session';
let locked = false;
const sessionAge = 8 * 60 * 60 * 1000;
const mutableRoles = ['editor', 'admin'];
let account;
let storage;
let reports = [];
let photos = [];
let coordinates = null;
let locating = false;
let locationRequest = 0;
let photoLoads = 0;
let saving = false;
let syncing = false;
let refreshAccount;
let checkedAccount = false;
let installPrompt;
let visibleReports = 20;

function option(value, label = value) {
  return new Option(label, value);
}

function text(tag, value, className) {
  const element = document.createElement(tag);
  element.textContent = value;
  if (className) element.className = className;
  return element;
}

function readOfflineAccount() {
  try {
    const value = JSON.parse(localStorage.getItem(sessionKey));
    return value?.staffId && mutableRoles.includes(value.role) && value.until > Date.now() ? value : null;
  } catch {
    return null;
  }
}

function updateOfflineAccount(value) {
  try {
    if (value) localStorage.setItem(sessionKey, JSON.stringify(value));
    else localStorage.removeItem(sessionKey);
  } catch {
    // A browser can block local storage. Staff can still work in a verified session.
  }
}

function showAccount() {
  const canRecord = Boolean(account && mutableRoles.includes(account.role));
  byId('connection').textContent = navigator.onLine ? 'Online' : 'Offline';
  byId('workspace').hidden = !canRecord;
  byId('signOut').hidden = !canRecord;
  byId('accountStatus').textContent = canRecord
    ? (account.csrfToken ? 'Staff signed in' : 'Offline access · saved reports will send after sign-in is verified')
    : !checkedAccount ? 'Checking staff access…'
    : account ? 'This staff account has viewing access. An editor or admin can create reports.'
    : navigator.onLine ? 'Sign in through the staff portal to create reports.' : 'Connect and sign in before creating reports.';
}

async function checkAccount() {
  if (refreshAccount) return refreshAccount;
  refreshAccount = (async () => {
    const former = account?.staffId;
    let next = null;
    try {
      if (!navigator.onLine) throw new Error();
      const response = await fetch('/api/staff/session', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (response.ok) {
        next = await response.json();
        updateOfflineAccount(mutableRoles.includes(next.role)
          ? { staffId: next.staffId, role: next.role, until: Date.now() + sessionAge } : null);
      } else if (response.status === 401 || response.status === 403) {
        updateOfflineAccount(null);
      } else {
        next = readOfflineAccount();
      }
    } catch {
      next = readOfflineAccount();
    }
    if (locked) return;
    account = next;
    if (former && former !== next?.staffId) resetForm();
    checkedAccount = true;
    showAccount();
    await loadReports();
  })().finally(() => { refreshAccount = null; });
  return refreshAccount;
}

async function loadReports() {
  if (!storage || !account || !mutableRoles.includes(account.role)) {
    reports = [];
    renderReports();
    return;
  }
  const staffId = account.staffId;
  const saved = await storage.forOwner(staffId);
  if (account?.staffId !== staffId) return;
  reports = saved.sort((a, b) => b.createdAt - a.createdAt);
  renderReports();
}

function renderReports() {
  const location = byId('locationFilter');
  const selection = location.value;
  const locations = [...new Set(reports.map((report) => report.community))].sort((a, b) => a.localeCompare(b));
  location.replaceChildren(option('', 'All locations'), ...locations.map((name) => option(name)));
  location.value = locations.includes(selection) ? selection : '';
  const query = byId('search').value.trim().toLowerCase();
  const date = byId('dateFilter').value;
  const filtered = reports.filter((report) => (!location.value || location.value === report.community)
    && (!date || report.visitDate === date)
    && [report.project, report.community, report.entryType, report.id].some((value) => value.toLowerCase().includes(query)));
  byId('reportCount').textContent = filtered.length
    ? `${filtered.length} ${filtered.length === 1 ? 'report' : 'reports'}`
    : reports.length ? 'No saved reports match these filters.' : 'Your saved reports will appear here.';
  byId('moreReports').hidden = filtered.length <= visibleReports;
  byId('reports').replaceChildren(...filtered.slice(0, visibleReports).map((report) => {
    const item = document.createElement('li');
    item.append(
      text('strong', report.project),
      text('span', `${report.entryType} · ${report.community} · ${report.visitDate}`),
      text('span', report.synced ? `In staff review · ${report.reviewStatus} · ${report.id}`
        : report.blocked ? 'Saved on this device · contact staff support for this report' : 'Saved on this device · waiting to sync'),
    );
    if (report.photoCount) item.append(text('span', report.photosSynced ? 'Photos synced for admin review.' : 'Photos waiting to sync.'));
    return item;
  }));
}

function showFields() {
  const other = fields.pillar.value === 'Other';
  fields.otherPillar.closest('label').hidden = !other;
  fields.otherPillar.required = other;
  const story = fields.entryType.value === 'Story';
  fields.storyNames.closest('label').hidden = !story;
  fields.storyNames.required = story;
  byId('entryDescription').textContent = entryTypes[fields.entryType.value];
  const active = metricFields[fields.entryType.value];
  for (const key of Object.keys(metrics)) {
    fields[key].closest('label').hidden = !active.includes(key);
    fields[key].required = key === 'peopleServed' && active.includes(key);
  }
  fields.photos.disabled = !fields.consent.checked || photos.length >= photoLimit || photoLoads > 0;
}

function updateLocation() {
  byId('locationButton').disabled = locating;
  byId('locationText').textContent = locating ? 'Finding your location…' : coordinates
    ? [fields.community.value.trim(), coordinates.latitude.toFixed(5) + ', ' + coordinates.longitude.toFixed(5)].filter(Boolean).join(' · ')
    : 'GPS unavailable? Enter the community above. You can still save the report.';
}

function captureLocation() {
  if (!account || locating || !navigator.geolocation) return;
  locating = true;
  const request = ++locationRequest;
  updateLocation();
  const finish = (result) => {
    if (request !== locationRequest) return;
    if (result) coordinates = result;
    locating = false;
    updateLocation();
  };
  navigator.geolocation.getCurrentPosition(({ coords }) => finish({ latitude: coords.latitude, longitude: coords.longitude }),
    () => finish(null), { enableHighAccuracy: false, timeout: 9000, maximumAge: 0 });
}

async function autoCaptureLocation() {
  try {
    const permission = await navigator.permissions?.query({ name: 'geolocation' });
    if (permission?.state === 'granted' && !coordinates) captureLocation();
  } catch {
    // Staff can always request location from the form.
  }
}

function removePhoto(index) {
  const [photo] = photos.splice(index, 1);
  URL.revokeObjectURL(photo.url);
  showPhotos();
  showFields();
}

function showPhotos() {
  byId('photoList').replaceChildren(...photos.map((photo, index) => {
    const card = document.createElement('article');
    const image = new Image();
    image.alt = `Selected photo ${index + 1}`;
    image.src = photo.url;
    const names = document.createElement('textarea');
    names.value = photo.names;
    names.maxLength = 600;
    names.rows = 2;
    names.required = true;
    names.placeholder = 'Enter “No people shown” if applicable';
    names.addEventListener('input', () => { photo.names = names.value; });
    const label = text('label', `Photo ${index + 1} · ${fieldLabels.photoNames}`);
    label.append(names);
    const remove = text('button', `Remove photo ${index + 1}`);
    remove.type = 'button';
    remove.addEventListener('click', () => removePhoto(index));
    card.append(image, label, remove);
    return card;
  }));
}

async function resizePhoto(file, maxEdge = 1280) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', .72));
    if (!blob) throw new Error();
    return blob.size <= 921600 ? blob : resizePhoto(blob, 800);
  } finally {
    bitmap.close();
  }
}

function resetForm() {
  form.reset();
  fields.visitDate.value = localReportDate();
  for (const photo of photos) URL.revokeObjectURL(photo.url);
  photos = [];
  coordinates = null;
  locating = false;
  locationRequest++;
  showFields();
  showPhotos();
  updateLocation();
  void autoCaptureLocation();
}

async function saveReport(event) {
  event.preventDefault();
  if (saving || photoLoads || !account || !mutableRoles.includes(account.role)) return;
  const values = new FormData(form);
  const value = (key) => String(values.get(key) ?? '').trim();
  const details = Object.fromEntries(['project', 'community', 'visitDate', 'pillar', 'entryType']
    .map((key) => [key, value(key)]));
  const payload = {
    schemaVersion: reportSchemaVersion,
    notes: value('notes'),
    consent: fields.consent.checked,
    otherPillar: value('otherPillar'),
    storyNames: value('storyNames'),
    photoNames: photos.map((photo) => photo.names.trim()),
    coordinates,
    ...Object.fromEntries(metricFields[details.entryType].map((key) => [key, value(key)])),
  };
  const error = reportFormError(details, payload, photos.length);
  if (error) {
    byId('feedback').textContent = error;
    return;
  }
  const report = {
    ...details, id: crypto.randomUUID(), ownerId: account.staffId, createdAt: Date.now(),
    payload, photoCount: photos.length, photos: photos.map((photo) => photo.blob),
  };
  saving = true;
  const saveButton = form.querySelector('[type="submit"]');
  saveButton.disabled = true;
  try {
    await storage.save(report);
  } catch {
    byId('feedback').textContent = 'This report could not be saved. Your entries are still here.';
    return;
  } finally {
    saving = false;
    saveButton.disabled = false;
  }
  resetForm();
  byId('feedback').textContent = 'Report saved on this device.';
  await loadReports();
  void syncReports();
}

async function syncReports() {
  if (syncing || !storage || !account?.csrfToken || !mutableRoles.includes(account.role) || !navigator.onLine) return;
  const { staffId, csrfToken } = account;
  syncing = true;
  try {
    const waiting = (await storage.forOwner(staffId)).filter((report) => !report.blocked && (!report.synced || (report.photoCount && !report.photosSynced)));
    for (const report of waiting) {
      if (account?.staffId !== staffId) break;
      const { photos: localPhotos, ...data } = report;
      const response = await fetch('/api/field/web/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
        body: JSON.stringify({ ...data, photoSync: true }),
        signal: AbortSignal.timeout(12000),
      });
      if (response.status === 401 || response.status === 403) {
        await checkAccount();
        break;
      }
      if (response.status >= 500 || response.status === 429) break;
      if (response.ok) {
        const result = await response.json();
        if (result.report?.id !== report.id) break;
        let complete = true;
        const uploaded = result.report.uploaded ?? [];
        for (let index = 0; index < report.photoCount; index++) {
          if (uploaded.includes(index + 1)) continue;
          const photo = localPhotos?.[index];
          if (!photo || account?.staffId !== staffId) { complete = false; break; }
          try {
            const blob = photo.size > 921600 ? await resizePhoto(photo, 800) : photo;
            const upload = await fetch('/api/field/web/reports/' + report.id + '/photos/' + (index + 1), {
              method: 'PUT', headers: { 'Content-Type': blob.type, 'X-CSRF-Token': csrfToken },
              body: blob, signal: AbortSignal.timeout(45000),
            });
            if (!upload.ok) { complete = false; break; }
          } catch { complete = false; break; }
        }
        await storage.save({ ...report, synced: true, photosSynced: complete, reviewStatus: result.report.review_status ?? 'pending' });
      } else {
        await storage.save({ ...report, blocked: true });
      }
    }
  } catch {
    // The next reconnect, focus, or timed sync retries the same device ID.
  } finally {
    syncing = false;
    await loadReports();
  }
}

for (const label of document.querySelectorAll('[data-label]')) label.prepend(text('span', fieldLabels[label.dataset.label]));
fields.consent.nextElementSibling.textContent = fieldLabels.consent;
fields.entryType.setAttribute('aria-describedby', 'entryDescription');
fields.pillar.append(...pillars.map((name) => option(name)));
fields.entryType.append(...Object.keys(entryTypes).map((name) => option(name)));
for (const [key, metric] of Object.entries(metrics)) {
  const label = text('label', metric.label);
  const input = document.createElement('input');
  input.name = key;
  input.inputMode = metric.whole ? 'numeric' : 'decimal';
  input.maxLength = 32;
  label.append(input);
  byId('metrics').append(label);
}
for (const key of ['pillar', 'entryType', 'consent']) fields[key].addEventListener('change', showFields);
fields.community.addEventListener('input', updateLocation);
fields.photos.addEventListener('change', async () => {
  if (!fields.consent.checked) return;
  const files = [...fields.photos.files].slice(0, photoLimit - photos.length);
  const owner = account?.staffId;
  fields.photos.value = '';
  photoLoads++;
  showFields();
  for (const file of files) {
    try {
      const blob = await resizePhoto(file);
      if (owner !== account?.staffId || !fields.consent.checked) break;
      photos.push({ blob, url: URL.createObjectURL(blob), names: '' });
    } catch {
      byId('feedback').textContent = 'An image could not be opened. Try another photo.';
    }
  }
  photoLoads--;
  showPhotos();
  showFields();
});
form.addEventListener('submit', (event) => void saveReport(event));
for (const id of ['search', 'dateFilter', 'locationFilter']) byId(id).addEventListener('input', () => {
  visibleReports = 20;
  renderReports();
});
byId('moreReports').addEventListener('click', () => { visibleReports += 20; renderReports(); });
byId('locationButton').addEventListener('click', captureLocation);
byId('signOut').addEventListener('click', async () => {
  locked = true;
  const token = account?.csrfToken;
  updateOfflineAccount(null);
  account = null;
  resetForm();
  showAccount();
  await loadReports();
  if (!token) {
    byId('accountStatus').textContent = 'Field Notes is locked in this window. Finish signing out in the staff portal when connected.';
    return;
  }
  try {
    const response = await fetch('/api/staff/logout', { method: 'POST', headers: { 'X-CSRF-Token': token } });
    if (response.ok) window.location.assign('/api/auth/logout');
    else throw new Error();
  } catch {
    byId('accountStatus').textContent = 'Field Notes is locked on this device. Open the staff portal to finish signing out.';
  }
});
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  byId('install').hidden = false;
});
byId('install').addEventListener('click', async () => {
  if (!installPrompt) return;
  await installPrompt.prompt();
  installPrompt = null;
  byId('install').hidden = true;
});
window.addEventListener('offline', () => {
  account = locked ? null : readOfflineAccount();
  showAccount();
});
window.addEventListener('storage', (event) => {
  if (event.key === sessionKey && !event.newValue) {
    account = null;
    resetForm();
    showAccount();
    void loadReports();
  }
});
async function reconnect() {
  await checkAccount();
  await autoCaptureLocation();
  await syncReports();
}
window.addEventListener('online', () => void reconnect());
window.addEventListener('focus', () => void reconnect());
window.setInterval(() => {
  if (navigator.onLine && !document.hidden && account) void reconnect();
}, 30000);
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/field/service-worker.js').catch(() => {});
}
resetForm();
showAccount();
try {
  storage = await openReports();
  await reconnect();
} catch {
  byId('accountStatus').textContent = 'Local report storage is unavailable. Open Field Notes in a browser that allows local storage.';
}
