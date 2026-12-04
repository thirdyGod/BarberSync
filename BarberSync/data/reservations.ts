import type { Reservation, ReservationStatus } from '@/types/entities';

const statuses: ReservationStatus[] = ['Completed', 'Confirmed', 'Cancelled', 'No-Show'];
const cancellationStatuses = [null, null, 'Requested', 'Approved', 'Declined'] as const;
const customerIds = ['cus-001', 'cus-002', 'cus-003', 'cus-004', 'cus-005', 'cus-006', 'cus-walkin'];
const shopIds = ['shop-jared', 'shop-ape', 'shop-kings', 'shop-balay', 'shop-north', 'shop-heritage', 'shop-talisay', 'shop-south'];
const times = ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'];

export const reservations: Reservation[] = Array.from({ length: 44 }, (_, index) => {
  const shopIndex = index % shopIds.length;
  const shop_id = shopIds[shopIndex];
  const customer_id = customerIds[index % customerIds.length];
  const status = statuses[index % statuses.length];
  const cancellation_status = index % 11 === 0 ? 'Requested' : index % 13 === 0 ? 'Declined' : index % 7 === 0 ? 'Approved' : null;
  const booking_type = index % 5 === 0 ? 'walk-in' : 'online';
  const reservationStatus: ReservationStatus = cancellation_status === 'Approved' ? 'Cancelled' : status;
  return {
    reservation_id: `RSV-${String(2600 + index).padStart(5, '0')}`,
    customer_id, shop_id,
    barber_id: `bar-${shopIndex + 1}-${(index % 3) + 1}`,
    service_id: `svc-${shop_id.replace('shop-', '')}-${(index % 4) + 1}`,
    reservation_date: `2026-10-${String(10 + (index % 18)).padStart(2, '0')}`,
    reservation_time: times[index % times.length],
    status: reservationStatus,
    booking_type,
    cancellation_status,
    no_show: status === 'No-Show' || index === 19,
  };
});
