import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  loginSchema,
  registrationSchema,
} from '../src/auth/auth.schemas';

describe('Login schema', () => {
  it('accepts valid credentials', () => {
    const result = loginSchema.safeParse({
      email: 'student@example.com',
      password: 'password123',
    });

    expect(result.success).toBe(true);
  });

  it('rejects an invalid email', () => {
    const result = loginSchema.safeParse({
      email: 'invalid-email',
      password: 'password123',
    });

    expect(result.success).toBe(false);
  });

  it('rejects an empty email', () => {
    const result = loginSchema.safeParse({
      email: '',
      password: 'password123',
    });

    expect(result.success).toBe(false);
  });

  it('rejects an empty password', () => {
    const result = loginSchema.safeParse({
      email: 'student@example.com',
      password: '',
    });

    expect(result.success).toBe(false);
  });

  it('rejects missing fields', () => {
    expect(
      loginSchema.safeParse({}).success,
    ).toBe(false);
  });

  it('rejects incorrect runtime types', () => {
    const result = loginSchema.safeParse({
      email: 123,
      password: true,
    });

    expect(result.success).toBe(false);
  });

  it('trims whitespace around the email', () => {
    const result = loginSchema.parse({
      email: '  student@example.com  ',
      password: 'password123',
    });

    expect(result.email).toBe(
      'student@example.com',
    );
  });

  it('preserves password whitespace', () => {
    const password = ' password123 ';

    const result = loginSchema.parse({
      email: 'student@example.com',
      password,
    });

    expect(result.password).toBe(password);
  });

  it('does not apply registration password rules', () => {
    const result = loginSchema.safeParse({
      email: 'student@example.com',
      password: 'abc',
    });

    expect(result.success).toBe(true);
  });
});

describe('Registration schema', () => {
  it('accepts a valid registration payload', () => {
    const result = registrationSchema.safeParse({
      email: 'student@example.com',
      password: 'password123',
    });

    expect(result.success).toBe(true);
  });

  it('accepts a password with six characters', () => {
    const result = registrationSchema.safeParse({
      email: 'student@example.com',
      password: '123456',
    });

    expect(result.success).toBe(true);
  });

  it('rejects a password shorter than six characters', () => {
    const result = registrationSchema.safeParse({
      email: 'student@example.com',
      password: '12345',
    });

    expect(result.success).toBe(false);
  });

  it('rejects an invalid email', () => {
    const result = registrationSchema.safeParse({
      email: 'invalid-email',
      password: 'password123',
    });

    expect(result.success).toBe(false);
  });

  it('rejects an empty password', () => {
    const result = registrationSchema.safeParse({
      email: 'student@example.com',
      password: '',
    });

    expect(result.success).toBe(false);
  });

  it('rejects missing fields', () => {
    expect(
      registrationSchema.safeParse({}).success,
    ).toBe(false);
  });
});