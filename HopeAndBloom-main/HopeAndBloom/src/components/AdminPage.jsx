import { useEffect, useState } from 'react';
import {
  deleteDemoInquiry,
  getDemoInquiries,
  INQUIRIES_UPDATED_EVENT,
  saveDemoInquiry,
  updateDemoInquiry
} from '../data/inquiries.js';
import {
  APPOINTMENTS_UPDATED_EVENT,
  deleteDemoAppointment,
  getDemoAppointments,
  saveDemoAppointment
} from '../data/appointments.js';
import {
  DEFAULT_PROGRAMS,
  getAdminPrograms,
  PROGRAMS_UPDATED_EVENT,
  savePrograms
} from '../data/programs.js';
import {
  createTestimonial,
  deleteTestimonial,
  getAdminTestimonials,
  TESTIMONIALS_UPDATED_EVENT,
  updateTestimonial
} from '../data/testimonials.js';
import {
  getPromoNotifications,
  markPromoNotificationsRead,
  PROMO_NOTIFICATIONS_UPDATED_EVENT
} from '../data/promoNotifications.js';
import { confirmPromoPayment } from '../data/payments.js';
import { AppointmentSection } from './admin/AppointmentSection.jsx';
import { ProgramsSection } from './admin/ProgramsSection.jsx';
import { TestimonialsSection } from './admin/TestimonialsSection.jsx';
import { WalkInInquirySection } from './admin/WalkInInquirySection.jsx';
import { AdminSidebar } from './admin/AdminSidebar.jsx';
import { AppointmentConflictDialog } from './admin/AppointmentConflictDialog.jsx';
import { DashboardSection, InquiriesSection } from './admin/InquirySections.jsx';
import { PromoNotificationsSection } from './admin/PromoNotificationsSection.jsx';
import { ParentPortalAdminSection } from './admin/ParentPortalAdminSection.jsx';
import { fromDateKey, toDateKey } from '../utils/date.js';
import { getAdminSession, loginAdmin, logoutAdmin } from '../data/auth.js';
import { ADMIN_AUTH_REQUIRED_EVENT } from '../data/api.js';

function createEmptyWalkInForm() {
  return {
    name: '',
    contactNumber: '',
    email: '',
    relationship: '',
    childName: '',
    age: 'under-3',
    address: '',
    message: ''
  };
}

function createEmptyProgramForm() {
  return { title: '', age: '', description: '' };
}

function createEmptyTestimonialForm() {
  return { quote: '', author: '' };
}

const sectionCopy = {
  dashboard: {
    eyebrow: 'OVERVIEW',
    title: 'Welcome to your dashboard',
    description: 'A quick look at Hope and Bloom activity.'
  },
  inquiries: {
    eyebrow: 'FAMILY ENQUIRIES',
    title: 'Inquiries',
    description: 'Messages from families who want to learn about your services.'
  },
  'add-inquiry': {
    eyebrow: 'WALK-IN REGISTRATION',
    title: 'Add Inquiry',
    description: 'Manually record an inquiry received directly at the center.'
  },
  appointments: {
    eyebrow: 'SCHEDULE',
    title: 'Appointments',
    description: 'Create and manage appointments on the shared calendar.'
  },
  programs: {
    eyebrow: 'CENTER SERVICES',
    title: 'Programs',
    description: 'Manage the services families see on the Hope and Bloom website.'
  },
  testimonials: {
    eyebrow: 'FAMILY STORIES',
    title: 'Testimonials',
    description: 'Manage parent testimonials shown on the Hope and Bloom website.'
  },
  'promo-alerts': {
    eyebrow: 'PROMO ACTIVITY',
    title: 'Promo alerts',
    description: 'Review demo package selections. They are not verified payments.'
  },
  'parent-portal': {
    eyebrow: 'FAMILY ACCESS',
    title: 'Parent portal',
    description: 'Verify family accounts and share child-specific updates with parents.'
  },
  settings: {
    eyebrow: 'ADMINISTRATION',
    title: 'Settings',
    description: 'Manage website administration and data access.'
  }
};

export function AdminPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [activeSection, setActiveSection] = useState('dashboard');
  const [inquiries, setInquiries] = useState([]);
  const [inquiryError, setInquiryError] = useState('');
  const [walkInForm, setWalkInForm] = useState(createEmptyWalkInForm);
  const [appointments, setAppointments] = useState([]);
  const [appointmentError, setAppointmentError] = useState('');
  const [appointmentNotice, setAppointmentNotice] = useState('');
  const [appointmentConflict, setAppointmentConflict] = useState(null);
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [programs, setPrograms] = useState(DEFAULT_PROGRAMS);
  const [programError, setProgramError] = useState('');
  const [programNotice, setProgramNotice] = useState('');
  const [editingProgramId, setEditingProgramId] = useState('');
  const [programForm, setProgramForm] = useState(createEmptyProgramForm);
  const [testimonials, setTestimonials] = useState([]);
  const [testimonialError, setTestimonialError] = useState('');
  const [testimonialNotice, setTestimonialNotice] = useState('');
  const [editingTestimonialId, setEditingTestimonialId] = useState('');
  const [testimonialForm, setTestimonialForm] = useState(createEmptyTestimonialForm);
  const [promoNotifications, setPromoNotifications] = useState([]);
  const [promoNotificationError, setPromoNotificationError] = useState('');
  const section = sectionCopy[activeSection];
  const unreadPromoNotificationCount = promoNotifications.filter(
    (notification) => !notification.isRead
  ).length;
  const testimonialReviewCount = testimonials.filter((testimonial) => testimonial.pending).length;

  useEffect(() => {
    let active = true;
    getAdminSession()
      .then(({ authenticated }) => {
        if (active) setIsAuthenticated(authenticated);
      })
      .catch((error) => {
        if (active) setAuthError(error.message);
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let active = true;
    const refreshInquiries = async () => {
      try {
        const savedInquiries = await getDemoInquiries();
        if (active) {
          setInquiries(savedInquiries);
          setInquiryError('');
        }
      } catch (error) {
        if (active) setInquiryError(error.message);
      }
    };

    const refreshAppointments = async () => {
      try {
        const savedAppointments = await getDemoAppointments();
        if (active) {
          setAppointments(savedAppointments);
          setAppointmentError('');
        }
      } catch (error) {
        if (active) setAppointmentError(error.message);
      }
    };

    const refreshPrograms = async () => {
      try {
        const savedPrograms = await getAdminPrograms();
        if (active) {
          setPrograms(savedPrograms);
          setProgramError('');
        }
      } catch (error) {
        if (active) setProgramError(error.message);
      }
    };

    const refreshTestimonials = async () => {
      try {
        const savedTestimonials = await getAdminTestimonials();
        if (active) {
          setTestimonials(savedTestimonials);
          setTestimonialError('');
        }
      } catch (error) {
        if (active) setTestimonialError(error.message);
      }
    };

    const refreshPromoNotifications = async () => {
      try {
        const notifications = await getPromoNotifications();
        if (active) {
          setPromoNotifications(notifications);
          setPromoNotificationError('');
        }
      } catch (error) {
        if (active) setPromoNotificationError(error.message);
      }
    };

    const refreshAll = () => {
      refreshInquiries();
      refreshAppointments();
      refreshPrograms();
      refreshTestimonials();
      refreshPromoNotifications();
    };
    refreshAll();
    const subscriptions = [
      [INQUIRIES_UPDATED_EVENT, refreshInquiries],
      [APPOINTMENTS_UPDATED_EVENT, refreshAppointments],
      [PROGRAMS_UPDATED_EVENT, refreshPrograms],
      [TESTIMONIALS_UPDATED_EVENT, refreshTestimonials],
      [PROMO_NOTIFICATIONS_UPDATED_EVENT, refreshPromoNotifications]
    ];

    subscriptions.forEach(([eventName, refresh]) => {
      window.addEventListener(eventName, refresh);
    });
    const requireSignIn = () => {
      setAuthError('Your admin session has expired. Please sign in again.');
      setIsAuthenticated(false);
    };
    window.addEventListener(ADMIN_AUTH_REQUIRED_EVENT, requireSignIn);
    const refreshInterval = window.setInterval(refreshAll, 15000);

    return () => {
      active = false;
      subscriptions.forEach(([eventName, refresh]) => {
        window.removeEventListener(eventName, refresh);
      });
      window.removeEventListener(ADMIN_AUTH_REQUIRED_EVENT, requireSignIn);
      window.clearInterval(refreshInterval);
    };
  }, [isAuthenticated]);

  const removeInquiry = async (id) => {
    if (!window.confirm('Delete this inquiry permanently?')) {
      return;
    }

    try {
      await deleteDemoInquiry(id);
      setInquiryError('');
    } catch (error) {
      setInquiryError(error.message);
    }
  };

  const updateInquiry = async (id, updates) => {
    try {
      await updateDemoInquiry(id, updates);
      setInquiryError('');
      return true;
    } catch (error) {
      setInquiryError(error.message);
      return false;
    }
  };

  const addWalkInInquiry = async (event) => {
    event.preventDefault();
    try {
      await saveDemoInquiry({ ...walkInForm, source: 'walk-in' });
      setWalkInForm(createEmptyWalkInForm());
      setInquiryError('');
      setActiveSection('inquiries');
    } catch (error) {
      setInquiryError(error.message);
    }
  };

  const addAppointment = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    try {
      await saveDemoAppointment({
        name: String(formData.get('clientName') || ''),
        date: selectedDate,
        time: String(formData.get('time') || ''),
        type: String(formData.get('type') || ''),
        notes: String(formData.get('notes') || '')
      });
      form.reset();
      setAppointmentError('');
      setAppointmentNotice('Appointment saved to the database.');
    } catch (error) {
      setAppointmentNotice('');
      if (error.code === 'APPOINTMENT_CONFLICT' || error.code === 'APPOINTMENT_PAST_DATE') {
        setAppointmentError('');
        setAppointmentConflict({
          reason: error.code,
          name: error.appointment ? error.appointment.name : '',
          date: selectedDate,
          time: error.appointment ? error.appointment.time : '',
          type: error.appointment ? error.appointment.type : ''
        });
      } else {
        setAppointmentError(error.message);
      }
    }
  };

  const removeAppointment = async (id) => {
    if (!window.confirm('Delete this appointment permanently?')) {
      return;
    }

    try {
      await deleteDemoAppointment(id);
      setAppointmentError('');
      setAppointmentNotice('Appointment deleted.');
    } catch (error) {
      setAppointmentNotice('');
      setAppointmentError(error.message);
    }
  };

  const markAllPromoNotificationsRead = async () => {
    try {
      await markPromoNotificationsRead();
      setPromoNotificationError('');
    } catch (error) {
      setPromoNotificationError(error.message);
    }
  };

  const confirmPromoPaymentReceived = async (referenceNumber) => {
    if (!window.confirm('Confirm only after you have verified this payment as paid in the PayMongo Dashboard.')) {
      return;
    }
    try {
      await confirmPromoPayment(referenceNumber);
      setPromoNotifications(await getPromoNotifications());
      setPromoNotificationError('');
    } catch (error) {
      setPromoNotificationError(error.message);
    }
  };

  const persistPrograms = async (updatedPrograms, successMessage) => {
    try {
      const savedPrograms = await savePrograms(updatedPrograms);
      setPrograms(savedPrograms);
      setProgramError('');
      setProgramNotice(successMessage);
      return true;
    } catch (error) {
      setProgramNotice('');
      setProgramError(error.message);
      return false;
    }
  };

  const saveProgram = async (event) => {
    event.preventDefault();
    const title = programForm.title.trim();
    const age = programForm.age.trim();
    const description = programForm.description.trim();
    const isEditing = Boolean(editingProgramId);
    const updatedPrograms = isEditing
      ? programs.map((program) => (
        program.id === editingProgramId
          ? { ...program, title, age, description }
          : program
      ))
      : [{
        id: `program-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        title,
        age,
        description,
        active: true
      }, ...programs];

    const successMessage = isEditing
      ? 'Program changes saved. Published programs appear on the website.'
      : 'Program added and published on the website.';
    if (await persistPrograms(updatedPrograms, successMessage)) {
      setProgramForm(createEmptyProgramForm());
      setEditingProgramId('');
    }
  };

  const editProgram = (program) => {
    setEditingProgramId(program.id);
    setProgramForm({
      title: program.title,
      age: program.age,
      description: program.description
    });
    setProgramNotice('');
    setProgramError('');
  };

  const toggleProgramVisibility = async (program) => {
    const active = !program.active;
    const updatedPrograms = programs.map((item) => (
      item.id === program.id ? { ...item, active } : item
    ));
    await persistPrograms(
      updatedPrograms,
      active
        ? 'Program published on the website.'
        : 'Program hidden from the website.'
    );
  };

  const cancelProgramEdit = () => {
    setProgramForm(createEmptyProgramForm());
    setEditingProgramId('');
    setProgramError('');
    setProgramNotice('');
  };

  const persistTestimonial = async (save, successMessage) => {
    try {
      await save();
      setTestimonialError('');
      setTestimonialNotice(successMessage);
      return true;
    } catch (error) {
      setTestimonialNotice('');
      setTestimonialError(error.message);
      return false;
    }
  };

  const saveTestimonial = async (event) => {
    event.preventDefault();
    const quote = testimonialForm.quote.trim();
    const author = testimonialForm.author.trim();
    const isEditing = Boolean(editingTestimonialId);
    const successMessage = isEditing
      ? 'Testimonial changes saved.'
      : 'Testimonial added and published on the website.';
    const save = isEditing
      ? () => updateTestimonial(editingTestimonialId, { quote, author })
      : () => createTestimonial({ quote, author });
    if (await persistTestimonial(save, successMessage)) {
      setTestimonialForm(createEmptyTestimonialForm());
      setEditingTestimonialId('');
    }
  };

  const editTestimonial = (testimonial) => {
    setEditingTestimonialId(testimonial.id);
    setTestimonialForm({
      quote: testimonial.quote,
      author: testimonial.author
    });
    setTestimonialNotice('');
    setTestimonialError('');
  };

  const toggleTestimonialVisibility = async (testimonial) => {
    const active = !testimonial.active;
    await persistTestimonial(
      () => updateTestimonial(testimonial.id, { active, pending: false }),
      active
        ? 'Testimonial published on the website.'
        : 'Testimonial hidden from the website.'
    );
  };

  const removeTestimonial = async (id) => {
    if (!window.confirm('Remove this testimonial permanently?')) {
      return;
    }

    if (await persistTestimonial(() => deleteTestimonial(id), 'Testimonial removed.')) {
      if (editingTestimonialId === id) {
        setTestimonialForm(createEmptyTestimonialForm());
        setEditingTestimonialId('');
      }
    }
  };

  const cancelTestimonialEdit = () => {
    setTestimonialForm(createEmptyTestimonialForm());
    setEditingTestimonialId('');
    setTestimonialError('');
    setTestimonialNotice('');
  };

  const selectedDateValue = fromDateKey(selectedDate);
  const moveCalendarMonth = (offset) => {
    const nextMonth = new Date(
      selectedDateValue.getFullYear(),
      selectedDateValue.getMonth() + offset,
      1
    );
    const lastDayInMonth = new Date(nextMonth.getFullYear(), nextMonth.getMonth() + 1, 0).getDate();
    nextMonth.setDate(Math.min(selectedDateValue.getDate(), lastDayInMonth));
    setSelectedDate(toDateKey(nextMonth));
    setAppointmentNotice('');
  };

  const submitAdminLogin = async (event) => {
    event.preventDefault();
    setIsSigningIn(true);
    setAuthError('');
    try {
      await loginAdmin(adminPassword);
      setAdminPassword('');
      setIsAuthenticated(true);
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setIsSigningIn(false);
    }
  };

  const signOut = async () => {
    try {
      await logoutAdmin();
      setIsAuthenticated(false);
      setAuthError('');
      setAdminPassword('');
      setInquiries([]);
      setAppointments([]);
      setPrograms(DEFAULT_PROGRAMS);
      setTestimonials([]);
      setPromoNotifications([]);
    } catch (error) {
      setAuthError(error.message);
    }
  };

  if (!authChecked) {
    return (
      <main className="admin-login-shell">
        <p role="status">Checking admin access…</p>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="admin-login-shell">
        <form className="admin-login-card" onSubmit={submitAdminLogin}>
          <p className="admin-eyebrow">HOPE &amp; BLOOM ADMIN</p>
          <h1>Sign in</h1>
          <p>Enter the administrator password to continue.</p>
          {authError && <p className="admin-inquiry-error" role="alert">{authError}</p>}
          <label htmlFor="admin-password">Admin password</label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            required
            value={adminPassword}
            onChange={(event) => setAdminPassword(event.target.value)}
          />
          <button className="btn" type="submit" disabled={isSigningIn}>
            {isSigningIn ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </main>
    );
  }

  return (
    <div className="admin-shell">
      <AdminSidebar
        activeSection={activeSection}
        inquiryCount={inquiries.length}
        promoNotificationCount={unreadPromoNotificationCount}
        testimonialReviewCount={testimonialReviewCount}
        onNavigate={setActiveSection}
      />

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-breadcrumb">Hope &amp; Bloom <span>/</span> Admin</div>
          <div className="admin-profile">
            <span className="admin-avatar" aria-hidden="true">H</span>
            <span>Administrator</span>
            <button className="admin-logout-button" type="button" onClick={signOut}>Sign out</button>
          </div>
        </header>

        <div className="admin-content">
          {unreadPromoNotificationCount > 0 && activeSection !== 'promo-alerts' && (
            <div className="admin-promo-alert-banner" role="status">
              <span>
                  {unreadPromoNotificationCount} new demo promo {unreadPromoNotificationCount === 1 ? 'selection' : 'selections'}.
                  These are not verified payments.
              </span>
              <button type="button" onClick={() => setActiveSection('promo-alerts')}>
                View alerts
              </button>
            </div>
          )}

          <div className="admin-page-heading">
            <div>
              <p className="admin-eyebrow">{section.eyebrow}</p>
              <h1>{section.title}</h1>
              <p className="admin-page-description">{section.description}</p>
            </div>
            {activeSection === 'dashboard' && (
              <a className="admin-primary-link" href="/#contact">View contact form <span aria-hidden="true">↗</span></a>
            )}
          </div>

          <div className="admin-preview-notice" role="note">
            <span className="admin-notice-icon" aria-hidden="true">i</span>
            <p><strong>Connected to the shared database.</strong> Admin data is available across devices. Do not store sensitive medical details here; demo promo selections are not verified payments and do not activate a package.</p>
          </div>

          {activeSection === 'dashboard' && (
            <DashboardSection
              inquiries={inquiries}
              appointmentCount={appointments.length}
              publishedProgramCount={programs.filter((program) => program.active).length}
              inquiryError={inquiryError}
              onDeleteInquiry={removeInquiry}
              onUpdateInquiry={updateInquiry}
              onViewInquiries={() => setActiveSection('inquiries')}
            />
          )}

          {activeSection === 'inquiries' && (
            <InquiriesSection
              inquiries={inquiries}
              inquiryError={inquiryError}
              onDeleteInquiry={removeInquiry}
              onUpdateInquiry={updateInquiry}
              onAddInquiry={() => setActiveSection('add-inquiry')}
            />
          )}

          {activeSection === 'add-inquiry' && (
            <WalkInInquirySection
              walkInForm={walkInForm}
              setWalkInForm={setWalkInForm}
              onSubmit={addWalkInInquiry}
            />
          )}

          {activeSection === 'appointments' && (
            <AppointmentSection
              appointments={appointments}
              appointmentError={appointmentError}
              appointmentNotice={appointmentNotice}
              selectedDate={selectedDate}
              onSelectDate={(dateKey) => {
                setSelectedDate(dateKey);
                setAppointmentNotice('');
              }}
              onMoveMonth={moveCalendarMonth}
              onDeleteAppointment={removeAppointment}
              onAddAppointment={addAppointment}
            />
          )}

          {activeSection === 'programs' && (
            <ProgramsSection
              programs={programs}
              programError={programError}
              programNotice={programNotice}
              editingProgramId={editingProgramId}
              programForm={programForm}
              setProgramForm={setProgramForm}
              onSaveProgram={saveProgram}
              onEditProgram={editProgram}
              onToggleProgramVisibility={toggleProgramVisibility}
              onCancelEdit={cancelProgramEdit}
            />
          )}

          {activeSection === 'testimonials' && (
            <TestimonialsSection
              testimonials={testimonials}
              error={testimonialError}
              notice={testimonialNotice}
              editingTestimonialId={editingTestimonialId}
              testimonialForm={testimonialForm}
              setTestimonialForm={setTestimonialForm}
              onSaveTestimonial={saveTestimonial}
              onEditTestimonial={editTestimonial}
              onToggleTestimonialVisibility={toggleTestimonialVisibility}
              onDeleteTestimonial={removeTestimonial}
              onCancelEdit={cancelTestimonialEdit}
            />
          )}

          {activeSection === 'promo-alerts' && (
            <PromoNotificationsSection
              notifications={promoNotifications}
              error={promoNotificationError}
              onMarkAllRead={markAllPromoNotificationsRead}
              onConfirmPayment={confirmPromoPaymentReceived}
            />
          )}

          {activeSection === 'parent-portal' && <ParentPortalAdminSection />}

          {activeSection === 'settings' && (
            <section className="admin-panel admin-settings-panel" aria-label="Admin settings">
              <span className="admin-settings-icon" aria-hidden="true">⚙</span>
              <div>
                <h2>Database and access</h2>
                <p>Admin access is protected by the server-configured password. Keep the password and MongoDB credentials private. For production, deploy behind HTTPS and configure backups and database access restrictions.</p>
              </div>
            </section>
          )}

          <footer className="admin-footer">Hope and Bloom · Admin</footer>
        </div>
      </main>
      <AppointmentConflictDialog conflict={appointmentConflict} onClose={() => setAppointmentConflict(null)} />
    </div>
  );
}
