import { useEffect, useState } from 'react';

const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export function CrmContacts() {
  const [contacts, setContacts] = useState(null);
  const [message, setMessage] = useState('Loading contacts…');

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch('/api/admin/crm/contacts', { signal: controller.signal });
        if (response.status === 401 || response.status === 403) {
          setMessage('Sign in with a staff account to view contacts.');
          return;
        }
        if (response.status === 503) {
          setMessage('The shared CRM is unavailable.');
          return;
        }
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (!controller.signal.aborted) setContacts(result.contacts);
      } catch {
        if (!controller.signal.aborted) setMessage('Contacts could not load. Reopen CRM to try again.');
      }
    }
    load();
    return () => controller.abort();
  }, []);

  return <>
    <div className="admin-section-heading"><h2>CRM</h2></div>
    <section className="admin-panel" aria-label="CRM contacts">
      <h3>Recent contacts</h3>
      {contacts === null ? <p role="status">{message}</p>
        : contacts.length === 0 ? <p>No inquiries have been submitted yet.</p>
          : contacts.map((contact) => <details className="admin-detail" key={contact.id}>
            <summary>
              <span><strong>{contact.name}</strong><small>{contact.email}</small></span>
              <span className="admin-pill">{contact.status}</span>
            </summary>
            <p>{contact.inquiryCount} {contact.inquiryCount === 1 ? 'inquiry' : 'inquiries'} · Latest on {dates.format(new Date(contact.latestInquiryAt))}</p>
            <p>{contact.latestMessage}</p>
          </details>)}
    </section>
  </>;
}
