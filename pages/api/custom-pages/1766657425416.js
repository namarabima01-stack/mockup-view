import fs from 'fs';
import path from 'path';

export const config = {
  api: { bodyParser: { sizeLimit: '20mb' } }
};

const dataFile = path.join(process.cwd(), 'data', 'entries', '1766657425416.json');
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');

function ensureDataFile() {
  const dir = path.dirname(dataFile);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify([], null, 2));
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function readEntries() {
  ensureDataFile();
  const data = fs.readFileSync(dataFile, 'utf8');
  return JSON.parse(data);
}

function writeEntries(entries) {
  ensureDataFile();
  fs.writeFileSync(dataFile, JSON.stringify(entries, null, 2));
}

export default function handler(req, res) {
  try {
    const entries = readEntries();

    if (req.method === 'GET') {
      return res.status(200).json(entries);
    }

    if (req.method === 'POST') {
      const body = req.body || {};
      
      // Handle file uploads if present (base64)
      const filesOut = [];
      if (Array.isArray(body.files)) {
        for (const f of body.files) {
          if (!f || !f.dataBase64) {
            // Keep existing file names
            if (typeof f === 'string') filesOut.push(f);
            else if (f && f.name && !f.dataBase64) filesOut.push(f.name);
            continue;
          }
          const buf = Buffer.from(f.dataBase64, 'base64');
          const safeName = `1766657425416-${Date.now()}-${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}`;
          const filePath = path.join(UPLOADS_DIR, safeName);
          fs.writeFileSync(filePath, buf);
          filesOut.push(safeName);
        }
      }

      const newEntry = { ...body };
      if (filesOut.length > 0) newEntry.files = filesOut;

      entries.push(newEntry);
      writeEntries(entries);
      return res.status(201).json(newEntry);
    }

    if (req.method === 'PUT') {
      const body = req.body || {};
      
      // Handle file uploads if present (base64)
      const filesOut = [];
      if (Array.isArray(body.files)) {
        for (const f of body.files) {
          if (!f || !f.dataBase64) {
            // Keep existing file names
            if (typeof f === 'string') filesOut.push(f);
            else if (f && f.name && !f.dataBase64) filesOut.push(f.name);
            continue;
          }
          const buf = Buffer.from(f.dataBase64, 'base64');
          const safeName = `1766657425416-${Date.now()}-${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}`;
          const filePath = path.join(UPLOADS_DIR, safeName);
          fs.writeFileSync(filePath, buf);
          filesOut.push(safeName);
        }
      }

      const updatedEntry = { ...body };
      if (filesOut.length > 0) updatedEntry.files = filesOut;

      const index = entries.findIndex(e => e.id === updatedEntry.id);
      if (index !== -1) {
        entries[index] = updatedEntry;
        writeEntries(entries);
        return res.status(200).json(updatedEntry);
      }
      return res.status(404).json({ error: 'Entry not found' });
    }

    if (req.method === 'DELETE') {
      const { id } = req.query;
      const filtered = entries.filter(e => e.id !== id);
      writeEntries(filtered);
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: error.message });
  }
}
