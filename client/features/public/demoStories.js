export const usesLocalStoryPreview = (hostname) => ['127.0.0.1', 'localhost', '[::1]'].includes(hostname);

const demoStories = [
  ['auki-water', 'A rainwater tank for an Auki school', 'Auki, Malaita', 'Students and school caretakers',
    'In this sample story, volunteers installed a rainwater tank beside a school in Auki. The caretakers helped test the outlet and practiced cleaning the filter. The school received a written checklist for the next maintenance visit.',
    'Green rainwater tank beside a tropical school building', 'tank'],
  ['gizo-supplies', 'School kits ready for a new term', 'Gizo, Western Province', 'Students and classroom teachers',
    'In this sample story, the team packed notebooks, pencils, and other basic supplies for the start of term. Teachers checked the inventory and reserved a few kits for students who were absent on distribution day.',
    'Notebooks and pencils arranged on a classroom desk', 'school'],
  ['honiara-workshop', 'First week in the repair workshop', 'Honiara, Guadalcanal', 'Three young apprentices',
    'In this sample story, three trainees joined a repair workshop. The supervisor introduced tool safety, showed them how to log repairs, and set up a weekly check-in so the trainees could ask questions as they learned.',
    'Hand tools and a workbench in a small repair workshop', 'workshop'],
  ['munda-garden', 'Getting a school garden growing', 'Munda, Western Province', 'Students and volunteer gardeners',
    'In this sample story, a group of students and volunteers prepared raised beds before planting vegetables. They set up a watering rota and practiced checking soil moisture so each class could take a turn caring for the beds.',
    'Raised vegetable beds with young plants and a watering can', 'garden'],
];

export const demoPublishedStories = demoStories.map(([key, title, location, beneficiaries, body, alt, crop], index) => {
  const id = 'local-demo-story-' + key;
  const permission = { id: id + '-example-permission', person: 'Fictional story and staged illustration',
    giver: 'Demo content team', date: '2025-01-01', isMinor: false, guardianConfirmed: false };
  return {
    id, kind: 'story', owner: 'Demo content team', publishedAt: `2025-01-0${4 - index}T12:00:00Z`,
    published: { title, location, beneficiaries, body, demo: true, consent: [permission],
      images: [{ id: id + '-image', src: '/assets/stories/demo-covers.jpg#' + crop, alt: 'Demo illustration: ' + alt, crop,
        consent: [permission] }] },
  };
});
