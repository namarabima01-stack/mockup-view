/**
 * 📊 Pendingan PTR Excel Export API with Professional Dashboard
 * 
 * Menggunakan ExcelJS untuk generate Excel dengan:
 * - Dashboard monitoring dengan statistik status Pending/Done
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
const DATA_FILE = path.join(DATA_PATH, 'pendingan-ptr.json');

// Color palette untuk styling
const COLORS = {
  // Primary gradient colors
  primary: { argb: 'FF8B5CF6' },      // Purple
  primaryDark: { argb: 'FF6D28D9' },
  
  // Status colors
  pending: { argb: 'FFF59E0B' },      // Amber/Yellow
  done: { argb: 'FF10B981' },         // Green
  
  // Background colors
  headerBg: { argb: 'FF1F2937' },
  altRow: { argb: 'FFF9FAFB' },
  white: { argb: 'FFFFFFFF' },
  
  // Dashboard colors
  dashboardBg: { argb: 'FFF5F3FF' },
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
    const { status, user, eksekutor } = req.query;
    let filteredEntries = [...entries];
    
    if (status && status !== 'All') {
      filteredEntries = filteredEntries.filter(e => e.status === status);
    }
    if (user && user !== 'All') {
      filteredEntries = filteredEntries.filter(e => e.user === user);
    }
    if (eksekutor && eksekutor !== 'All') {
      filteredEntries = filteredEntries.filter(e => e.eksekutor === eksekutor);
    }

    // Calculate statistics
    const stats = {
      total: filteredEntries.length,
      pending: filteredEntries.filter(e => e.status === 'Pending').length,
      done: filteredEntries.filter(e => e.status === 'Done').length
    };

    // Calculate breakdown by User
    const userBreakdown = {};
    filteredEntries.forEach(e => {
      const user = e.user || 'Tidak Ada';
      userBreakdown[user] = (userBreakdown[user] || 0) + 1;
    });

    // Calculate breakdown by Eksekutor
    const eksekutorBreakdown = {};
    filteredEntries.forEach(e => {
      const eks = e.eksekutor || 'Tidak Ada';
      eksekutorBreakdown[eks] = (eksekutorBreakdown[eks] || 0) + 1;
    });

    // Calculate breakdown by PIC SEM
    const picSemBreakdown = {};
    filteredEntries.forEach(e => {
      const pic = e.picSEM || 'Tidak Ada';
      picSemBreakdown[pic] = (picSemBreakdown[pic] || 0) + 1;
    });

    // Create workbook
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'PTR Dashboard System';
    workbook.created = new Date();
    workbook.modified = new Date();

    const now = new Date();

    // ============================================
    // SHEET 1: DASHBOARD MONITORING
    // ============================================
    const dashboardSheet = workbook.addWorksheet('📊 Dashboard', {
      properties: { tabColor: { argb: '8B5CF6' } },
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
    titleCell.value = '📊 DASHBOARD PENDINGAN PTR';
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

    // ===== SUMMARY CARDS =====
    // Total Card
    createSummaryCard(dashboardSheet, 'B5', 'B8', {
      title: '📋 TOTAL ENTRI',
      value: stats.total,
      color: COLORS.primary
    });

    // Pending Card
    createSummaryCard(dashboardSheet, 'C5', 'C8', {
      title: '⏳ PENDING',
      value: stats.pending,
      percent: stats.total > 0 ? ((stats.pending / stats.total) * 100).toFixed(1) : 0,
      color: COLORS.pending
    });

    // Done Card
    createSummaryCard(dashboardSheet, 'D5', 'D8', {
      title: '✅ DONE',
      value: stats.done,
      percent: stats.total > 0 ? ((stats.done / stats.total) * 100).toFixed(1) : 0,
      color: COLORS.done
    });

    // Completion Rate Card
    const completionRate = stats.total > 0 ? ((stats.done / stats.total) * 100).toFixed(1) : 0;
    createSummaryCard(dashboardSheet, 'E5', 'E8', {
      title: '📈 COMPLETION RATE',
      value: `${completionRate}%`,
      color: parseFloat(completionRate) >= 50 ? COLORS.done : COLORS.pending
    });

    // ===== STATUS BREAKDOWN SECTION =====
    dashboardSheet.mergeCells('B10:D10');
    const statusTitleCell = dashboardSheet.getCell('B10');
    statusTitleCell.value = '📈 STATUS BREAKDOWN';
    statusTitleCell.font = { ...FONTS.cardTitle, size: 14 };
    statusTitleCell.alignment = { horizontal: 'left', vertical: 'middle' };

    // Status Progress Bars
    const statusData = [
      { label: 'Pending', value: stats.pending, color: COLORS.pending },
      { label: 'Done', value: stats.done, color: COLORS.done }
    ];

    let statusRow = 11;
    statusData.forEach(item => {
      const percent = stats.total > 0 ? (item.value / stats.total) * 100 : 0;
      createProgressBar(dashboardSheet, statusRow, 'B', 'D', item.label, item.value, percent, item.color);
      statusRow++;
    });

    // ===== USER BREAKDOWN SECTION =====
    dashboardSheet.mergeCells('B14:G14');
    const userTitleCell = dashboardSheet.getCell('B14');
    userTitleCell.value = '👤 BREAKDOWN PER USER';
    userTitleCell.font = { ...FONTS.cardTitle, size: 14 };
    userTitleCell.alignment = { horizontal: 'left', vertical: 'middle' };

    // User header
    const userHeaderRow = dashboardSheet.getRow(15);
    userHeaderRow.getCell(2).value = 'User';
    userHeaderRow.getCell(3).value = 'Jumlah';
    userHeaderRow.getCell(4).value = 'Persentase';
    userHeaderRow.getCell(5).value = 'Progress';
    
    ['B', 'C', 'D', 'E'].forEach(col => {
      const cell = dashboardSheet.getCell(`${col}15`);
      cell.font = { ...FONTS.header, color: { argb: 'FF1F2937' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5E7EB' } };
      cell.border = { bottom: { style: 'medium', color: { argb: 'FF9CA3AF' } } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    // User data rows
    let userRow = 16;
    const userColors = [
      { argb: 'FF8B5CF6' }, { argb: 'FF10B981' }, { argb: 'FFF59E0B' },
      { argb: 'FFEF4444' }, { argb: 'FF3B82F6' }, { argb: 'FF6366F1' }
    ];
    
    Object.entries(userBreakdown).sort((a, b) => b[1] - a[1]).slice(0, 8).forEach(([user, count], idx) => {
      const percent = stats.total > 0 ? (count / stats.total) * 100 : 0;
      const color = userColors[idx % userColors.length];
      
      dashboardSheet.getCell(`B${userRow}`).value = user;
      dashboardSheet.getCell(`B${userRow}`).font = FONTS.body;
      
      dashboardSheet.getCell(`C${userRow}`).value = count;
      dashboardSheet.getCell(`C${userRow}`).font = { ...FONTS.body, bold: true };
      dashboardSheet.getCell(`C${userRow}`).alignment = { horizontal: 'center' };
      
      dashboardSheet.getCell(`D${userRow}`).value = `${percent.toFixed(1)}%`;
      dashboardSheet.getCell(`D${userRow}`).font = FONTS.body;
      dashboardSheet.getCell(`D${userRow}`).alignment = { horizontal: 'center' };
      
      const progressBlocks = Math.round(percent / 10);
      dashboardSheet.getCell(`E${userRow}`).value = '█'.repeat(progressBlocks) + '░'.repeat(10 - progressBlocks);
      dashboardSheet.getCell(`E${userRow}`).font = { ...FONTS.body, color };
      
      userRow++;
    });

    // ===== EKSEKUTOR BREAKDOWN SECTION =====
    const eksRow = userRow + 2;
    dashboardSheet.mergeCells(`B${eksRow}:G${eksRow}`);
    const eksTitleCell = dashboardSheet.getCell(`B${eksRow}`);
    eksTitleCell.value = '👨‍💼 BREAKDOWN PER EKSEKUTOR';
    eksTitleCell.font = { ...FONTS.cardTitle, size: 14 };
    eksTitleCell.alignment = { horizontal: 'left', vertical: 'middle' };

    // Eksekutor header
    const eksHeaderRowNum = eksRow + 1;
    const eksHeaderRow = dashboardSheet.getRow(eksHeaderRowNum);
    eksHeaderRow.getCell(2).value = 'Eksekutor';
    eksHeaderRow.getCell(3).value = 'Jumlah';
    eksHeaderRow.getCell(4).value = 'Persentase';
    eksHeaderRow.getCell(5).value = 'Progress';
    
    ['B', 'C', 'D', 'E'].forEach(col => {
      const cell = dashboardSheet.getCell(`${col}${eksHeaderRowNum}`);
      cell.font = { ...FONTS.header, color: { argb: 'FF1F2937' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5E7EB' } };
      cell.border = { bottom: { style: 'medium', color: { argb: 'FF9CA3AF' } } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    // Eksekutor data rows
    let eksDataRow = eksHeaderRowNum + 1;
    Object.entries(eksekutorBreakdown).sort((a, b) => b[1] - a[1]).slice(0, 8).forEach(([eks, count], idx) => {
      const percent = stats.total > 0 ? (count / stats.total) * 100 : 0;
      const color = userColors[idx % userColors.length];
      
      dashboardSheet.getCell(`B${eksDataRow}`).value = eks;
      dashboardSheet.getCell(`B${eksDataRow}`).font = FONTS.body;
      
      dashboardSheet.getCell(`C${eksDataRow}`).value = count;
      dashboardSheet.getCell(`C${eksDataRow}`).font = { ...FONTS.body, bold: true };
      dashboardSheet.getCell(`C${eksDataRow}`).alignment = { horizontal: 'center' };
      
      dashboardSheet.getCell(`D${eksDataRow}`).value = `${percent.toFixed(1)}%`;
      dashboardSheet.getCell(`D${eksDataRow}`).font = FONTS.body;
      dashboardSheet.getCell(`D${eksDataRow}`).alignment = { horizontal: 'center' };
      
      const progressBlocks = Math.round(percent / 10);
      dashboardSheet.getCell(`E${eksDataRow}`).value = '█'.repeat(progressBlocks) + '░'.repeat(10 - progressBlocks);
      dashboardSheet.getCell(`E${eksDataRow}`).font = { ...FONTS.body, color };
      
      eksDataRow++;
    });

    // ============================================
    // SHEET 2: REKAP DATA PTR
    // ============================================
    const dataSheet = workbook.addWorksheet('📋 Rekap Data', {
      properties: { tabColor: { argb: '10B981' } },
      views: [{ state: 'frozen', ySplit: 3 }]
    });

    // Define columns for data
    const dataColumns = [
      { key: 'no', header: 'No', width: 6 },
      { key: 'user', header: 'User', width: 20 },
      { key: 'usulan', header: 'Usulan', width: 35 },
      { key: 'aktivitasRCB', header: 'Aktivitas RCB', width: 30 },
      { key: 'tanggalPromote', header: 'Tanggal Promote', width: 18 },
      { key: 'pmRaiseBy', header: 'PM / Raise By', width: 20 },
      { key: 'eksekutor', header: 'Eksekutor', width: 20 },
      { key: 'picSEM', header: 'PIC SEM', width: 18 },
      { key: 'evidence', header: 'Evidence', width: 15 },
      { key: 'status', header: 'Status', width: 12 }
    ];

    dataSheet.columns = dataColumns.map(col => ({ 
      key: col.key, 
      width: col.width 
    }));

    // Title row
    dataSheet.mergeCells('A1:J1');
    const dataTitleCell = dataSheet.getCell('A1');
    dataTitleCell.value = '📋 REKAP DATA PENDINGAN PTR';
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
    dataSheet.mergeCells('A2:J2');
    const infoCell = dataSheet.getCell('A2');
    infoCell.value = `Total: ${stats.total} entri | Pending: ${stats.pending} | Done: ${stats.done} | Completion Rate: ${completionRate}% | Generated: ${now.toLocaleString('id-ID')}`;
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
        } else if (col.key === 'evidence') {
          const files = entry.files || [];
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

        // Status conditional formatting
        if (col.key === 'status') {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          if (entry.status === 'Pending') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
            cell.font = { ...FONTS.body, bold: true, color: { argb: 'FFD97706' } };
            cell.value = '⏳ Pending';
          } else if (entry.status === 'Done') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
            cell.font = { ...FONTS.body, bold: true, color: { argb: 'FF059669' } };
            cell.value = '✅ Done';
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
    summaryTitleCell.value = '📈 RINGKASAN STATISTIK PTR';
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
      ['Total Entri', stats.total],
      ['Pending', stats.pending],
      ['Done', stats.done],
      ['Completion Rate', `${completionRate}%`]
    ];

    let summaryRow = 6;
    overviewData.forEach(([label, value]) => {
      summarySheet.getCell(`B${summaryRow}`).value = label;
      summarySheet.getCell(`B${summaryRow}`).font = FONTS.body;
      summarySheet.getCell(`C${summaryRow}`).value = value;
      summarySheet.getCell(`C${summaryRow}`).font = { ...FONTS.body, bold: true };
      summaryRow++;
    });

    // User breakdown section
    summaryRow += 1;
    createSectionHeader(summarySheet, summaryRow, 'B', 'E', '👤 BREAKDOWN PER USER');
    summaryRow++;

    // Header
    summarySheet.getCell(`B${summaryRow}`).value = 'User';
    summarySheet.getCell(`C${summaryRow}`).value = 'Jumlah';
    summarySheet.getCell(`D${summaryRow}`).value = 'Persentase';
    ['B', 'C', 'D'].forEach(col => {
      const cell = summarySheet.getCell(`${col}${summaryRow}`);
      cell.font = FONTS.header;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: COLORS.headerBg };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });
    summaryRow++;

    Object.entries(userBreakdown).sort((a, b) => b[1] - a[1]).forEach(([user, count]) => {
      summarySheet.getCell(`B${summaryRow}`).value = user;
      summarySheet.getCell(`B${summaryRow}`).font = FONTS.body;
      summarySheet.getCell(`C${summaryRow}`).value = count;
      summarySheet.getCell(`C${summaryRow}`).alignment = { horizontal: 'center' };
      const percent = stats.total > 0 ? ((count / stats.total) * 100).toFixed(1) : 0;
      summarySheet.getCell(`D${summaryRow}`).value = `${percent}%`;
      summarySheet.getCell(`D${summaryRow}`).alignment = { horizontal: 'center' };
      summaryRow++;
    });

    // Eksekutor breakdown section
    summaryRow += 2;
    createSectionHeader(summarySheet, summaryRow, 'B', 'E', '👨‍💼 BREAKDOWN PER EKSEKUTOR');
    summaryRow++;

    // Header
    summarySheet.getCell(`B${summaryRow}`).value = 'Eksekutor';
    summarySheet.getCell(`C${summaryRow}`).value = 'Jumlah';
    summarySheet.getCell(`D${summaryRow}`).value = 'Persentase';
    ['B', 'C', 'D'].forEach(col => {
      const cell = summarySheet.getCell(`${col}${summaryRow}`);
      cell.font = FONTS.header;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: COLORS.headerBg };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });
    summaryRow++;

    Object.entries(eksekutorBreakdown).sort((a, b) => b[1] - a[1]).forEach(([eks, count]) => {
      summarySheet.getCell(`B${summaryRow}`).value = eks;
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
    const fileName = `PTR_Dashboard_${now.toISOString().slice(0, 10)}.xlsx`;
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
