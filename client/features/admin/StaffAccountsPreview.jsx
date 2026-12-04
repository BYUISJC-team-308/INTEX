const people = [
  { name: 'Ari Vao', role: 'Super Admin', status: 'Active' },
  { name: 'Mara Talo', role: 'Admin', status: 'Active' },
  { name: 'Jonah Kera', role: 'Staff', status: 'Active' },
  { name: 'Lina Ramo', role: 'Staff', status: 'Invitation pending' },
];

export function StaffAccountsPreview() {
  return <>
    <div className="admin-section-heading">
      <h2>Staff accounts</h2>
      <p>Review how administrators invite staff and manage workspace roles.</p>
    </div>
    <section className="admin-panel" aria-labelledby="review-team-title">
      <div className="admin-panel-heading"><div><h3 id="review-team-title">Current team</h3>
        <p>Fictional reviewer records. Account actions are disabled.</p></div>
        <button type="button" disabled>Invite staff member</button>
      </div>
      <div className="admin-rows">{people.map((person) => <article className="admin-detail" key={person.name}>
        <div className="admin-panel-heading"><span><strong>{person.name}</strong><small>{person.status}</small></span>
          <span className="admin-pill">{person.role}</span></div>
        <button type="button" disabled>Edit access</button>
      </article>)}</div>
    </section>
    <section className="admin-panel" aria-labelledby="review-roles-title">
      <h3 id="review-roles-title">Role guide</h3>
      <dl className="admin-application-scores">
        <div><dt>Super Admin</dt><dd>Organization governance and all account controls</dd></div>
        <div><dt>Admin</dt><dd>Publishing, CRM export, reviews, and staff management</dd></div>
        <div><dt>Staff</dt><dd>Reports, follow-ups, notes, and website drafts</dd></div>
      </dl>
    </section>
  </>;
}
