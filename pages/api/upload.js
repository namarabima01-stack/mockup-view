import { IncomingForm } from 'formidable';
import fs from 'fs';
import path from 'path';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const uploadDir = path.join(process.cwd(), 'public', 'uploads');
  
  // Ensure upload directory exists
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const form = new IncomingForm({
    uploadDir,
    keepExtensions: true,
    maxFileSize: 10 * 1024 * 1024, // 10MB
  });

  try {
    const [fields, files] = await new Promise((resolve, reject) => {
      form.parse(req, (err, fields, files) => {
        if (err) reject(err);
        resolve([fields, files]);
      });
    });

    // Handle different formidable versions - file could be array or object
    let file;
    if (files.file) {
      file = Array.isArray(files.file) ? files.file[0] : files.file;
    }
    
    if (!file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Extract fields - handle both array and string formats
    const getFieldValue = (field) => {
      if (!field) return '';
      return Array.isArray(field) ? field[0] : field;
    };

    const prefix = getFieldValue(fields.prefix) || 'file';
    
    // Generate unique filename
    const timestamp = Date.now();
    const originalName = file.originalFilename || file.name;
    const ext = path.extname(originalName);
    const baseName = path.basename(originalName, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const newFileName = `${prefix}-${timestamp}-${baseName}${ext}`;
    const newPath = path.join(uploadDir, newFileName);

    // Move file to final destination
    fs.renameSync(file.filepath, newPath);

    return res.status(200).json({
      success: true,
      fileName: newFileName,
      filePath: `/uploads/${newFileName}`,
      originalName,
    });
  } catch (error) {
    console.error('Upload error:', error);
    return res.status(500).json({ error: 'Upload failed', details: error.message });
  }
}
