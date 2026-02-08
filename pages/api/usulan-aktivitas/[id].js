import fs from 'fs'
import path from 'path'

export const config = {
  api: { bodyParser: { sizeLimit: '20mb' } }
}

const DATA_PATH = path.join(process.cwd(), 'data')
const USULAN_FILE = path.join(DATA_PATH, 'usulan-aktivitas.json')
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads')

function ensureStorage() {
  if (!fs.existsSync(DATA_PATH)) fs.mkdirSync(DATA_PATH, { recursive: true })
  if (!fs.existsSync(USULAN_FILE)) fs.writeFileSync(USULAN_FILE, '[]')
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true })
}

export default async function handler(req, res) {
  ensureStorage()
  
  const { id } = req.query

  if (req.method === 'PUT') {
    try {
      const body = req.body || {}
      const entries = JSON.parse(fs.readFileSync(USULAN_FILE, 'utf8') || '[]')
      const index = entries.findIndex(e => e.id === id)

      if (index === -1) {
        res.status(404).json({ error: 'entry_not_found' })
        return
      }

      // Handle DMP file uploads if present (base64)
      const dmpFilesOut = entries[index].dmpFiles ? [...entries[index].dmpFiles] : []
      if (Array.isArray(body.dmpFiles)) {
        for (const f of body.dmpFiles) {
          if (!f || !f.dataBase64) {
            // Keep existing file reference
            if (f && f.name && !dmpFilesOut.includes(f.name)) {
              dmpFilesOut.push(f.name)
            }
            continue
          }
          const buf = Buffer.from(f.dataBase64, 'base64')
          const safeName = `dmp-${Date.now()}-${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}`
          const filePath = path.join(UPLOADS_DIR, safeName)
          fs.writeFileSync(filePath, buf)
          dmpFilesOut.push(safeName)
        }
      }

      const updated = { 
        ...entries[index], 
        ...body, 
        id,
        updatedAt: new Date().toISOString()
      }
      if (dmpFilesOut.length) updated.dmpFiles = dmpFilesOut

      entries[index] = updated
      fs.writeFileSync(USULAN_FILE, JSON.stringify(entries, null, 2))
      res.status(200).json(updated)
    } catch (err) {
      console.error(err)
      res.status(500).json({ error: 'update_failed' })
    }
    return
  }

  if (req.method === 'DELETE') {
    try {
      const entries = JSON.parse(fs.readFileSync(USULAN_FILE, 'utf8') || '[]')
      const filtered = entries.filter(e => e.id !== id)

      if (filtered.length === entries.length) {
        res.status(404).json({ error: 'entry_not_found' })
        return
      }

      fs.writeFileSync(USULAN_FILE, JSON.stringify(filtered, null, 2))
      res.status(200).json({ success: true })
    } catch (err) {
      console.error(err)
      res.status(500).json({ error: 'delete_failed' })
    }
    return
  }

  res.status(405).json({ error: 'method_not_allowed' })
}
