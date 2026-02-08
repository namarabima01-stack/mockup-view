// Konfigurasi Aplikasi - Mudah diubah setiap tahun!
export const APP_CONFIG = {
  // Tahun Aktif - Ganti disini aja untuk update seluruh aplikasi
  CURRENT_YEAR: 2025,
  NEXT_YEAR: 2026,
  
  // Info Aplikasi
  APP_NAME: 'Dashboard Management System',
  APP_DESCRIPTION: `Platform manajemen data terintegrasi untuk tahun ${2025}`,
  
  // Warna Tema (Colorful!)
  COLORS: {
    primary: {
      gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      solid: '#667eea'
    },
    success: {
      gradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
      solid: '#10b981'
    },
    warning: {
      gradient: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
      solid: '#f59e0b'
    },
    danger: {
      gradient: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
      solid: '#ef4444'
    },
    info: {
      gradient: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
      solid: '#3b82f6'
    },
    rainbow: {
      gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 25%, #f093fb 50%, #4facfe 75%, #00f2fe 100%)',
    },
    sunset: {
      gradient: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
    },
    ocean: {
      gradient: 'linear-gradient(135deg, #2e3192 0%, #1bffff 100%)',
    },
    forest: {
      gradient: 'linear-gradient(135deg, #0ba360 0%, #3cba92 100%)',
    }
  },
  
  // Format Tanggal
  DATE_FORMAT: 'DD/MM/YYYY',
  
  // Default Folders
  DEFAULT_FOLDERS: [
    { 
      id: 'rekap-rcb', 
      name: `Rekap RCB ${2025}`, 
      route: 'rekap-rcb', 
      icon: '📊', 
      color: 'primary',
      isDefault: true, 
      type: 'dashboard' 
    },
    { 
      id: 'pendingan-ptr', 
      name: 'Pendingan PTR', 
      route: 'pendingan-ptr', 
      icon: '📈', 
      color: 'success',
      isDefault: true, 
      type: 'dashboard' 
    },
    { 
      id: 'usulan-aktivitas-infra', 
      name: 'Usulan Aktivitas Infra', 
      route: 'usulan-aktivitas-infra', 
      icon: '🚀', 
      color: 'info',
      isDefault: true, 
      type: 'dashboard' 
    }
  ]
};

// Helper function untuk mendapatkan tahun saat ini
export const getCurrentYear = () => APP_CONFIG.CURRENT_YEAR;
export const getNextYear = () => APP_CONFIG.NEXT_YEAR;
export const getYearRange = () => `${APP_CONFIG.CURRENT_YEAR}/${APP_CONFIG.NEXT_YEAR}`;
