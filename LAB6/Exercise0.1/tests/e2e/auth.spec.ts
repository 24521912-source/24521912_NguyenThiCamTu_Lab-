import {
  test,
  expect,
} from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');

  await expect(
    page.getByText(
      'You are not signed in.',
      { exact: true },
    ),
  ).toBeVisible();
});

test('completes login and logout without repeated subscriptions', async ({
  page,
}) => {
  const initialStats = await page.evaluate(
    () => window.__authTest.getStats(),
  );

  expect(
    initialStats.activeSubscriptions,
  ).toBe(1);

  expect(
    initialStats.subscriptionCount,
  ).toBeGreaterThanOrEqual(2);

  expect(
    initialStats.unsubscriptionCount,
  ).toBe(
    initialStats.subscriptionCount - 1,
  );

  await page.getByRole('button', {
    name: 'Sign in',
    exact: true,
  }).click();

  const dialog = page.getByRole(
    'dialog',
    { name: 'Sign in' },
  );

  await expect(dialog).toBeVisible();

  await dialog.getByLabel(
    'Email address',
  ).pressSequentially(
    'student@example.com',
  );

  await dialog.getByLabel(
    'Password',
  ).pressSequentially(
    'password123',
  );

  const typingStats = await page.evaluate(
    () => window.__authTest.getStats(),
  );

  expect(
    typingStats.subscriptionCount,
  ).toBe(
    initialStats.subscriptionCount,
  );

  expect(
    typingStats.activeSubscriptions,
  ).toBe(1);

  await dialog.getByRole('button', {
    name: 'Sign in',
    exact: true,
  }).click();

  await expect(dialog).toBeHidden();

  await expect(
    page.getByText('student@example.com'),
  ).toBeVisible();

  await page.getByRole('button', {
    name: 'Sign out',
  }).click();

  await expect(
    page.getByText(
      'You are not signed in.',
      { exact: true },
    ),
  ).toBeVisible();

  const finalStats = await page.evaluate(
    () => window.__authTest.getStats(),
  );

  expect(finalStats.loginCalls).toBe(1);
  expect(finalStats.logoutCalls).toBe(1);

  expect(
    finalStats.activeSubscriptions,
  ).toBe(1);

  expect(
    finalStats.subscriptionCount,
  ).toBe(
    initialStats.subscriptionCount,
  );
});

test('registers a new user', async ({
  page,
}) => {
  await page.getByRole('button', {
    name: 'Register',
  }).click();

  const dialog = page.getByRole(
    'dialog',
    { name: 'Create an account' },
  );

  await dialog.getByLabel(
    'Email address',
  ).fill('new-user@example.com');

  await dialog.getByLabel(
    'Password',
  ).fill('password123');

  await dialog.getByRole('button', {
    name: 'Create account',
  }).click();

  await expect(dialog).toBeHidden();

  await expect(
    page.getByText(
      'new-user@example.com',
    ),
  ).toBeVisible();

  const stats = await page.evaluate(
    () => window.__authTest.getStats(),
  );

  expect(stats.registerCalls).toBe(1);
});

test('rejects invalid registration data', async ({
  page,
}) => {
  await page.getByRole('button', {
    name: 'Register',
  }).click();

  const dialog = page.getByRole(
    'dialog',
  );

  await dialog.getByLabel(
    'Email address',
  ).fill('invalid-email');

  await dialog.getByLabel(
    'Password',
  ).fill('123');

  await dialog.getByRole('button', {
    name: 'Create account',
  }).click();

  await expect(
    dialog.getByText(
      'Enter a valid email address.',
    ),
  ).toBeVisible();

  await expect(
    dialog.getByText(
      'Password must contain at least 6 characters.',
    ),
  ).toBeVisible();

  await expect(
    dialog.getByLabel('Email address'),
  ).toBeFocused();

  await expect(
    dialog.getByLabel('Email address'),
  ).toHaveAttribute(
    'aria-invalid',
    'true',
  );

  const stats = await page.evaluate(
    () => window.__authTest.getStats(),
  );

  expect(stats.registerCalls).toBe(0);
  expect(stats.loginCalls).toBe(0);
});

test('displays invalid credential errors', async ({
  page,
}) => {
  await page.getByRole('button', {
    name: 'Sign in',
    exact: true,
  }).click();

  const dialog = page.getByRole(
    'dialog',
  );

  await dialog.getByLabel(
    'Email address',
  ).fill('student@example.com');

  await dialog.getByLabel(
    'Password',
  ).fill('wrong-password');

  await dialog.getByRole('button', {
    name: 'Sign in',
    exact: true,
  }).click();

  await expect(
    dialog.getByRole('alert'),
  ).toHaveText(
    'Invalid email or password.',
  );

  await expect(dialog).toBeVisible();

  const stats = await page.evaluate(
    () => window.__authTest.getStats(),
  );

  expect(stats.loginCalls).toBe(1);
});

test('supports keyboard navigation and focus restoration', async ({
  page,
}) => {
  const trigger = page.getByRole(
    'button',
    {
      name: 'Sign in',
      exact: true,
    },
  );

  await trigger.focus();

  await page.keyboard.press('Enter');

  const dialog = page.getByRole(
    'dialog',
    { name: 'Sign in' },
  );

  await expect(dialog).toBeVisible();

  await expect(
    dialog.getByLabel('Email address'),
  ).toBeFocused();

  await page.keyboard.press('Tab');

  await expect(
    dialog.getByLabel('Password'),
  ).toBeFocused();

  await page.keyboard.press('Tab');

  await expect(
    dialog.getByRole('button', {
      name: 'Sign in',
      exact: true,
    }),
  ).toBeFocused();

  await page.keyboard.press('Escape');

  await expect(dialog).toBeHidden();

  await expect(trigger).toBeFocused();
});

test('prevents duplicate login requests while pending', async ({
  page,
}) => {
  await page.evaluate(() => {
    window.__authTest.holdNextLogin();
  });

  await page.getByRole('button', {
    name: 'Sign in',
    exact: true,
  }).click();

  const dialog = page.getByRole(
    'dialog',
  );

  await dialog.getByLabel(
    'Email address',
  ).fill('student@example.com');

  await dialog.getByLabel(
    'Password',
  ).fill('password123');

  await dialog.getByLabel(
    'Password',
  ).press('Enter');

  const pendingButton =
    dialog.getByRole('button', {
      name: 'Signing in...',
    });

  await expect(
    pendingButton,
  ).toBeDisabled();

  await expect(
    dialog.getByLabel('Email address'),
  ).toBeDisabled();

  await expect(
    dialog.getByLabel('Password'),
  ).toBeDisabled();

  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');

  const pendingStats = await page.evaluate(
    () => window.__authTest.getStats(),
  );

  expect(pendingStats.loginCalls).toBe(1);

  await page.evaluate(() => {
    window.__authTest.releaseLogin();
  });

  await expect(dialog).toBeHidden();

  await expect(
    page.getByText('student@example.com'),
  ).toBeVisible();

  const finalStats = await page.evaluate(
    () => window.__authTest.getStats(),
  );

  expect(finalStats.loginCalls).toBe(1);
});

test('renders the authentication dialog on mobile', async ({
  page,
}) => {
  await page.setViewportSize({
    width: 375,
    height: 667,
  });

  await page.getByRole('button', {
    name: 'Register',
  }).click();

  const dialog = page.getByRole(
    'dialog',
  );

  await expect(dialog).toBeVisible();

  await expect(
    dialog.getByLabel('Email address'),
  ).toBeVisible();

  await expect(
    dialog.getByLabel('Password'),
  ).toBeVisible();

  const hasHorizontalOverflow =
    await page.evaluate(() => {
      return (
        document.documentElement.scrollWidth >
        window.innerWidth
      );
    });

  expect(hasHorizontalOverflow).toBe(false);

  const bounds = await dialog.boundingBox();

  expect(bounds).not.toBeNull();

  if (bounds) {
    expect(bounds.x).toBeGreaterThanOrEqual(0);

    expect(
      bounds.x + bounds.width,
    ).toBeLessThanOrEqual(375);
  }
});