export const websitePages = {
  home: 'Homepage',
  about: 'About',
  work: 'Our Work',
  contact: 'Contact',
  businesses: 'Business Profiles',
};

const landscape = {
  id: 'solomon-landscape',
  src: 'https://upload.wikimedia.org/wikipedia/commons/a/ad/Solomon_Islands.jpg',
  alt: 'Landscape of Guadalcanal in the Solomon Islands',
  credit: 'Photo by Stefan Krasowski, CC BY 2.0 (cropped in preview)',
  consent: [{ id: 'landscape-license', person: 'Landscape photograph', giver: 'Stefan Krasowski (CC BY 2.0)', date: '2023-09-17', isMinor: false }],
};

const makeSection = (id, page, kind, title, body, extra = {}) => ({
  id, page, kind, published: { title, body, images: [], consent: [], ...extra }, draft: null,
});

const contactSection = makeSection('contact-hero', 'contact', 'hero', 'Contact us',
  'Reach out about supporting or working with the association.');

const sampleSections = [
  makeSection('home-hero', 'home', 'hero', 'Local care. Lasting opportunity.',
    'Working alongside communities across the Solomon Islands to expand opportunity and support essential needs.',
    { images: [landscape], linkLabel: 'Explore our work', linkPage: 'work' }),
  makeSection('home-mission', 'home', 'section', 'Our mission',
    'We work with local communities to widen access to education, meet basic human needs, and create lasting opportunities for work.'),
  makeSection('home-updates', 'home', 'section', 'Recent charity work', 'Updates from community projects and local partners.'),
  makeSection('sample-education', 'home', 'story', 'School supplies reach local classrooms',
    'In this sample update, local partners helped teachers prepare classroom materials for a new term.',
    { consent: [{ id: 'sample-story-permission', person: 'Classroom update', giver: 'Sample project coordinator', date: '2026-11-30', isMinor: false }],
      linkLabel: 'See education projects', linkPage: 'work' }),
  makeSection('about-hero', 'about', 'hero', 'About SRCA', 'Meet the association and the communities it works alongside.'),
  makeSection('about-history', 'about', 'section', 'Our story',
    'The Solomon Rise & Care Association was established in 2025 to support community-led work in the Solomon Islands.'),
  makeSection('about-team', 'about', 'section', 'Leadership and partners', 'Use this section to introduce the board, local staff, and community partners.'),
  makeSection('work-hero', 'work', 'hero', 'Our work', 'Explore the three pillars that guide our projects.'),
  makeSection('work-education', 'work', 'section', 'Education', 'Supporting learning through school supplies and opportunities to stay in school.'),
  makeSection('work-basic', 'work', 'section', 'Basic human needs', 'Working with communities on essentials such as clean water and shelter.'),
  makeSection('work-employment', 'work', 'section', 'Job creation', 'Helping small local businesses create jobs and develop practical skills.'),
  contactSection,
  makeSection('business-hero', 'businesses', 'hero', 'Business profiles', 'Meet local enterprises and follow their progress.'),
  makeSection('business-bakery', 'businesses', 'profile', 'Munda Solar Micro-Bakery',
    'A sample local enterprise that trains staff in baking and supplies bread to nearby communities.',
    { employees: '5', startDate: '2025-06-01', progress: 'Working toward covering its operating costs.' }),
];

export const websiteStorageKey = 'intex.admin-mock.website.v1';

export function readSampleWebsite() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(websiteStorageKey));
    if (Array.isArray(saved)) return saved.some(({ id }) => id === contactSection.id) ? saved : [...saved, contactSection];
    const oldPosts = JSON.parse(window.localStorage.getItem('intex.admin-mock.posts.v1'));
    if (Array.isArray(oldPosts)) {
      return [...sampleSections, ...oldPosts.map(({ id, title, body }) => ({
        id: `previous-${id}`, page: 'home', kind: 'story', published: null,
        draft: { value: { title, body, images: [], consent: [] }, status: 'Draft' },
      }))];
    }
  } catch {
    // A browser with storage disabled can still view the original sample pages.
  }
  return sampleSections;
}

export function saveSampleWebsite(entries) {
  window.localStorage.setItem(websiteStorageKey, JSON.stringify(entries));
}

export function websitePermissions(role) {
  const canPublish = role === 'owner' || role === 'admin';
  return { canPublish, canEdit: canPublish || role === 'editor' };
}

export function updateSampleEntries(entries, previous, next) {
  const current = entries.find(({ id }) => id === next.id);
  if (JSON.stringify(current) !== JSON.stringify(previous)) return null;
  return current ? entries.map((entry) => entry === current ? next : entry) : [...entries, next];
}

export function withdrawSampleConsent(item, photo) {
  const withoutPhoto = (value) => value && {
    ...value,
    images: value.images.filter(({ id }) => id !== photo.id),
  };
  if (!photo) return { ...item, published: null, draft: null };
  return {
    ...item,
    published: withoutPhoto(item.published),
    draft: item.draft && { ...item.draft, value: withoutPhoto(item.draft.value) },
  };
}

export function consentComplete(consent) {
  const today = new Date();
  const maxDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return consent.length > 0 && consent.every((item) => {
    const date = new Date(item.date + 'T00:00:00Z');
    return item.person.trim() && item.giver.trim() && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
      && item.date <= maxDate && !Number.isNaN(date.getTime())
      && date.toISOString().slice(0, 10) === item.date && (!item.isMinor || item.guardianConfirmed === true);
  });
}

export function contentIssue(value, kind) {
  if (!value) return '';
  if (!value.title.trim() || !value.body.trim()) return 'Enter a title and some text.';
  if (value.linkLabel?.trim() && !Object.hasOwn(websitePages, value.linkPage)) return 'Choose a page for the button to open.';
  if (kind === 'story' && !consentComplete(value.consent)) return 'Complete the story permission and date before publishing.';
  if (value.images.some((photo) => !photo.alt.trim() || !consentComplete(photo.consent))) {
    return 'Add a description and complete permission records for every photo before publishing.';
  }
  return '';
}

export function readSamplePhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
    return Promise.reject(new Error('Choose a JPG, PNG, or WebP image under 10 MB.'));
  }
  const url = URL.createObjectURL(file);
  const photo = new Image();
  return new Promise((resolve, reject) => {
    photo.onload = () => {
      try {
        // Resize the sample to keep browser storage practical and strip source metadata.
        const scale = Math.min(1, 1000 / Math.max(photo.naturalWidth, photo.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(photo, 0, 0, canvas.width, canvas.height);
        resolve({ id: crypto.randomUUID(), src: canvas.toDataURL('image/jpeg', .73), alt: '', consent: [] });
      } catch {
        reject(new Error('This photo could not be prepared. Choose a different image.'));
      }
    };
    photo.onerror = () => reject(new Error('This photo could not be opened. Choose a different image.'));
    photo.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}
