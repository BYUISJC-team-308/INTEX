export function startInquiryNotificationWorker(outbox, { intervalMs = 30_000, log = console } = {}) {
  if (typeof outbox?.deliverPending !== 'function') throw new TypeError('An inquiry outbox is required');
  if (!Number.isInteger(intervalMs) || intervalMs < 1000) throw new TypeError('Invalid worker interval');
  let active = false;
  const tick = async () => {
    if (active) return;
    active = true;
    try {
      const { attempted, sent, failed } = await outbox.deliverPending();
      if (attempted) log.info('Inquiry notification delivery:', { attempted, sent, failed });
    } catch (error) {
      log.error('Inquiry notification worker failed:', error?.name || 'Error');
    } finally {
      active = false;
    }
  };
  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  void tick();
  return () => clearInterval(timer);
}
