const paymentStatusLabels = {
  link_requested: 'PAYMENT LINK REQUESTED',
  creating: 'CHECKOUT STARTING',
  pending: 'PAYMENT PENDING',
  failed: 'FAILED · NOT PAID',
  review_required: 'REVIEW REQUIRED'
};

export function PromoNotificationsSection({ notifications, error, onMarkAllRead, onConfirmPayment }) {
  const unreadCount = notifications.filter((notification) => !notification.isRead).length;
  const getStatus = (notification) => {
    if (!notification.paymentStatus) return 'LEGACY · DEMO';
    if (notification.paymentStatus === 'paid') {
      return notification.confirmationMethod === 'manual_dashboard'
        ? 'PAID · DASHBOARD VERIFIED'
        : 'PAID · VERIFIED';
    }
    return paymentStatusLabels[notification.paymentStatus] || 'PAYMENT STATUS UNKNOWN';
  };

  return (
    <section className="admin-panel" aria-label="Promo alerts">
      <div className="admin-panel-heading">
        <div>
          <h2>Payment link requests</h2>
          <p>Create and send a one-time link from PayMongo for each request. Confirm payment here only after verifying it in the PayMongo Dashboard.</p>
        </div>
        {unreadCount > 0 && (
          <button className="admin-text-button" type="button" onClick={onMarkAllRead}>
            Mark all as seen
          </button>
        )}
      </div>

      {error && <p className="admin-promo-alert-error" role="alert">{error}</p>}

      {notifications.length === 0 ? (
        <p className="admin-promo-alert-empty">
          No payment link requests yet.
        </p>
      ) : (
        <ul className="admin-promo-alert-list">
          {notifications.map((notification) => (
            <li className="admin-promo-alert" key={notification.id}>
              <div>
                <div className="admin-promo-alert-heading">
                  <strong>{notification.parentGuardianName}</strong>
                  <span className="admin-promo-alert-customer-label">Parent/guardian</span>
                  {!notification.isRead && <span className="admin-promo-alert-unread">NEW</span>}
                </div>
                <p>
                  {notification.promoName} · {notification.sessions} · {notification.price}
                  {' · '}{notification.paymentMethod === 'paymongo_payment_link'
                    ? 'PayMongo Payment Link'
                    : notification.paymentStatus
                      ? 'Legacy PayMongo checkout'
                      : `${notification.paymentMethod || 'Unknown'} (demo)`}
                </p>
                {notification.contactInfo && (
                  <p className="admin-promo-alert-reference">
                    Send the link to: {notification.contactInfo}
                  </p>
                )}
                {notification.paymentReference && (
                  <p className="admin-promo-alert-reference">
                    Request reference: {notification.paymentReference}
                  </p>
                )}
                <time dateTime={notification.createdAt}>
                  {new Date(notification.createdAt).toLocaleString()}
                </time>
                {['link_requested', 'pending', 'review_required'].includes(notification.paymentStatus) && (
                  <button
                    className="admin-text-button admin-promo-alert-confirm"
                    type="button"
                    onClick={() => onConfirmPayment(notification.paymentReference)}
                  >
                    Confirm paid in PayMongo
                  </button>
                )}
              </div>
              <span className={`admin-promo-alert-status${notification.paymentStatus === 'paid' ? ' is-paid' : ''}${!notification.paymentStatus ? ' is-legacy' : ''}`}>
                {getStatus(notification)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
