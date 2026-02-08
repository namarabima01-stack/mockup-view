import fs from 'fs'
import path from 'path'

const foldersFile = path.join(process.cwd(), 'data', 'folders.json')
const dataDir = path.join(process.cwd(), 'data')
const pagesDir = path.join(process.cwd(), 'pages')

// Ensure data directory exists
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

// Initialize folders file if it doesn't exist
if (!fs.existsSync(foldersFile)) {
  fs.writeFileSync(foldersFile, JSON.stringify([], null, 2))
}

function readFolders() {
  try {
    const data = fs.readFileSync(foldersFile, 'utf8')
    return JSON.parse(data)
  } catch (error) {
    console.error('Error reading folders:', error)
    return []
  }
}

function writeFolders(folders) {
  try {
    fs.writeFileSync(foldersFile, JSON.stringify(folders, null, 2))
  } catch (error) {
    console.error('Error writing folders:', error)
    throw error
  }
}

export default function handler(req, res) {
  const { method, query } = req
  const { id, parentId } = query

  switch (method) {
    case 'GET':
      try {
        const folders = readFolders()
        
        if (id) {
          // Get single folder
          const folder = folders.find(f => f.id === id)
          if (!folder) {
            return res.status(404).json({ error: 'Folder not found' })
          }
          res.status(200).json(folder)
        } else if (parentId !== undefined) {
          // Get folders by parent (including root folders when parentId is empty string or null)
          const childFolders = folders.filter(f => (f.parentId || '') === (parentId || ''))
          res.status(200).json(childFolders)
        } else {
          // Get all folders
          res.status(200).json(folders)
        }
      } catch (error) {
        res.status(500).json({ error: 'Failed to read folders' })
      }
      break

    case 'POST':
      try {
        const folders = readFolders()
        
        const newFolder = {
          id: Date.now().toString(),
          name: req.body.name,
          icon: req.body.icon || '📁',
          parentId: req.body.parentId || '',
          parentPath: req.body.parentPath || '',
          route: req.body.route,
          itemType: 'folder',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
        
        // Create physical folder in pages/ directory
        const folderPath = path.join(pagesDir, newFolder.route)
        if (!fs.existsSync(folderPath)) {
          fs.mkdirSync(folderPath, { recursive: true })
          console.log('Created physical folder:', folderPath)
        }
        
        folders.push(newFolder)
        writeFolders(folders)
        res.status(201).json(newFolder)
      } catch (error) {
        console.error('Error creating folder:', error)
        res.status(500).json({ error: 'Failed to create folder' })
      }
      break

    case 'PUT':
      try {
        if (!id) {
          return res.status(400).json({ error: 'Folder ID is required' })
        }

        const folders = readFolders()
        const index = folders.findIndex(f => f.id === id)
        
        if (index === -1) {
          return res.status(404).json({ error: 'Folder not found' })
        }

        folders[index] = {
          ...folders[index],
          ...req.body,
          id: folders[index].id, // Preserve ID
          updatedAt: new Date().toISOString()
        }

        writeFolders(folders)
        res.status(200).json(folders[index])
      } catch (error) {
        res.status(500).json({ error: 'Failed to update folder' })
      }
      break

    case 'DELETE':
      try {
        if (!id) {
          return res.status(400).json({ error: 'Folder ID is required' })
        }

        const folders = readFolders()
        const index = folders.findIndex(f => f.id === id)
        
        if (index === -1) {
          return res.status(404).json({ error: 'Folder not found' })
        }

        // Check if folder has children
        const hasChildren = folders.some(f => f.parentId === id)
        if (hasChildren) {
          return res.status(400).json({ error: 'Cannot delete folder with children. Delete children first.' })
        }

        folders.splice(index, 1)
        writeFolders(folders)
        res.status(200).json({ success: true })
      } catch (error) {
        res.status(500).json({ error: 'Failed to delete folder' })
      }
      break

    default:
      res.status(405).json({ error: 'Method not allowed' })
  }
}
