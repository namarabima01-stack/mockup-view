/**
 * 📊 Generic Custom Pages Excel Export API with Professional Dashboard
 * 
 * Menggunakan ExcelJS untuk generate Excel untuk semua custom pages
 * dengan styling profesional
 * 
 * @author GitHub Copilot
 * @date 2025-12-26
 */

import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';

const DATA_PATH = path.join(process.cwd(), 'data');
const CUSTOM_PAGES_FILE = path.join(DATA_PATH, 'custom-pages.json');

// Color palette untuk styling
const COLORS = {
  primary: { argb: 'FF667EEA' },
  primaryDark: { argb: 'FF764BA2' },
  success: { argb: 'FF10B981' },
  warning: { argb: 'FFF59E0B' },
  danger: { argb: 'FFEF4444' },
  info: { argb: 'FF3B82F6' },
  headerBg: { argb: 'FF1F2937' },
  altRow: { argb: 'FFF9FAFB' },
  white: { argb: 'FFFFFFFF' }
};

// Font styles
const FONTS = {
  title: { name: 'Segoe UI', size: 24, bold: true, color: { argb: 'FF1F2937' } },
  subtitle: { name: 'Segoe UI', size: 14, color: { argb: 'FF6B7280' } },
  header: { name: 'Segoe UI', size: 11, bold: true, color: { argb: 'FFFFFFFF' } },
  body: { name: 'Segoe UI', size: 10, color: { argb: 'FF374151' } },
  cardTitle: { name: 'Segoe UI', size: 12, bold: true, color: { argb: 'FF1F2937' } },
  cardValue: { name: 'Segoe UI', size: 28, bold: true },
  cardLabel: { name: 'Segoe UI', size: 10, color: { argb: 'FF6B7280' } }
};

export const config = {
  api: {
    responseLimit: false
  }
};

export default async function handler(req, res) {
  const { pageId } = req.query;
  
  if (!pageId) {
    return res.status(400).json({ error: 'pageId is required' });
  }

  try {
    // Get page config
    let pageConfig = null;
    if (fs.existsSync(CUSTOM_PAGES_FILE)) {
      const customPages = JSON.parse(fs.readFileSync(CUSTOM_PAGES_FILE, 'utf8') || '[]');
      pageConfig = customPages.find(p => p.id === pageId || p.pageId === pageId);
    }
    
    // If not in custom-pages.json, check page-configs folder
    if (!pageConfig) {
      const pageConfigPath = path.join(DATA_PATH, 'page-configs', `${pageId}.json`);
      if (fs.existsSync(pageConfigPath)) {
        pageConfig = JSON.parse(fs.readFileSync(pageConfigPath, 'utf8'));
      }
    }

    const pageName = pageConfig?.pageName || pageConfig?.name || pageId;
    const icon = pageConfig?.icon || '📊';
    const fields = pageConfig?.entryFields || pageConfig?.fields || [
      { key: 'title', label: 'Title' },
      { key: 'description', label: 'Description' },
      { key: 'status', label: 'Status' }
    ];

    // Read entries
    let entries = [];
    
    // Try multiple locations for entries
    const entryLocations = [
      path.join(DATA_PATH, `entries-${pageId}.json`),
      path.join(DATA_PATH, 'entries', `${pageId}.json`),
      path.join(DATA_PATH, `${pageId}.json`)
    ];

    for (const loc of entryLocations) {
      if (fs.existsSync(loc)) {
        entries = JSON.parse(fs.readFileSync(loc, 'utf8') || '[]');
        break;
      }
    }

    // Calculate statistics
    const stats = { total: entries.length };
    
    // Find status field and calculate breakdown
    const statusField = fields.find(f => f.key === 'status' || f.type === 'select');
    const statusBreakdown = {};
    
    if (statusField) {
      const options = statusField.options || ['Pending', 'In Progress', 'Done'];
      options.forEach(opt => {
        statusBreakdown[opt] = entries.filter(e => e[statusField.key] === opt).length;
      });
    }

    // Create workbook
    const workbook = new ExcelJS.Workbook();
    workbook.creator = `${pageName} Dashboard System`;
    workbook.created = new Date();

    const now = new Date();

    // ============================================
    // SHEET 1: DASHBOARD MONITORING
    // ============================================
    const dashboardSheet = workbook.addWorksheet('📊 Dashboard', {
      properties: { tabColor: { argb: '667EEA' } },
      views: [{ showGridLines: false }]
    });

    dashboardSheet.columns = [
      { width: 3 },
      { width: 20 },
      { width: 15 },
      { width: 15 },
      { width: 15 },
      { width: 15 },
      { width: 15 },
      { width: 20 },
      { width: 3 }
    ];

    // Title
    dashboardSheet.mergeCells('B2:G2');
    const titleCell = dashboardSheet.getCell('B2');
    titleCell.value = `${icon} DASHBOARD ${pageName.toUpperCase()}`;
    titleCell.font = FONTS.title;
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // Subtitle
    dashboardSheet.mergeCells('B3:G3');
    const subtitleCell = dashboardSheet.getCell('B3');
    subtitleCell.value = `Data per ${now.toLocaleDateString('id-ID', { 
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' 
    })} - ${now.toLocaleTimeString('id-ID')}`;
    subtitleCell.font = FONTS.subtitle;
    subtitleCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // Summary Cards
    createSummaryCard(dashboardSheet, 'B5', {
      title: '📋 TOTAL ENTRI',
      value: stats.total,
      color: COLORS.primary
    });

    let cardCol = 2; // Start at column C
    const statusColors = [COLORS.success, COLORS.warning, COLORS.info, COLORS.danger];
    Object.entries(statusBreakdown).slice(0, 4).forEach(([status, count], idx) => {
      const col = String.fromCharCode(67 + idx); // C, D, E, F
      createSummaryCard(dashboardSheet, `${col}5`, {
        title: status.toUpperCase(),
        value: count,
        percent: stats.total > 0 ? ((count / stats.total) * 100).toFixed(1) : 0,
        color: statusColors[idx % statusColors.length]
      });
    });

    // ============================================
    // SHEET 2: REKAP DATA
    // ============================================
    const dataSheet = workbook.addWorksheet('📋 Rekap Data', {
      properties: { tabColor: { argb: '10B981' } },
      views: [{ state: 'frozen', ySplit: 3 }]
    });

    // Define columns
    const dataColumns = [
      { key: 'no', header: 'No', width: 6 },
      ...fields.map(f => ({
        key: f.key,
        header: f.label,
        width: Math.max(15, Math.min(40, (f.label || '').length * 2))
      })),
      { key: 'files', header: 'Files', width: 15 },
      { key: 'createdAt', header: 'Dibuat', width: 18 }
    ];

    dataSheet.columns = dataColumns.map(col => ({ key: col.key, width: col.width }));

    // Title row
    const lastCol = String.fromCharCode(65 + dataColumns.length - 1);
    dataSheet.mergeCells(`A1:${lastCol}1`);
    const dataTitleCell = dataSheet.getCell('A1');
    dataTitleCell.value = `${icon} REKAP DATA ${pageName.toUpperCase()}`;
    dataTitleCell.font = { ...FONTS.title, size: 18, color: { argb: 'FFFFFFFF' } };
    dataTitleCell.fill = {
      type: 'gradient',
      gradient: 'angle',
      degree: 90,
      stops: [
        { position: 0, color: COLORS.primary },
        { position: 1, color: COLORS.primaryDark }
      ]
    };
    dataTitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    dataSheet.getRow(1).height = 40;

    // Info row
    dataSheet.mergeCells(`A2:${lastCol}2`);
    const infoCell = dataSheet.getCell('A2');
    infoCell.value = `Total: ${stats.total} entri | Generated: ${now.toLocaleString('id-ID')}`;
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
    entries.forEach((entry, index) => {
      const rowNum = index + 4;
      const row = dataSheet.getRow(rowNum);
      const isAltRow = index % 2 === 1;

      dataColumns.forEach((col, colIdx) => {
        const cell = row.getCell(colIdx + 1);
        
        if (col.key === 'no') {
          cell.value = index + 1;
        } else if (col.key === 'files') {
          const files = entry.files || [];
          cell.value = files.length > 0 ? `${files.length} file(s)` : '-';
        } else if (col.key === 'createdAt') {
          cell.value = entry.createdAt ? new Date(entry.createdAt).toLocaleDateString('id-ID') : '-';
        } else {
          cell.value = entry[col.key] || '-';
        }

        cell.font = FONTS.body;
        cell.alignment = { vertical: 'middle', wrapText: true };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE5E7EB' } },
          bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
          left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
          right: { style: 'thin', color: { argb: 'FFE5E7EB' } }
        };

        if (isAltRow) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: COLORS.altRow };
        }

        // Status conditional formatting
        if (col.key === 'status') {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          const statusValue = entry.status;
          if (statusValue === 'Done' || statusValue === 'Selesai') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
            cell.font = { ...FONTS.body, bold: true, color: { argb: 'FF059669' } };
          } else if (statusValue === 'Pending') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
            cell.font = { ...FONTS.body, bold: true, color: { argb: 'FFD97706' } };
          } else if (statusValue === 'In Progress') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
            cell.font = { ...FONTS.body, bold: true, color: { argb: 'FF2563EB' } };
          }
        }
      });

      row.height = 25;
    });

    // Auto filter
    if (entries.length > 0) {
      dataSheet.autoFilter = {
        from: { row: 3, column: 1 },
        to: { row: entries.length + 3, column: dataColumns.length }
      };
    }

    // Generate buffer
    const buffer = await workbook.xlsx.writeBuffer();

    // Set response headers
    const safePageName = pageName.replace(/[^a-zA-Z0-9]/g, '_');
    const fileName = `${safePageName}_Dashboard_${now.toISOString().slice(0, 10)}.xlsx`;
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

function createSummaryCard(sheet, startCell, { title, value, percent, color }) {
  const startRow = parseInt(startCell.replace(/[A-Z]/g, ''));
  const col = startCell.replace(/[0-9]/g, '');
  
  // Title
  const titleCell = sheet.getCell(`${col}${startRow}`);
  titleCell.value = title;
  titleCell.font = { ...FONTS.cardLabel, size: 9 };
  titleCell.alignment = { horizontal: 'center', vertical: 'top' };
  
  // Value
  const valueCell = sheet.getCell(`${col}${startRow + 1}`);
  valueCell.value = value;
  valueCell.font = { ...FONTS.cardValue, color };
  valueCell.alignment = { horizontal: 'center', vertical: 'middle' };
  
  // Percent if provided
  if (percent !== undefined) {
    const percentCell = sheet.getCell(`${col}${startRow + 2}`);
    percentCell.value = `${percent}%`;
    percentCell.font = { name: 'Segoe UI', size: 11, bold: true, color };
    percentCell.alignment = { horizontal: 'center', vertical: 'bottom' };
  }
  
  // Border styling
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
