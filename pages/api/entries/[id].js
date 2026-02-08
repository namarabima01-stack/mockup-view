import fs from 'fs'
import path from 'path'

export const config = {
  api: { bodyParser: { sizeLimit: '20mb' } }
}

const DATA_PATH = path.join(process.cwd(), 'data')
const ENTRIES_FILE = path.join(DATA_PATH, 'entries.json')
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads')

function ensureStorage() {
  if (!fs.existsSync(DATA_PATH)) fs.mkdirSync(DATA_PATH, { recursive: true })
  if (!fs.existsSync(ENTRIES_FILE)) fs.writeFileSync(ENTRIES_FILE, '[]')
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true })
}

export default async function handler(req, res) {
  ensureStorage()

  const { id } = req.query

  if (req.method === 'PUT') {
    try {
      const body = req.body || {}
      const entries = JSON.parse(fs.readFileSync(ENTRIES_FILE, 'utf8') || '[]')
      const index = entries.findIndex(e => e.id === id)

      if (index === -1) {
        res.status(404).json({ error: 'entry_not_found' })
        return
      }

      // handle files if present (base64)
      const filesOut = []
      if (Array.isArray(body.files)) {
        for (const f of body.files) {
          if (!f || !f.dataBase64) continue
          const buf = Buffer.from(f.dataBase64, 'base64')
          const safeName = `${Date.now()}-${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}`
          const filePath = path.join(UPLOADS_DIR, safeName)
          fs.writeFileSync(filePath, buf)
          filesOut.push(`/uploads/${safeName}`)
        }
      }

      // handle DMP files
      const dmpFilesOut = []
      if (Array.isArray(body.dmpFiles)) {
        for (const f of body.dmpFiles) {
          if (!f || !f.dataBase64) continue
          const buf = Buffer.from(f.dataBase64, 'base64')
          const safeName = `dmp-${Date.now()}-${(f.name || 'dmp').replace(/[^a-zA-Z0-9.-]/g, '_')}`
          const filePath = path.join(UPLOADS_DIR, safeName)
          fs.writeFileSync(filePath, buf)
          dmpFilesOut.push(`/uploads/${safeName}`)
        }
      }

      // handle Notulen files
      const notulenFilesOut = []
      if (Array.isArray(body.notulenFiles)) {
        for (const f of body.notulenFiles) {
          if (!f || !f.dataBase64) continue
          const buf = Buffer.from(f.dataBase64, 'base64')
          const safeName = `notulen-${Date.now()}-${(f.name || 'notulen').replace(/[^a-zA-Z0-9.-]/g, '_')}`
          const filePath = path.join(UPLOADS_DIR, safeName)
          fs.writeFileSync(filePath, buf)
          notulenFilesOut.push(`/uploads/${safeName}`)
        }
      }

      const updatedEntry = { ...entries[index], ...body, updatedAt: new Date().toISOString() }
      if (filesOut.length) updatedEntry.files = filesOut
      if (dmpFilesOut.length) updatedEntry.dmpFiles = dmpFilesOut
      if (notulenFilesOut.length) updatedEntry.notulenFiles = notulenFilesOut

      entries[index] = updatedEntry
      fs.writeFileSync(ENTRIES_FILE, JSON.stringify(entries, null, 2))
      res.status(200).json(updatedEntry)
    } catch (err) {
      console.error(err)
      res.status(500).json({ error: 'update_failed' })
    }
    return
  }

  if (req.method === 'DELETE') {
    try {
      console.log('[DELETE] ID param:', id, 'Type:', typeof id)
      
      const fileContent = fs.readFileSync(ENTRIES_FILE, 'utf8') || '[]'
      const entries = JSON.parse(fileContent)
      
      console.log('[DELETE] Current entries count:', entries.length)
      console.log('[DELETE] Looking for id:', id)
      
      // Convert id to string for comparison since URL params are strings
      const targetId = String(id)
      const index = entries.findIndex(e => String(e.id) === targetId)
      
      console.log('[DELETE] Found index:', index)

      if (index === -1) {
        console.error('[DELETE] Entry not found with id:', id)
        console.log('[DELETE] Available IDs:', entries.map(e => e.id))
        res.status(404).json({ error: 'entry_not_found', lookingFor: id, availableIds: entries.map(e => e.id) })
        return
      }

      const deletedEntry = entries[index]
      entries.splice(index, 1)
      
      console.log('[DELETE] Deleted entry:', deletedEntry.id)
      console.log('[DELETE] Remaining entries:', entries.length)
      
      fs.writeFileSync(ENTRIES_FILE, JSON.stringify(entries, null, 2))
      
      console.log('[DELETE] File written successfully')
      res.status(200).json({ success: true, deletedId: id, remainingCount: entries.length })
    } catch (err) {
      console.error('[DELETE] Error:', err.message)
      console.error('[DELETE] Stack:', err.stack)
      res.status(500).json({ error: 'delete_failed', message: err.message })
    }
    return
  }

  if (req.method === 'GET') {
    try {
      const entries = JSON.parse(fs.readFileSync(ENTRIES_FILE, 'utf8') || '[]')
      const entry = entries.find(e => e.id === id)

      if (!entry) {
        res.status(404).json({ error: 'entry_not_found' })
        return
      }

      res.status(200).json(entry)
    } catch (err) {
      console.error(err)
      res.status(500).json({ error: 'fetch_failed' })
    }
    return
  }

  res.setHeader('Allow', 'GET,PUT,DELETE')
  res.status(405).end('Method Not Allowed')
}