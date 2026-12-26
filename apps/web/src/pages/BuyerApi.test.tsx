import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { clearSession, setTokens } from '../auth/session';
import { server } from '../mocks/server';
import { makeAccessToken } from '../mocks/state';
import { appRoutes } from '../routes';
import { renderWithRouter } from '../test/utils';

function signIn() {
  setTokens({
    accessToken: makeAccessToken('buyer@example.com'),
    refreshToken: 'refresh-abc',
    expiresIn: Math.floor(Date.now() / 1000) + 3600,
  });
}

describe('Доступ покупателя', () => {
  it('до B-32 прямая ссылка на покупку ведёт в историю без запроса отчёта', async () => {
    signIn();
    let requested = false;
    server.use(http.get('/api/purchases/:id/view', () => {
      requested = true;
      return HttpResponse.error();
    }));
    renderWithRouter(appRoutes, { initialEntries: ['/purchases/p-1/report'] });
    expect(await screen.findByText('Ссылка отправлена на email')).toBeInTheDocument();
    expect(requested).toBe(false);
  });

  it.each(['/search?q=WVWZZZ3CZHE123456', '/cars/c-1'])('гость на %s сначала входит', async (path) => {
    clearSession();
    renderWithRouter(appRoutes, { initialEntries: [path] });
    expect(await screen.findByLabelText('Телефон или email')).toBeInTheDocument();
  });
});

describe('Возврат с bePaid', () => {
  it('проверяет покупку из пути и не предлагает повторную оплату при requires_review', async () => {
    signIn();
    const purchase = {
      reportId: 'r-1', amountByn: 150000, createdAt: '2026-09-12T14:05:00+03:00', paidAt: null,
    };
    server.use(http.get('/api/purchases', () => HttpResponse.json([
      { ...purchase, id: 'other', status: 'failed' },
      { ...purchase, id: 'current', status: 'requires_review' },
    ])));
    renderWithRouter(appRoutes, { initialEntries: ['/purchase/current/success?purchaseId=other'] });
    expect(await screen.findByText('Проверяем платёж')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Попробовать снова' })).not.toBeInTheDocument();
  });

  it.each([
    ['decline', 'Оплата не прошла'],
    ['fail', 'Оплата не прошла'],
    ['cancel', 'Оплата отменена'],
  ])('%s открывает соответствующий экран', async (outcome, title) => {
    signIn();
    renderWithRouter(appRoutes, { initialEntries: [`/purchase/p-1/${outcome}`] });
    expect(await screen.findByText(title)).toBeInTheDocument();
  });
});
