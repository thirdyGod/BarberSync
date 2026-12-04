import type { Barber, DayOfWeek, Service, Shop, ShopHours, ShopPhoto, ShopTag, Tag } from '@/types/entities';

/**
 * Official 27 barangays of Talisay City, Negros Occidental (per talisaycity.gov.ph).
 */
export const TALISAY_BARANGAYS: readonly string[] = [
  'Barangay Bubog',
  'Barangay Cabatangan',
  'Barangay Concepcion',
  'Barangay Dos Hermanas',
  'Barangay Efigenio Lizares',
  'Barangay Katilingban',
  'Barangay Matab-ang',
  'Barangay San Fernando',
  'Barangay Zone 1',
  'Barangay Zone 2',
  'Barangay Zone 3',
  'Barangay Zone 4',
  'Barangay Zone 4A',
  'Barangay Zone 5',
  'Barangay Zone 6',
  'Barangay Zone 7',
  'Barangay Zone 8',
  'Barangay Zone 9',
  'Barangay Zone 10',
  'Barangay Zone 11',
  'Barangay Zone 12',
  'Barangay Zone 12A',
  'Barangay Zone 14',
  'Barangay Zone 14A',
  'Barangay Zone 14B',
  'Barangay Zone 15',
  'Barangay Zone 16',
];

export const tags: Tag[] = [
  { tag_id: 'tag-haircut', tag_name: 'Haircut', tag_type: 'service' },
  { tag_id: 'tag-haircare', tag_name: 'Hair Care', tag_type: 'service' },
  { tag_id: 'tag-rebond', tag_name: 'Rebonding', tag_type: 'service' },
  { tag_id: 'tag-beard', tag_name: 'Beard Trim', tag_type: 'service' },
  { tag_id: 'tag-color', tag_name: 'Hair Color', tag_type: 'service' },
  { tag_id: 'tag-massage', tag_name: 'Head Massage', tag_type: 'service' },
  { tag_id: 'tag-men', tag_name: 'Men', tag_type: 'clientele' },
  { tag_id: 'tag-women', tag_name: 'Women', tag_type: 'clientele' },
  { tag_id: 'tag-unisex', tag_name: 'Unisex', tag_type: 'clientele' },
];

const shopSeed: Array<[string, string, string, string, string, string, string | null, number, number, 'Verified' | 'Pending' | 'Rejected']> = [
  ['shop-jared', 'acc-owner', 'Jared Barbershop', 'Barangay Zone 1', 'Magsaysay Avenue, Talisay City', 'Beside Talisay City Public Plaza', 'A neighborhood shop for sharp cuts and easygoing care.', 10.7385, 122.9645, 'Verified'],
  ['shop-ape', 'acc-owner-2', 'Apex Gentlemen Studio', 'Barangay Zone 4', 'Rizal Street, Talisay City', 'Across the public market', 'Classic grooming with a clean, comfortable finish.', 10.7368, 122.9678, 'Verified'],
  ['shop-kings', 'acc-owner', 'Kings & Co. Barber Lounge', 'Barangay Zone 2', 'Lacson Street, Talisay City', 'Near the city hall road', 'Modern cuts and beard work for busy Talisay days.', 10.7376, 122.9662, 'Verified'],
  ['shop-balay', 'acc-owner-2', 'Balay Beauty Corner', 'Barangay Matab-ang', 'Matab-ang Main Road, Talisay City', 'In front of the covered court', 'Warm, unhurried styling for the whole family.', 10.7512, 122.9625, 'Verified'],
  ['shop-north', 'acc-owner', 'Northline Cuts', 'Barangay Efigenio Lizares', 'Northline Road, Talisay City', 'Near the elementary school', 'Straightforward service and dependable barbers.', 10.7535, 122.9910, 'Verified'],
  ['shop-heritage', 'acc-owner-2', 'Heritage Grooming Room', 'Barangay Dos Hermanas', 'Heritage Drive, Talisay City', 'Beside the old acacia tree', 'Quiet grooming with a heritage-inspired touch.', 10.7315, 123.0055, 'Verified'],
  ['shop-talisay', 'acc-owner', 'Talisay Trim House', 'Barangay Katilingban', 'Katilingban Road, Talisay City', 'Landmark: Katilingban plaza', 'A friendly trim house for cuts, color and care.', 10.7280, 122.9890, 'Verified'],
  ['shop-south', 'acc-owner-2', 'Southside Barber & Care', 'Barangay San Fernando', 'San Fernando Road, Talisay City', 'Across the basketball court', 'Good hair days, served locally.', 10.7245, 122.9765, 'Verified'],
  ['shop-pending-1', 'acc-owner', 'Harborline Studio', 'Barangay Zone 6', 'Zone 6 Road, Talisay City', 'Near the tricycle terminal', 'Registration awaiting review.', 10.7354, 122.9690, 'Pending'],
  ['shop-pending-2', 'acc-owner-2', 'Mango Street Barberia', 'Barangay Zone 5', 'Mango Street, Talisay City', 'Near the barangay hall', 'Registration awaiting review.', 10.7362, 122.9652, 'Pending'],
  ['shop-rejected', 'acc-owner-2', 'Metro Edge Cuts', 'Bacolod City', 'Lacson Extension', 'Outside Talisay City', 'Rejected because the shop address is outside Talisay City.', 10.6765, 122.9510, 'Rejected'],
];

export const shops: Shop[] = shopSeed.map(([shop_id, owner_account_id, shop_name, barangay, address, landmark, description, latitude, longitude, verification_status]) => ({
  shop_id, owner_account_id, shop_name, address, barangay, landmark, description, latitude, longitude,
  ...(shop_id === 'shop-jared' ? { social_links: { facebook: 'https://facebook.com/jaredbarbershop.talisay', instagram: 'https://instagram.com/jaredbarbershop' } } : {}),
  verification_status,
  verified_pin: verification_status === 'Verified',
}));

const serviceNames = ['Haircut', 'Beard Trim', 'Hair Care', 'Head Massage'];
const servicePrices = [180, 150, 320, 220];
export const services: Service[] = shops.flatMap((shop) => {
  const names = shop.shop_id === 'shop-jared' ? ['Haircut', 'Hair Care', 'Rebonding', 'Beard Trim'] : serviceNames;
  return names.map((service_name, index) => ({ service_id: `svc-${shop.shop_id.replace('shop-', '')}-${index + 1}`, shop_id: shop.shop_id, service_name, price: shop.shop_id === 'shop-jared' && index === 2 ? 850 : servicePrices[index] }));
});

export const barbers: Barber[] = shops.flatMap((shop, shopIndex) => [
  { barber_id: `bar-${shopIndex + 1}-1`, shop_id: shop.shop_id, barber_name: shop.shop_name.includes('Jared') ? 'Jared Villareal' : ['Paolo Ramos', 'Marco Tan', 'Ariel Mendoza', 'Nico Lim'][shopIndex % 4] },
  { barber_id: `bar-${shopIndex + 1}-2`, shop_id: shop.shop_id, barber_name: ['Ken Bautista', 'Luis Dizon', 'Evan Flores', 'Noel Yap'][shopIndex % 4] },
  { barber_id: `bar-${shopIndex + 1}-3`, shop_id: shop.shop_id, barber_name: ['Gio Santos', 'Migs Aquino', 'Renz Chua'][shopIndex % 3] },
]);

const days: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const shopHours: ShopHours[] = shops.flatMap((shop) => days.map((day, index) => ({
  shop_hours_id: `hrs-${shop.shop_id}-${index + 1}`, shop_id: shop.shop_id, day_of_week: day, open_time: day === 'Sunday' ? '10:00' : '09:00', close_time: day === 'Sunday' ? '17:00' : '19:00',
})));

export const shopPhotos: ShopPhoto[] = shops.flatMap((shop, index) => [
  { photo_id: `photo-${index + 1}-1`, shop_id: shop.shop_id, photo_url: `https://images.unsplash.com/photo-${['1503951914875-452162b0f3f1', '1621605815971-fbc98d665033', '1521590832167-7bcbfaa6381f', '1622287162716-f311baa1a2b8'][index % 4]}?auto=format&fit=crop&w=900&q=80`, caption: 'Shop interior' },
  { photo_id: `photo-${index + 1}-2`, shop_id: shop.shop_id, photo_url: `https://images.unsplash.com/photo-${['1599351431202-1e0f0d5b3c92', '1517832606299-7ae9b720a186', '1507003211169-0a1dd7228f2d', '1492562080023-ab3db95bfbce'][index % 4]}?auto=format&fit=crop&w=900&q=80`, caption: 'Barber at work' },
]);

const tagByName = new Map(tags.map((tag) => [tag.tag_name, tag.tag_id]));
export const shopTags: ShopTag[] = shops.flatMap((shop, index) => {
  const names = shop.shop_id === 'shop-jared' ? ['Haircut', 'Hair Care', 'Rebonding', 'Men', 'Unisex'] : [serviceNames[index % serviceNames.length], serviceNames[(index + 2) % serviceNames.length], index % 2 === 0 ? 'Men' : 'Unisex'];
  return Array.from(new Set(names)).flatMap((tag_name) => { const tag_id = tagByName.get(tag_name); return tag_id ? [{ shop_id: shop.shop_id, tag_id }] : []; });
});
