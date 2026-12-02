import { useEffect, useRef, useState } from 'react';
import { recordDemoPromoNotification } from '../../data/promoNotifications.js';

const paymentOptions = [
  { id: 'gcash', label: 'GCash', detail: 'Wallet', mark: 'G' },
  { id: 'card', label: 'Card', detail: 'Visa or Mastercard', mark: 'VISA' },
  { id: 'bdo', label: 'BDO', detail: 'Online banking', mark: 'BDO' },
  { id: 'rcbc', label: 'RCBC', detail: 'Online banking', mark: 'RCBC' },
  { id: 'landbank', label: 'LANDBANK', detail: 'Online banking', mark: 'LB' },
  { id: 'cash', label: 'Cash', detail: 'Pay at the center', mark: '₱' }
];

export function PromoCheckoutDialog({ promo, onClose }) {
  const dialogRef = useRef(null);
  const [parentGuardianName, setParentGuardianName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('gcash');
  const [isComplete, setIsComplete] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (promo && !dialog.open) {
      setParentGuardianName('');
      setPaymentMethod('gcash');
      setIsComplete(false);
      setCheckoutError('');
      dialog.scrollTop = 0;
      dialog.showModal();
    } else if (!promo && dialog.open) {
      dialog.close();
    }
  }, [promo]);

  const closeFromBackdrop = (event) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  const simulateCheckout = (event) => {
    event.preventDefault();
    try {
      recordDemoPromoNotification(promo, paymentMethod, parentGuardianName);
      setCheckoutError('');
      setIsComplete(true);
    } catch (error) {
      setCheckoutError(`Could not notify the admin: ${error.message}`);
    }
  };

  return (
    <dialog
      className="about-detail-dialog promo-checkout-dialog"
      ref={dialogRef}
      aria-labelledby="promo-checkout-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={closeFromBackdrop}
    >
      {promo && (
        <div className="promo-checkout-layout">
          <div className="promo-checkout-main">
            <div className="promo-checkout-header">
              <div>
                <p className="about-detail-eyebrow">DEMO PAYMENT OPTIONS</p>
                <h2 id="promo-checkout-title">Choose a Payment Method</h2>
              </div>
              <button
                className="about-detail-close"
                type="button"
                aria-label="Close demo checkout"
                onClick={onClose}
              >
                ×
              </button>
            </div>
            <p className="promo-checkout-package">{promo.name} · {promo.sessions}</p>

            {isComplete ? (
              <p className="promo-checkout-status" role="status" aria-live="polite">
                Demo selection recorded for the admin dashboard in this browser. No payment was sent to PayMongo, no money was charged, and this package was not activated.
              </p>
            ) : (
              <form className="promo-checkout-form" onSubmit={simulateCheckout}>
                {checkoutError && <p className="promo-checkout-error" role="alert">{checkoutError}</p>}
                <fieldset className="promo-payment-methods">
                  <legend>Pay with</legend>
                  <div className="promo-payment-method-grid">
                    {paymentOptions.map(({ id, label, detail, mark }, index) => (
                      <label
                        className={`promo-payment-option${paymentMethod === id ? ' is-selected' : ''}`}
                        key={id}
                      >
                        <input
                          type="radio"
                          name="demoPaymentMethod"
                          value={id}
                          checked={paymentMethod === id}
                          onChange={() => setPaymentMethod(id)}
                          required={index === 0}
                        />
                        <span className="promo-payment-mark" aria-hidden="true">{mark}</span>
                        <span className="promo-payment-label">
                          <strong>{label}</strong>
                          <small>{detail}</small>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <h3 className="promo-checkout-section-title">Payment details</h3>
                <div className="form-group">
                  <label htmlFor="promo-parent-guardian-name">Parent/guardian name</label>
                  <input
                    id="promo-parent-guardian-name"
                    name="demoParentGuardianName"
                    type="text"
                    autoComplete="off"
                    maxLength={100}
                    placeholder="Test name only"
                    value={parentGuardianName}
                    onChange={(event) => setParentGuardianName(event.target.value)}
                    aria-describedby="promo-payment-notice"
                    required
                  />
                </div>
                <p className="promo-checkout-notice" id="promo-payment-notice" role="note">
                  Demo checkout only. No payment details are collected or sent, and no real charge will be made. Use a test name; it is saved in this browser for the admin preview.
                </p>
                <button className="btn promo-checkout-submit" type="submit">
                  Submit demo checkout <span aria-hidden="true">→</span>
                </button>
              </form>
            )}

            <a className="promo-checkout-contact" href="#contact" onClick={onClose}>
              Ask us about enrolling instead
            </a>
          </div>

          <aside className="promo-checkout-summary" aria-label="Selected package summary">
            <p className="promo-checkout-summary-eyebrow">SELECTED PACKAGE</p>
            <h3>Therapy Sessions</h3>
            <p className="promo-checkout-summary-name">{promo.name} · {promo.sessions}</p>
            <div className="promo-checkout-summary-line">
              <span>Package total</span>
              <strong>{promo.price}</strong>
            </div>
            <div className="promo-checkout-summary-line promo-checkout-summary-due">
              <span>Due today <small>(demo)</small></span>
              <strong>{promo.price}</strong>
            </div>
            <p className="promo-checkout-summary-includes">
              Includes {promo.count.toLowerCase()}
              {promo.bonus ? ` and ${promo.bonus.replace(/^\+\s*/, '')}` : ''}
              {promo.inclusions?.length ? `, ${promo.inclusions.join(', ').toLowerCase()}` : ''}.
            </p>
          </aside>
        </div>
      )}
    </dialog>
  );
}
