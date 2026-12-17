import { useEffect, useState } from 'react';
import logo from '../../../images/hope-and-bloom-full-logo.png';
import {
  getParentPortal,
  getParentSession,
  loginParent,
  logoutParent,
  signUpParent
} from '../data/parentPortal.js';
import { PARENT_AUTH_REQUIRED_EVENT } from '../data/api.js';

function formatDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

function formatCurrency(amountCents) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'PHP'
  }).format(amountCents / 100);
}

export function ParentPortalPage() {
  const [session, setSession] = useState(null);
  const [portal, setPortal] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', childName: '', password: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const requireSignIn = () => {
      setSession(null);
      setPortal(null);
      setError('Your parent session has expired. Please sign in again.');
    };
    window.addEventListener(PARENT_AUTH_REQUIRED_EVENT, requireSignIn);
    getParentSession()
      .then((result) => {
        if (active) setSession(result.authenticated ? result : null);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
      window.removeEventListener(PARENT_AUTH_REQUIRED_EVENT, requireSignIn);
    };
  }, []);

  useEffect(() => {
    if (!session || session.status !== 'active') {
      setPortal(null);
      return undefined;
    }
    let active = true;
    getParentPortal()
      .then((result) => {
        if (active) {
          setPortal(result);
          setError('');
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [session]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setIsSubmitting(true);
    try {
      if (isSignUp) {
        await signUpParent(form);
        setIsSignUp(false);
        setForm((current) => ({ ...current, password: '' }));
        setNotice('Your account is registered. Sign in now; child information will be available after center verification.');
      } else {
        const result = await loginParent({ email: form.email, password: form.password });
        setSession(result);
        setForm((current) => ({ ...current, password: '' }));
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logoutParent();
      setSession(null);
      setPortal(null);
      setError('');
      setNotice('');
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  if (!authChecked) {
    return <main className="parent-portal-loading" role="status">Checking your sign-in…</main>;
  }

  if (!session) {
    return (
      <main className="parent-portal-page">
        <a className="parent-portal-back" href="/">← Back to Hope &amp; Bloom</a>
        <section className="parent-auth-card">
          <a className="parent-portal-logo" href="/" aria-label="Hope and Bloom home">
            <img src={logo} alt="Hope and Bloom" />
          </a>
          <p className="parent-portal-eyebrow">FAMILY PORTAL</p>
          <h1>{isSignUp ? 'Create your parent account' : 'Welcome back'}</h1>
          <p className="parent-auth-description">
            {isSignUp
              ? 'Register for access. The center will verify your account and link your child before records are available.'
              : 'Sign in to see updates shared by your child’s center.'}
          </p>
          {error && <p className="parent-portal-error" role="alert">{error}</p>}
          {notice && <p className="parent-portal-notice" role="status">{notice}</p>}
          <form className="parent-auth-form" onSubmit={handleSubmit}>
            {isSignUp && (
              <>
                <label htmlFor="parent-name">Parent or guardian name</label>
                <input
                  id="parent-name"
                  autoComplete="name"
                  required
                  maxLength="100"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                />
                <label htmlFor="parent-child-name">Child’s name</label>
                <input
                  id="parent-child-name"
                  autoComplete="off"
                  required
                  maxLength="100"
                  value={form.childName}
                  onChange={(event) => setForm({ ...form, childName: event.target.value })}
                />
              </>
            )}
            <label htmlFor="parent-email">Email address</label>
            <input
              id="parent-email"
              type="email"
              autoComplete="email"
              required
              maxLength="254"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
            <label htmlFor="parent-password">Password</label>
            <input
              id="parent-password"
              type="password"
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              minLength={isSignUp ? 12 : undefined}
              maxLength="128"
              required
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
            />
            {isSignUp && <p className="parent-password-help">Use at least 12 characters.</p>}
            <button className="btn parent-auth-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
            </button>
          </form>
          <button
            className="parent-auth-switch"
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setError('');
              setNotice('');
            }}
          >
            {isSignUp ? 'Already registered? Sign in' : 'New to the portal? Create an account'}
          </button>
          <p className="parent-privacy-note">Only center-approved linked child records are visible to your account.</p>
        </section>
      </main>
    );
  }

  if (session.status !== 'active') {
    return (
      <main className="parent-portal-page">
        <ParentPortalHeader parentName={session.parentName} onSignOut={handleSignOut} />
        <section className="parent-pending-card">
          <span className="parent-pending-icon" aria-hidden="true">⌛</span>
          <p className="parent-portal-eyebrow">ACCOUNT UNDER REVIEW</p>
          <h1>We’re verifying your account</h1>
          <p>The center will link your child before attendance and learning updates become available. Please contact the center if you need help.</p>
          {error && <p className="parent-portal-error" role="alert">{error}</p>}
        </section>
      </main>
    );
  }

  return (
    <main className="parent-portal-page parent-portal-dashboard">
      <ParentPortalHeader parentName={session.parentName} onSignOut={handleSignOut} />
      {error && <p className="parent-portal-error parent-dashboard-error" role="alert">{error}</p>}
      {!portal ? (
        <p className="parent-dashboard-loading" role="status">Loading your family dashboard…</p>
      ) : (
        <div className="parent-dashboard-content">
          <p className="parent-portal-eyebrow">YOUR FAMILY DASHBOARD</p>
          <h1>Growing together</h1>
          {portal.children.map((child) => {
            const childUpdates = portal.updates.filter((update) => update.childId === child.id);
            const childAppointments = portal.appointments.filter((appointment) => appointment.childId === child.id);
            const childSubscriptions = (portal.subscriptions || [])
              .filter((subscription) => subscription.childId === child.id);
            return (
              <section className="parent-child-section" key={child.id}>
                <h2>{child.name}</h2>
                <div className="parent-dashboard-grid">
                  <section className="parent-dashboard-card">
                    <div className="parent-dashboard-card-heading">
                      <span className="parent-dashboard-icon" aria-hidden="true">▦</span>
                      <div><h3>Appointments</h3><p>Visits scheduled by the center</p></div>
                    </div>
                    {childAppointments.length ? (
                      <ul className="parent-update-list">
                        {childAppointments.map((appointment) => (
                          <li key={appointment.id}>
                            <strong>{appointment.type}</strong>
                            <span>{formatDate(appointment.date)} · {appointment.time}</span>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="parent-dashboard-empty">No appointments have been shared yet.</p>}
                  </section>
                  <section className="parent-dashboard-card">
                    <div className="parent-dashboard-card-heading">
                      <span className="parent-dashboard-icon parent-icon-gold" aria-hidden="true">✿</span>
                      <div><h3>Attendance &amp; learning</h3><p>Progress notes shared by the center</p></div>
                    </div>
                    {childUpdates.length ? (
                      <ul className="parent-update-list">
                        {childUpdates.map((update) => (
                          <li key={update.id}>
                            <span className={`parent-update-label parent-update-${update.type}`}>
                              {update.type === 'attendance' ? 'Attendance' : 'Learning update'}
                            </span>
                            <strong>{update.title}</strong>
                            <span>{formatDate(update.date)}</span>
                            {update.details && <p>{update.details}</p>}
                          </li>
                        ))}
                      </ul>
                    ) : <p className="parent-dashboard-empty">The center has not shared any updates yet.</p>}
                  </section>
                </div>
                <section className="parent-dashboard-card parent-child-promos">
                  <div className="parent-dashboard-card-heading">
                    <span className="parent-dashboard-icon parent-icon-coral" aria-hidden="true">₱</span>
                    <div><h3>Promo packages &amp; balance</h3><p>Package and payments recorded by the center</p></div>
                  </div>
                  {childSubscriptions.length ? (
                    <ul className="parent-update-list">
                      {childSubscriptions.map((subscription) => {
                        const balanceCents = Math.max(
                          subscription.totalAmountCents - subscription.paidAmountCents,
                          0
                        );
                        return (
                          <li key={subscription.id}>
                            <strong>{subscription.promoName}</strong>
                            <span>{subscription.sessions}</span>
                            <span>
                              Paid {formatCurrency(subscription.paidAmountCents)} of {formatCurrency(subscription.totalAmountCents)}
                            </span>
                            <span className={`parent-promo-balance${balanceCents === 0 ? ' is-paid' : ''}`}>
                              {balanceCents === 0
                                ? 'Paid in full'
                                : `Balance: ${formatCurrency(balanceCents)}`}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : <p className="parent-dashboard-empty">No promo packages have been added yet.</p>}
                </section>
              </section>
            );
          })}
          <section className="parent-dashboard-card parent-announcements">
            <div className="parent-dashboard-card-heading">
              <span className="parent-dashboard-icon parent-icon-coral" aria-hidden="true">!</span>
              <div><h2>Center announcements</h2><p>News and reminders for families</p></div>
            </div>
            {portal.announcements.length ? (
              <ul className="parent-update-list">
                {portal.announcements.map((announcement) => (
                  <li key={announcement.id}>
                    <strong>{announcement.title}</strong>
                    <span>{formatDate(announcement.date)}</span>
                    {announcement.details && <p>{announcement.details}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="parent-dashboard-empty">No announcements at this time.</p>}
          </section>
          <p className="parent-privacy-note">Updates are shared by your center. This portal is not for clinical or emergency information.</p>
        </div>
      )}
    </main>
  );
}

function ParentPortalHeader({ parentName, onSignOut }) {
  return (
    <header className="parent-portal-header">
      <a className="parent-portal-logo" href="/" aria-label="Hope and Bloom home">
        <img src={logo} alt="Hope and Bloom" />
      </a>
      <div className="parent-portal-account">
        <span>{parentName}</span>
        <button type="button" onClick={onSignOut}>Sign out</button>
      </div>
    </header>
  );
}
