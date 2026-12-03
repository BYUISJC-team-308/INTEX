// Retire the old browser Field Notes shell without deleting reports saved on this device.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations()
    .then((registrations) => Promise.all(registrations
      .filter((registration) => new URL(registration.scope).pathname === '/field/')
      .map((registration) => registration.unregister())))
    .catch(() => {});
}

if ('caches' in window) {
  caches.keys()
    .then((names) => Promise.all(names
      .filter((name) => name.startsWith('srca-field-shell-'))
      .map((name) => caches.delete(name))))
    .catch(() => {});
}
