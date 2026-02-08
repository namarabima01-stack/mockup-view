import fs from 'fs';
import path from 'path';

const dataDir = path.join(process.cwd(), 'data', 'entries');
const dataFile = path.join(dataDir, '1766541801598.json');

// Ensure data directory exists
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Initialize data file if not exists
if (!fs.existsSync(dataFile)) {
  fs.writeFileSync(dataFile, JSON.stringify([], null, 2));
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
        const newEntry = req.body;
        const entries = readEntries();
        
        // Validate required fields
        if (!newEntry['dawda']) {
          return res.status(400).json({ error: 'dawda is required' });
        }
        if (!newEntry['dawdawd']) {
          return res.status(400).json({ error: 'dawdawd is required' });
        }
        
        entries.push(newEntry);
        writeEntries(entries);
        
        return res.status(201).json(newEntry);
      } catch (error) {
        return res.status(500).json({ error: 'Failed to create entry' });
      }

    case 'PUT':
      // Update entry
      try {
        const updatedEntry = req.body;
        const entries = readEntries();
        const index = entries.findIndex(e => e.id === updatedEntry.id);
        
        if (index === -1) {
          return res.status(404).json({ error: 'Entry not found' });
        }
        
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
