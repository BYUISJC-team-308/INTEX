import React, { useState } from 'react';
import { readSamplePhoto } from './sampleWebsite.js';
import { publicRoutes } from '../public/publicRoutes.js';
import { StoryImage } from '../public/Stories.jsx';
import { postDestination, postDestinations } from '../../../server/lib/website-post-destinations.js';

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

export function WebsiteContentForm({ item, value, busy, shared, onChange, onClose, onSave, withdrawalControls, message, chooseDestination }) {
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const set = (field, next) => onChange({ ...value, [field]: next });
  const destination = postDestination(value);
  const isProblem = destination === 'university';

  async function addPhotos(event, replacementId) {
    const files = Array.from(event.target.files);
    event.target.value = '';
    if (!files.length) return;
    if (shared && (replacementId ? files.length > 1 : value.images.length + files.length > 3)) {
      setError('A shared story can have up to three photos.');
      return;
    }
    setReading(true);
    setError('');
    try {
      const photos = await Promise.all(files.map((file) => readSamplePhoto(file, shared ? 180_000 : undefined)));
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

  return <form className="admin-panel admin-form site-editor-form" onSubmit={(event) => {
    event.preventDefault();
    onSave();
  }}>
    <h3>{isProblem ? (item.published || item.draft ? 'Edit problem' : 'Write a problem') : (item.published || item.draft ? 'Edit post' : 'Write a post')}</h3>
    {error && <p role="alert">{error}</p>}
    <fieldset className="editor-form-fields" disabled={reading || busy}>
      {chooseDestination ? <label>Post type
        <select value={destination} onChange={(event) => set('destination', event.target.value)}>
          {Object.entries(postDestinations).filter(([id]) => id !== 'university').map(([id, { tab, label }]) =>
            <option key={id} value={id}>{tab} · {label}</option>)}
        </select>
      </label> : <p>Destination: <strong>{postDestinations[destination].label}</strong></p>}
      <label>Title<input autoFocus maxLength={120} value={value.title} onChange={(event) => set('title', event.target.value)} /></label>
      {!isProblem && <div className="editor-fields">
        <label>Where it happened
          <input value={value.location ?? ''} maxLength={120} onChange={(event) => set('location', event.target.value)} />
        </label>
        <label>Who it helped
          <input value={value.beneficiaries ?? ''} maxLength={160} onChange={(event) => set('beneficiaries', event.target.value)} />
        </label>
      </div>}
      <label>{isProblem ? 'Problem brief' : 'Post text'}
        <textarea rows={5} maxLength={16000} value={value.body} onChange={(event) => set('body', event.target.value)} />
      </label>
      {isProblem && <label>Evaluation rubric
        <textarea rows={5} maxLength={6000} value={value.rubric ?? ''} onChange={(event) => set('rubric', event.target.value)} />
        <small className="admin-hint">Put one criterion per line. The rubric appears with the published problem.</small>
      </label>}
      <div className="editor-fields">
        <label>Button text (optional)
          <input value={value.linkLabel ?? ''} onChange={(event) => set('linkLabel', event.target.value)} />
        </label>
        <label>Button opens
          <select value={value.linkPage ?? ''} onChange={(event) => set('linkPage', event.target.value)}>
            <option value="">Choose a page</option>
            {Object.entries(publicRoutes).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      </div>
      <PermissionFields label="Publication permission" records={value.consent} onChange={(next) => set('consent', next)} />
      <fieldset className="editor-photos">
        <legend>Photos</legend>
        <p>Record permission for each person shown. For a photo without people, record who authorized its use.</p>
        {value.images.map((photo, index) => <fieldset className="editor-photo-edit" key={photo.id}>
          <legend>Photo {index + 1}</legend>
          <StoryImage image={photo} />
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
      {withdrawalControls}
      {message && <p className="admin-feedback" role="alert">{message}</p>}
      <div className="admin-actions">
        <button className="admin-primary">Save draft</button>
        <button type="button" onClick={onClose}>Cancel</button>
      </div>
    </fieldset>
    {reading && <p role="status">Preparing photos…</p>}
  </form>;
}
