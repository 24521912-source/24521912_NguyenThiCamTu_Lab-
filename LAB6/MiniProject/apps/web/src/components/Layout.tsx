import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';

import { signOut } from '../auth/auth.ts';
import { AuthForm } from '../auth/AuthForm.tsx';
import { useAuth } from '../auth/AuthProvider.tsx';
import { WebMcpTools } from '../webmcp/WebMcpTools.tsx';
import { Dialog } from './Dialog.tsx';
import { LiveStatusBar } from './LiveStatusBar.tsx';
import { TelemetryHud } from './TelemetryHud.tsx';
import { useTheme } from './useTheme.ts';

const LINKS = [
  { to: '/', label: 'Evidence' },
  { to: '/reels', label: 'Handcam reels' },
  { to: '/matchday', label: 'Man Dan FC' },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <ul className="nav-links">
      {LINKS.map(({ to, label }) => (
        <li key={to}>
          <NavLink to={to} onClick={onNavigate}>
            {label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

function Account() {
  const auth = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const signOutRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (auth.status !== 'signed-in' || !isOpen) return;
    // The button that opened the dialog is gone, so focus moves to its replacement.
    setIsOpen(false);
    signOutRef.current?.focus();
  }, [auth.status, isOpen]);

  if (auth.status === 'loading') return <span className="muted">Checking sign-in…</span>;
  if (auth.status === 'error') {
    return (
      <span className="error" role="alert">
        {auth.message}
      </span>
    );
  }
  if (auth.status === 'signed-in') {
    return (
      <>
        <span className="account__name">
          {auth.email ?? 'Signed in'}
          {auth.role === 'moderator' && <span className="tag">Moderator</span>}
        </span>
        <button ref={signOutRef} type="button" onClick={() => void signOut()}>
          Sign out
        </button>
      </>
    );
  }
  return (
    <>
      <button type="button" className="primary" aria-haspopup="dialog" onClick={() => setIsOpen(true)}>
        Sign in
      </button>
      {isOpen && (
        <Dialog title="Your account" onClose={() => setIsOpen(false)}>
          <AuthForm />
        </Dialog>
      )}
    </>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  const { theme, toggle } = useTheme();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    // A route change replaces the content, so keyboard and screen reader users start there.
    mainRef.current?.focus();
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <p className="brand">
          S3T <span>Pulse</span>
        </p>
        <button type="button" className="menu-button" aria-haspopup="dialog" onClick={() => setIsMenuOpen(true)}>
          Menu
        </button>
        <nav className="nav-inline" aria-label="Main">
          <NavLinks />
        </nav>
        <div className="account">
          <button type="button" aria-pressed={theme === 'dark'} onClick={toggle}>
            Dark theme
          </button>
          <Account />
        </div>
      </header>
      {isMenuOpen && (
        <Dialog title="Menu" className="drawer" onClose={() => setIsMenuOpen(false)}>
          <nav aria-label="Main">
            <NavLinks onNavigate={() => setIsMenuOpen(false)} />
          </nav>
        </Dialog>
      )}
      <LiveStatusBar />
      <TelemetryHud />
      <WebMcpTools />
      <main id="main" ref={mainRef} tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <p>
          A student project for MSIS207, Lab 6. Dossiers, results and petition numbers marked “Demo” are invented and describe no
          real person, club or event.
        </p>
      </footer>
    </div>
  );
}
