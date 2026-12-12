-- Security and Data API grants for the existing SMR-ONE live schema.
-- Uses public.current_user_role(), which already reads the authenticated user's profile.
-- Run in Supabase SQL Editor or as the database owner. Safe to re-run.

grant usage on schema public to authenticated;
grant select, insert, update, delete on table
  public.profiles, public.kavlings, public.tagihans, public.detail_tagihans,
  public.pembayarans, public.pengeluarans, public.kategoris, public.tarif_iurans,
  public.pembacaan_meters, public.notifikasis, public.kavling_status_logs,
  public.phone_change_logs
to authenticated;

grant usage, select on sequence
  public.kavlings_id_seq, public.tagihans_id_seq, public.detail_tagihans_id_seq,
  public.pembayarans_id_seq, public.pengeluarans_id_seq, public.kategoris_id_seq,
  public.tarif_iurans_id_seq, public.pembacaan_meters_id_seq, public.notifikasis_id_seq,
  public.kavling_status_logs_id_seq, public.phone_change_logs_id_seq
to authenticated;

-- The Laravel identity table includes password hashes. Keep it outside the browser Data API.
revoke all privileges on table
  public.users, public.passkeys, public.password_reset_tokens, public.sessions,
  public.jobs, public.job_batches, public.failed_jobs, public.cache, public.cache_locks
from anon, authenticated;
alter table public.users enable row level security;

alter table public.profiles enable row level security;
alter table public.kavlings enable row level security;
alter table public.tagihans enable row level security;
alter table public.detail_tagihans enable row level security;
alter table public.pembayarans enable row level security;
alter table public.pengeluarans enable row level security;
alter table public.kategoris enable row level security;
alter table public.tarif_iurans enable row level security;
alter table public.pembacaan_meters enable row level security;
alter table public.notifikasis enable row level security;
alter table public.kavling_status_logs enable row level security;
alter table public.phone_change_logs enable row level security;

drop policy if exists profiles_update_policy on public.profiles;
drop policy if exists profiles_update_super_admin on public.profiles;
create policy profiles_update_super_admin on public.profiles for update to authenticated
  using (public.current_user_role() = 'super_admin')
  with check (public.current_user_role() = 'super_admin');

drop policy if exists kavlings_select_policy on public.kavlings;
drop policy if exists kavlings_staff_write on public.kavlings;
create policy kavlings_select_policy on public.kavlings for select to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan') or exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.kavling_id = kavlings.id and p.is_active
  ));
create policy kavlings_staff_write on public.kavlings for all to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan'))
  with check (public.current_user_role() in ('super_admin','admin_keuangan'));

drop policy if exists tagihans_select_policy on public.tagihans;
drop policy if exists tagihans_staff_write on public.tagihans;
create policy tagihans_select_policy on public.tagihans for select to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan') or exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.kavling_id = tagihans.kavling_id and p.is_active
  ));
create policy tagihans_staff_write on public.tagihans for all to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan'))
  with check (public.current_user_role() in ('super_admin','admin_keuangan'));

drop policy if exists detail_tagihans_select_policy on public.detail_tagihans;
drop policy if exists detail_tagihans_staff_write on public.detail_tagihans;
create policy detail_tagihans_select_policy on public.detail_tagihans for select to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan') or exists (
    select 1 from public.tagihans t join public.profiles p on p.kavling_id = t.kavling_id
    where t.id = detail_tagihans.tagihan_id and p.id = (select auth.uid()) and p.is_active
  ));
create policy detail_tagihans_staff_write on public.detail_tagihans for all to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan'))
  with check (public.current_user_role() in ('super_admin','admin_keuangan'));

drop policy if exists pembayarans_select_policy on public.pembayarans;
drop policy if exists pembayarans_insert_policy on public.pembayarans;
drop policy if exists pembayarans_staff_update on public.pembayarans;
drop policy if exists pembayarans_staff_delete on public.pembayarans;
create policy pembayarans_select_policy on public.pembayarans for select to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan') or exists (
    select 1 from public.tagihans t join public.profiles p on p.kavling_id = t.kavling_id
    where t.id = pembayarans.tagihan_id and p.id = (select auth.uid()) and p.is_active
  ));
create policy pembayarans_insert_policy on public.pembayarans for insert to authenticated
  with check (
    (public.current_user_role() in ('super_admin','admin_keuangan')) or
    (public.current_user_role() = 'warga' and status = 'menunggu' and exists (
      select 1 from public.tagihans t join public.profiles p on p.kavling_id = t.kavling_id
      where t.id = pembayarans.tagihan_id and p.id = (select auth.uid()) and p.is_active
    ))
  );
create policy pembayarans_staff_update on public.pembayarans for update to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan'))
  with check (public.current_user_role() in ('super_admin','admin_keuangan'));
create policy pembayarans_staff_delete on public.pembayarans for delete to authenticated
  using (public.current_user_role() = 'super_admin');

drop policy if exists pengeluarans_staff_access on public.pengeluarans;
create policy pengeluarans_staff_access on public.pengeluarans for all to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan'))
  with check (public.current_user_role() in ('super_admin','admin_keuangan'));

drop policy if exists kategoris_read_policy on public.kategoris;
drop policy if exists kategoris_staff_write on public.kategoris;
create policy kategoris_read_policy on public.kategoris for select to authenticated using (true);
create policy kategoris_staff_write on public.kategoris for all to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan'))
  with check (public.current_user_role() in ('super_admin','admin_keuangan'));

drop policy if exists tarif_iurans_read_policy on public.tarif_iurans;
drop policy if exists tarif_iurans_staff_write on public.tarif_iurans;
create policy tarif_iurans_read_policy on public.tarif_iurans for select to authenticated using (true);
create policy tarif_iurans_staff_write on public.tarif_iurans for all to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan'))
  with check (public.current_user_role() in ('super_admin','admin_keuangan'));

drop policy if exists pembacaan_meters_select_policy on public.pembacaan_meters;
drop policy if exists pembacaan_meters_staff_write on public.pembacaan_meters;
create policy pembacaan_meters_select_policy on public.pembacaan_meters for select to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan') or exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.kavling_id = pembacaan_meters.kavling_id and p.is_active
  ));
create policy pembacaan_meters_staff_write on public.pembacaan_meters for all to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan'))
  with check (public.current_user_role() in ('super_admin','admin_keuangan'));

drop policy if exists notifikasis_staff_read on public.notifikasis;
create policy notifikasis_staff_read on public.notifikasis for select to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan'));

drop policy if exists kavling_status_logs_staff_read on public.kavling_status_logs;
create policy kavling_status_logs_staff_read on public.kavling_status_logs for select to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan'));

drop policy if exists phone_change_logs_staff_read on public.phone_change_logs;
create policy phone_change_logs_staff_read on public.phone_change_logs for select to authenticated
  using (public.current_user_role() in ('super_admin','admin_keuangan'));
