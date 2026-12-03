import './queue-notification.css';

export function QueueNotification({ as: Control = 'button', count, countLabel = 'awaiting review', children, ...props }) {
  const hasCount = Number.isInteger(count) && count > 0;

  return <span className="queue-notification" data-has-count={hasCount || undefined}>
    <Control type={Control === 'button' ? 'button' : undefined} {...props}>
      {children}
      {hasCount && <span className="queue-notification__description">, {count} {countLabel}</span>}
    </Control>
    {hasCount && <span className="queue-notification__badge" aria-hidden="true">{count > 9 ? '9+' : count}</span>}
  </span>;
}
