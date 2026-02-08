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
  if (req.method === 'GET') {
    const raw = fs.readFileSync(ENTRIES_FILE, 'utf8')
    try { res.status(200).json(JSON.parse(raw)) } catch (err) { res.status(500).json([]) }
    return
  }

  if (req.method === 'POST') {
    try {
      const body = req.body || {}
      const entries = JSON.parse(fs.readFileSync(ENTRIES_FILE, 'utf8') || '[]')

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

      const id = Date.now().toString(36)
      const entry = { id, createdAt: new Date().toISOString(), ...body }
      if (filesOut.length) entry.files = filesOut
      if (dmpFilesOut.length) entry.dmpFiles = dmpFilesOut
      if (notulenFilesOut.length) entry.notulenFiles = notulenFilesOut

      entries.push(entry)
      fs.writeFileSync(ENTRIES_FILE, JSON.stringify(entries, null, 2))
      res.status(201).json(entry)
    } catch (err) {
      console.error(err)
      res.status(500).json({ error: 'save_failed' })
    }
    return
  }

  if (req.method === 'PUT') {
    try {
      const body = req.body || {}
      const { id } = req.query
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

  res.setHeader('Allow', 'GET,POST,PUT')
  res.status(405).end('Method Not Allowed')
}
