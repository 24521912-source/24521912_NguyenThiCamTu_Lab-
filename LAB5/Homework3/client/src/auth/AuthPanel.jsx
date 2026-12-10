import { useState } from 'react';

import { useAuth } from './useAuth.js';

import {
  fetchVerifiedIdentity,
} from '../services/api.js';

import RoomApiProbe from './RoomApiProbe.jsx';

function IdentityVerification({ user }) {
  const [verification, setVerification] = useState({
    status: 'idle',
    name: '',
    error: '',
  });

  async function verifyIdentity() {
    setVerification({
      status: 'checking',
      name: '',
      error: '',
    });

    try {
      const verifiedUser =
        await fetchVerifiedIdentity(user);

      setVerification({
        status: 'verified',
        name: verifiedUser.name,
        error: '',
      });
    } catch (error) {
      setVerification({
        status: 'failed',
        name: '',
        error: error.message,
      });
    }
  }

  return (
    <div className="identity-verification">
      <button
        type="button"
        className="auth-button auth-button--secondary"
        onClick={verifyIdentity}
        disabled={
          verification.status === 'checking'
        }
      >
        {verification.status === 'checking'
          ? 'Verifying...'
          : 'Verify backend identity'}
      </button>

      {verification.status === 'verified' && (
        <p
          className="auth-success"
          role="status"
        >
          Backend identity verified: {verification.name}
        </p>
      )}

      {verification.status === 'failed' && (
        <p
          className="auth-error"
          role="alert"
        >
          {verification.error}
        </p>
      )}
    </div>
  );
}

export default function AuthPanel() {
  const {
    user,
    loading,
    pending,
    error,
    login,
    logout,
  } = useAuth();

  return (
    <section
      className="auth-panel"
      aria-labelledby="auth-title"
    >
      <h2 id="auth-title">
        Authentication
      </h2>

      {loading ? (
        <p
          className="auth-description"
          role="status"
        >
          Loading authentication...
        </p>
      ) : user ? (
        <>
          <div className="user-details">
            <p
              className="auth-success"
              role="status"
            >
              Signed in successfully
            </p>

            <p className="user-name">
              {user.displayName || 'Chat User'}
            </p>
          </div>

          <IdentityVerification
            key={user.uid}
            user={user}
          />

          <RoomApiProbe
            key={`room-probe-${user.uid}`}
            user={user}
          />

          <button
            type="button"
            className="auth-button auth-button--secondary"
            onClick={logout}
            disabled={pending}
          >
            Sign out
          </button>
        </>
      ) : (
        <>
          <p className="auth-description">
            Sign in to access the chat workspace.
          </p>

          <button
            type="button"
            className="auth-button"
            onClick={login}
            disabled={pending}
          >
            {pending
              ? 'Signing in...'
              : 'Sign in with Google'}
          </button>
        </>
      )}

      {error && (
        <p
          className="auth-error"
          role="alert"
        >
          {error}
        </p>
      )}
    </section>
  );
}