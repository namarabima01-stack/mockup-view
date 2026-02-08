/**
 * 📊 Usulan Aktivitas Infra Excel Export API with Professional Dashboard
 * 
 * Menggunakan ExcelJS untuk generate Excel dengan:
 * - Dashboard monitoring dengan statistik
 * - Breakdown per Pengusul, PIC PM/PO
 * - Professional styling dengan gradients
 * - Multiple worksheets
 * 
 * @author GitHub Copilot
 * @date 2025-12-26
 */

import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';

const DATA_PATH = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_PATH, 'usulan-aktivitas-infra.json');

// Color palette untuk styling
const COLORS = {
  // Primary gradient colors
  primary: { argb: 'FF3B82F6' },      // Blue
  primaryDark: { argb: 'FF1D4ED8' },
  
  // Accent colors
  success: { argb: 'FF10B981' },      // Green
  warning: { argb: 'FFF59E0B' },      // Amber
  info: { argb: 'FF6366F1' },         // Indigo
  
  // Background colors
  headerBg: { argb: 'FF1F2937' },
  altRow: { argb: 'FFF9FAFB' },
  white: { argb: 'FFFFFFFF' },
  
  // Dashboard colors
  dashboardBg: { argb: 'FFEFF6FF' },
  cardBg: { argb: 'FFFFFFFF' }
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
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      entries = JSON.parse(raw || '[]');
    }

    // Apply filters
    const { pengusul, picPmPo } = req.query;
    let filteredEntries = [...entries];
    
    if (pengusul && pengusul !== 'All') {
      filteredEntries = filteredEntries.filter(e => e.pengusul === pengusul);
    }
    if (picPmPo && picPmPo !== 'All') {
      filteredEntries = filteredEntries.filter(e => e.picPmPo === picPmPo);
    }

    // Calculate statistics
    const stats = {
      total: filteredEntries.length,
      withDmp: filteredEntries.filter(e => (e.dmpFiles && e.dmpFiles.length > 0) || e.linkDmp).length,
      withEvidence: filteredEntries.filter(e => e.evidenceFiles && e.evidenceFiles.length > 0).length,
      withNotulen: filteredEntries.filter(e => e.notulenFiles && e.notulenFiles.length > 0).length,
      transactional: filteredEntries.filter(e => e.transactionalType && e.transactionalType.toLowerCase().includes('transaksional')).length,
      withDowntime: filteredEntries.filter(e => e.downtime && e.downtime.toLowerCase() !== 'tidak').length
    };

    // Calculate breakdown by Pengusul
    const pengusulBreakdown = {};
    filteredEntries.forEach(e => {
      const p = e.pengusul || 'Tidak Ada';
      pengusulBreakdown[p] = (pengusulBreakdown[p] || 0) + 1;
    });

    // Calculate breakdown by PIC PM/PO
    const picBreakdown = {};
    filteredEntries.forEach(e => {
      const pic = e.picPmPo || 'Tidak Ada';
      picBreakdown[pic] = (picBreakdown[pic] || 0) + 1;
    });

    // Calculate breakdown by UIC
    const uicBreakdown = {};
    filteredEntries.forEach(e => {
      const uic = e.uic || 'Tidak Ada';
      uicBreakdown[uic] = (uicBreakdown[uic] || 0) + 1;
    });

    // Create workbook
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Infra Dashboard System';
    workbook.created = new Date();
    workbook.modified = new Date();

    const now = new Date();

    // ============================================
    // SHEET 1: DASHBOARD MONITORING
    // ============================================
    const dashboardSheet = workbook.addWorksheet('📊 Dashboard', {
      properties: { tabColor: { argb: '3B82F6' } },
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
      { width: 20 },  // H
      { width: 3 }    // I - margin
    ];

    // Title row
    dashboardSheet.mergeCells('B2:G2');
    const titleCell = dashboardSheet.getCell('B2');
    titleCell.value = '📊 DASHBOARD USULAN AKTIVITAS INFRA';
    titleCell.font = FONTS.title;
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // Subtitle with date
    dashboardSheet.mergeCells('B3:G3');
    const subtitleCell = dashboardSheet.getCell('B3');
    subtitleCell.value = `Data per ${now.toLocaleDateString('id-ID', { 
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' 
    })} - ${now.toLocaleTimeString('id-ID')}`;
    subtitleCell.font = FONTS.subtitle;
    subtitleCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // ===== SUMMARY CARDS ROW 1 =====
    // Total Card
    createSummaryCard(dashboardSheet, 'B5', 'B8', {
      title: '📋 TOTAL USULAN',
      value: stats.total,
      color: COLORS.primary
    });

    // With DMP Card
    createSummaryCard(dashboardSheet, 'C5', 'C8', {
      title: '📁 DENGAN DMP',
      value: stats.withDmp,
      percent: stats.total > 0 ? ((stats.withDmp / stats.total) * 100).toFixed(1) : 0,
      color: COLORS.success
    });

    // With Evidence Card
    createSummaryCard(dashboardSheet, 'D5', 'D8', {
      title: '📎 DENGAN EVIDENCE',
      value: stats.withEvidence,
      percent: stats.total > 0 ? ((stats.withEvidence / stats.total) * 100).toFixed(1) : 0,
      color: COLORS.info
    });

    // With Notulen Card
    createSummaryCard(dashboardSheet, 'E5', 'E8', {
      title: '📝 DENGAN NOTULEN',
      value: stats.withNotulen,
      percent: stats.total > 0 ? ((stats.withNotulen / stats.total) * 100).toFixed(1) : 0,
      color: { argb: 'FF8B5CF6' }
    });

    // Transactional Card
    createSummaryCard(dashboardSheet, 'F5', 'F8', {
      title: '💳 TRANSAKSIONAL',
      value: stats.transactional,
      percent: stats.total > 0 ? ((stats.transactional / stats.total) * 100).toFixed(1) : 0,
      color: COLORS.warning
    });

    // With Downtime Card
    createSummaryCard(dashboardSheet, 'G5', 'G8', {
      title: '⏱️ ADA DOWNTIME',
      value: stats.withDowntime,
      percent: stats.total > 0 ? ((stats.withDowntime / stats.total) * 100).toFixed(1) : 0,
      color: { argb: 'FFEF4444' }
    });

    // ===== PENGUSUL BREAKDOWN SECTION =====
    dashboardSheet.mergeCells('B10:G10');
    const pengusulTitleCell = dashboardSheet.getCell('B10');
    pengusulTitleCell.value = '👤 BREAKDOWN PER PENGUSUL';
    pengusulTitleCell.font = { ...FONTS.cardTitle, size: 14 };
    pengusulTitleCell.alignment = { horizontal: 'left', vertical: 'middle' };

    // Pengusul header
    const pengusulHeaderRow = dashboardSheet.getRow(11);
    pengusulHeaderRow.getCell(2).value = 'Pengusul';
    pengusulHeaderRow.getCell(3).value = 'Jumlah';
    pengusulHeaderRow.getCell(4).value = 'Persentase';
    pengusulHeaderRow.getCell(5).value = 'Progress';
    
    ['B', 'C', 'D', 'E'].forEach(col => {
      const cell = dashboardSheet.getCell(`${col}11`);
      cell.font = { ...FONTS.header, color: { argb: 'FF1F2937' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5E7EB' } };
      cell.border = { bottom: { style: 'medium', color: { argb: 'FF9CA3AF' } } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    // Pengusul data rows
    let pengusulRow = 12;
    const pengusulColors = [
      { argb: 'FF3B82F6' }, { argb: 'FF10B981' }, { argb: 'FFF59E0B' },
      { argb: 'FFEF4444' }, { argb: 'FF8B5CF6' }, { argb: 'FF6366F1' }
    ];
    
    Object.entries(pengusulBreakdown).sort((a, b) => b[1] - a[1]).slice(0, 8).forEach(([pengusul, count], idx) => {
      const percent = stats.total > 0 ? (count / stats.total) * 100 : 0;
      const color = pengusulColors[idx % pengusulColors.length];
      
      dashboardSheet.getCell(`B${pengusulRow}`).value = pengusul;
      dashboardSheet.getCell(`B${pengusulRow}`).font = FONTS.body;
      
      dashboardSheet.getCell(`C${pengusulRow}`).value = count;
      dashboardSheet.getCell(`C${pengusulRow}`).font = { ...FONTS.body, bold: true };
      dashboardSheet.getCell(`C${pengusulRow}`).alignment = { horizontal: 'center' };
      
      dashboardSheet.getCell(`D${pengusulRow}`).value = `${percent.toFixed(1)}%`;
      dashboardSheet.getCell(`D${pengusulRow}`).font = FONTS.body;
      dashboardSheet.getCell(`D${pengusulRow}`).alignment = { horizontal: 'center' };
      
      const progressBlocks = Math.round(percent / 10);
      dashboardSheet.getCell(`E${pengusulRow}`).value = '█'.repeat(progressBlocks) + '░'.repeat(10 - progressBlocks);
      dashboardSheet.getCell(`E${pengusulRow}`).font = { ...FONTS.body, color };
      
      pengusulRow++;
    });

    // ===== PIC PM/PO BREAKDOWN SECTION =====
    const picRow = pengusulRow + 2;
    dashboardSheet.mergeCells(`B${picRow}:G${picRow}`);
    const picTitleCell = dashboardSheet.getCell(`B${picRow}`);
    picTitleCell.value = '👨‍💼 BREAKDOWN PER PIC PM/PO';
    picTitleCell.font = { ...FONTS.cardTitle, size: 14 };
    picTitleCell.alignment = { horizontal: 'left', vertical: 'middle' };

    // PIC header
    const picHeaderRowNum = picRow + 1;
    const picHeaderRow = dashboardSheet.getRow(picHeaderRowNum);
    picHeaderRow.getCell(2).value = 'PIC PM/PO';
    picHeaderRow.getCell(3).value = 'Jumlah';
    picHeaderRow.getCell(4).value = 'Persentase';
    picHeaderRow.getCell(5).value = 'Progress';
    
    ['B', 'C', 'D', 'E'].forEach(col => {
      const cell = dashboardSheet.getCell(`${col}${picHeaderRowNum}`);
      cell.font = { ...FONTS.header, color: { argb: 'FF1F2937' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5E7EB' } };
      cell.border = { bottom: { style: 'medium', color: { argb: 'FF9CA3AF' } } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    // PIC data rows
    let picDataRow = picHeaderRowNum + 1;
    Object.entries(picBreakdown).sort((a, b) => b[1] - a[1]).slice(0, 8).forEach(([pic, count], idx) => {
      const percent = stats.total > 0 ? (count / stats.total) * 100 : 0;
      const color = pengusulColors[idx % pengusulColors.length];
      
      dashboardSheet.getCell(`B${picDataRow}`).value = pic;
      dashboardSheet.getCell(`B${picDataRow}`).font = FONTS.body;
      
      dashboardSheet.getCell(`C${picDataRow}`).value = count;
      dashboardSheet.getCell(`C${picDataRow}`).font = { ...FONTS.body, bold: true };
      dashboardSheet.getCell(`C${picDataRow}`).alignment = { horizontal: 'center' };
      
      dashboardSheet.getCell(`D${picDataRow}`).value = `${percent.toFixed(1)}%`;
      dashboardSheet.getCell(`D${picDataRow}`).font = FONTS.body;
      dashboardSheet.getCell(`D${picDataRow}`).alignment = { horizontal: 'center' };
      
      const progressBlocks = Math.round(percent / 10);
      dashboardSheet.getCell(`E${picDataRow}`).value = '█'.repeat(progressBlocks) + '░'.repeat(10 - progressBlocks);
      dashboardSheet.getCell(`E${picDataRow}`).font = { ...FONTS.body, color };
      
      picDataRow++;
    });

    // ============================================
    // SHEET 2: REKAP DATA USULAN INFRA
    // ============================================
    const dataSheet = workbook.addWorksheet('📋 Rekap Data', {
      properties: { tabColor: { argb: '10B981' } },
      views: [{ state: 'frozen', ySplit: 3 }]
    });

    // Define columns for data
    const dataColumns = [
      { key: 'no', header: 'No', width: 6 },
      { key: 'hariTanggalPraRcb', header: 'Hari/Tanggal Pra-RCB', width: 20 },
      { key: 'usulanAktivitas', header: 'Usulan/Aktivitas', width: 40 },
      { key: 'pengusul', header: 'Pengusul', width: 18 },
      { key: 'deskripsiAktivitas', header: 'Deskripsi Aktivitas', width: 35 },
      { key: 'picPmPo', header: 'PIC PM/PO', width: 18 },
      { key: 'uic', header: 'UIC', width: 20 },
      { key: 'skenarioFallback', header: 'Skenario Fallback', width: 20 },
      { key: 'rundownActivity', header: 'Rundown Activity', width: 18 },
      { key: 'skenarioPirPtr', header: 'Skenario PIR/PTR', width: 18 },
      { key: 'reviewKesiapan', header: 'Review Kesiapan', width: 20 },
      { key: 'impactToSystem', header: 'Impact to System', width: 25 },
      { key: 'transactionalType', header: 'Transactional Type', width: 18 },
      { key: 'impactExternal', header: 'Impact External', width: 18 },
      { key: 'downtime', header: 'Downtime', width: 15 },
      { key: 'dmpFiles', header: 'DMP Files', width: 12 },
      { key: 'evidenceFiles', header: 'Evidence', width: 12 },
      { key: 'notulenFiles', header: 'Notulen', width: 12 }
    ];

    dataSheet.columns = dataColumns.map(col => ({ 
      key: col.key, 
      width: col.width 
    }));

    // Title row
    dataSheet.mergeCells('A1:R1');
    const dataTitleCell = dataSheet.getCell('A1');
    dataTitleCell.value = '📋 REKAP DATA USULAN AKTIVITAS INFRA';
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
    dataSheet.mergeCells('A2:R2');
    const infoCell = dataSheet.getCell('A2');
    infoCell.value = `Total: ${stats.total} usulan | Dengan DMP: ${stats.withDmp} | Dengan Evidence: ${stats.withEvidence} | Transaksional: ${stats.transactional} | Generated: ${now.toLocaleString('id-ID')}`;
    infoCell.font = { ...FONTS.subtitle, size: 10 };
    infoCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
    infoCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // Header row
    const headerRow = dataSheet.getRow(3);
    dataColumns.forEach((col, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = col.header;
      cell.font = FONTS.header;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: COLORS.headerBg };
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
        } else if (col.key === 'dmpFiles' || col.key === 'evidenceFiles' || col.key === 'notulenFiles') {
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

        // Transactional Type conditional formatting
        if (col.key === 'transactionalType') {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          if (entry.transactionalType && entry.transactionalType.toLowerCase().includes('transaksional')) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
            cell.font = { ...FONTS.body, bold: true, color: { argb: 'FFD97706' } };
          }
        }

        // Downtime conditional formatting
        if (col.key === 'downtime') {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          if (entry.downtime && entry.downtime.toLowerCase() !== 'tidak' && entry.downtime !== '-') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
            cell.font = { ...FONTS.body, bold: true, color: { argb: 'FFDC2626' } };
          }
        }

        // File columns styling
        if (['dmpFiles', 'evidenceFiles', 'notulenFiles'].includes(col.key)) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          const files = entry[col.key] || [];
          if (files.length > 0) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
            cell.font = { ...FONTS.body, bold: true, color: { argb: 'FF059669' } };
          }
        }

        // Center alignment for certain columns
        if (['no'].includes(col.key)) {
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
    summaryTitleCell.value = '📈 RINGKASAN STATISTIK INFRA';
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
      ['Total Usulan', stats.total],
      ['Dengan DMP', stats.withDmp],
      ['Dengan Evidence', stats.withEvidence],
      ['Dengan Notulen', stats.withNotulen],
      ['Transaksional', stats.transactional],
      ['Ada Downtime', stats.withDowntime]
    ];

    let summaryRow = 6;
    overviewData.forEach(([label, value]) => {
      summarySheet.getCell(`B${summaryRow}`).value = label;
      summarySheet.getCell(`B${summaryRow}`).font = FONTS.body;
      summarySheet.getCell(`C${summaryRow}`).value = value;
      summarySheet.getCell(`C${summaryRow}`).font = { ...FONTS.body, bold: true };
      const percent = stats.total > 0 ? ((value / stats.total) * 100).toFixed(1) : 0;
      summarySheet.getCell(`D${summaryRow}`).value = `${percent}%`;
      summarySheet.getCell(`D${summaryRow}`).alignment = { horizontal: 'center' };
      summaryRow++;
    });

    // Pengusul breakdown section
    summaryRow += 1;
    createSectionHeader(summarySheet, summaryRow, 'B', 'E', '👤 BREAKDOWN PER PENGUSUL');
    summaryRow++;

    // Header
    summarySheet.getCell(`B${summaryRow}`).value = 'Pengusul';
    summarySheet.getCell(`C${summaryRow}`).value = 'Jumlah';
    summarySheet.getCell(`D${summaryRow}`).value = 'Persentase';
    ['B', 'C', 'D'].forEach(col => {
      const cell = summarySheet.getCell(`${col}${summaryRow}`);
      cell.font = FONTS.header;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: COLORS.headerBg };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });
    summaryRow++;

    Object.entries(pengusulBreakdown).sort((a, b) => b[1] - a[1]).forEach(([pengusul, count]) => {
      summarySheet.getCell(`B${summaryRow}`).value = pengusul;
      summarySheet.getCell(`B${summaryRow}`).font = FONTS.body;
      summarySheet.getCell(`C${summaryRow}`).value = count;
      summarySheet.getCell(`C${summaryRow}`).alignment = { horizontal: 'center' };
      const percent = stats.total > 0 ? ((count / stats.total) * 100).toFixed(1) : 0;
      summarySheet.getCell(`D${summaryRow}`).value = `${percent}%`;
      summarySheet.getCell(`D${summaryRow}`).alignment = { horizontal: 'center' };
      summaryRow++;
    });

    // PIC PM/PO breakdown section
    summaryRow += 2;
    createSectionHeader(summarySheet, summaryRow, 'B', 'E', '👨‍💼 BREAKDOWN PER PIC PM/PO');
    summaryRow++;

    // Header
    summarySheet.getCell(`B${summaryRow}`).value = 'PIC PM/PO';
    summarySheet.getCell(`C${summaryRow}`).value = 'Jumlah';
    summarySheet.getCell(`D${summaryRow}`).value = 'Persentase';
    ['B', 'C', 'D'].forEach(col => {
      const cell = summarySheet.getCell(`${col}${summaryRow}`);
      cell.font = FONTS.header;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: COLORS.headerBg };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });
    summaryRow++;

    Object.entries(picBreakdown).sort((a, b) => b[1] - a[1]).forEach(([pic, count]) => {
      summarySheet.getCell(`B${summaryRow}`).value = pic;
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
    const fileName = `Infra_Dashboard_${now.toISOString().slice(0, 10)}.xlsx`;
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
