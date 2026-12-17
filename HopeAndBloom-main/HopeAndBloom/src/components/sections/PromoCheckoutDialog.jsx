import { useEffect, useRef, useState } from 'react';
import { requestPromoPaymentLink } from '../../data/payments.js';

export function PromoCheckoutDialog({ promo, onClose }) {
  const dialogRef = useRef(null);
  const [parentGuardianName, setParentGuardianName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [requestComplete, setRequestComplete] = useState(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (promo && !dialog.open) {
      setParentGuardianName('');
      setContactInfo('');
      setIsSubmitting(false);
      setCheckoutError('');
      setRequestComplete(null);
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

  const submitPaymentLinkRequest = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      const request = await requestPromoPaymentLink(promo.id, parentGuardianName, contactInfo);
      setRequestComplete(request);
    } catch (error) {
      setCheckoutError(error.message);
    } finally {
      setIsSubmitting(false);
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
                <p className="about-detail-eyebrow">PAYMONGO PAYMENT LINK</p>
                <h2 id="promo-checkout-title">Request a payment link</h2>
              </div>
              <button
                className="about-detail-close"
                type="button"
                aria-label="Close checkout"
                onClick={onClose}
              >
                ×
              </button>
            </div>
            <p className="promo-checkout-package">{promo.name} · {promo.sessions}</p>

            {requestComplete ? (
              <div className="promo-checkout-status" role="status" aria-live="polite">
                <p>Your request is recorded. The center will create a one-time PayMongo Payment Link and contact you at {contactInfo.trim()}.</p>
                <p>Request reference: <strong>{requestComplete.referenceNumber}</strong></p>
                <p>No payment has been made yet. Staff will confirm payment after checking the PayMongo Dashboard.</p>
              </div>
            ) : (
              <form className="promo-checkout-form" onSubmit={submitPaymentLinkRequest}>
                {checkoutError && <p className="promo-checkout-error" role="alert">{checkoutError}</p>}
                <div className="form-group">
                  <label htmlFor="promo-parent-guardian-name">Parent/guardian name</label>
                  <input
                    id="promo-parent-guardian-name"
                    name="parentGuardianName"
                    type="text"
                    autoComplete="name"
                    maxLength={100}
                    placeholder="Your name"
                    value={parentGuardianName}
                    onChange={(event) => setParentGuardianName(event.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="promo-contact-info">Email or mobile number</label>
                  <input
                    id="promo-contact-info"
                    name="contactInfo"
                    type="text"
                    autoComplete="off"
                    maxLength={254}
                    placeholder="Where the center can send your link"
                    value={contactInfo}
                    onChange={(event) => setContactInfo(event.target.value)}
                    aria-describedby="promo-payment-notice"
                    required
                  />
                </div>
                <p className="promo-checkout-notice" id="promo-payment-notice" role="note">
                  This sends a request only; it does not charge you. Staff will create and manually send a one-time PayMongo Payment Link to the contact above.
                </p>
                <button className="btn promo-checkout-submit" type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Sending request…' : 'Request payment link'}
                  {!isSubmitting && <span aria-hidden="true"> →</span>}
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
              <span>Amount on payment link</span>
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
