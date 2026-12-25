# Local Testing Profiles (Fresh Dev Environment)

This file documents the **3 clean demo testing accounts** for testing the Customer, Pharmacist, and Driver PWAs end-to-end against a fresh development Supabase database.

> **No secrets or real PII:** Do not commit `.env` files, Supabase project keys, or real patient/pharmacist records. These accounts are strictly for local/development testing.

## 1. Test Accounts

| Role | Email | Password | Display Name | Linked Botica |
| :--- | :--- | :--- | :--- | :--- |
| **Customer** | `customer@medisina.local` | `TestPassword123!` | `Test Customer` | — |
| **Pharmacist** | `pharmacist@medisina.local` | `TestPassword123!` | `RPh. Elena Cruz` | `Botica San Jose` (verified) |
| **Driver** | `driver@medisina.local` | `TestPassword123!` | `Kuya Marco` | — |

The database starts clean with **0 medicines, 0 stock items, 0 orders, 0 pings, and 0 chat messages** so every flow can be tested from scratch.

## 2. Recreating These 3 Profiles on a Fresh Dev Database

1. Apply all migrations in order (`0001_init.sql` through `0008_chat_thread_close.sql`).
2. Copy `apps/api/.env.example` → `apps/api/.env` and `apps/web/.env.example` → `apps/web/.env`, then fill in your own **development** Supabase URL and keys.
3. Register the 3 accounts above through the web Sign-In screen (or via Supabase Auth Admin UI with email confirmation enabled for your dev project).
   - For `pharmacist@medisina.local`, select **Pharmacist**.
   - For `driver@medisina.local`, select **Driver**.
4. Run this SQL once in your dev Supabase SQL editor to create the verified test pharmacy and approve the Pharmacist and Driver roles:

```sql
with ph as (
  insert into public.pharmacies (
    name,
    address,
    location,
    fda_lto_number,
    pharmacist_prc_id,
    is_verified
  )
  values (
    'Botica San Jose',
    'Sayre Highway, Maramag, Bukidnon',
    ST_SetSRID(ST_MakePoint(125.0049, 7.7631), 4326)::geography,
    'LTO-3000001234567',
    'PRC-0098765',
    true
  )
  returning id
)
update public.users
set role = 'pharmacist',
    pharmacy_id = (select id from ph),
    requested_role = null
where email = 'pharmacist@medisina.local';

update public.users
set role = 'driver',
    requested_role = null
where email = 'driver@medisina.local';

select email, role, name, (pharmacy_id is not null) as has_pharmacy
from public.users
order by role, email;
```

## 3. Resetting Business Data Without Deleting the 3 Profiles

To wipe test orders, stock, and chats while keeping the 3 profiles and verified pharmacy:

```sql
truncate table
  public.audit_logs,
  public.medication_schedules,
  public.chat_messages,
  public.orders_reservations,
  public.stock_pings,
  public.store_inventory,
  public.medicines
cascade;
```
