import React, { useState } from 'react';
import { readSamplePhoto, websitePages } from './sampleWebsite.js';

function PermissionFields({ records, onChange, label }) {
  function update(id, change) {
    onChange(records.map((record) => record.id === id ? { ...record, ...change } : record));
  }

  return <fieldset className="editor-permissions">
    <legend>{label}</legend>
    {records.map((record, index) => <fieldset className="editor-permission" key={record.id}>
      <legend>Permission {index + 1}</legend>
      <div className="editor-fields">
        <label>Person shown or content covered
          <input value={record.person} onChange={(event) => update(record.id, { person: event.target.value })} />
        </label>
        <label>{record.isMinor ? 'Guardian who gave consent' : 'Who gave permission'}
          <input value={record.giver} onChange={(event) => update(record.id, { giver: event.target.value })} />
        </label>
        <label>Date permission was given
          <input type="date" value={record.date} onInput={(event) => update(record.id, { date: event.target.value })} />
        </label>
      </div>
      <label className="editor-check"><input type="checkbox" checked={record.isMinor}
        onChange={(event) => update(record.id, { isMinor: event.target.checked, guardianConfirmed: false })} /> This person is a child</label>
      {record.isMinor && <label className="editor-check"><input type="checkbox" checked={record.guardianConfirmed}
        onChange={(event) => update(record.id, { guardianConfirmed: event.target.checked })} /> I recorded permission from their guardian</label>}
      <button type="button" onClick={() => onChange(records.filter(({ id }) => id !== record.id))}>Remove permission {index + 1}</button>
    </fieldset>)}
    <button type="button" onClick={() => onChange([...records, {
      id: crypto.randomUUID(), person: '', giver: '', date: '', isMinor: false, guardianConfirmed: false,
    }])}>Add permission record</button>
  </fieldset>;
}

export function WebsiteContentForm({ item, value, onChange, onClose, onPreview, onSave }) {
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const set = (field, next) => onChange({ ...value, [field]: next });

  async function addPhotos(event, replacementId) {
    const files = Array.from(event.target.files);
    event.target.value = '';
    if (!files.length) return;
    setReading(true);
    setError('');
    try {
      const photos = await Promise.all(files.map(readSamplePhoto));
      set('images', replacementId
        ? value.images.map((photo) => photo.id === replacementId ? photos[0] : photo)
        : [...value.images, ...photos]);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setReading(false);
    }
  }

  function editPhoto(id, change) {
    set('images', value.images.map((photo) => photo.id === id ? { ...photo, ...change } : photo));
  }

  const isStory = item.kind === 'story';
  return <form className="admin-panel admin-form site-editor-form" onSubmit={(event) => {
    event.preventDefault();
    onSave('Draft');
  }}>
    <h3>{item.published || item.draft ? 'Edit content' : 'Add content'}</h3>
    {error && <p role="alert">{error}</p>}
    <fieldset className="editor-form-fields" disabled={reading}>
      <label>Title<input autoFocus maxLength={120} value={value.title} onChange={(event) => set('title', event.target.value)} /></label>
      <label>{isStory ? 'Post text' : 'Page text'}
        <textarea rows={5} value={value.body} onChange={(event) => set('body', event.target.value)} />
      </label>
      {item.kind === 'profile' && <div className="editor-fields">
        <label>Employees<input type="number" min="0" step="1" value={value.employees ?? ''} onChange={(event) => set('employees', event.target.value)} /></label>
        <label>Start date<input type="date" value={value.startDate ?? ''} onInput={(event) => set('startDate', event.target.value)} /></label>
        <label>Progress toward sustainability<input value={value.progress ?? ''} onChange={(event) => set('progress', event.target.value)} /></label>
      </div>}
      <div className="editor-fields">
        <label>Button text (optional)
          <input value={value.linkLabel ?? ''} onChange={(event) => set('linkLabel', event.target.value)} />
        </label>
        <label>Button opens
          <select value={value.linkPage ?? ''} onChange={(event) => set('linkPage', event.target.value)}>
            <option value="">Choose a page</option>
            {Object.entries(websitePages).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
      </div>
      {isStory && <PermissionFields label="Story permission" records={value.consent} onChange={(next) => set('consent', next)} />}
      <fieldset className="editor-photos">
        <legend>Photos</legend>
        <p>Record permission for each person shown. For a photo without people, record who authorized its use.</p>
        {value.images.map((photo, index) => <fieldset className="editor-photo-edit" key={photo.id}>
          <legend>Photo {index + 1}</legend>
          <img src={photo.src} alt={photo.alt || 'Selected sample photo'} />
          <label>Photo description for screen readers
            <input value={photo.alt} onChange={(event) => editPhoto(photo.id, { alt: event.target.value })} />
          </label>
          <PermissionFields label="Photo permission" records={photo.consent} onChange={(next) => editPhoto(photo.id, { consent: next })} />
          <label>Replace photo {index + 1}
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => addPhotos(event, photo.id)} />
          </label>
          <button type="button" onClick={() => set('images', value.images.filter(({ id }) => id !== photo.id))}>Remove photo {index + 1} from draft</button>
        </fieldset>)}
        <label>Add photos
          <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={(event) => addPhotos(event)} />
        </label>
      </fieldset>
      <div className="admin-actions">
        <button className="admin-primary">Save draft</button>
        <button type="button" onClick={() => onSave('In review')}>Submit for review</button>
        <button type="button" onClick={onPreview}>Preview changes</button>
        <button type="button" onClick={onClose}>Cancel</button>
      </div>
    </fieldset>
    {reading && <p role="status">Preparing photos…</p>}
  </form>;
}
