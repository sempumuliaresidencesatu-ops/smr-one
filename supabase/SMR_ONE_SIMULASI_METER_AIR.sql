-- SIMULASI METER AIR SMR-ONE
-- Menambahkan maksimal 30 pembacaan untuk kavling aktif pada periode Desember 2026.
-- Data diberi catatan SIMULASI dan tidak menimpa pembacaan yang sudah ada.
-- Jalankan manual di Supabase SQL Editor setelah memastikan akun pelapor tersedia di public.users.

do $$
declare
  reporter_id bigint;
  inserted_count integer;
begin
  select u.id
    into reporter_id
  from public.users u
  order by
    case
      when lower(u.email) = lower('surymorytech@gmail.com') then 0
      when lower(u.name) like '%admin%' then 1
      else 2
    end,
    u.id
  limit 1;

  if reporter_id is null then
    raise exception 'Tidak ada akun pada public.users untuk dijadikan pelapor simulasi.';
  end if;

  with kavling_demo as (
    select
      k.id as kavling_id,
      row_number() over (order by k.kode_kavling, k.id)::integer as nomor
    from public.kavlings k
    where k.is_active is true
    order by k.kode_kavling, k.id
    limit 30
  ), simulasi as (
    select
      kavling_id,
      nomor,
      (850 + nomor * 17)::numeric(12, 3) as meter_awal,
      (3 + mod(nomor * 7, 18))::numeric(12, 3) as pemakaian_m3,
      3500::numeric(12, 2) as tarif_per_m3,
      case
        when mod(nomor, 10) in (0, 1) then 'menunggu'
        when mod(nomor, 10) = 9 then 'ditolak'
        else 'disetujui'
      end as status_simulasi
    from kavling_demo
  )
  insert into public.pembacaan_meters (
    kavling_id,
    periode,
    meter_awal,
    meter_akhir,
    pemakaian_m3,
    tarif_per_m3,
    biaya_air,
    dilaporkan_oleh,
    status,
    catatan_verifikasi
  )
  select
    s.kavling_id,
    date '2026-12-01',
    s.meter_awal,
    s.meter_awal + s.pemakaian_m3,
    s.pemakaian_m3,
    s.tarif_per_m3,
    round(s.pemakaian_m3 * s.tarif_per_m3)::bigint,
    reporter_id,
    s.status_simulasi,
    case s.status_simulasi
      when 'menunggu' then 'SIMULASI UJI - menunggu verifikasi'
      when 'ditolak' then 'SIMULASI UJI - contoh pembacaan ditolak'
      else 'SIMULASI UJI - pembacaan disetujui'
    end
  from simulasi s
  where not exists (
    select 1
    from public.pembacaan_meters existing
    where existing.kavling_id = s.kavling_id
      and existing.periode = date '2026-12-01'
  );

  get diagnostics inserted_count = row_count;
  raise notice 'Simulasi selesai: % pembacaan meter air ditambahkan untuk periode Desember 2026.', inserted_count;
end $$;

-- Cek data simulasi:
select
  k.kode_kavling,
  m.periode,
  m.meter_awal,
  m.meter_akhir,
  m.pemakaian_m3,
  m.tarif_per_m3,
  m.biaya_air,
  m.status,
  m.catatan_verifikasi
from public.pembacaan_meters m
join public.kavlings k on k.id = m.kavling_id
where m.periode = date '2026-12-01'
  and m.catatan_verifikasi like 'SIMULASI UJI%'
order by k.kode_kavling;
