import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Service } from '@sawaa/shared';
import { PractitionerChoicePicker } from './booking-wizard-parts';
import { deriveSummaryProps } from './booking-wizard-derived';
import { SummaryRail } from './summary-rail';
import { BookingSummary } from './booking-summary';
import { employee, service, slot, withLocale } from './summary-rail.test.helpers';
import { useT } from '@/features/locale/locale-provider';

const option = { durationOptionId: 'cfg1', deliveryType: 'ONLINE' as const, durationMins: 60, price: 12345, currency: 'SAR', label: null };
const cases = [
  { showPrice: true, showDuration: true, priceVisible: true, durationVisible: true },
  { showPrice: false, showDuration: true, priceVisible: false, durationVisible: true },
  { showPrice: true, showDuration: false, priceVisible: true, durationVisible: false },
  { showPrice: false, showDuration: false, priceVisible: false, durationVisible: false },
  { showPrice: undefined, showDuration: undefined, priceVisible: true, durationVisible: true },
  { showPrice: undefined, showDuration: false, priceVisible: true, durationVisible: false },
  { showPrice: false, showDuration: undefined, priceVisible: false, durationVisible: true },
  { showPrice: true, showDuration: undefined, priceVisible: true, durationVisible: true },
  { showPrice: undefined, showDuration: true, priceVisible: true, durationVisible: true },
];
function Choice(props: { showPrice?: boolean; showDuration?: boolean; onSelect: () => void; isAr?: boolean; vatRate?: number }) {
  const t = useT();
  return <PractitionerChoicePicker {...props} options={[option]} isLoading={false} isAr={props.isAr ?? false} vatRate={props.vatRate ?? 0} t={t} />;
}
afterEach(cleanup);

describe('booking selection visibility', () => {
  it.each(cases)('choice respects independent flags: price=$showPrice duration=$showDuration', ({ priceVisible, durationVisible, ...flags }) => {
    const onSelect = vi.fn();
    render(withLocale(<Choice {...flags} onSelect={onSelect} />));
    expect(screen.queryByText('123.45') !== null).toBe(priceVisible);
    expect(screen.queryByText('SAR') !== null).toBe(priceVisible);
    expect(screen.queryByText('60 min') !== null).toBe(durationVisible);
    fireEvent.click(screen.getByRole('button', { name: /Online/ }));
    expect(onSelect).toHaveBeenCalledWith({ durationOptionId: 'cfg1', deliveryType: 'ONLINE' });
  });

  for (const isHidden of [false, true]) {
    it.each(cases)(`${isHidden ? 'direct clinic' : 'service'} summary respects practitioner flags: price=$showPrice duration=$showDuration`, ({ priceVisible, durationVisible, ...flags }) => {
      const selectedService = { ...service, showPrice: flags.showPrice == null ? true : !flags.showPrice, showDuration: flags.showDuration == null ? true : !flags.showDuration, isHidden, bookingConfigs: [{ id: 'cfg1', ...option }] } as Service;
      const props = deriveSummaryProps({
        service: selectedService, selectedChoice: option, employee, slot: null,
        effectiveBranch: null, hasBranchStep: false, awaitingBranch: false,
        currentScreen: 'slot', vatRate: 0,
        practitionerOptions: { ...flags, useCustomPricing: false, disabledDeliveryTypes: [], options: [option] }, onEdit: vi.fn(),
      });
      render(withLocale(<SummaryRail {...props} />));
      expect(screen.queryByText('123.45') !== null).toBe(priceVisible);
      expect(screen.queryByText('SAR') !== null).toBe(priceVisible);
      expect(screen.queryByText(/60 min/) !== null).toBe(durationVisible);
      expect(screen.getByText(/Online/)).toBeTruthy();
      expect(screen.getAllByRole('button', { name: 'Change' }).length).toBe(isHidden ? 1 : 2);
    });
  }

  it.each([
    { showPrice: false, showDuration: true, priceVisible: false, durationVisible: true },
    { showPrice: true, showDuration: false, priceVisible: true, durationVisible: false },
  ])('falls back independently to catalog flags when practitioner flags are absent: $showPrice/$showDuration', ({ priceVisible, durationVisible, ...flags }) => {
    const props = deriveSummaryProps({
      service: { ...service, ...flags, bookingConfigs: [{ id: 'cfg1', ...option }] } as Service,
      selectedChoice: option, employee, slot: null, effectiveBranch: null, hasBranchStep: false,
      awaitingBranch: false, currentScreen: 'slot', vatRate: 0,
      practitionerOptions: { useCustomPricing: false, disabledDeliveryTypes: [], options: [option] }, onEdit: vi.fn(),
    });
    render(withLocale(<SummaryRail {...props} />));
    expect(screen.queryByText('123.45') !== null).toBe(priceVisible);
    expect(screen.queryByText(/60 min/) !== null).toBe(durationVisible);
  });

  it('hides currency and tax inclusion copy together with a hidden price', () => {
    const { container } = render(withLocale(<Choice vatRate={0.15} showPrice={false} showDuration={false} onSelect={vi.fn()} />));
    expect(container.textContent).not.toContain('141.97');
    expect(screen.queryByText('60 min')).toBeNull();
    expect(screen.queryByText('SAR')).toBeNull();
    expect(screen.queryByText(/incl.*VAT/i)).toBeNull();
  });

  it('keeps the mandatory checkout total when selection display is hidden', () => {
    render(withLocale(<BookingSummary service={{ ...service, showPrice: false, showDuration: false } as Service} employee={employee} slot={slot} totalHalalat={12345} onConfirm={vi.fn()} />));
    expect(screen.getByText('123.45')).toBeTruthy();
    expect(screen.getByText('SAR')).toBeTruthy();
  });
});
