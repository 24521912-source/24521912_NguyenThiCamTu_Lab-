import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { AuthState } from '../src/auth/useAuthUser';

const authState = vi.hoisted(() => ({ current: { status: 'loading' } as AuthState }));
vi.mock('../src/auth/useAuthUser', () => ({ useAuthUser: () => authState.current }));
vi.mock('../src/auth/auth', () => ({ signIn: vi.fn(), signOut: vi.fn(), getIdToken: vi.fn() }));

const { default: App } = await import('../src/App');

describe('App', () => {
  it('renders the page heading and loading state', () => {
    authState.current = { status: 'loading' };
    render(<App />);

    expect(screen.getByRole('heading', { level: 1, name: 'Presigned Media Upload' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Checking sign-in status');
  });

  it('asks signed-out users to sign in instead of showing the upload form', () => {
    authState.current = { status: 'signed-out' };
    render(<App />);

    expect(screen.getByRole('form', { name: 'Sign in to upload' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Image')).not.toBeInTheDocument();
  });

  it('shows the upload form and a sign-out button when signed in', () => {
    authState.current = { status: 'signed-in', email: 'a@example.com' };
    render(<App />);

    expect(screen.getByText(/Signed in as a@example.com/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toHaveAttribute('type', 'button');
    expect(screen.getByRole('form', { name: 'Upload an image' })).toBeInTheDocument();
  });

  it('surfaces configuration errors', () => {
    authState.current = { status: 'error', message: 'Missing Firebase configuration: VITE_FIREBASE_API_KEY' };
    render(<App />);

    expect(screen.getByRole('alert')).toHaveTextContent('VITE_FIREBASE_API_KEY');
  });
});
