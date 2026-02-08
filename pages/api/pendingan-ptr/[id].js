import fs from 'fs'
import path from 'path'

export const config = {
  api: { bodyParser: { sizeLimit: '20mb' } }
}

const DATA_PATH = path.join(process.cwd(), 'data')
const PTR_FILE = path.join(DATA_PATH, 'pendingan-ptr.json')
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads')

function ensureStorage() {
  if (!fs.existsSync(DATA_PATH)) fs.mkdirSync(DATA_PATH, { recursive: true })
  if (!fs.existsSync(PTR_FILE)) fs.writeFileSync(PTR_FILE, '[]')
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true })
}

export default async function handler(req, res) {
  ensureStorage()
  
  const { id } = req.query

  if (req.method === 'PUT') {
    try {
      const body = req.body || {}
      const entries = JSON.parse(fs.readFileSync(PTR_FILE, 'utf8') || '[]')
      const index = entries.findIndex(e => e.id === id)

      if (index === -1) {
        res.status(404).json({ error: 'entry_not_found' })
        return
      }

      // Handle file uploads if present (base64)
      const filesOut = entries[index].files ? [...entries[index].files] : []
      if (Array.isArray(body.files)) {
        for (const f of body.files) {
          if (!f || !f.dataBase64) {
            // Keep existing file reference
            if (f && f.name && !filesOut.includes(f.name)) {
              filesOut.push(f.name)
            }
            continue
          }
          const buf = Buffer.from(f.dataBase64, 'base64')
          const safeName = `ptr-${Date.now()}-${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}`
          const filePath = path.join(UPLOADS_DIR, safeName)
          fs.writeFileSync(filePath, buf)
          filesOut.push(safeName)
        }
      }

      const updated = { 
        ...entries[index], 
        ...body, 
        id,
        updatedAt: new Date().toISOString()
      }
      if (filesOut.length) updated.files = filesOut

      entries[index] = updated
      fs.writeFileSync(PTR_FILE, JSON.stringify(entries, null, 2))
      res.status(200).json(updated)
    } catch (err) {
      console.error(err)
      res.status(500).json({ error: 'update_failed' })
    }
    return
  }

  if (req.method === 'DELETE') {
    try {
      const entries = JSON.parse(fs.readFileSync(PTR_FILE, 'utf8') || '[]')
      const filtered = entries.filter(e => e.id !== id)

      if (filtered.length === entries.length) {
        res.status(404).json({ error: 'entry_not_found' })
        return
      }

      fs.writeFileSync(PTR_FILE, JSON.stringify(filtered, null, 2))
      res.status(200).json({ success: true })
    } catch (err) {
      console.error(err)
      res.status(500).json({ error: 'delete_failed' })
    }
    return
  }

  res.status(405).json({ error: 'method_not_allowed' })
}
