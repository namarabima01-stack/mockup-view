// Auto-updated via UI Configuration
import fs from 'fs';
import path from 'path';

const dataFile = path.join(process.cwd(), 'data', 'entries', '1766543689600.json');

if (!fs.existsSync(path.dirname(dataFile))) {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
}

if (!fs.existsSync(dataFile)) {
  fs.writeFileSync(dataFile, '[]');
}

const read = () => JSON.parse(fs.readFileSync(dataFile, 'utf8') || '[]');
const write = (data) => fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));

export default function handler(req, res) {
  const { method, query } = req;
  const { id } = query;

  switch (method) {
    case 'GET':
      return res.json(read());

    case 'POST':
      const newEntry = req.body;
      if (!newEntry['field_1766543701914']) return res.status(400).json({ error: 'Field Baru required' });
      const entries = read();
      entries.push(newEntry);
      write(entries);
      return res.status(201).json(newEntry);

    case 'PUT':
      const updated = req.body;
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
