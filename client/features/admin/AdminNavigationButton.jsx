import React from 'react';

export function AdminNavigationButton({ to, newTab = false, onClick, children, ...props }) {
  function navigate(event) {
    onClick?.(event);
    if (event.defaultPrevented || typeof to !== 'string' || !to) return;
    let target;
    try {
      target = new URL(to, window.location.href);
    } catch {
      return;
    }
    if (!['http:', 'https:', 'mailto:', 'tel:'].includes(target.protocol)) return;
    if (newTab) window.open(target.href, '_blank', 'noopener,noreferrer');
    else window.location.assign(target.href);
  }
  return <button {...props} type="button" onClick={navigate}>{children}</button>;
}
