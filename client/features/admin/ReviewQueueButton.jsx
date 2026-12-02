import './review-queue-button.css';

export function ReviewQueueButton({ count, countLabel = 'awaiting review', children, ...buttonProps }) {
  return <button type="button" className="review-queue-button" {...buttonProps}
    aria-label={count > 0 ? `${children}, ${count} ${countLabel}` : undefined}>
    {children}
    {count > 0 && <span className="review-queue-button__badge" aria-hidden="true">{count > 9 ? '9+' : count}</span>}
  </button>;
}
