// ⚠️ INSTRUKSI UNTUK UPDATE TAHUN ⚠️
// ====================================
// 
// Untuk mengubah tahun dari 2025 ke 2026 (atau tahun lainnya):
//
// 1. Buka file ini: config/app.config.js
// 2. Cari baris CURRENT_YEAR dan NEXT_YEAR
// 3. Ganti angka tahunnya
// 4. Save file
// 5. Refresh browser
// 6. SELESAI! ✨
//
// ====================================

// Contoh untuk tahun 2026/2027:
/*
export const APP_CONFIG = {
  CURRENT_YEAR: 2026,  // 👈 Ganti disini
  NEXT_YEAR: 2027,     // 👈 Ganti disini
  
  APP_NAME: 'Dashboard Management System',
  APP_DESCRIPTION: `Platform manajemen data terintegrasi untuk tahun ${2026}`,
  
  // Warna tetap sama, tidak perlu diubah
  COLORS: { ... }
  
  // Folder default akan otomatis update tahunnya
  DEFAULT_FOLDERS: [
    { 
      name: `Rekap RCB ${2026}`,  // Otomatis berubah!
      ...
    }
  ]
}
*/

// Contoh untuk tahun 2027/2028:
/*
export const APP_CONFIG = {
  CURRENT_YEAR: 2027,
  NEXT_YEAR: 2028,
  ...
}
*/

// TIPS:
// - Jangan lupa save file setelah edit
// - Refresh browser (Ctrl+Shift+R) untuk clear cache
// - Tahun akan update di seluruh aplikasi otomatis
// - Tidak perlu edit file lain!

// ====================================
// FAQ
// ====================================
// 
// Q: Kenapa tahun tidak berubah setelah saya edit?
// A: Pastikan sudah save file dan refresh browser dengan Ctrl+Shift+R
//
// Q: Apakah perlu edit file lain?
// A: TIDAK! Cukup edit file app.config.js aja
//
// Q: Bisakah pakai tahun selain berurutan? (misal 2025 ke 2027)
// A: BISA! Ganti aja CURRENT_YEAR dan NEXT_YEAR sesuai kebutuhan
//
// Q: Bagaimana cara mengembalikan ke tahun lama?
// A: Tinggal ganti lagi CURRENT_YEAR ke tahun yang lama
//
