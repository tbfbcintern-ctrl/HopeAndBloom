import { useEffect, useState } from 'react';
import {
  addParentPromoPayment,
  addParentPromoSubscription,
  addParentAppointment,
  addParentChild,
  addParentUpdate,
  approveParentAccount,
  getAdminParentPortal
} from '../../data/parentPortal.js';
import { toDateKey } from '../../utils/date.js';

const paymentMethods = [
  ['cash', 'Cash'],
  ['gcash', 'GCash'],
  ['maya', 'Maya'],
  ['card', 'Card'],
  ['bdo', 'BDO'],
  ['rcbc', 'RCBC'],
  ['landbank', 'LANDBANK']
];

function formatCurrency(amountCents) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'PHP'
  }).format(amountCents / 100);
}

function ChildNameForm({ account, onSubmit, actionLabel }) {
  const [childName, setChildName] = useState(account.requestedChildName || '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const saved = await onSubmit(account.id, childName);
      if (saved) setChildName('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="parent-admin-inline-form" onSubmit={handleSubmit}>
      <label htmlFor={`child-name-${account.id}`}>
        {account.status === 'pending' ? 'Verify and link child' : 'Add another child'}
      </label>
      <div>
        <input
          id={`child-name-${account.id}`}
          value={childName}
          onChange={(event) => setChildName(event.target.value)}
          required
          maxLength="100"
          placeholder="Child’s full name"
        />
        <button className="btn parent-admin-small-button" type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : actionLabel}
        </button>
      </div>
    </form>
  );
}

export function ParentPortalAdminSection() {
  const [data, setData] = useState({ accounts: [], children: [], subscriptions: [] });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [updateType, setUpdateType] = useState('attendance');

  const refresh = async () => {
    const result = await getAdminParentPortal();
    setData(result);
    setIsLoading(false);
  };

  useEffect(() => {
    let active = true;
    getAdminParentPortal()
      .then((result) => {
        if (active) setData(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const perform = async (operation, successMessage) => {
    setError('');
    setNotice('');
    setIsSaving(true);
    try {
      await operation();
      await refresh();
      setNotice(successMessage);
      return true;
    } catch (requestError) {
      setError(requestError.message);
      setIsLoading(false);
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const submitUpdate = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const type = String(fields.get('type') || '');
    perform(
      () => addParentUpdate({
        type,
        childId: String(fields.get('childId') || ''),
        date: String(fields.get('date') || ''),
        title: String(fields.get('title') || ''),
        details: String(fields.get('details') || '')
      }),
      'Family update shared with the selected audience.'
    ).then((saved) => {
      if (saved) {
        form.reset();
        setUpdateType('attendance');
      }
    });
  };

  const submitAppointment = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    perform(
      () => addParentAppointment({
        childId: String(fields.get('childId') || ''),
        date: String(fields.get('date') || ''),
        time: String(fields.get('time') || ''),
        type: String(fields.get('type') || '')
      }),
      'Appointment added to the parent portal.'
    ).then((saved) => {
      if (saved) form.reset();
    });
  };

  const submitPromoSubscription = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    perform(
      () => addParentPromoSubscription({
        childId: String(fields.get('childId') || ''),
        promoName: String(fields.get('promoName') || ''),
        sessions: String(fields.get('sessions') || ''),
        totalAmount: String(fields.get('totalAmount') || '')
      }),
      'Promo package added to the family portal.'
    ).then((saved) => {
      if (saved) form.reset();
    });
  };

  const submitPromoPayment = (subscription, event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    perform(
      () => addParentPromoPayment(subscription.id, {
        amount: String(fields.get('amount') || ''),
        paymentMethod: String(fields.get('paymentMethod') || '')
      }),
      'Payment recorded and family balance updated.'
    ).then((saved) => {
      if (saved) form.reset();
    });
  };

  const linkedChildren = data.children;
  const pendingAccounts = data.accounts.filter((account) => account.status === 'pending');
  const activeAccounts = data.accounts.filter((account) => account.status === 'active');

  if (isLoading) {
    return <p className="admin-calendar-empty" role="status">Loading parent accounts…</p>;
  }

  return (
    <div className="parent-admin-layout">
      {error && <p className="admin-inquiry-error" role="alert">{error}</p>}
      {notice && <p className="admin-appointment-notice" role="status">{notice}</p>}

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Parent accounts</h2>
            <p>Verify each family and link the correct child before sharing records.</p>
          </div>
          <span className="admin-readonly-label">{pendingAccounts.length} awaiting verification</span>
        </div>
        {!data.accounts.length ? (
          <p className="admin-calendar-empty">No parent accounts registered yet.</p>
        ) : (
          <div className="parent-admin-account-list">
            {data.accounts.map((account) => {
              const accountChildren = linkedChildren.filter((child) => child.parentId === account.id);
              return (
                <article className="parent-admin-account" key={account.id}>
                  <div className="parent-admin-account-heading">
                    <div>
                      <h3>{account.name}</h3>
                      <p>{account.email}</p>
                      <p>Child requested: {account.requestedChildName}</p>
                    </div>
                    <span className={`parent-admin-status${account.status === 'active' ? ' is-active' : ''}`}>
                      {account.status === 'active' ? 'Verified' : 'Pending'}
                    </span>
                  </div>
                  {accountChildren.length > 0 && (
                    <p className="parent-admin-linked-children">
                      Linked children: {accountChildren.map((child) => child.name).join(', ')}
                    </p>
                  )}
                  {account.status === 'pending' && (
                    <ChildNameForm
                      account={account}
                      actionLabel="Verify and link"
                      onSubmit={(id, name) => perform(
                        () => approveParentAccount(id, name),
                        'Parent account verified and child linked.'
                      )}
                    />
                  )}
                  {account.status === 'active' && (
                    <ChildNameForm
                      account={account}
                      actionLabel="Add child"
                      onSubmit={(id, name) => perform(
                        () => addParentChild(id, name),
                        'Child linked to the parent account.'
                      )}
                    />
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Promo subscriptions &amp; payments</h2>
            <p>Add a confirmed package to a child’s portal, then record payments received by the center. This does not charge a payment method.</p>
          </div>
        </div>
        <form className="parent-admin-form" onSubmit={submitPromoSubscription}>
          <div className="form-group">
            <label htmlFor="parent-promo-child">Child</label>
            <select id="parent-promo-child" name="childId" required defaultValue="">
              <option value="" disabled>Select a child</option>
              {linkedChildren.map((child) => (
                <option value={child.id} key={child.id}>{child.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="parent-promo-name">Promo package</label>
            <input id="parent-promo-name" name="promoName" required maxLength="100" />
          </div>
          <div className="form-group">
            <label htmlFor="parent-promo-sessions">Sessions or inclusions</label>
            <input id="parent-promo-sessions" name="sessions" required maxLength="100" />
          </div>
          <div className="form-group">
            <label htmlFor="parent-promo-total">Package total (PHP)</label>
            <input id="parent-promo-total" name="totalAmount" type="number" min="0.01" max="999999.99" step="0.01" required />
          </div>
          <button className="btn parent-admin-submit" type="submit" disabled={isSaving || !linkedChildren.length}>
            Add promo package
          </button>
        </form>

        <div className="parent-admin-subscriptions">
          {!data.subscriptions.length ? (
            <p className="admin-calendar-empty">No promo subscriptions have been added.</p>
          ) : data.subscriptions.map((subscription) => {
            const child = linkedChildren.find((item) => item.id === subscription.childId);
            const parent = data.accounts.find((account) => account.id === child?.parentId);
            const balanceCents = subscription.totalAmountCents - subscription.paidAmountCents;
            return (
              <article className="parent-admin-subscription" key={subscription.id}>
                <div className="parent-admin-subscription-heading">
                  <div>
                    <h3>{subscription.promoName}</h3>
                    <p>{child?.name || 'Unknown child'} · {parent?.name || 'Unknown parent'}</p>
                    <p>{subscription.sessions}</p>
                  </div>
                  <span className={`parent-admin-status${balanceCents === 0 ? ' is-active' : ''}`}>
                    {balanceCents === 0 ? 'Paid in full' : `${formatCurrency(balanceCents)} due`}
                  </span>
                </div>
                <p className="parent-admin-subscription-totals">
                  Paid {formatCurrency(subscription.paidAmountCents)} of {formatCurrency(subscription.totalAmountCents)}
                </p>
                {subscription.payments?.length > 0 && (
                  <ul className="parent-admin-payment-list">
                    {subscription.payments.map((payment) => (
                      <li key={payment.id}>
                        {formatCurrency(payment.amountCents)} · {paymentMethods.find(([id]) => id === payment.paymentMethod)?.[1] || payment.paymentMethod}
                        {' · '}{new Date(payment.recordedAt).toLocaleString()}
                      </li>
                    ))}
                  </ul>
                )}
                {balanceCents > 0 && (
                  <form
                    className="parent-admin-payment-form"
                    onSubmit={(event) => submitPromoPayment(subscription, event)}
                  >
                    <div className="form-group">
                      <label htmlFor={`payment-amount-${subscription.id}`}>Payment received (PHP)</label>
                      <input
                        id={`payment-amount-${subscription.id}`}
                        name="amount"
                        type="number"
                        min="0.01"
                        max={(balanceCents / 100).toFixed(2)}
                        step="0.01"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor={`payment-method-${subscription.id}`}>Method</label>
                      <select id={`payment-method-${subscription.id}`} name="paymentMethod" defaultValue="cash">
                        {paymentMethods.map(([id, label]) => <option value={id} key={id}>{label}</option>)}
                      </select>
                    </div>
                    <button className="btn parent-admin-small-button" type="submit" disabled={isSaving}>
                      Record payment
                    </button>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Share a family update</h2>
            <p>Attendance and learning updates are visible only to the linked family. Announcements are shared with all families.</p>
          </div>
        </div>
        <form className="parent-admin-form" onSubmit={submitUpdate}>
          <div className="form-group">
            <label htmlFor="parent-update-type">Update type</label>
            <select
              id="parent-update-type"
              name="type"
              value={updateType}
              onChange={(event) => setUpdateType(event.target.value)}
            >
              <option value="attendance">Attendance</option>
              <option value="progress">Learning progress</option>
              <option value="announcement">Center announcement</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="parent-update-child">Child</label>
            <select id="parent-update-child" name="childId" defaultValue="" required={updateType !== 'announcement'} disabled={updateType === 'announcement'}>
              <option value="">Select a child</option>
              {linkedChildren.map((child) => (
                <option value={child.id} key={child.id}>{child.name}</option>
              ))}
            </select>
            <small>Announcements go to all families; the child selection is ignored for announcements.</small>
          </div>
          <div className="form-group">
            <label htmlFor="parent-update-date">Date</label>
            <input id="parent-update-date" name="date" type="date" required defaultValue={toDateKey(new Date())} />
          </div>
          <div className="form-group">
            <label htmlFor="parent-update-title">Status or title</label>
            {updateType === 'attendance' ? (
              <select id="parent-update-title" name="title" defaultValue="Present" required>
                <option>Present</option>
                <option>Absent</option>
                <option>Late</option>
                <option>Excused</option>
              </select>
            ) : (
              <input
                id="parent-update-title"
                name="title"
                required
                maxLength="120"
                placeholder={updateType === 'announcement' ? 'Announcement title' : 'e.g. Practiced turn-taking'}
              />
            )}
          </div>
          <div className="form-group parent-admin-full">
            <label htmlFor="parent-update-details">Details (optional)</label>
            <textarea id="parent-update-details" name="details" rows="3" maxLength="1000" placeholder="Share a brief, family-friendly update." />
          </div>
          <p className="parent-admin-safety parent-admin-full">Do not enter medical, diagnostic, or other sensitive clinical information.</p>
          <button
            className="btn parent-admin-submit"
            type="submit"
            disabled={isSaving || (updateType !== 'announcement' && !linkedChildren.length)}
          >
            Share update
          </button>
        </form>
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Schedule a child appointment</h2>
            <p>Appointments added here appear in that child’s parent portal.</p>
          </div>
        </div>
        <form className="parent-admin-form" onSubmit={submitAppointment}>
          <div className="form-group">
            <label htmlFor="parent-appointment-child">Child</label>
            <select id="parent-appointment-child" name="childId" required defaultValue="">
              <option value="" disabled>Select a child</option>
              {linkedChildren.map((child) => (
                <option value={child.id} key={child.id}>{child.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="parent-appointment-date">Date</label>
            <input id="parent-appointment-date" name="date" type="date" required defaultValue={toDateKey(new Date())} />
          </div>
          <div className="form-group">
            <label htmlFor="parent-appointment-time">Time</label>
            <input id="parent-appointment-time" name="time" type="time" required defaultValue="09:00" />
          </div>
          <div className="form-group">
            <label htmlFor="parent-appointment-type">Appointment type</label>
            <select id="parent-appointment-type" name="type" defaultValue="Consultation">
              <option>Consultation</option>
              <option>Assessment</option>
              <option>Therapy session</option>
              <option>Parent coaching</option>
              <option>Other</option>
            </select>
          </div>
          <button className="btn parent-admin-submit" type="submit" disabled={isSaving || !linkedChildren.length}>
            Add appointment
          </button>
        </form>
      </section>
      <p className="parent-admin-account-count">{activeAccounts.length} verified family account(s)</p>
    </div>
  );
}
