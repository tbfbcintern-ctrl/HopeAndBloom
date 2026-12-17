import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { AdminPage } from './components/AdminPage.jsx';
import { ParentPortalPage } from './components/ParentPortalPage.jsx';
import './styles/index.css';

const isAdminPage = window.location.pathname.replace(/\/+$/, '') === '/admin';
const isParentPortal = window.location.pathname.replace(/\/+$/, '') === '/parent';

function AppWithStartupLoader({ children }) {
  const [showStartupLoader, setShowStartupLoader] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowStartupLoader(false), 1800);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      {children}
      {showStartupLoader && (
        <main className="app-loading app-loading-overlay" role="status" aria-live="polite">
          <div className="app-loading-petals" aria-hidden="true">
            <span className="app-loading-petal"></span>
            <span className="app-loading-petal"></span>
            <span className="app-loading-petal"></span>
            <span className="app-loading-petal"></span>
            <span className="app-loading-petal"></span>
          </div>
          <img className="app-loading-logo" src="/hope-and-bloom-full-logo.png" alt="Hope & Bloom" />
          <span className="app-loading-spinner" aria-hidden="true"></span>
          <p className="app-loading-caption">Making room to bloom…</p>
          <div className="app-loading-progress" aria-hidden="true"><span></span></div>
        </main>
      )}
    </>
  );
}

const page = isAdminPage ? <AdminPage /> : isParentPortal ? <ParentPortalPage /> : <App />;
createRoot(document.getElementById('root')).render(
  <AppWithStartupLoader>{page}</AppWithStartupLoader>
);
