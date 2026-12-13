const AUTHENTICATED_URL_ERROR = 'DSH_WEB_URL must be the full authenticated URL printed by dsh web, including a non-empty token query parameter';
const PREVIEW_NOTICE_TITLE = /预览版|preview/i;
const PREVIEW_NOTICE_CONTINUE = /继续|continue/i;
const ONBOARDING_TITLE = /Get started|开始使用/i;
const ONBOARDING_CLOSE = /^(Close|关闭)$/i;

export function parseHostLaunchUrl(rawUrl) {
  const value = rawUrl?.trim();
  if (!value) throw new Error(AUTHENTICATED_URL_ERROR);

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`DSH_WEB_URL must be an absolute URL: ${value}`);
  }

  if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/' || !url.searchParams.get('token')) {
    throw new Error(AUTHENTICATED_URL_ERROR);
  }

  return {
    launchUrl: url.href,
    origin: url.origin,
  };
}

export async function dismissHarnessPreviewNotice(page) {
  const dialog = page.getByRole('dialog').filter({ hasText: PREVIEW_NOTICE_TITLE });
  try {
    await dialog.waitFor({ state: 'visible', timeout: 5_000 });
  } catch {
    return false;
  }
  await dialog.getByRole('button', { name: PREVIEW_NOTICE_CONTINUE }).click();
  await dialog.waitFor({ state: 'hidden', timeout: 5_000 });
  return true;
}

/**
 * Dismiss the first-run "Get started" sign-in dialog a profile without a
 * configured model shows. A configured host never renders it.
 */
export async function dismissHarnessOnboarding(page) {
  const deadline = Date.now() + 3_000;
  while (Date.now() < deadline) {
    const dialog = page.getByRole('dialog').filter({ hasText: ONBOARDING_TITLE });
    const close = dialog.getByRole('button', { name: ONBOARDING_CLOSE });
    if (await close.count()) {
      try {
        await close.click({ timeout: 2_000 });
        await dialog.waitFor({ state: 'hidden', timeout: 2_000 });
      } catch {
        // The dialog may close while the click is dispatched.
      }
      return true;
    }
    // A reload renders this dialog after the app finishes booting.
    await page.waitForTimeout(150);
  }
  return false;
}

export async function authenticateHostPage(page, launchUrl) {
  const response = await page.goto(launchUrl, { waitUntil: 'domcontentloaded' });
  if (!response || response.status() >= 400) {
    throw new Error('Harness Web authentication failed; use the full URL printed by dsh web, including token=...');
  }
  await page.goto('/');
  await dismissHarnessPreviewNotice(page);
  await dismissHarnessOnboarding(page);
}
