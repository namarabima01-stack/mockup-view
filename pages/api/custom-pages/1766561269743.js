import fs from 'fs';
import path from 'path';

const dataFile = path.join(process.cwd(), 'data', 'entries', '1766561269743.json');

function ensureDataFile() {
  const dir = path.dirname(dataFile);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify([], null, 2));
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
      const newEntry = req.body;
      entries.push(newEntry);
      writeEntries(entries);
      return res.status(201).json(newEntry);
    }

    if (req.method === 'PUT') {
      const updatedEntry = req.body;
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
