import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { setTokens } from '../auth/session';
import { getMockState, makeAccessToken } from '../mocks/state';
import { appRoutes } from '../routes';
import { renderWithRouter } from '../test/utils';

describe('Страница машины (WEB-9)', () => {
  beforeEach(() => {
    setTokens({ accessToken: makeAccessToken('buyer@example.com'), refreshToken: 'refresh-abc', expiresIn: Math.floor(Date.now() / 1000) + 3600 });
  });

  it('карточка машины + список отчётов с тизером и кнопкой «Купить»', async () => {
    renderWithRouter(appRoutes, { initialEntries: ['/cars/c-1'] });

    expect(await screen.findByText('Информация об автомобиле недоступна')).toBeInTheDocument();
    expect(await screen.findByText('Отчёты · 1')).toBeInTheDocument();
    expect(screen.getByText(/Проверено пунктов: 8/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Купить' })).toHaveAttribute('href', '/checkout/r-1');
  });

  it('оплаченный отчёт ведёт в историю без повторной покупки', async () => {
    const state = getMockState();
    state.reports['c-1'] = state.reports['c-1']!.map((report) => ({ ...report, purchased: true }));
    renderWithRouter(appRoutes, { initialEntries: ['/cars/c-1'] });
    expect(await screen.findByRole('link', { name: 'Куплено' })).toHaveAttribute('href', '/purchases');
    expect(screen.queryByRole('link', { name: 'Купить' })).not.toBeInTheDocument();
  });

  it('0 отчётов → блок «Хочу отчёт»', async () => {
    const s = getMockState();
    s.cars.push({
      id: 'c-2',
      vin: 'X',
      avbyListingUrl: null,
      make: 'Toyota',
      model: 'Camry',
      year: 2020,
      listingStatus: 'active',
      waitingCount: 3,
    });

    renderWithRouter(appRoutes, { initialEntries: ['/cars/c-2'] });

    expect(await screen.findByText('Информация об автомобиле недоступна')).toBeInTheDocument();
    expect(await screen.findByText(/Оставьте заявку/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Хочу отчёт' })).toBeInTheDocument();
  });
});
