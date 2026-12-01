import React from 'react';

const sections = [
  ['Review field reports', 'Approve or reject entries before results become public.'],
  ['Manage supporters', 'Track inquiries, contacts, notes, and follow-up.'],
  ['Publish content', 'Draft and review stories, pages, and business profiles.'],
];

export function AdminApp() {
  return <section className="workspace">
    <p className="eyebrow">Staff workspace</p><h1>Admin site</h1>
    <p className="lead">A foundation for reviewing field data, managing relationships, and publishing approved content.</p>
    <div className="notice" role="status">Staff sign-in is being connected. Administrative data and actions are unavailable until authentication and roles are in place.</div>
    <div className="card-grid">{sections.map(([name, description]) =>
      <article className="card" key={name}><h2>{name}</h2><p>{description}</p></article>)}</div>
  </section>;
}
