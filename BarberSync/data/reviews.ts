import type { Review } from '@/types/entities';

const comments = ['Clean cut and friendly service.', 'The barber listened well and the finish was neat.', 'Easy to find and the staff were kind.', 'Good value for a local shop.', 'Loved the calm atmosphere.', null];
export const reviews: Review[] = Array.from({ length: 28 }, (_, index) => ({
  review_id: `REV-${String(700 + index).padStart(4, '0')}`,
  customer_id: ['cus-001', 'cus-002', 'cus-003', 'cus-004', 'cus-005', 'cus-006'][index % 6],
  shop_id: ['shop-jared', 'shop-ape', 'shop-kings', 'shop-balay', 'shop-north', 'shop-heritage', 'shop-talisay', 'shop-south'][index % 8],
  rating: 3 + (index % 3),
  comment: comments[index % comments.length],
  review_date: `2026-09-${String(1 + (index % 27)).padStart(2, '0')}`,
}));
