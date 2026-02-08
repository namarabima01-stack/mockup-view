/**
 * 📊 RCB Excel Export API with Professional Dashboard
 * 
 * Menggunakan ExcelJS untuk generate Excel dengan:
 * - Dashboard monitoring dengan statistik
 * - Charts/grafik visual (pie chart style dengan conditional formatting)
 * - Professional styling dengan gradients
 * - Multiple worksheets
 * - Conditional formatting untuk status
 * 
 * @author GitHub Copilot
 * @date 2025-12-26
 */

import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';

const DATA_PATH = path.join(process.cwd(), 'data');
const ENTRIES_FILE = path.join(DATA_PATH, 'entries.json');

// Color palette untuk styling
const COLORS = {
  // Primary gradient colors
  primary: { argb: 'FF667EEA' },
  primaryDark: { argb: 'FF764BA2' },
  
  // Status colors
  disetujui: { argb: 'FF10B981' },    // Green
  ditolak: { argb: 'FFEF4444' },       // Red
  dalamProses: { argb: 'FFF59E0B' },   // Yellow/Orange
  
  // Open/Closure
  open: { argb: 'FF3B82F6' },          // Blue
  closure: { argb: 'FF6B7280' },       // Gray
  
  // Notulen status
  draft: { argb: 'FFFBBF24' },
  dibuat: { argb: 'FF34D399' },
  direvisi: { argb: 'FF60A5FA' },
  final: { argb: 'FF8B5CF6' },
  
  // Background colors
  headerBg: { argb: 'FF1F2937' },
  altRow: { argb: 'FFF9FAFB' },
  white: { argb: 'FFFFFFFF' },
  
  // Dashboard colors
  dashboardBg: { argb: 'FFF0F4FF' },
  cardBg: { argb: 'FFFFFFFF' },
  shadow: { argb: 'FFE5E7EB' }
};

// Font styles
const FONTS = {
  title: { name: 'Segoe UI', size: 24, bold: true, color: { argb: 'FF1F2937' } },
  subtitle: { name: 'Segoe UI', size: 14, color: { argb: 'FF6B7280' } },
  header: { name: 'Segoe UI', size: 11, bold: true, color: { argb: 'FFFFFFFF' } },
  body: { name: 'Segoe UI', size: 10, color: { argb: 'FF374151' } },
  cardTitle: { name: 'Segoe UI', size: 12, bold: true, color: { argb: 'FF1F2937' } },
  cardValue: { name: 'Segoe UI', size: 28, bold: true },
  cardLabel: { name: 'Segoe UI', size: 10, color: { argb: 'FF6B7280' } },
  percent: { name: 'Segoe UI', size: 11, bold: true }
};

export const config = {
  api: {
    responseLimit: false
  }
};

export default async function handler(req, res) {
  try {
    // Read entries
    let entries = [];
    if (fs.existsSync(ENTRIES_FILE)) {
      const raw = fs.readFileSync(ENTRIES_FILE, 'utf8');
      entries = JSON.parse(raw || '[]');
    }

    // Apply filters
    const { kategori, status, statusUsulan } = req.query;
    let filteredEntries = [...entries];
    
    if (kategori && kategori !== 'All') {
      filteredEntries = filteredEntries.filter(e => e.folder === kategori);
    }
    if (status && status !== 'All') {
      filteredEntries = filteredEntries.filter(e => e.status === status);
    }
    if (statusUsulan && statusUsulan !== 'All') {
      filteredEntries = filteredEntries.filter(e => e.statusUsulan === statusUsulan);
    }

    // Calculate statistics
    const stats = {
      total: filteredEntries.length,
      disetujui: filteredEntries.filter(e => e.statusUsulan === 'Disetujui').length,
      ditolak: filteredEntries.filter(e => e.statusUsulan === 'Ditolak').length,
      dalamProses: filteredEntries.filter(e => e.statusUsulan === 'Dalam Proses').length,
      open: filteredEntries.filter(e => e.status === 'Open').length,
      closure: filteredEntries.filter(e => e.status === 'Closure').length,
      draft: filteredEntries.filter(e => e.notulenStatus === 'Draft').length,
      dibuat: filteredEntries.filter(e => e.notulenStatus === 'Dibuat').length,
      direvisi: filteredEntries.filter(e => e.notulenStatus === 'Direvisi').length,
      final: filteredEntries.filter(e => e.notulenStatus === 'Final').length
    };

    // Calculate category breakdown
    const categories = {};
    filteredEntries.forEach(e => {
      const cat = e.folder || 'Tidak Dikategorikan';
      categories[cat] = (categories[cat] || 0) + 1;
    });

    // Create workbook
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'RCB Dashboard System';
    workbook.created = new Date();
    workbook.modified = new Date();

    // ============================================
    // SHEET 1: DASHBOARD MONITORING
    // ============================================
    const dashboardSheet = workbook.addWorksheet('📊 Dashboard', {
      properties: { tabColor: { argb: '667EEA' } },
      views: [{ showGridLines: false }]
    });

    // Set column widths for dashboard
    dashboardSheet.columns = [
      { width: 3 },   // A - margin
      { width: 20 },  // B
      { width: 15 },  // C
      { width: 15 },  // D
      { width: 15 },  // E
      { width: 15 },  // F
      { width: 15 },  // G
      { width: 15 },  // H
      { width: 20 },  // I
      { width: 3 }    // J - margin
    ];

    // Title row
    dashboardSheet.mergeCells('B2:H2');
    const titleCell = dashboardSheet.getCell('B2');
    titleCell.value = '📊 DASHBOARD MONITORING RCB';
    titleCell.font = FONTS.title;
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // Subtitle with date
    dashboardSheet.mergeCells('B3:H3');
    const subtitleCell = dashboardSheet.getCell('B3');
    const now = new Date();
    subtitleCell.value = `Data per ${now.toLocaleDateString('id-ID', { 
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' 
    })} - ${now.toLocaleTimeString('id-ID')}`;
    subtitleCell.font = FONTS.subtitle;
    subtitleCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // ===== SUMMARY CARDS ROW 1 =====
    // Total Card
    createSummaryCard(dashboardSheet, 'B5', 'B8', {
      title: '📋 TOTAL ENTRI',
      value: stats.total,
      color: COLORS.primary
    });

    // Disetujui Card
    createSummaryCard(dashboardSheet, 'C5', 'C8', {
      title: '✅ DISETUJUI',
      value: stats.disetujui,
      percent: stats.total > 0 ? ((stats.disetujui / stats.total) * 100).toFixed(1) : 0,
      color: COLORS.disetujui
    });

    // Ditolak Card
    createSummaryCard(dashboardSheet, 'D5', 'D8', {
      title: '❌ DITOLAK',
      value: stats.ditolak,
      percent: stats.total > 0 ? ((stats.ditolak / stats.total) * 100).toFixed(1) : 0,
      color: COLORS.ditolak
    });

    // Dalam Proses Card
    createSummaryCard(dashboardSheet, 'E5', 'E8', {
      title: '⏳ DALAM PROSES',
      value: stats.dalamProses,
      percent: stats.total > 0 ? ((stats.dalamProses / stats.total) * 100).toFixed(1) : 0,
      color: COLORS.dalamProses
    });

    // Open Card
    createSummaryCard(dashboardSheet, 'F5', 'F8', {
      title: '🔵 OPEN',
      value: stats.open,
      percent: stats.total > 0 ? ((stats.open / stats.total) * 100).toFixed(1) : 0,
      color: COLORS.open
    });

    // Closure Card
    createSummaryCard(dashboardSheet, 'G5', 'G8', {
      title: '⚫ CLOSURE',
      value: stats.closure,
      percent: stats.total > 0 ? ((stats.closure / stats.total) * 100).toFixed(1) : 0,
      color: COLORS.closure
    });

    // ===== STATUS USULAN SECTION =====
    dashboardSheet.mergeCells('B10:D10');
    const statusTitleCell = dashboardSheet.getCell('B10');
    statusTitleCell.value = '📈 STATUS USULAN';
    statusTitleCell.font = { ...FONTS.cardTitle, size: 14 };
    statusTitleCell.alignment = { horizontal: 'left', vertical: 'middle' };

    // Status Usulan Progress Bars
    const statusUsulanData = [
      { label: 'Disetujui', value: stats.disetujui, color: COLORS.disetujui },
      { label: 'Ditolak', value: stats.ditolak, color: COLORS.ditolak },
      { label: 'Dalam Proses', value: stats.dalamProses, color: COLORS.dalamProses }
    ];

    let statusRow = 11;
    statusUsulanData.forEach(item => {
      const percent = stats.total > 0 ? (item.value / stats.total) * 100 : 0;
      createProgressBar(dashboardSheet, statusRow, 'B', 'D', item.label, item.value, percent, item.color);
      statusRow++;
    });

    // ===== STATUS RCB SECTION =====
    dashboardSheet.mergeCells('F10:H10');
    const statusRcbTitleCell = dashboardSheet.getCell('F10');
    statusRcbTitleCell.value = '📊 STATUS RCB';
    statusRcbTitleCell.font = { ...FONTS.cardTitle, size: 14 };
    statusRcbTitleCell.alignment = { horizontal: 'left', vertical: 'middle' };

    // Status RCB Progress Bars
    const statusRcbData = [
      { label: 'Open', value: stats.open, color: COLORS.open },
      { label: 'Closure', value: stats.closure, color: COLORS.closure }
    ];

    statusRow = 11;
    statusRcbData.forEach(item => {
      const percent = stats.total > 0 ? (item.value / stats.total) * 100 : 0;
      createProgressBar(dashboardSheet, statusRow, 'F', 'H', item.label, item.value, percent, item.color);
      statusRow++;
    });

    // ===== NOTULEN STATUS SECTION =====
    dashboardSheet.mergeCells('B15:H15');
    const notulenTitleCell = dashboardSheet.getCell('B15');
    notulenTitleCell.value = '📝 STATUS NOTULEN';
    notulenTitleCell.font = { ...FONTS.cardTitle, size: 14 };
    notulenTitleCell.alignment = { horizontal: 'left', vertical: 'middle' };

    // Notulen cards in a row
    const notulenData = [
      { label: 'Draft', value: stats.draft, color: COLORS.draft },
      { label: 'Dibuat', value: stats.dibuat, color: COLORS.dibuat },
      { label: 'Direvisi', value: stats.direvisi, color: COLORS.direvisi },
      { label: 'Final', value: stats.final, color: COLORS.final }
    ];

    const notulenCols = ['B', 'C', 'D', 'E'];
    notulenData.forEach((item, idx) => {
      createMiniCard(dashboardSheet, 16, notulenCols[idx], item.label, item.value, item.color);
    });

    // ===== KATEGORI BREAKDOWN =====
    dashboardSheet.mergeCells('B19:H19');
    const kategoriTitleCell = dashboardSheet.getCell('B19');
    kategoriTitleCell.value = '📁 BREAKDOWN PER KATEGORI';
    kategoriTitleCell.font = { ...FONTS.cardTitle, size: 14 };
    kategoriTitleCell.alignment = { horizontal: 'left', vertical: 'middle' };

    // Category header
    const catHeaderRow = dashboardSheet.getRow(20);
    catHeaderRow.getCell(2).value = 'Kategori';
    catHeaderRow.getCell(3).value = 'Jumlah';
    catHeaderRow.getCell(4).value = 'Persentase';
    catHeaderRow.getCell(5).value = 'Progress';
    
    ['B', 'C', 'D', 'E'].forEach(col => {
      const cell = dashboardSheet.getCell(`${col}20`);
      cell.font = { ...FONTS.header, color: { argb: 'FF1F2937' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5E7EB' } };
      cell.border = {
        bottom: { style: 'medium', color: { argb: 'FF9CA3AF' } }
      };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    // Category data rows
    let catRow = 21;
    const categoryColors = [
      { argb: 'FF667EEA' }, { argb: 'FF10B981' }, { argb: 'FFF59E0B' },
      { argb: 'FFEF4444' }, { argb: 'FF3B82F6' }, { argb: 'FF8B5CF6' }
    ];
    
    Object.entries(categories).sort((a, b) => b[1] - a[1]).forEach(([cat, count], idx) => {
      const percent = stats.total > 0 ? (count / stats.total) * 100 : 0;
      const color = categoryColors[idx % categoryColors.length];
      
      dashboardSheet.getCell(`B${catRow}`).value = cat;
      dashboardSheet.getCell(`B${catRow}`).font = FONTS.body;
      
      dashboardSheet.getCell(`C${catRow}`).value = count;
      dashboardSheet.getCell(`C${catRow}`).font = { ...FONTS.body, bold: true };
      dashboardSheet.getCell(`C${catRow}`).alignment = { horizontal: 'center' };
      
      dashboardSheet.getCell(`D${catRow}`).value = `${percent.toFixed(1)}%`;
      dashboardSheet.getCell(`D${catRow}`).font = FONTS.body;
      dashboardSheet.getCell(`D${catRow}`).alignment = { horizontal: 'center' };
      
      // Simple progress indicator using characters
      const progressBlocks = Math.round(percent / 10);
      dashboardSheet.getCell(`E${catRow}`).value = '█'.repeat(progressBlocks) + '░'.repeat(10 - progressBlocks);
      dashboardSheet.getCell(`E${catRow}`).font = { ...FONTS.body, color };
      
      catRow++;
    });

    // ============================================
    // SHEET 2: REKAP DATA RCB
    // ============================================
    const dataSheet = workbook.addWorksheet('📋 Rekap Data', {
      properties: { tabColor: { argb: '10B981' } },
      views: [{ state: 'frozen', ySplit: 3 }]
    });

    // Define columns for data
    const dataColumns = [
      { key: 'no', header: 'No', width: 6 },
      { key: 'folder', header: 'Kategori', width: 15 },
      { key: 'type80', header: 'Tipe RCB', width: 12 },
      { key: 'hariTanggal', header: 'Hari/Tanggal', width: 18 },
      { key: 'usulanAktivitas', header: 'Usulan Aktivitas', width: 40 },
      { key: 'pengusul', header: 'Pengusul', width: 18 },
      { key: 'keterangan', header: 'Keterangan', width: 35 },
      { key: 'statusUsulan', header: 'Status Usulan', width: 15 },
      { key: 'reqPromoteDate', header: 'Req Promote Date', width: 18 },
      { key: 'actualPromoteDate', header: 'Actual Promote Date', width: 18 },
      { key: 'summaryHasil', header: 'Summary Hasil', width: 30 },
      { key: 'rcb', header: 'RCB', width: 8 },
      { key: 'dmpStatus', header: 'DMP Status', width: 12 },
      { key: 'notulenStatus', header: 'Notulen Status', width: 14 },
      { key: 'arsipNotulen', header: 'Arsip Notulen', width: 14 },
      { key: 'notulis', header: 'Notulis', width: 15 },
      { key: 'ba', header: 'BA', width: 15 },
      { key: 'ptrPirFallback', header: 'PTR/PIR/Fallback', width: 18 },
      { key: 'status', header: 'Status', width: 10 }
    ];

    dataSheet.columns = dataColumns.map(col => ({ 
      key: col.key, 
      width: col.width 
    }));

    // Title row
    dataSheet.mergeCells('A1:S1');
    const dataTitleCell = dataSheet.getCell('A1');
    dataTitleCell.value = '📋 REKAP DATA RCB';
    dataTitleCell.font = { ...FONTS.title, size: 18 };
    dataTitleCell.fill = {
      type: 'gradient',
      gradient: 'angle',
      degree: 90,
      stops: [
        { position: 0, color: COLORS.primary },
        { position: 1, color: COLORS.primaryDark }
      ]
    };
    dataTitleCell.font.color = { argb: 'FFFFFFFF' };
    dataTitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    dataSheet.getRow(1).height = 40;

    // Info row
    dataSheet.mergeCells('A2:S2');
    const infoCell = dataSheet.getCell('A2');
    infoCell.value = `Total: ${stats.total} entri | Disetujui: ${stats.disetujui} | Ditolak: ${stats.ditolak} | Dalam Proses: ${stats.dalamProses} | Generated: ${now.toLocaleString('id-ID')}`;
    infoCell.font = { ...FONTS.subtitle, size: 10 };
    infoCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
    infoCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // Header row
    const headerRow = dataSheet.getRow(3);
    dataColumns.forEach((col, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = col.header;
      cell.font = FONTS.header;
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: COLORS.headerBg
      };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF374151' } },
        bottom: { style: 'thin', color: { argb: 'FF374151' } },
        left: { style: 'thin', color: { argb: 'FF374151' } },
        right: { style: 'thin', color: { argb: 'FF374151' } }
      };
    });
    headerRow.height = 30;

    // Data rows
    filteredEntries.forEach((entry, index) => {
      const rowNum = index + 4;
      const row = dataSheet.getRow(rowNum);
      const isAltRow = index % 2 === 1;

      dataColumns.forEach((col, colIdx) => {
        const cell = row.getCell(colIdx + 1);
        
        // Set value
        if (col.key === 'no') {
          cell.value = index + 1;
        } else if (col.key === 'files' || col.key === 'dmpFiles' || col.key === 'notulenFiles') {
          const files = entry[col.key] || [];
          cell.value = files.length > 0 ? `${files.length} file(s)` : '-';
        } else {
          cell.value = entry[col.key] || '-';
        }

        // Base styling
        cell.font = FONTS.body;
        cell.alignment = { vertical: 'middle', wrapText: true };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE5E7EB' } },
          bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
          left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
          right: { style: 'thin', color: { argb: 'FFE5E7EB' } }
        };

        // Alternate row background
        if (isAltRow) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: COLORS.altRow };
        }

        // Status Usulan conditional formatting
        if (col.key === 'statusUsulan') {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          if (entry.statusUsulan === 'Disetujui') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
            cell.font = { ...FONTS.body, bold: true, color: { argb: 'FF059669' } };
          } else if (entry.statusUsulan === 'Ditolak') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
            cell.font = { ...FONTS.body, bold: true, color: { argb: 'FFDC2626' } };
          } else if (entry.statusUsulan === 'Dalam Proses') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
            cell.font = { ...FONTS.body, bold: true, color: { argb: 'FFD97706' } };
          }
        }

        // Status conditional formatting
        if (col.key === 'status') {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          if (entry.status === 'Open') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
            cell.font = { ...FONTS.body, bold: true, color: { argb: 'FF2563EB' } };
          } else if (entry.status === 'Closure') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
            cell.font = { ...FONTS.body, bold: true, color: { argb: 'FF4B5563' } };
          }
        }

        // Notulen Status conditional formatting
        if (col.key === 'notulenStatus') {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          const notulenColors = {
            'Draft': { bg: 'FFFEF3C7', text: 'FFD97706' },
            'Dibuat': { bg: 'FFD1FAE5', text: 'FF059669' },
            'Direvisi': { bg: 'FFDBEAFE', text: 'FF2563EB' },
            'Final': { bg: 'FFEDE9FE', text: 'FF7C3AED' }
          };
          const colors = notulenColors[entry.notulenStatus];
          if (colors) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colors.bg } };
            cell.font = { ...FONTS.body, bold: true, color: { argb: colors.text } };
          }
        }

        // Center alignment for certain columns
        if (['no', 'rcb', 'type80', 'dmpStatus'].includes(col.key)) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        }
      });

      row.height = 25;
    });

    // Add auto filter
    if (filteredEntries.length > 0) {
      dataSheet.autoFilter = {
        from: { row: 3, column: 1 },
        to: { row: filteredEntries.length + 3, column: dataColumns.length }
      };
    }

    // ============================================
    // SHEET 3: SUMMARY STATISTIK
    // ============================================
    const summarySheet = workbook.addWorksheet('📈 Summary', {
      properties: { tabColor: { argb: 'F59E0B' } },
      views: [{ showGridLines: false }]
    });

    summarySheet.columns = [
      { width: 5 },
      { width: 25 },
      { width: 15 },
      { width: 15 },
      { width: 25 },
      { width: 5 }
    ];

    // Title
    summarySheet.mergeCells('B2:E2');
    const summaryTitleCell = summarySheet.getCell('B2');
    summaryTitleCell.value = '📈 RINGKASAN STATISTIK';
    summaryTitleCell.font = FONTS.title;
    summaryTitleCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // Subtitle
    summarySheet.mergeCells('B3:E3');
    const summarySubCell = summarySheet.getCell('B3');
    summarySubCell.value = `Generated: ${now.toLocaleString('id-ID')}`;
    summarySubCell.font = FONTS.subtitle;
    summarySubCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // Overview section
    createSectionHeader(summarySheet, 5, 'B', 'E', '📊 OVERVIEW');
    
    const overviewData = [
      ['Total Entri', stats.total, '', ''],
      ['Filter Kategori', kategori || 'Semua', '', ''],
      ['Filter Status', status || 'Semua', '', ''],
      ['Filter Status Usulan', statusUsulan || 'Semua', '', '']
    ];

    let summaryRow = 6;
    overviewData.forEach(([label, value]) => {
      summarySheet.getCell(`B${summaryRow}`).value = label;
      summarySheet.getCell(`B${summaryRow}`).font = FONTS.body;
      summarySheet.getCell(`C${summaryRow}`).value = value;
      summarySheet.getCell(`C${summaryRow}`).font = { ...FONTS.body, bold: true };
      summaryRow++;
    });

    // Status Usulan section
    summaryRow += 1;
    createSectionHeader(summarySheet, summaryRow, 'B', 'E', '📋 STATUS USULAN');
    summaryRow++;

    // Header
    summarySheet.getCell(`B${summaryRow}`).value = 'Status';
    summarySheet.getCell(`C${summaryRow}`).value = 'Jumlah';
    summarySheet.getCell(`D${summaryRow}`).value = 'Persentase';
    ['B', 'C', 'D'].forEach(col => {
      const cell = summarySheet.getCell(`${col}${summaryRow}`);
      cell.font = FONTS.header;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: COLORS.headerBg };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });
    summaryRow++;

    const statusUsulanStats = [
      { label: 'Disetujui', value: stats.disetujui, color: { argb: 'FFD1FAE5' } },
      { label: 'Ditolak', value: stats.ditolak, color: { argb: 'FFFEE2E2' } },
      { label: 'Dalam Proses', value: stats.dalamProses, color: { argb: 'FFFEF3C7' } }
    ];

    statusUsulanStats.forEach(item => {
      summarySheet.getCell(`B${summaryRow}`).value = item.label;
      summarySheet.getCell(`B${summaryRow}`).fill = { type: 'pattern', pattern: 'solid', fgColor: item.color };
      summarySheet.getCell(`C${summaryRow}`).value = item.value;
      summarySheet.getCell(`C${summaryRow}`).alignment = { horizontal: 'center' };
      const percent = stats.total > 0 ? ((item.value / stats.total) * 100).toFixed(1) : 0;
      summarySheet.getCell(`D${summaryRow}`).value = `${percent}%`;
      summarySheet.getCell(`D${summaryRow}`).alignment = { horizontal: 'center' };
      summaryRow++;
    });

    // Category breakdown section
    summaryRow += 2;
    createSectionHeader(summarySheet, summaryRow, 'B', 'E', '📁 BREAKDOWN KATEGORI');
    summaryRow++;

    // Header
    summarySheet.getCell(`B${summaryRow}`).value = 'Kategori';
    summarySheet.getCell(`C${summaryRow}`).value = 'Jumlah';
    summarySheet.getCell(`D${summaryRow}`).value = 'Persentase';
    ['B', 'C', 'D'].forEach(col => {
      const cell = summarySheet.getCell(`${col}${summaryRow}`);
      cell.font = FONTS.header;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: COLORS.headerBg };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });
    summaryRow++;

    Object.entries(categories).sort((a, b) => b[1] - a[1]).forEach(([cat, count]) => {
      summarySheet.getCell(`B${summaryRow}`).value = cat;
      summarySheet.getCell(`B${summaryRow}`).font = FONTS.body;
      summarySheet.getCell(`C${summaryRow}`).value = count;
      summarySheet.getCell(`C${summaryRow}`).alignment = { horizontal: 'center' };
      const percent = stats.total > 0 ? ((count / stats.total) * 100).toFixed(1) : 0;
      summarySheet.getCell(`D${summaryRow}`).value = `${percent}%`;
      summarySheet.getCell(`D${summaryRow}`).alignment = { horizontal: 'center' };
      summaryRow++;
    });

    // Generate buffer
    const buffer = await workbook.xlsx.writeBuffer();

    // Set response headers
    const fileName = `RCB_Dashboard_${now.toISOString().slice(0, 10)}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', buffer.length);

    res.status(200).send(Buffer.from(buffer));

  } catch (error) {
    console.error('Export Excel Error:', error);
    res.status(500).json({ error: 'Failed to generate Excel', details: error.message });
  }
}

// Helper Functions

function createSummaryCard(sheet, startCell, endCell, { title, value, percent, color }) {
  const cell = sheet.getCell(startCell);
  
  // Title
  cell.value = title;
  cell.font = { ...FONTS.cardLabel, size: 9 };
  cell.alignment = { horizontal: 'center', vertical: 'top' };
  
  // Get row numbers
  const startRow = parseInt(startCell.replace(/[A-Z]/g, ''));
  const col = startCell.replace(/[0-9]/g, '');
  
  // Value
  const valueCell = sheet.getCell(`${col}${startRow + 1}`);
  valueCell.value = value;
  valueCell.font = { ...FONTS.cardValue, color };
  valueCell.alignment = { horizontal: 'center', vertical: 'middle' };
  
  // Percent if provided
  if (percent !== undefined) {
    const percentCell = sheet.getCell(`${col}${startRow + 2}`);
    percentCell.value = `${percent}%`;
    percentCell.font = { ...FONTS.percent, color };
    percentCell.alignment = { horizontal: 'center', vertical: 'bottom' };
  }
  
  // Add border styling for card effect
  for (let i = 0; i < 4; i++) {
    const rowCell = sheet.getCell(`${col}${startRow + i}`);
    rowCell.border = {
      top: i === 0 ? { style: 'medium', color } : undefined,
      bottom: i === 3 ? { style: 'thin', color: { argb: 'FFE5E7EB' } } : undefined,
      left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      right: { style: 'thin', color: { argb: 'FFE5E7EB' } }
    };
    rowCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
  }
}

function createProgressBar(sheet, row, startCol, endCol, label, value, percent, color) {
  // Label
  sheet.getCell(`${startCol}${row}`).value = label;
  sheet.getCell(`${startCol}${row}`).font = FONTS.body;
  
  // Value with progress bar visualization
  const progressBlocks = Math.round(percent / 5);
  const progressBar = '▓'.repeat(progressBlocks) + '░'.repeat(20 - progressBlocks);
  
  const midCol = String.fromCharCode(startCol.charCodeAt(0) + 1);
  sheet.getCell(`${midCol}${row}`).value = progressBar;
  sheet.getCell(`${midCol}${row}`).font = { ...FONTS.body, color, size: 8 };
  
  // Percentage
  sheet.getCell(`${endCol}${row}`).value = `${value} (${percent.toFixed(1)}%)`;
  sheet.getCell(`${endCol}${row}`).font = { ...FONTS.body, bold: true };
  sheet.getCell(`${endCol}${row}`).alignment = { horizontal: 'right' };
}

function createMiniCard(sheet, row, col, label, value, color) {
  const cell = sheet.getCell(`${col}${row}`);
  cell.value = `${label}: ${value}`;
  cell.font = { ...FONTS.body, bold: true, color };
  cell.alignment = { horizontal: 'center', vertical: 'middle' };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
  cell.border = {
    top: { style: 'medium', color },
    bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
    left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
    right: { style: 'thin', color: { argb: 'FFE5E7EB' } }
  };
}

function createSectionHeader(sheet, row, startCol, endCol, title) {
  sheet.mergeCells(`${startCol}${row}:${endCol}${row}`);
  const cell = sheet.getCell(`${startCol}${row}`);
  cell.value = title;
  cell.font = { ...FONTS.cardTitle, size: 13 };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
  cell.alignment = { horizontal: 'left', vertical: 'middle' };
  cell.border = {
    bottom: { style: 'medium', color: COLORS.primary }
  };
  sheet.getRow(row).height = 25;
}
