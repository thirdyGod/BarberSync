import type { Account, Customer, CustomerServicePreference } from '@/types/entities';

export const accounts: Account[] = [
  { account_id: 'acc-admin', email: 'admin@barbersync.local', password: 'mock-hash-admin', role: 'Admin' },
  { account_id: 'acc-owner', email: 'owner@barbersync.local', password: 'mock-hash-owner', role: 'Owner' },
  { account_id: 'acc-owner-2', email: 'maria@barbersync.local', password: 'mock-hash-owner', role: 'Owner' },
  { account_id: 'acc-001', email: 'juan.delacruz@example.com', password: 'mock-hash-customer', role: 'Customer' },
  { account_id: 'acc-002', email: 'bea.santos@example.com', password: 'mock-hash-customer', role: 'Customer' },
  { account_id: 'acc-003', email: 'mikko.reyes@example.com', password: 'mock-hash-customer', role: 'Customer' },
  { account_id: 'acc-004', email: 'liza.garcia@example.com', password: 'mock-hash-customer', role: 'Customer' },
  { account_id: 'acc-005', email: 'andrei.cruz@example.com', password: 'mock-hash-customer', role: 'Customer' },
  { account_id: 'acc-006', email: 'nina.villanueva@example.com', password: 'mock-hash-customer', role: 'Customer' },
  { account_id: 'acc-walkin', email: 'walkin@guest.local', password: 'mock-hash-placeholder', role: 'Customer' },
];

export const customers: Customer[] = [
  { customer_id: 'cus-001', account_id: 'acc-001', customer_name: 'Juan Dela Cruz', gender: 'Men' },
  { customer_id: 'cus-002', account_id: 'acc-002', customer_name: 'Bea Santos', gender: 'Women' },
  { customer_id: 'cus-003', account_id: 'acc-003', customer_name: 'Mikko Reyes', gender: null },
  { customer_id: 'cus-004', account_id: 'acc-004', customer_name: 'Liza Garcia', gender: 'Women' },
  { customer_id: 'cus-005', account_id: 'acc-005', customer_name: 'Andrei Cruz', gender: 'Men' },
  { customer_id: 'cus-006', account_id: 'acc-006', customer_name: 'Nina Villanueva', gender: null },
  { customer_id: 'cus-walkin', account_id: 'acc-walkin', customer_name: 'Walk-in Guest', gender: null },
];

export const customerServicePreferences: CustomerServicePreference[] = [
  { customer_id: 'cus-001', service_id: 'svc-jared-1' },
  { customer_id: 'cus-001', service_id: 'svc-jared-2' },
  { customer_id: 'cus-002', service_id: 'svc-jared-4' },
  { customer_id: 'cus-003', service_id: 'svc-ape-1' },
  { customer_id: 'cus-004', service_id: 'svc-kings-3' },
  { customer_id: 'cus-005', service_id: 'svc-jared-1' },
  { customer_id: 'cus-006', service_id: 'svc-cut-1' },
];
