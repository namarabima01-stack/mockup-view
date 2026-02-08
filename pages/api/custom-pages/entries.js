import fs from 'fs';
import path from 'path';

const dataDir = path.join(process.cwd(), 'data');
const entriesDir = path.join(dataDir, 'entries');

// Ensure entries directory exists
if (!fs.existsSync(entriesDir)) {
  fs.mkdirSync(entriesDir, { recursive: true });
}

function getEntriesFilePath(pageId) {
  return path.join(entriesDir, `${pageId}.json`);
}

function readEntries(pageId) {
  const filePath = getEntriesFilePath(pageId);
  if (!fs.existsSync(filePath)) {
    return [];
  }
  try {
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading entries:', error);
    return [];
  }
}

function writeEntries(pageId, entries) {
  const filePath = getEntriesFilePath(pageId);
  fs.writeFileSync(filePath, JSON.stringify(entries, null, 2));
}

export default function handler(req, res) {
  const { pageId, id } = req.query;

  if (!pageId) {
    return res.status(400).json({ error: 'pageId is required' });
  }

  try {
    switch (req.method) {
      case 'GET': {
        // Get all entries for a page
        const entries = readEntries(pageId);
        return res.status(200).json(entries);
      }

      case 'POST': {
        // Add new entry
        const newEntry = req.body;
        const entries = readEntries(pageId);
        
        if (!newEntry.id) {
          newEntry.id = Date.now().toString();
        }
        
        newEntry.createdAt = new Date().toISOString();
        newEntry.updatedAt = new Date().toISOString();
        
        entries.push(newEntry);
        writeEntries(pageId, entries);
        
        return res.status(201).json(newEntry);
      }

      case 'PUT': {
        // Update existing entry
        if (!id) {
          return res.status(400).json({ error: 'id is required for update' });
        }
        
        const updatedEntry = req.body;
        const entries = readEntries(pageId);
        const index = entries.findIndex(e => e.id === id);
        
        if (index === -1) {
          return res.status(404).json({ error: 'Entry not found' });
        }
        
        updatedEntry.updatedAt = new Date().toISOString();
        entries[index] = { ...entries[index], ...updatedEntry };
        writeEntries(pageId, entries);
        
        return res.status(200).json(entries[index]);
      }

      case 'DELETE': {
        // Delete entry
        if (!id) {
          return res.status(400).json({ error: 'id is required for delete' });
        }
        
        const entries = readEntries(pageId);
        const filtered = entries.filter(e => e.id !== id);
        
        if (filtered.length === entries.length) {
          return res.status(404).json({ error: 'Entry not found' });
        }
        
        writeEntries(pageId, filtered);
        return res.status(200).json({ message: 'Entry deleted successfully' });
      }

      default:
        res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
        return res.status(405).json({ error: `Method ${req.method} not allowed` });
    }
  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: 'Internal server error', details: error.message });
  }
}
