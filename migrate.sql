-- Run once in Supabase > SQL Editor (adds multiple photos per product)
alter table products add column if not exists images text[] default '{}';
