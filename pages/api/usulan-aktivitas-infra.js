import fs from 'fs'
import path from 'path'

export const config = {
  api: { bodyParser: { sizeLimit: '20mb' } }
}

const DATA_PATH = path.join(process.cwd(), 'data')
const INFRA_FILE = path.join(DATA_PATH, 'usulan-aktivitas-infra.json')
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads')

function ensureStorage() {
  if (!fs.existsSync(DATA_PATH)) fs.mkdirSync(DATA_PATH, { recursive: true })
  if (!fs.existsSync(INFRA_FILE)) fs.writeFileSync(INFRA_FILE, '[]')
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true })
}

export default async function handler(req, res) {
  ensureStorage()
  
  if (req.method === 'GET') {
    const raw = fs.readFileSync(INFRA_FILE, 'utf8')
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
      const entries = JSON.parse(fs.readFileSync(INFRA_FILE, 'utf8') || '[]')

      // Handle DMP file uploads
      const dmpFilesOut = []
      if (Array.isArray(body.dmpFiles)) {
        for (const f of body.dmpFiles) {
          if (!f || !f.dataBase64) continue
          const buf = Buffer.from(f.dataBase64, 'base64')
          const safeName = `infra-dmp-${Date.now()}-${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}`
          const filePath = path.join(UPLOADS_DIR, safeName)
          fs.writeFileSync(filePath, buf)
          dmpFilesOut.push(safeName)
        }
      }

      // Handle Evidence file uploads
      const evidenceFilesOut = []
      if (Array.isArray(body.evidenceFiles)) {
        for (const f of body.evidenceFiles) {
          if (!f || !f.dataBase64) continue
          const buf = Buffer.from(f.dataBase64, 'base64')
          const safeName = `infra-evidence-${Date.now()}-${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}`
          const filePath = path.join(UPLOADS_DIR, safeName)
          fs.writeFileSync(filePath, buf)
          evidenceFilesOut.push(safeName)
        }
      }

      // Handle Notulen file uploads
      const notulenFilesOut = []
      if (Array.isArray(body.notulenFiles)) {
        for (const f of body.notulenFiles) {
          if (!f || !f.dataBase64) continue
          const buf = Buffer.from(f.dataBase64, 'base64')
          const safeName = `infra-notulen-${Date.now()}-${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}`
          const filePath = path.join(UPLOADS_DIR, safeName)
          fs.writeFileSync(filePath, buf)
          notulenFilesOut.push(safeName)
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
      if (evidenceFilesOut.length) entry.evidenceFiles = evidenceFilesOut
      if (notulenFilesOut.length) entry.notulenFiles = notulenFilesOut

      entries.push(entry)
      fs.writeFileSync(INFRA_FILE, JSON.stringify(entries, null, 2))
      res.status(201).json(entry)
    } catch (err) {
      console.error(err)
      res.status(500).json({ error: 'save_failed' })
    }
    return
  }

  res.status(405).json({ error: 'method_not_allowed' })
}
