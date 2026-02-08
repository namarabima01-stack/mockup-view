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
  const { id } = req.query

  if (req.method === 'PUT') {
    try {
      const body = req.body || {}
      const entries = JSON.parse(fs.readFileSync(INFRA_FILE, 'utf8') || '[]')
      const idx = entries.findIndex(e => String(e.id) === String(id))
      
      if (idx === -1) {
        return res.status(404).json({ error: 'not_found' })
      }

      const existingEntry = entries[idx]

      // Handle DMP files
      let dmpFilesOut = existingEntry.dmpFiles ? [...existingEntry.dmpFiles] : []
      if (Array.isArray(body.dmpFiles)) {
        for (const f of body.dmpFiles) {
          if (f && f.dataBase64) {
            const buf = Buffer.from(f.dataBase64, 'base64')
            const safeName = `infra-dmp-${Date.now()}-${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}`
            const filePath = path.join(UPLOADS_DIR, safeName)
            fs.writeFileSync(filePath, buf)
            dmpFilesOut.push(safeName)
          }
        }
      }

      // Handle Evidence files
      let evidenceFilesOut = existingEntry.evidenceFiles ? [...existingEntry.evidenceFiles] : []
      if (Array.isArray(body.evidenceFiles)) {
        for (const f of body.evidenceFiles) {
          if (f && f.dataBase64) {
            const buf = Buffer.from(f.dataBase64, 'base64')
            const safeName = `infra-evidence-${Date.now()}-${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}`
            const filePath = path.join(UPLOADS_DIR, safeName)
            fs.writeFileSync(filePath, buf)
            evidenceFilesOut.push(safeName)
          }
        }
      }

      // Handle Notulen files
      let notulenFilesOut = existingEntry.notulenFiles ? [...existingEntry.notulenFiles] : []
      if (Array.isArray(body.notulenFiles)) {
        for (const f of body.notulenFiles) {
          if (f && f.dataBase64) {
            const buf = Buffer.from(f.dataBase64, 'base64')
            const safeName = `infra-notulen-${Date.now()}-${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}`
            const filePath = path.join(UPLOADS_DIR, safeName)
            fs.writeFileSync(filePath, buf)
            notulenFilesOut.push(safeName)
          }
        }
      }

      const updated = {
        ...existingEntry,
        ...body,
        id: existingEntry.id,
        createdAt: existingEntry.createdAt,
        updatedAt: new Date().toISOString(),
        dmpFiles: dmpFilesOut.length ? dmpFilesOut : existingEntry.dmpFiles,
        evidenceFiles: evidenceFilesOut.length ? evidenceFilesOut : existingEntry.evidenceFiles,
        notulenFiles: notulenFilesOut.length ? notulenFilesOut : existingEntry.notulenFiles
      }

      entries[idx] = updated
      fs.writeFileSync(INFRA_FILE, JSON.stringify(entries, null, 2))
      res.status(200).json(updated)
    } catch (err) {
      console.error(err)
      res.status(500).json({ error: 'update_failed' })
    }
    return
  }

  if (req.method === 'DELETE') {
    try {
      const entries = JSON.parse(fs.readFileSync(INFRA_FILE, 'utf8') || '[]')
      const filtered = entries.filter(e => String(e.id) !== String(id))
      
      if (filtered.length === entries.length) {
        return res.status(404).json({ error: 'not_found' })
      }
      
      fs.writeFileSync(INFRA_FILE, JSON.stringify(filtered, null, 2))
      res.status(200).json({ success: true })
    } catch (err) {
      console.error(err)
      res.status(500).json({ error: 'delete_failed' })
    }
    return
  }

  res.status(405).json({ error: 'method_not_allowed' })
}
