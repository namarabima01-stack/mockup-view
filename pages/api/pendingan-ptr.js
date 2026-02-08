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
  
  if (req.method === 'GET') {
    const raw = fs.readFileSync(PTR_FILE, 'utf8')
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
      const entries = JSON.parse(fs.readFileSync(PTR_FILE, 'utf8') || '[]')

      // Handle file uploads if present (base64)
      const filesOut = []
      if (Array.isArray(body.files)) {
        for (const f of body.files) {
          if (!f || !f.dataBase64) continue
          const buf = Buffer.from(f.dataBase64, 'base64')
          const safeName = `ptr-${Date.now()}-${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}`
          const filePath = path.join(UPLOADS_DIR, safeName)
          fs.writeFileSync(filePath, buf)
          filesOut.push(safeName)
        }
      }

      const id = body.id || Date.now().toString()
      const entry = { 
        id, 
        createdAt: body.createdAt || new Date().toISOString(), 
        updatedAt: new Date().toISOString(),
        ...body 
      }
      if (filesOut.length) entry.files = filesOut

      entries.push(entry)
      fs.writeFileSync(PTR_FILE, JSON.stringify(entries, null, 2))
      res.status(201).json(entry)
    } catch (err) {
      console.error(err)
      res.status(500).json({ error: 'save_failed' })
    }
    return
  }

  res.status(405).json({ error: 'method_not_allowed' })
}
