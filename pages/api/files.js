import fs from 'fs'
import path from 'path'

const filesFile = path.join(process.cwd(), 'data', 'files.json')
const dataDir = path.join(process.cwd(), 'data')

// Ensure data directory exists
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

// Initialize files file if it doesn't exist
if (!fs.existsSync(filesFile)) {
  fs.writeFileSync(filesFile, JSON.stringify([], null, 2))
}

function readFiles() {
  try {
    const data = fs.readFileSync(filesFile, 'utf8')
    return JSON.parse(data)
  } catch (error) {
    console.error('Error reading files:', error)
    return []
  }
}

function writeFiles(files) {
  try {
    fs.writeFileSync(filesFile, JSON.stringify(files, null, 2))
  } catch (error) {
    console.error('Error writing files:', error)
    throw error
  }
}

export default function handler(req, res) {
  const { method, query } = req
  const { id, folderId } = query

  switch (method) {
    case 'GET':
      try {
        const files = readFiles()
        
        if (id) {
          // Get single file
          const file = files.find(f => f.id === id)
          if (!file) {
            return res.status(404).json({ error: 'File not found' })
          }
          res.status(200).json(file)
        } else if (folderId !== undefined) {
          // Get files by folder (including root files when folderId is empty string or null)
          const folderFiles = files.filter(f => (f.folderId || '') === (folderId || ''))
          res.status(200).json(folderFiles)
        } else {
          // Get all files
          res.status(200).json(files)
        }
      } catch (error) {
        res.status(500).json({ error: 'Failed to read files' })
      }
      break

    case 'POST':
      try {
        const files = readFiles()
        
        const defaultConfig = req.body.config || {
          hasDashboard: req.body.type === 'dashboard',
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
        }
        
        const newFile = {
          id: Date.now().toString(),
          name: req.body.name,
          icon: req.body.icon || '📄',
          folderId: req.body.folderId || '',
          parentPath: req.body.parentPath || '',
          route: req.body.route,
          type: req.body.type || 'dashboard',
          itemType: 'file',
          config: defaultConfig,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
        
        files.push(newFile)
        writeFiles(files)
        res.status(201).json(newFile)
      } catch (error) {
        console.error('Error creating file:', error)
        res.status(500).json({ error: 'Failed to create file' })
      }
      break

    case 'PUT':
      try {
        if (!id) {
          return res.status(400).json({ error: 'File ID is required' })
        }

        const files = readFiles()
        const index = files.findIndex(f => f.id === id)
        
        if (index === -1) {
          return res.status(404).json({ error: 'File not found' })
        }

        files[index] = {
          ...files[index],
          ...req.body,
          id: files[index].id, // Preserve ID
          updatedAt: new Date().toISOString()
        }

        writeFiles(files)
        res.status(200).json(files[index])
      } catch (error) {
        res.status(500).json({ error: 'Failed to update file' })
      }
      break

    case 'DELETE':
      try {
        if (!id) {
          return res.status(400).json({ error: 'File ID is required' })
        }

        const files = readFiles()
        const index = files.findIndex(f => f.id === id)
        
        if (index === -1) {
          return res.status(404).json({ error: 'File not found' })
        }

        const fileToDelete = files[index]
        
        // Delete physical page file (pages/[routeName].js)
        if (fileToDelete.route) {
          const pageFilePath = path.join(process.cwd(), 'pages', `${fileToDelete.route}.js`)
          if (fs.existsSync(pageFilePath)) {
            try {
              fs.unlinkSync(pageFilePath)
              console.log(`✅ Deleted page file: ${pageFilePath}`)
            } catch (err) {
              console.error(`⚠️ Failed to delete page file: ${pageFilePath}`, err)
            }
          }
        }

        // Delete API file (pages/api/custom-pages/[id].js)
        const apiFilePath = path.join(process.cwd(), 'pages', 'api', 'custom-pages', `${id}.js`)
        if (fs.existsSync(apiFilePath)) {
          try {
            fs.unlinkSync(apiFilePath)
            console.log(`✅ Deleted API file: ${apiFilePath}`)
          } catch (err) {
            console.error(`⚠️ Failed to delete API file: ${apiFilePath}`, err)
          }
        }

        // Delete data entries file (data/entries/[id].json)
        const entriesFilePath = path.join(process.cwd(), 'data', 'entries', `${id}.json`)
        if (fs.existsSync(entriesFilePath)) {
          try {
            fs.unlinkSync(entriesFilePath)
            console.log(`✅ Deleted entries file: ${entriesFilePath}`)
          } catch (err) {
            console.error(`⚠️ Failed to delete entries file: ${entriesFilePath}`, err)
          }
        }

        // Delete page config file (data/page-configs/[id].json)
        const configFilePath = path.join(process.cwd(), 'data', 'page-configs', `${id}.json`)
        if (fs.existsSync(configFilePath)) {
          try {
            fs.unlinkSync(configFilePath)
            console.log(`✅ Deleted config file: ${configFilePath}`)
          } catch (err) {
            console.error(`⚠️ Failed to delete config file: ${configFilePath}`, err)
          }
        }

        files.splice(index, 1)
        writeFiles(files)
        res.status(200).json({ success: true, message: 'File and related files deleted successfully' })
      } catch (error) {
        console.error('Error deleting file:', error)
        res.status(500).json({ error: 'Failed to delete file' })
      }
      break

    default:
      res.status(405).json({ error: 'Method not allowed' })
  }
}
