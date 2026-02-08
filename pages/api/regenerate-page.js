import fs from 'fs';
import path from 'path';
import { generateGlassDashboardTemplate } from './generate-dashboard-simple';

// Import generateSimplePageTemplate from generate-custom-page
// We'll read and execute it
function getSimplePageGenerator() {
  const customPagePath = path.join(process.cwd(), 'pages', 'api', 'generate-custom-page.js');
  // Dynamic import won't work here, so we'll use a workaround
  // For now, we'll regenerate using dashboard template for all
  return null;
}

/**
 * API untuk regenerate halaman yang sudah ada
 * Gunakan ini untuk update halaman lama dengan template terbaru
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { pageId, pageName, icon, routeName, pageType } = req.body;

  if (!pageId || !pageName || !routeName) {
    return res.status(400).json({ error: 'Missing required fields: pageId, pageName, routeName' });
  }

  try {
    // 1. Baca config file untuk mendapat entryFields
    const configDir = path.join(process.cwd(), 'data', 'page-configs');
    const configFilePath = path.join(configDir, `${pageId}.json`);
    
    if (!fs.existsSync(configFilePath)) {
      return res.status(404).json({ error: 'Config file not found. Cannot regenerate without config.' });
    }

    const configData = JSON.parse(fs.readFileSync(configFilePath, 'utf-8'));
    const entryFields = configData.entryFields || [];

    // 2. Baca dashboard config jika ada
    const dashboardConfig = configData.dashboardConfig || {
      showCharts: true,
      showEvidence: true,
      showRecentEntries: true,
      showMonitoring: true,
      statusOptions: ['Pending', 'Done'],
      enableFileUpload: true
    };

    // 3. Generate ulang page file dengan template terbaru
    const pageFilePath = path.join(process.cwd(), 'pages', `${routeName}.js`);
    
    // For now, always use dashboard template since it has all features
    // Including file viewer modal and drag & drop
    const pageContent = generateGlassDashboardTemplate(
      pageName, 
      icon || '📊', 
      routeName, 
      pageId, 
      entryFields, 
      dashboardConfig
    );
    
    fs.writeFileSync(pageFilePath, pageContent);

    res.status(200).json({ 
      success: true, 
      message: 'Page regenerated successfully with latest template (dashboard)',
      pageFile: `pages/${routeName}.js`,
      fieldsCount: entryFields.length,
      note: 'All pages are regenerated using dashboard template for consistency and full features'
    });
  } catch (error) {
    console.error('Error regenerating page:', error);
    res.status(500).json({ error: error.message });
  }
}
