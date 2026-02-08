import fs from 'fs';
import path from 'path';

export const config = {
  api: { bodyParser: { sizeLimit: '20mb' } }
};

const dataDir = path.join(process.cwd(), 'data', 'entries');
const dataFile = path.join(dataDir, '1766793384405.json');
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');

// Ensure data directory exists
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Initialize data file if not exists
if (!fs.existsSync(dataFile)) {
  fs.writeFileSync(dataFile, JSON.stringify([], null, 2));
}

// Ensure uploads directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function readEntries() {
  try {
    const data = fs.readFileSync(dataFile, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading entries:', error);
    return [];
  }
}

function writeEntries(entries) {
  try {
    fs.writeFileSync(dataFile, JSON.stringify(entries, null, 2));
  } catch (error) {
    console.error('Error writing entries:', error);
    throw error;
  }
}

// Handle file upload from base64
function handleFileUploads(files) {
  const filesOut = [];
  if (Array.isArray(files)) {
    for (const f of files) {
      if (!f || !f.dataBase64) {
        // Keep existing file names
        if (typeof f === 'string') filesOut.push(f);
        else if (f && f.name && !f.dataBase64) filesOut.push(f.name);
        continue;
      }
      const buf = Buffer.from(f.dataBase64, 'base64');
      const safeName = `1766793384405-${Date.now()}-${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}`;
      const filePath = path.join(UPLOADS_DIR, safeName);
      fs.writeFileSync(filePath, buf);
      filesOut.push(safeName);
    }
  }
  return filesOut;
}

export default function handler(req, res) {
  const { method, query } = req;
  const { action, id } = query;

  switch (method) {
    case 'GET':
      // List all entries
      try {
        const entries = readEntries();
        return res.status(200).json(entries);
      } catch (error) {
        return res.status(500).json({ error: 'Failed to read entries' });
      }

    case 'POST':
      // Create new entry
      try {
        const body = req.body || {};
        const entries = readEntries();
        
        // Handle file uploads if present
        const filesOut = handleFileUploads(body.files);
        
        const newEntry = { ...body };
        if (filesOut.length > 0) newEntry.files = filesOut;
        
        entries.push(newEntry);
        writeEntries(entries);
        
        return res.status(201).json(newEntry);
      } catch (error) {
        return res.status(500).json({ error: 'Failed to create entry' });
      }

    case 'PUT':
      // Update entry
      try {
        const body = req.body || {};
        const entries = readEntries();
        const index = entries.findIndex(e => e.id === body.id);
        
        if (index === -1) {
          return res.status(404).json({ error: 'Entry not found' });
        }
        
        // Handle file uploads if present
        const filesOut = handleFileUploads(body.files);
        
        const updatedEntry = { ...body };
        if (filesOut.length > 0) updatedEntry.files = filesOut;
        
        entries[index] = updatedEntry;
        writeEntries(entries);
        
        return res.status(200).json(updatedEntry);
      } catch (error) {
        return res.status(500).json({ error: 'Failed to update entry' });
      }

    case 'DELETE':
      // Delete entry
      try {
        if (!id) {
          return res.status(400).json({ error: 'Entry ID is required' });
        }
        
        const entries = readEntries();
        const filtered = entries.filter(e => e.id !== id);
        
        if (filtered.length === entries.length) {
          return res.status(404).json({ error: 'Entry not found' });
        }
        
        writeEntries(filtered);
        
        return res.status(200).json({ success: true });
      } catch (error) {
        return res.status(500).json({ error: 'Failed to delete entry' });
      }

    default:
      return res.status(405).json({ error: 'Method not allowed' });
  }
}
