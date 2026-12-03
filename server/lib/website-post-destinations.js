export const postDestinations = {
  blog: { tab: 'Blog posts', label: 'About', page: 'about', path: '/about', anchor: 'stories', heading: 'Project stories', add: 'Add blog post' },
  business: { tab: 'Business posts', label: 'Businesses', page: 'businesses', path: '/businesses', anchor: 'business-posts', heading: 'Business updates', add: 'Add business post' },
  university: { tab: 'University open-ended problems', label: 'University Projects', page: 'university', path: '/university-projects', anchor: 'open-ended-problems', heading: 'Open-ended problems', add: 'Add open-ended problem' },
};

export function postDestination(post) {
  const destination = post?.destination;
  return typeof destination === 'string' && Object.hasOwn(postDestinations, destination) ? destination : 'blog';
}
