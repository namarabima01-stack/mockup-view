import fs from 'fs'
import path from 'path'

const configDir = path.join(process.cwd(), 'data', 'page-configs')
const configFile = (pageId) => path.join(configDir, `${pageId}.json`)

// Ensure config directory exists
if (!fs.existsSync(configDir)) {
  fs.mkdirSync(configDir, { recursive: true })
}

export default function handler(req, res) {
  const { pageId } = req.query

  if (!pageId) {
    return res.status(400).json({ error: 'Page ID is required' })
  }

  switch (req.method) {
    case 'GET':
      return getConfig(req, res, pageId)
    case 'PUT':
      return updateConfig(req, res, pageId)
    default:
      return res.status(405).json({ error: 'Method not allowed' })
  }
}

function getConfig(req, res, pageId) {
  try {
    const file = configFile(pageId)
    
    if (!fs.existsSync(file)) {
      // Return default config
      return res.status(200).json({
        pageId,
        dashboardFields: [
          { id: 'total', name: 'Total Data', type: 'count', icon: '📊' },
          { id: 'pending', name: 'Pending', type: 'status-count', icon: '⏳', statusValue: 'Pending' },
          { id: 'completed', name: 'Completed', type: 'status-count', icon: '✅', statusValue: 'Done' }
        ],
        entryFields: [
          { id: 'title', name: 'Judul', type: 'text', required: true },
          { id: 'description', name: 'Deskripsi', type: 'textarea', required: false },
          { id: 'status', name: 'Status', type: 'select', options: ['Pending', 'Done'], required: true },
          { id: 'date', name: 'Tanggal', type: 'date', required: false }
        ]
      })
    }

    const data = JSON.parse(fs.readFileSync(file, 'utf8'))
    res.status(200).json(data)
  } catch (error) {
    console.error('Error reading config:', error)
    res.status(500).json({ error: 'Failed to read config' })
  }
}

function updateConfig(req, res, pageId) {
  try {
    const { dashboardFields, entryFields } = req.body
    
    if (!dashboardFields || !entryFields) {
      return res.status(400).json({ error: 'dashboardFields and entryFields are required' })
    }

    const config = {
      pageId,
      dashboardFields,
      entryFields,
      updatedAt: new Date().toISOString()
    }

    const file = configFile(pageId)
    fs.writeFileSync(file, JSON.stringify(config, null, 2))

    res.status(200).json({ success: true, config })
  } catch (error) {
    console.error('Error updating config:', error)
    res.status(500).json({ error: 'Failed to update config' })
  }
}
