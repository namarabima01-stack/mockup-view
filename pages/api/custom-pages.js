import fs from 'fs'
import path from 'path'

const customPagesFile = path.join(process.cwd(), 'data', 'custom-pages.json')

// Ensure data directory exists
if (!fs.existsSync(path.join(process.cwd(), 'data'))) {
  fs.mkdirSync(path.join(process.cwd(), 'data'))
}

// Initialize custom pages file if it doesn't exist
if (!fs.existsSync(customPagesFile)) {
  fs.writeFileSync(customPagesFile, JSON.stringify([], null, 2))
}

function readCustomPages() {
  try {
    const data = fs.readFileSync(customPagesFile, 'utf8')
    return JSON.parse(data)
  } catch (error) {
    console.error('Error reading custom pages:', error)
    return []
  }
}

function writeCustomPages(pages) {
  try {
    fs.writeFileSync(customPagesFile, JSON.stringify(pages, null, 2))
  } catch (error) {
    console.error('Error writing custom pages:', error)
    throw error
  }
}

export default function handler(req, res) {
  const { method, query } = req
  const { id } = query

  switch (method) {
    case 'GET':
      if (id) {
        // Get single page
        try {
          const pages = readCustomPages()
          const page = pages.find(p => p.id === id)
          if (!page) {
            return res.status(404).json({ error: 'Page not found' })
          }
          res.status(200).json(page)
        } catch (error) {
          res.status(500).json({ error: 'Failed to read custom page' })
        }
      } else {
        // Get all pages
        try {
          const pages = readCustomPages()
          res.status(200).json(pages)
        } catch (error) {
          res.status(500).json({ error: 'Failed to read custom pages' })
        }
      }
      break

    case 'POST':
      try {
        const pages = readCustomPages()
        
        // Auto-generate default config if not provided
        const defaultConfig = req.body.config || {
          hasDashboard: true,
          dashboardFields: [
            { id: 'total', name: 'Total Data', type: 'count', icon: '📊' },
            { id: 'pending', name: 'Pending', type: 'status-count', icon: '⏳' },
            { id: 'completed', name: 'Completed', type: 'status-count', icon: '✅' }
          ],
          entryFields: [
            { id: 'title', name: 'Judul', type: 'text', required: true },
            { id: 'description', name: 'Deskripsi', type: 'textarea', required: false },
            { id: 'status', name: 'Status', type: 'select', options: ['Pending', 'Done'], required: true },
            { id: 'date', name: 'Tanggal', type: 'date', required: false }
          ]
        };
        
        const newPage = {
          id: Date.now().toString(),
          ...req.body,
          config: defaultConfig,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
        pages.push(newPage)
        writeCustomPages(pages)
        res.status(201).json(newPage)
      } catch (error) {
        res.status(500).json({ error: 'Failed to create custom page' })
      }
      break

    case 'PUT':
      try {
        if (!id) {
          return res.status(400).json({ error: 'ID is required' })
        }
        const pages = readCustomPages()
        const index = pages.findIndex(page => String(page.id) === String(id))

        if (index === -1) {
          return res.status(404).json({ error: 'Page not found' })
        }

        const updatedPage = {
          ...pages[index],
          ...req.body,
          updatedAt: new Date().toISOString()
        }

        pages[index] = updatedPage
        writeCustomPages(pages)
        res.status(200).json(updatedPage)
      } catch (error) {
        res.status(500).json({ error: 'Failed to update custom page' })
      }
      break

    case 'DELETE':
      try {
        if (!id) {
          return res.status(400).json({ error: 'ID is required' })
        }
        console.log('[DELETE CUSTOM PAGE] ID:', id, 'Type:', typeof id)
        const pages = readCustomPages()
        console.log('[DELETE CUSTOM PAGE] Current count:', pages.length)
        console.log('[DELETE CUSTOM PAGE] Available IDs:', pages.map(p => p.id))
        
        const targetId = String(id)
        const index = pages.findIndex(page => String(page.id) === targetId)
        console.log('[DELETE CUSTOM PAGE] Found index:', index)

        if (index === -1) {
          return res.status(404).json({ error: 'Page not found', lookingFor: id })
        }

        const deletedPage = pages[index]
        pages.splice(index, 1)
        
        console.log('[DELETE CUSTOM PAGE] Deleted:', deletedPage.id)
        console.log('[DELETE CUSTOM PAGE] Remaining count:', pages.length)
        
        writeCustomPages(pages)
        res.status(200).json({ message: 'Page deleted successfully', deletedId: id })
      } catch (error) {
        console.error('[DELETE CUSTOM PAGE] Error:', error)
        res.status(500).json({ error: 'Failed to delete custom page', message: error.message })
      }
      break

    default:
      res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE'])
      res.status(405).end(`Method ${method} Not Allowed`)
  }
}