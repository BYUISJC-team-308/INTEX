import React from 'react';
import { DraftChanges, DraftReviewQueue } from './DraftReviewQueue.jsx';
import { businessProfileNames, homeIntroBody, homeIntroBodyId, publicContent } from '../public/publicContent.js';
import { legacyPageDraftId } from '../../../server/lib/website-drafts.js';

const fields = new Map(Object.values(publicContent).flatMap((page) =>
  Object.values(page).flat().map((field) => [field.id, field])));

function DraftValue({ field, value }) {
  if (field?.kind === 'photo') return value
    ? <img src={value} alt="" />
    : <span>Default image</span>;
  return <span>{value || 'Empty'}</span>;
}

export function PageDraftQueue({ drafts, currentChanges, pageChoices, groupNames, busy, shared, onReview }) {
  const rows = drafts.map((draft) => {
    const { id, name, page, section, changes } = draft;
    const count = Object.keys(changes).length;
    const location = id === legacyPageDraftId ? 'Existing edits' : pageChoices[page]?.label + ' · ' + (groupNames[section] ?? section);
    return {
      ...draft,
      name,
      summary: location + ' · ' + count + (count === 1 ? ' change' : ' changes'),
      previewUrl: '/admin/content-preview?page=' + page
        + (page === 'businesses' && Object.hasOwn(businessProfileNames, section) ? '&profile=' + section : '')
        + (shared ? '&shared=1' : '') + '&pageDraft=' + encodeURIComponent(id),
      details: <DraftChanges>
        {Object.entries(changes).map(([fieldId, { value }]) => {
          const field = fields.get(fieldId);
          const previous = fieldId === homeIntroBodyId ? homeIntroBody(currentChanges) : currentChanges[fieldId] ?? field?.value;
          return <div key={fieldId}>
            <dt>{field?.label ?? fieldId}</dt>
            <dd><strong>Published</strong><DraftValue field={field} value={previous} /></dd>
            <dd><strong>Draft</strong><DraftValue field={field} value={value} /></dd>
          </div>;
        })}
      </DraftChanges>,
    };
  });
  return <DraftReviewQueue title="Page drafts" empty="No page drafts are waiting for review." drafts={rows}
    busy={busy} shared={shared} onReview={onReview} previewLabel="Preview page" />;
}
