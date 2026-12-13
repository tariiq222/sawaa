import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BookingWizardPage from './booking-wizard';
import { employee, service, withLocale } from './summary-rail.test.helpers';
import { publicFetch } from '@/lib/public-fetch';

const navigation = vi.hoisted(() => ({ params: new URLSearchParams('serviceId=svc1'), push: vi.fn(), back: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => navigation, useSearchParams: () => navigation.params }));
vi.mock('@/lib/public-fetch', () => ({ publicFetch: vi.fn() }));
Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
afterEach(cleanup);

describe('website booking visibility wiring', () => {
  it.each([
    { direct: true, legacy: false },
    { direct: false, legacy: false },
    { direct: true, legacy: true },
    { direct: false, legacy: true },
  ])('hides selection amounts through choice and slot screens (direct=$direct legacy=$legacy)', async ({ direct, legacy }) => {
    const options = [{ durationOptionId: 'cfg1', durationMins: 60, price: 12345, deliveryType: 'ONLINE', currency: 'SAR', label: null }];
    vi.mocked(publicFetch).mockImplementation(async (path) => {
      if (path === '/public/services?includeDirectClinics=true') return {
        services: [{ ...service, isHidden: direct, showPrice: !legacy, showDuration: !legacy, bookingConfigs: [{ id: 'cfg1', ...options[0] }] }],
        categories: [{ id: 'cat1', nameAr: 'العيادة', nameEn: 'Family clinic', bookingMode: direct ? 'DIRECT' : 'SERVICES' }],
      };
      if (path === '/public/employees?includeDirectClinics=true') return [
        { ...employee, isBookable: true, serviceIds: ['svc1'], branchIds: ['main'] },
        { ...employee, id: 'emp2', nameEn: 'Other therapist', isBookable: true, serviceIds: ['svc1'], branchIds: ['main'] },
      ];
      if (path === '/public/branches') return [{ id: 'main', nameAr: 'الفرع', nameEn: 'Main', isMain: true }];
      if (path === '/public/payments/methods') return { moyasarEnabled: true, atClinicEnabled: true };
      if (path === '/public/services/svc1/practitioners/emp1/booking-options') return {
        ...(legacy ? {} : { showPrice: false, showDuration: false }),
        useCustomPricing: false, disabledDeliveryTypes: [], options,
      };
      if (path.startsWith('/public/availability')) return [];
      throw new Error(`Unexpected request: ${path}`);
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = render(withLocale(<QueryClientProvider client={client}><BookingWizardPage /></QueryClientProvider>));
    fireEvent.click(await screen.findByRole('radio', { name: /Dr. Layla/ }));
    const choice = await screen.findByRole('button', { name: /Online/ });
    expect(choice.textContent).not.toContain('123.45');
    expect(choice.textContent).not.toContain('60 min');
    fireEvent.click(choice);
    await waitFor(() => expect(screen.queryByRole('button', { name: /Online/ })).toBeNull());
    expect(screen.queryByText('123.45')).toBeNull();
    expect(screen.queryByText(/60 min/)).toBeNull();
    expect(screen.getByText(direct ? 'Family clinic' : 'Consultation', { selector: 'dd span' })).toBeTruthy();
    view.unmount();
    client.clear();
  });
});
