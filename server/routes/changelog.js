// Changelog: "What's new" entries, newest first. The sidebar polls /latest and shows a dot until it's opened.
const ENTRIES = [
  {
    id: '2026-12-21-open-source',
    date: '2026-12-21',
    title: 'Initial open-source release',
    items: [
      'Chat with Loopy about your brand, products and ads. It can search the web, read reviews and comments, and follow your own skills.',
      'Make static ads and short videos, or plan longer video ads in the Director and check the script before anything renders.',
      'Build landing pages from templates, a written brief or the layout of a page you like.',
      'See your Meta results in Ad Insights, and send finished ads to Meta from Launch.',
      'Runs on your own computer with your own API keys. Your data stays in the data folder.',
    ],
  },
];

export default (r) => {
  r.get('/api/changelog', () => ENTRIES);
  r.get('/api/changelog/latest', () => ENTRIES[0] || null);
};
