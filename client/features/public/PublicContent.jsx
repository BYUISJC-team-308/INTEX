import React, { createContext, useContext } from 'react';
import { publicContent } from './publicContent.js';

const defaults = new Map(Object.values(publicContent)
  .flatMap((page) => Object.values(page).flat())
  .map(({ id, value }) => [id, value]));
const PreviewContent = createContext(null);

export function usePublicContent() {
  const changes = useContext(PreviewContent);
  return (id) => changes && Object.hasOwn(changes, id) ? changes[id] : defaults.get(id);
}

export function PublicContentProvider({ changes, children }) {
  return <PreviewContent.Provider value={changes}>{children}</PreviewContent.Provider>;
}
