import React, { createContext, useContext } from 'react';
import { homeIntroBody, homeIntroBodyId, publicContent, supportsCopyFormatting } from './publicContent.js';

const contentFields = new Map(Object.values(publicContent)
  .flatMap((page) => Object.values(page).flat())
  .map((field) => [field.id, field]));
const PreviewContent = createContext(null);

export function usePublicContent() {
  const changes = useContext(PreviewContent);
  return (id) => id === homeIntroBodyId ? homeIntroBody(changes ?? {})
    : changes && Object.hasOwn(changes, id) ? changes[id] : contentFields.get(id)?.value;
}

function inlineCopy(text) {
  return text.split(/(\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g)
    .map((part, index) => {
      if (index % 2 === 0) return part;
      if (part.startsWith('***')) return <strong key={index}><em>{part.slice(3, -3)}</em></strong>;
      if (part.startsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
      return <em key={index}>{part.slice(1, -1)}</em>;
    });
}

export function PageCopy({ fieldId, fallback }) {
  const content = usePublicContent();
  const field = contentFields.get(fieldId);
  const text = content(fieldId) || fallback || '';
  if (field?.kind === 'richtext') {
    return <div data-preview-field={fieldId}>
      {text.split(/\n[ \t]*\n/).filter((block) => block.trim()).map((block, index) => {
        const lines = block.split('\n');
        const bullet = /^- /;
        const numbered = /^\d+\. /;
        const List = lines.every((line) => bullet.test(line)) ? 'ul' : lines.every((line) => numbered.test(line)) ? 'ol' : null;
        if (List) return <List key={index}>
          {lines.map((line, lineIndex) => <li key={lineIndex}>{inlineCopy(line.replace(/^(?:-|\d+\.) /, ''))}</li>)}
        </List>;
        return <p key={index}>{inlineCopy(block)}</p>;
      })}
    </div>;
  }
  return <span data-preview-field={fieldId}>{field && supportsCopyFormatting(field) ? inlineCopy(text) : text}</span>;
}

export function PublicContentProvider({ changes, children }) {
  return <PreviewContent.Provider value={changes}>{children}</PreviewContent.Provider>;
}
