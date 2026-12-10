import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { EnquiryDto, EnquirySummaryDto } from '@flame/shared';
import { ADA, list, mockApi, on, renderApp, sessionWith } from '@/test/render-app';

afterEach(() => {
  vi.unstubAllGlobals();
});

const signedOut = on('GET', '/auth/session', () => ({
  status: 401,
  body: { error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } },
}));

async function fillForm() {
  const field = (name: RegExp) => screen.getByLabelText(name);
  fireEvent.change(await screen.findByLabelText(/^name/i), { target: { value: 'Ada Okafor' } });
  fireEvent.change(field(/work email/i), { target: { value: 'ada@example.com' } });
  fireEvent.change(field(/^organisation/i), { target: { value: 'Delta Energy' } });
  fireEvent.change(field(/^message/i), {
    target: { value: 'We flare at three sites and want to try Flame.' },
  });
}

const submit = () => {
  fireEvent.click(screen.getByRole('button', { name: /send message/i }));
};

describe('the contact page', () => {
  it('sends the enquiry and confirms it', async () => {
    const { requests } = mockApi(
      signedOut,
      on('POST', '/enquiries', () => ({ status: 202, body: { data: { received: true } } })),
    );
    renderApp('/contact');
    await fillForm();
    fireEvent.click(screen.getByRole('checkbox', { name: /privacy notice/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /send message/i })).toBeEnabled();
    });
    submit();

    expect(
      await screen.findByRole('heading', { name: /your message has reached us/i }),
    ).toHaveFocus();
    const sent = requests.find((r) => r.method === 'POST');
    expect(sent?.body).toEqual({
      name: 'Ada Okafor',
      email: 'ada@example.com',
      organisation: 'Delta Energy',
      jobTitle: null,
      phone: null,
      message: 'We flare at three sites and want to try Flame.',
      privacyAccepted: true,
      website: '',
    });
  });

  it('needs the privacy notice ticked and a real message before sending', async () => {
    const { requests } = mockApi(signedOut);
    renderApp('/contact');
    await fillForm();
    fireEvent.change(screen.getByLabelText(/^message/i), { target: { value: 'Hi' } });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /send message/i })).toBeEnabled();
    });
    submit();

    expect(await screen.findByText(/tick the box to agree/i)).toBeInTheDocument();
    expect(screen.getByText(/write at least 10 characters/i)).toBeInTheDocument();
    expect(requests.some((r) => r.method === 'POST')).toBe(false);
  });

  it('says plainly when too many messages were sent', async () => {
    mockApi(
      signedOut,
      on('POST', '/enquiries', () => ({
        status: 429,
        body: { error: { code: 'RATE_LIMITED', message: 'Too many messages.' } },
      })),
    );
    renderApp('/contact');
    await fillForm();
    fireEvent.click(screen.getByRole('checkbox', { name: /privacy notice/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /send message/i })).toBeEnabled();
    });
    submit();
    expect(await screen.findByText(/too many messages from here/i)).toBeInTheDocument();
  });

  it('hides the honeypot field from people and assistive technology', async () => {
    mockApi(signedOut);
    renderApp('/contact');
    await screen.findByRole('form', { name: 'Contact' });
    expect(screen.queryByRole('textbox', { name: /leave this empty/i })).not.toBeInTheDocument();
    expect(document.getElementById('contact-hp')).toHaveAttribute('tabindex', '-1');
  });
});

describe('the draft legal pages', () => {
  it.each([
    ['/privacy', /privacy notice/i],
    ['/terms', /terms of use/i],
    ['/about', /about flame/i],
  ])('%s says it is a draft', async (path, heading) => {
    mockApi(signedOut);
    renderApp(path);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(/draft, not yet in force/i);
  });

  it('names who is responsible and states the retention period', async () => {
    mockApi(signedOut);
    renderApp('/privacy');
    await screen.findByRole('heading', { level: 1, name: /privacy notice/i });
    expect(document.body).toHaveTextContent(/Bello Dahood, Agbowo, Ibadan, Nigeria/);
    expect(document.body).toHaveTextContent(/24 months from when we receive it/);
    expect(document.body).toHaveTextContent(/__Host-flame_sid/);
  });

  describe('the analytics switch', () => {
    const KEY = 'phc_abcdefghijklmnopqrstuvwxyz0123';
    afterEach(() => {
      document.head.querySelector('meta[name="flame-analytics-key"]')?.remove();
      window.localStorage.clear();
    });

    it('declares PostHog and lets the visitor turn analytics off and on in this browser', async () => {
      const meta = document.createElement('meta');
      meta.name = 'flame-analytics-key';
      meta.content = KEY;
      document.head.append(meta);
      mockApi(signedOut);
      renderApp('/privacy');
      await screen.findByRole('heading', { level: 2, name: /analytics on the public pages/i });
      expect(document.body).toHaveTextContent(/PostHog/);
      expect(screen.getByRole('status')).toHaveTextContent(/analytics is on in this browser/i);
      fireEvent.click(screen.getByRole('button', { name: /turn analytics off/i }));
      expect(screen.getByRole('status')).toHaveTextContent(/turned off in this browser/i);
      expect(window.localStorage.getItem('flame-analytics-off')).toBe('1');
      fireEvent.click(screen.getByRole('button', { name: /turn analytics back on/i }));
      expect(window.localStorage.getItem('flame-analytics-off')).toBeNull();
    });

    it('says so when analytics is not switched on for the site', async () => {
      mockApi(signedOut);
      renderApp('/privacy');
      expect(await screen.findByRole('status')).toHaveTextContent(/not switched on/i);
    });
  });
});

const ADMIN = { ...ADA, isPlatformAdmin: true };
const signedInAsAdmin = on('GET', '/auth/session', () => ({
  status: 200,
  body: { data: sessionWith([], ADMIN) },
}));
const ID = 'e0000000-0000-4000-8000-000000000001';

const summary: EnquirySummaryDto = {
  id: ID,
  name: 'Ada Okafor',
  email: 'ada@example.com',
  organisation: 'Delta Energy',
  excerpt: 'We flare at three sites…',
  receivedAt: '2026-12-10T08:00:00.000Z',
  readAt: null,
};

const full: EnquiryDto = {
  id: ID,
  name: 'Ada Okafor',
  email: 'ada@example.com',
  organisation: 'Delta Energy',
  jobTitle: null,
  phone: '+234 801 234 5678',
  message: 'We flare at three sites and want to try Flame.',
  privacyNoticeVersion: '2026-12-10-draft',
  receivedAt: '2026-12-10T08:00:00.000Z',
  readAt: '2026-12-10T09:00:00.000Z',
  readBy: { id: ADMIN.id, name: ADMIN.name },
  deleteAfter: '2028-12-10T08:00:00.000Z',
};

describe('the enquiries inbox', () => {
  it('lists enquiries for Platform Administrators, new ones marked', async () => {
    mockApi(
      signedInAsAdmin,
      on('GET', '/admin/enquiries', () => list([summary])),
    );
    renderApp('/admin/enquiries');
    const row = await screen.findByRole('link', { name: /ada okafor · delta energy/i });
    expect(row).toHaveAttribute('href', `/admin/enquiries/${ID}`);
    expect(row).toHaveTextContent('New');
  });

  it('shows one enquiry, who first read it, and when it will be deleted', async () => {
    mockApi(
      signedInAsAdmin,
      on('GET', `/admin/enquiries/${ID}`, () => ({ status: 200, body: { data: full } })),
      on('GET', '/admin/enquiries', () => list([{ ...summary, readAt: full.readAt }])),
    );
    renderApp(`/admin/enquiries/${ID}`);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ada Okafor' }),
    ).toBeInTheDocument();
    expect(screen.getByText(full.message)).toBeInTheDocument();
    expect(screen.getByText(/first read by/i)).toBeInTheDocument();
    expect(screen.getByText('Not given')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /reply by email/i })).toHaveAttribute(
      'href',
      expect.stringMatching(/^mailto:ada@example\.com\?subject=/),
    );
  });

  it('deletes an enquiry on request after confirmation, then returns to the inbox', async () => {
    const { requests } = mockApi(
      signedInAsAdmin,
      on('GET', `/admin/enquiries/${ID}`, () => ({ status: 200, body: { data: full } })),
      on('DELETE', `/admin/enquiries/${ID}`, () => ({ status: 204, body: null })),
      on('GET', '/admin/enquiries', () => list([])),
    );
    renderApp(`/admin/enquiries/${ID}`);
    fireEvent.click(await screen.findByRole('button', { name: /delete on request/i }));
    expect(
      await screen.findByRole('alertdialog', { name: /delete the enquiry from ada okafor/i }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^delete enquiry$/i }));
    expect(await screen.findByText(/no enquiries/i)).toBeInTheDocument();
    expect(requests.some((r) => r.method === 'DELETE')).toBe(true);
  });

  it('is shown only to Platform Administrators', async () => {
    mockApi(on('GET', '/auth/session', () => ({ status: 200, body: { data: sessionWith([]) } })));
    renderApp('/admin/enquiries');
    expect(await screen.findByText(/for platform administrators only/i)).toBeInTheDocument();
  });
});
