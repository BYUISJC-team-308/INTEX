export function openReports() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('srca-staff-field-notes', 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('reports', { keyPath: 'id' });
      store.createIndex('owner', 'ownerId');
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transact = (mode, operation) => new Promise((done, fail) => {
        const transaction = db.transaction('reports', mode);
        const result = operation(transaction.objectStore('reports'));
        transaction.oncomplete = () => done(result.result);
        transaction.onabort = () => fail(transaction.error);
        transaction.onerror = () => fail(transaction.error);
      });
      resolve({
        forOwner: (ownerId) => transact('readonly', (store) => store.index('owner').getAll(ownerId)),
        save: (report) => transact('readwrite', (store) => store.put(report)),
      });
    };
  });
}
