// Auto-updated via UI Configuration
import fs from 'fs';
import path from 'path';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '20mb'
    }
  }
};

const dataFile = path.join(process.cwd(), 'data', 'entries', '1766655917845.json');
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');

if (!fs.existsSync(path.dirname(dataFile))) {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
}

if (!fs.existsSync(dataFile)) {
  fs.writeFileSync(dataFile, '[]');
}

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const read = () => JSON.parse(fs.readFileSync(dataFile, 'utf8') || '[]');
const write = (data) => fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));

function handleFileUploads(files) {
  const filesOut = [];
  if (Array.isArray(files)) {
    for (const f of files) {
      if (!f || !f.dataBase64) {
        if (typeof f === 'string') filesOut.push(f);
        else if (f && f.name && !f.dataBase64) filesOut.push(f.name);
        continue;
      }
      try {
        const buf = Buffer.from(f.dataBase64, 'base64');
        const safeName = `1766655917845-${Date.now()}-${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}`;
        fs.writeFileSync(path.join(UPLOADS_DIR, safeName), buf);
        filesOut.push(safeName);
      } catch (e) {
        console.error('File upload error:', e);
      }
    }
  }
  return filesOut;
}

export default function handler(req, res) {
  const { method, query } = req;
  const { id } = query;

  switch (method) {
    case 'GET':
      return res.json(read());

    case 'POST':
      const newEntry = req.body;
      if (!newEntry['cawdaw']) return res.status(400).json({ error: 'cawdaw required' });
      if (!newEntry['status_1766655978535']) return res.status(400).json({ error: 'Status required' });
      if (!newEntry['status_1766655979086']) return res.status(400).json({ error: 'Status required' });
      // Handle file uploads
      if (newEntry.files) {
        newEntry.files = handleFileUploads(newEntry.files);
      }
      const entries = read();
      entries.push(newEntry);
      write(entries);
      return res.status(201).json(newEntry);

    case 'PUT':
      const updated = req.body;
      // Handle file uploads
      if (updated.files) {
        updated.files = handleFileUploads(updated.files);
      }
      let data = read();
      const idx = data.findIndex(e => e.id === updated.id);
      if (idx === -1) return res.status(404).json({ error: 'Not found' });
      data[idx] = updated;
      write(data);
      return res.json(updated);

    case 'DELETE':
      if (!id) return res.status(400).json({ error: 'ID required' });
      let all = read();
      const filtered = all.filter(e => e.id !== id);
      write(filtered);
      return res.json({ success: true });

    default:
      return res.status(405).json({ error: 'Method not allowed' });
  }
}
