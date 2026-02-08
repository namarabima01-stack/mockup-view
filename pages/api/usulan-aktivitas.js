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
  
  if (req.method === 'GET') {
    const raw = fs.readFileSync(USULAN_FILE, 'utf8')
    try { 
      res.status(200).json(JSON.parse(raw)) 
    } catch (err) { 
      res.status(500).json([]) 
    }
    return
  }

  if (req.method === 'POST') {
    try {
      const body = req.body || {}
      const entries = JSON.parse(fs.readFileSync(USULAN_FILE, 'utf8') || '[]')

      // Handle DMP file uploads if present (base64)
      const dmpFilesOut = []
      if (Array.isArray(body.dmpFiles)) {
        for (const f of body.dmpFiles) {
          if (!f || !f.dataBase64) continue
          const buf = Buffer.from(f.dataBase64, 'base64')
          const safeName = `dmp-${Date.now()}-${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}`
          const filePath = path.join(UPLOADS_DIR, safeName)
          fs.writeFileSync(filePath, buf)
          dmpFilesOut.push(safeName)
        }
      }

      const id = body.id || Date.now().toString()
      const entry = { 
        id, 
        createdAt: body.createdAt || new Date().toISOString(), 
        updatedAt: new Date().toISOString(),
        ...body 
      }
      if (dmpFilesOut.length) entry.dmpFiles = dmpFilesOut

      entries.push(entry)
      fs.writeFileSync(USULAN_FILE, JSON.stringify(entries, null, 2))
      res.status(201).json(entry)
    } catch (err) {
      console.error(err)
      res.status(500).json({ error: 'save_failed' })
    }
    return
  }

  res.status(405).json({ error: 'method_not_allowed' })
}
