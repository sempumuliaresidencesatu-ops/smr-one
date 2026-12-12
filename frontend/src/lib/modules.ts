export type Field = { name: string; label: string; type?: 'text' | 'number' | 'date' | 'month' | 'select' | 'textarea' | 'checkbox'; required?: boolean; options?: string[]; relation?: 'kavlings' | 'kategoris' | 'profiles' | 'tagihans' }
export type ModuleConfig = { table: string; primaryLabel: string; fields: Field[]; readonly?: boolean; noDelete?: boolean; noCreate?: boolean }

export const moduleConfig: Record<string, ModuleConfig> = {
  kavlings: { table: 'kavlings', primaryLabel: 'Data Kavling', fields: [
    { name: 'kode_kavling', label: 'Kode kavling', required: true }, { name: 'nama_pemilik', label: 'Nama pemilik' }, { name: 'alamat', label: 'Alamat', type: 'textarea' },
    { name: 'nomor_meter', label: 'Nomor meter' }, { name: 'status_hunian', label: 'Status hunian', type: 'select', options: ['belum_diketahui', 'kosong', 'dihuni'], required: true },
    { name: 'is_active', label: 'Aktif', type: 'checkbox' }, { name: 'is_billable', label: 'Ditagihkan', type: 'checkbox' },
  ] },
  profiles: { table: 'profiles', primaryLabel: 'Profil Warga', noDelete: true, noCreate: true, fields: [
    { name: 'full_name', label: 'Nama warga', required: true }, { name: 'phone', label: 'Nomor telepon' },
    { name: 'kavling_id', label: 'Kavling', type: 'select', relation: 'kavlings' }, { name: 'role', label: 'Peran', type: 'select', options: ['super_admin', 'admin_keuangan', 'warga'], required: true },
    { name: 'is_active', label: 'Akun aktif', type: 'checkbox' }, { name: 'whatsapp_opt_in', label: 'Warga setuju menerima notifikasi WhatsApp', type: 'checkbox' },
  ] },
  tagihans: { table: 'tagihans', primaryLabel: 'Tagihan', fields: [
    { name: 'kavling_id', label: 'Kavling', type: 'select', relation: 'kavlings', required: true }, { name: 'periode', label: 'Periode bulan (pilih tanggal 1)', type: 'date', required: true },
    { name: 'jatuh_tempo', label: 'Jatuh tempo', type: 'date' }, { name: 'total_tagihan', label: 'Jumlah tagihan (Rp)', type: 'number', required: true },
    { name: 'status', label: 'Status', type: 'select', options: ['belum_bayar', 'sebagian', 'lunas', 'dibatalkan'], required: true },
    { name: 'catatan', label: 'Catatan', type: 'textarea' },
  ] },
  detail_tagihans: { table: 'detail_tagihans', primaryLabel: 'Rincian Tagihan', fields: [
    { name: 'tagihan_id', label: 'Tagihan', type: 'select', relation: 'tagihans', required: true }, { name: 'kategori_id', label: 'Kategori', type: 'select', relation: 'kategoris', required: true },
    { name: 'deskripsi', label: 'Deskripsi', required: true }, { name: 'jumlah', label: 'Jumlah', type: 'number', required: true },
    { name: 'satuan', label: 'Satuan', required: true }, { name: 'tarif_satuan', label: 'Tarif per satuan (Rp)', type: 'number', required: true },
    { name: 'subtotal', label: 'Subtotal (Rp)', type: 'number', required: true },
  ] },
  pembayarans: { table: 'pembayarans', primaryLabel: 'Pembayaran', fields: [
    { name: 'tagihan_id', label: 'Tagihan', type: 'select', relation: 'tagihans', required: true }, { name: 'tanggal_bayar', label: 'Tanggal pembayaran', type: 'date', required: true },
    { name: 'nominal', label: 'Jumlah (Rp)', type: 'number', required: true }, { name: 'metode', label: 'Metode', type: 'select', options: ['transfer', 'tunai', 'lainnya'], required: true },
    { name: 'status', label: 'Status', type: 'select', options: ['menunggu', 'disetujui', 'ditolak'], required: true },
    { name: 'bukti_pembayaran', label: 'Referensi bukti pembayaran' }, { name: 'catatan_verifikasi', label: 'Catatan verifikasi', type: 'textarea' },
  ] },
  pengeluarans: { table: 'pengeluarans', primaryLabel: 'Pengeluaran', fields: [
    { name: 'kategori_id', label: 'Kategori', type: 'select', relation: 'kategoris', required: true }, { name: 'tanggal', label: 'Tanggal transaksi', type: 'date', required: true },
    { name: 'deskripsi', label: 'Keterangan', required: true }, { name: 'nominal', label: 'Jumlah (Rp)', type: 'number', required: true },
    { name: 'status', label: 'Status', type: 'select', options: ['menunggu', 'disetujui', 'ditolak'], required: true }, { name: 'catatan', label: 'Catatan', type: 'textarea' },
  ] },
  kategoris: { table: 'kategoris', primaryLabel: 'Kategori', fields: [
    { name: 'nama', label: 'Nama kategori', required: true }, { name: 'jenis', label: 'Jenis', type: 'select', options: ['iuran', 'pengeluaran'], required: true },
    { name: 'deskripsi', label: 'Deskripsi', type: 'textarea' }, { name: 'is_active', label: 'Aktif', type: 'checkbox' },
  ] },
  tarif_iurans: { table: 'tarif_iurans', primaryLabel: 'Tarif Iuran', fields: [
    { name: 'kategori_id', label: 'Kategori iuran', type: 'select', relation: 'kategoris', required: true }, { name: 'nominal', label: 'Tarif (Rp)', type: 'number', required: true },
    { name: 'satuan', label: 'Satuan', type: 'select', options: ['per_kk', 'per_m3'], required: true }, { name: 'berlaku_mulai', label: 'Berlaku mulai', type: 'date', required: true },
    { name: 'berlaku_sampai', label: 'Berlaku sampai', type: 'date' }, { name: 'alasan_perubahan', label: 'Alasan perubahan', type: 'textarea' },
  ] },
  pembacaan_meters: { table: 'pembacaan_meters', primaryLabel: 'Pembacaan Meter Air', fields: [
    { name: 'kavling_id', label: 'Kavling', type: 'select', relation: 'kavlings', required: true }, { name: 'periode', label: 'Periode', type: 'date', required: true },
    { name: 'meter_awal', label: 'Meter awal (m³)', type: 'number', required: true }, { name: 'meter_akhir', label: 'Meter akhir (m³)', type: 'number', required: true },
    { name: 'pemakaian_m3', label: 'Pemakaian (m³)', type: 'number' }, { name: 'tarif_per_m3', label: 'Tarif per m³ (Rp)', type: 'number', required: true }, { name: 'biaya_air', label: 'Biaya air (Rp)', type: 'number' },
    { name: 'status', label: 'Status', type: 'select', options: ['menunggu', 'disetujui', 'ditolak'] }, { name: 'catatan_verifikasi', label: 'Catatan verifikasi', type: 'textarea' },
  ] },
}
