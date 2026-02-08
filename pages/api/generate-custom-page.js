import fs from 'fs';
import path from 'path';
import { generateGlassDashboardTemplate } from './generate-dashboard-simple';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { 
    pageId, 
    pageName, 
    icon, 
    routeName, 
    entryFields, 
    dashboardFields, 
    hasDashboard, 
    pageType,
    // Dashboard config options
    showCharts = true,
    showEvidence = true,
    showRecentEntries = true,
    showMonitoring = true,
    statusOptions = ['Pending', 'Done'],
    // File upload toggle
    enableFileUpload = true
  } = req.body;

  if (!pageId || !pageName || !routeName || !entryFields) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // Dashboard configuration
  const dashboardConfig = {
    showCharts,
    showEvidence,
    showRecentEntries,
    showMonitoring,
    statusOptions: Array.isArray(statusOptions) ? statusOptions : ['Pending', 'Done'],
    enableFileUpload
  };

  try {
    const results = {
      pageFile: null,
      apiFile: null,
      errors: []
    };

    // 1. Generate physical page file untuk simple page atau dashboard
    if (pageType === 'simple') {
      try {
        const pageFilePath = path.join(process.cwd(), 'pages', `${routeName}.js`);
        const pageContent = generateSimplePageTemplate(pageName, icon, routeName, pageId, entryFields, dashboardConfig);
        fs.writeFileSync(pageFilePath, pageContent);
        results.pageFile = `pages/${routeName}.js`;
      } catch (error) {
        results.errors.push(`Page file: ${error.message}`);
      }
    } else if (pageType === 'dashboard') {
      try {
        const pageFilePath = path.join(process.cwd(), 'pages', `${routeName}.js`);
        // Use the same template from generate-dashboard-simple for consistency
        const pageContent = generateGlassDashboardTemplate(pageName, icon, routeName, pageId, entryFields, dashboardConfig);
        fs.writeFileSync(pageFilePath, pageContent);
        results.pageFile = `pages/${routeName}.js`;
      } catch (error) {
        results.errors.push(`Page file: ${error.message}`);
      }
    }

    // 2. Generate dedicated API file
    try {
      const apiDir = path.join(process.cwd(), 'pages', 'api', 'custom-pages');
      if (!fs.existsSync(apiDir)) {
        fs.mkdirSync(apiDir, { recursive: true });
      }
      
      const apiFilePath = path.join(apiDir, `${pageId}.js`);
      const apiContent = generateAPITemplate(pageId, entryFields);
      fs.writeFileSync(apiFilePath, apiContent);
      results.apiFile = `pages/api/custom-pages/${pageId}.js`;
    } catch (error) {
      results.errors.push(`API file: ${error.message}`);
    }

    if (results.errors.length > 0) {
      return res.status(500).json({ 
        success: false, 
        message: 'Partial success with errors',
        results 
      });
    }

    res.status(200).json({ 
      success: true, 
      message: 'Files generated successfully',
      results 
    });
  } catch (error) {
    console.error('Error generating files:', error);
    res.status(500).json({ error: error.message });
  }
}

function generateSimplePageTemplate(pageName, icon, routeName, pageId, entryFields, config = {}) {
  const { enableFileUpload = true } = config;
  
  // Calculate relative path depth based on routeName (e.g., "folder/page" = 2 levels deep)
  const folderDepth = routeName.split('/').length;
  const configRelativePath = '../'.repeat(folderDepth) + 'config/app.config';
  
  // Generate field constants
  const fieldsArray = entryFields.map(field => {
    const obj = {
      key: field.key || field.id,
      label: field.label || field.name,
      type: field.type
    };
    if (field.hint) obj.hint = field.hint;
    if (field.required) obj.required = field.required;
    if (field.options) obj.options = field.options;
    return `  ${JSON.stringify(obj)}`;
  }).join(',\n');

  const defaultFormInit = entryFields.map(field => {
    const key = field.key || field.id;
    if (field.type === 'select' && field.options?.length > 0) {
      return `  ${key}: '${field.options[0]}'`;
    }
    return `  ${key}: ''`;
  }).join(',\n');

  return `import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { getCurrentYear } from '${configRelativePath}';

// Page Configuration
const PAGE_CONFIG = {
  enableFileUpload: ${enableFileUpload}
};

// Field configuration - bisa diupdate via UI configuration
const FIELDS = [
${fieldsArray}
];

const DEFAULT_FORM = {
${defaultFormInit}
};

// Helper function to convert file to base64
const toBase64 = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = (error) => reject(error);
  });
};

// Helper function untuk mendapatkan URL file yang benar
const getFileUrl = (fileData) => {
  if (!fileData) return '';
  
  if (typeof fileData === 'string') {
    if (fileData.startsWith('/uploads/')) return fileData;
    if (fileData.startsWith('http')) return fileData;
    return \`/uploads/\${fileData}\`;
  }
  
  if (fileData.url) {
    if (fileData.url.startsWith('/uploads/')) return fileData.url;
    return \`/uploads/\${fileData.url}\`;
  }
  
  if (fileData.name) {
    if (fileData.name.startsWith('/uploads/')) return fileData.name;
    return \`/uploads/\${fileData.name}\`;
  }
  
  return '';
};

// Helper untuk mendapatkan nama file
const getFileName = (fileData) => {
  if (!fileData) return 'Unknown';
  
  if (typeof fileData === 'string') {
    return fileData.replace(/^\\/uploads\\//, '');
  }
  
  if (fileData.name) {
    return fileData.name.replace(/^\\/uploads\\//, '');
  }
  
  return 'Unknown';
};

export default function ${pageName.replace(/[^a-zA-Z0-9]/g, '')}Page() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [configFields, setConfigFields] = useState([...FIELDS]);
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [expandedField, setExpandedField] = useState(null);
  const [viewingFile, setViewingFile] = useState(null);
  const [file, setFile] = useState(null);
  const searchInputRef = useRef(null);

  const [form, setForm] = useState(DEFAULT_FORM);

  // File change handler
  const onFileChange = useCallback((e) => {
    setFile(e.target.files[0] || null);
  }, []);

  // Get all files from entries for evidence display
  const allFiles = useMemo(() => {
    const files = [];
    entries.forEach((entry) => {
      if (entry.files && Array.isArray(entry.files)) {
        entry.files.forEach(fileItem => {
          const fileName = typeof fileItem === 'string' ? fileItem : fileItem.name;
          files.push({
            name: fileName,
            fromEntry: entry[FIELDS[0]?.key] || 'Entry',
            type: 'Evidence'
          });
        });
      }
    });
    return files;
  }, [entries]);

  // Load entries from dedicated API
  useEffect(() => {
    if (hasLoaded) return;
    
    const fetchEntries = async () => {
      try {
        const res = await fetch('/api/custom-pages/${pageId}?action=list');
        if (res.ok) {
          const data = await res.json();
          setEntries(data);
          localStorage.setItem('entries_${pageId}', JSON.stringify(data));
        } else {
          const saved = localStorage.getItem('entries_${pageId}');
          if (saved) {
            setEntries(JSON.parse(saved));
          }
        }
      } catch (error) {
        console.error('Error fetching entries:', error);
        const saved = localStorage.getItem('entries_${pageId}');
        if (saved) {
          try {
            setEntries(JSON.parse(saved));
          } catch (e) {
            console.error('Error loading entries:', e);
          }
        }
      } finally {
        setHasLoaded(true);
      }
    };
    fetchEntries();
  }, [hasLoaded]);

  // Auto-focus search
  useEffect(() => {
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, []);

  const onChangeField = useCallback((key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const method = editingEntry ? 'PUT' : 'POST';
      const entryData = {
        ...form,
        id: editingEntry?.id || Date.now().toString(),
        createdAt: editingEntry?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      const res = await fetch('/api/custom-pages/${pageId}', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entryData)
      });
      
      if (res.ok) {
        const result = await res.json();
        const updatedEntries = editingEntry
          ? entries.map(e => e.id === editingEntry.id ? result : e)
          : [...entries, result];
        
        setEntries(updatedEntries);
        localStorage.setItem('entries_${pageId}', JSON.stringify(updatedEntries));
        
        setIsModalOpen(false);
        setForm(DEFAULT_FORM);
        setEditingEntry(null);
        
        alert(editingEntry ? 'Data berhasil diupdate!' : 'Data berhasil ditambahkan!');
      } else {
        alert('Gagal menyimpan data');
      }
    } catch (error) {
      console.error('Submit error:', error);
      alert('Terjadi kesalahan saat menyimpan');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (entry) => {
    setEditingEntry(entry);
    setForm(entry);
    setIsModalOpen(true);
  };

  const handleDelete = async (entryId) => {
    if (!confirm('Yakin ingin menghapus data ini?')) return;
    
    try {
      const res = await fetch(\`/api/custom-pages/${pageId}?id=\${entryId}\`, {
        method: 'DELETE'
      });
      
      if (res.ok) {
        const updated = entries.filter(e => e.id !== entryId);
        setEntries(updated);
        localStorage.setItem('entries_${pageId}', JSON.stringify(updated));
        alert('Data berhasil dihapus!');
      } else {
        alert('Gagal menghapus data');
      }
    } catch (error) {
      console.error('Delete error:', error);
      alert('Terjadi kesalahan');
    }
  };

  const handleSaveConfig = async () => {
    if (!confirm('Yakin ingin mengubah konfigurasi kolom? Halaman akan direload.')) return;
    
    setLoading(true);
    try {
      const res = await fetch('/api/update-page-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageId: '${pageId}',
          entryFields: configFields,
          pageName: '${pageName}',
          routeName: '${routeName}'
        })
      });
      
      if (res.ok) {
        alert('✅ Konfigurasi berhasil diupdate! Halaman akan direload.');
        window.location.reload();
      } else {
        alert('❌ Gagal mengupdate konfigurasi');
      }
    } catch (error) {
      console.error('Config update error:', error);
      alert('Terjadi kesalahan: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Drag & Drop functions
  const handleDragStart = (index) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    
    const newFields = [...configFields];
    const draggedItem = newFields[draggedIndex];
    newFields.splice(draggedIndex, 1);
    newFields.splice(index, 0, draggedItem);
    setConfigFields(newFields);
    setDraggedIndex(index);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  const moveField = (index, direction) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= configFields.length) return;
    
    const newFields = [...configFields];
    [newFields[index], newFields[newIndex]] = [newFields[newIndex], newFields[index]];
    setConfigFields(newFields);
    setExpandedField(newIndex);
  };

  const duplicateField = (index) => {
    const field = configFields[index];
    const newField = { ...field, key: field.key + '_copy_' + Date.now(), label: field.label + ' (Copy)' };
    const newFields = [...configFields];
    newFields.splice(index + 1, 0, newField);
    setConfigFields(newFields);
    setExpandedField(index + 1);
  };

  const addQuickField = (preset) => {
    const presets = {
      text: { key: 'text_' + Date.now(), label: 'Text Field', type: 'text', hint: '', required: false },
      textarea: { key: 'desc_' + Date.now(), label: 'Deskripsi', type: 'textarea', hint: '', required: false },
      date: { key: 'tanggal_' + Date.now(), label: 'Tanggal', type: 'date', hint: '', required: false },
      number: { key: 'jumlah_' + Date.now(), label: 'Jumlah', type: 'number', hint: '', required: false },
      status: { key: 'status_' + Date.now(), label: 'Status', type: 'select', options: ['Pending', 'In Progress', 'Done'], required: true },
      file: { key: 'file_' + Date.now(), label: 'File/Dokumen', type: 'file', hint: 'Upload file terkait', required: false }
    };
    setConfigFields([...configFields, presets[preset] || presets.text]);
    setExpandedField(configFields.length);
  };

  const addConfigField = () => {
    setConfigFields([...configFields, {
      key: 'field_' + Date.now(),
      label: 'Field Baru',
      type: 'text',
      hint: '',
      required: false
    }]);
  };

  const removeConfigField = (index) => {
    setConfigFields(configFields.filter((_, i) => i !== index));
    setExpandedField(null);
  };

  const updateConfigField = (index, field, value) => {
    const updated = [...configFields];
    updated[index] = { ...updated[index], [field]: value };
    setConfigFields(updated);
  };

  // Export to Excel
  const exportToExcel = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/export-custom-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entries: filteredEntries,
          fields: FIELDS,
          pageName: '${pageName}'
        })
      });
      
      if (!response.ok) throw new Error('Export failed');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = '${pageName}-export.xlsx';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Export error:', error);
      alert('Gagal export ke Excel');
    } finally {
      setLoading(false);
    }
  };

  const filteredEntries = useMemo(() => {
    if (!searchText) return entries;
    
    return entries.filter(entry => {
      return FIELDS.some(field => {
        const value = entry[field.key];
        return value && value.toString().toLowerCase().includes(searchText.toLowerCase());
      });
    });
  }, [entries, searchText]);

  return (
    <div className="app-root">
      <header className="main-header">
        <h1>${icon} ${pageName}</h1>
        <div className="subtitle">Kelola data ${pageName.toLowerCase()} dengan mudah dan efisien</div>
      </header>

      <div className="actions-section">
        <button className="btn-config" onClick={() => setIsConfigModalOpen(true)}>
          <span>⚙️</span>
          <span>Konfigurasi Kolom</span>
        </button>
        <button className="btn-export" onClick={exportToExcel} disabled={loading}>
          <span>📥</span>
          <span>{loading ? 'Exporting...' : 'Export Excel'}</span>
        </button>
        <button className="btn-primary" onClick={() => setIsModalOpen(true)}>
          <span>✨</span>
          <span>Tambah Data Baru</span>
        </button>
      </div>

      <div className="filters-section">
        <div className="filter-group">
          <label>🔍 Cari Data</label>
          <input
            ref={searchInputRef}
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Cari berdasarkan data..."
            className="filter-input"
          />
        </div>
      </div>

      <section className="card">
        <h3>📊 Data ${pageName} ({filteredEntries.length})</h3>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>No</th>
                {FIELDS.map(field => (
                  <th key={field.key} title={field.hint || ''}>
                    {field.label}
                  </th>
                ))}
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={FIELDS.length + 2} style={{ textAlign: 'center', padding: '40px' }}>
                    Belum ada data. Klik tombol "Tambah Data Baru" untuk menambahkan.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry, idx) => (
                  <tr key={entry.id}>
                    <td>{idx + 1}</td>
                    {FIELDS.map(field => {
                      const raw = entry[field.key] || '';
                      if (field.type === 'file' && raw) {
                        return (
                          <td key={field.key}>
                            <a href={\`/uploads/\${raw}\`} target="_blank" rel="noopener noreferrer" style={{ color: '#059669' }}>
                              📎 {raw.length > 30 ? raw.substring(0, 30) + '...' : raw}
                            </a>
                          </td>
                        );
                      }
                      const text = raw.toString();
                      const short = text.length > 80 ? \`\${text.substring(0, 80)}...\` : (text || '-');
                      return <td key={field.key}>{short}</td>;
                    })}
                    <td className="action-cell">
                      <button onClick={() => handleEdit(entry)} className="edit-btn">✏️ Edit</button>
                      <button onClick={() => handleDelete(entry.id)} className="delete-btn">🗑️</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ADD/EDIT MODAL */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingEntry ? '✏️ Edit Data' : '➕ Tambah Data Baru'}</h3>
              <button className="close-btn" onClick={() => setIsModalOpen(false)}>✕</button>
            </div>
            
            <form onSubmit={handleSubmit} className="modal-body">
              {FIELDS.map(field => (
                <div key={field.key} className="form-field">
                  <label>{field.label} {field.required && <span className="required">*</span>}</label>
                  {field.hint && <div className="form-hint">{field.hint}</div>}
                  
                  {field.type === 'textarea' ? (
                    <textarea
                      value={form[field.key] || ''}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      required={field.required}
                      className="form-textarea"
                      rows={4}
                      placeholder={\`Masukkan \${field.label}...\`}
                    />
                  ) : field.type === 'select' ? (
                    <select
                      value={form[field.key] || ''}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      required={field.required}
                      className="form-select"
                    >
                      <option value="">-- Pilih --</option>
                      {field.options?.map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  ) : field.type === 'date' ? (
                    <input
                      type="date"
                      value={form[field.key] || ''}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      required={field.required}
                      className="form-input"
                    />
                  ) : field.type === 'number' ? (
                    <input
                      type="number"
                      value={form[field.key] || ''}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      required={field.required}
                      className="form-input"
                      placeholder={\`Masukkan \${field.label}...\`}
                    />
                  ) : field.type === 'file' ? (
                    <div className="file-field-wrapper">
                      <input
                        type="file"
                        onChange={(e) => {
                          const f = e.target.files[0];
                          if (f) {
                            const formData = new FormData();
                            formData.append('file', f);
                            formData.append('prefix', 'field-${pageId}');
                            fetch('/api/upload', { method: 'POST', body: formData })
                              .then(res => res.json())
                              .then(data => {
                                if (data.fileName) {
                                  onChangeField(field.key, data.fileName);
                                }
                              })
                              .catch(err => console.error('Upload error:', err));
                          }
                        }}
                        className="form-input file-input"
                      />
                      {form[field.key] && (
                        <div className="file-preview">
                          <a href={\`/uploads/\${form[field.key]}\`} target="_blank" rel="noopener noreferrer">
                            📎 {form[field.key]}
                          </a>
                          <button type="button" className="btn-remove-file" onClick={() => onChangeField(field.key, '')}>✕</button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={form[field.key] || ''}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      required={field.required}
                      className="form-input"
                      placeholder={\`Masukkan \${field.label}...\`}
                    />
                  )}
                </div>
              ))}
              
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setIsModalOpen(false)}>
                  Batal
                </button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? '⏳ Menyimpan...' : (editingEntry ? '💾 Update' : '➕ Simpan')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FILE VIEWER MODAL */}
      {viewingFile && (
        <div className="modal-overlay file-viewer-overlay" onClick={() => setViewingFile(null)}>
          <div className="modal-content file-viewer-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3> {viewingFile.name}</h3>
              <button className="close-btn" onClick={() => setViewingFile(null)}></button>
            </div>
            <div className="file-viewer-body">
              <iframe 
                src={viewingFile.url} 
                style={{ width: '100%', height: '600px', border: 'none', borderRadius: '8px' }}
                title={viewingFile.name}
              />
            </div>
            <div className="modal-footer">
              <a 
                href={viewingFile.url} 
                download={viewingFile.name}
                className="btn-primary"
                style={{ textDecoration: 'none' }}
              >
                 Download File
              </a>
              <button type="button" className="btn-secondary" onClick={() => setViewingFile(null)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FILE VIEWER MODAL */}
      {viewingFile && (
        <div className="modal-overlay file-viewer-overlay" onClick={() => setViewingFile(null)}>
          <div className="modal-content file-viewer-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3> {viewingFile.name}</h3>
              <button className="close-btn" onClick={() => setViewingFile(null)}>✕</button>
            </div>
            <div className="file-viewer-body">
              <iframe 
                src={viewingFile.url} 
                style={{ width: '100%', height: '600px', border: 'none', borderRadius: '8px' }}
                title={viewingFile.name}
              />
            </div>
            <div className="modal-footer">
              <a 
                href={viewingFile.url} 
                download={viewingFile.name}
                className="btn-primary"
                style={{ textDecoration: 'none' }}
              >
                 Download File
              </a>
              <button type="button" className="btn-secondary" onClick={() => setViewingFile(null)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIGURATION MODAL */}
      {isConfigModalOpen && (
        <div className="modal-overlay config-overlay" onClick={() => setIsConfigModalOpen(false)}>
          <div className="modal-content config-modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header config-header">
              <div className="config-header-content">
                <h3>⚙️ Konfigurasi Kolom Rekap</h3>
                <p className="config-subtitle">Atur kolom-kolom yang ditampilkan di tabel rekap data</p>
              </div>
              <button className="close-btn" onClick={() => setIsConfigModalOpen(false)}>✕</button>
            </div>
            
            <div className="config-modal-body">
              {/* Quick Add Buttons */}
              <div className="quick-add-section">
                <span className="quick-add-label">⚡ Tambah Cepat:</span>
                <div className="quick-add-buttons">
                  <button type="button" className="quick-btn" onClick={() => addQuickField('text')}>📝 Text</button>
                  <button type="button" className="quick-btn" onClick={() => addQuickField('textarea')}>📄 Textarea</button>
                  <button type="button" className="quick-btn" onClick={() => addQuickField('number')}>🔢 Number</button>
                  <button type="button" className="quick-btn" onClick={() => addQuickField('date')}>📅 Date</button>
                  <button type="button" className="quick-btn" onClick={() => addQuickField('status')}>📋 Status</button>
                  <button type="button" className="quick-btn" onClick={() => addQuickField('file')}>📎 File</button>
                </div>
              </div>

              {/* Preview Section */}
              <div className="config-preview">
                <div className="preview-header">
                  <span>👁️ Preview Kolom ({configFields.length})</span>
                </div>
                <div className="preview-columns">
                  <span className="preview-col preview-no">No</span>
                  {configFields.map((f, i) => (
                    <span key={i} className={\`preview-col \${expandedField === i ? 'preview-active' : ''}\`} onClick={() => setExpandedField(expandedField === i ? null : i)}>
                      {f.type === 'text' ? '📝' : f.type === 'textarea' ? '📄' : f.type === 'select' ? '📋' : f.type === 'date' ? '📅' : f.type === 'number' ? '🔢' : f.type === 'file' ? '📎' : '📝'} {f.label}
                    </span>
                  ))}
                  <span className="preview-col preview-action">Aksi</span>
                </div>
              </div>

              {/* Fields List */}
              <div className="config-fields-container">
                <div className="config-fields-header">
                  <span>📋 Daftar Kolom</span>
                  <span className="drag-hint">💡 Drag untuk mengatur urutan</span>
                </div>
                
                {configFields.length === 0 ? (
                  <div className="empty-config">
                    <span>📭</span>
                    <p>Belum ada kolom. Klik tombol di atas untuk menambah.</p>
                  </div>
                ) : (
                  configFields.map((field, index) => (
                    <div 
                      key={index} 
                      className={\`config-field-card \${expandedField === index ? 'expanded' : ''} \${draggedIndex === index ? 'dragging' : ''}\`}
                      draggable
                      onDragStart={() => handleDragStart(index)}
                      onDragOver={(e) => handleDragOver(e, index)}
                      onDragEnd={handleDragEnd}
                    >
                      <div className="field-card-main" onClick={() => setExpandedField(expandedField === index ? null : index)}>
                        <div className="field-drag-handle">⋮⋮</div>
                        <div className="field-number-badge">{index + 1}</div>
                        <div className="field-type-badge">
                          {field.type === 'text' ? '📝' : field.type === 'textarea' ? '📄' : field.type === 'select' ? '📋' : field.type === 'date' ? '📅' : field.type === 'number' ? '🔢' : field.type === 'file' ? '📎' : '📝'}
                        </div>
                        <div className="field-info-main">
                          <span className="field-label-text">{field.label || 'Untitled'}</span>
                          <span className="field-key-text">key: {field.key}</span>
                        </div>
                        <div className="field-badges">
                          <span className="type-badge">{field.type}</span>
                          {field.required && <span className="required-badge">Wajib</span>}
                        </div>
                        <div className="field-quick-actions">
                          <button type="button" className="move-btn" onClick={(e) => { e.stopPropagation(); moveField(index, -1); }} disabled={index === 0}>↑</button>
                          <button type="button" className="move-btn" onClick={(e) => { e.stopPropagation(); moveField(index, 1); }} disabled={index === configFields.length - 1}>↓</button>
                          <button type="button" className="duplicate-btn" onClick={(e) => { e.stopPropagation(); duplicateField(index); }}>📋</button>
                          <button type="button" className="delete-btn-mini" onClick={(e) => { e.stopPropagation(); removeConfigField(index); }}>🗑️</button>
                        </div>
                        <div className="expand-indicator">{expandedField === index ? '▼' : '▶'}</div>
                      </div>
                      
                      {expandedField === index && (
                        <div className="field-card-expanded">
                          <div className="expanded-grid">
                            <div className="exp-field">
                              <label>🔑 Key (ID unik)</label>
                              <input
                                type="text"
                                value={field.key}
                                onChange={(e) => updateConfigField(index, 'key', e.target.value.toLowerCase().replace(/\\s+/g, '_').replace(/[^a-z0-9_]/g, ''))}
                                className="exp-input"
                                placeholder="contoh: nama_field"
                              />
                            </div>

                            <div className="exp-field">
                              <label>🏷️ Label</label>
                              <input
                                type="text"
                                value={field.label}
                                onChange={(e) => updateConfigField(index, 'label', e.target.value)}
                                className="exp-input"
                                placeholder="contoh: Nama Lengkap"
                              />
                            </div>

                            <div className="exp-field">
                              <label>📊 Tipe Input</label>
                              <select
                                value={field.type}
                                onChange={(e) => updateConfigField(index, 'type', e.target.value)}
                                className="exp-select"
                              >
                                <option value="text">📝 Text (Single Line)</option>
                                <option value="textarea">📄 Textarea (Multi Line)</option>
                                <option value="number">🔢 Number</option>
                                <option value="date">📅 Date</option>
                                <option value="select">📋 Select/Dropdown</option>
                                <option value="file">📎 File Upload</option>
                              </select>
                            </div>

                            <div className="exp-field">
                              <label>💬 Hint/Petunjuk</label>
                              <input
                                type="text"
                                value={field.hint || ''}
                                onChange={(e) => updateConfigField(index, 'hint', e.target.value)}
                                className="exp-input"
                                placeholder="Petunjuk pengisian untuk user"
                              />
                            </div>

                            {field.type === 'select' && (
                              <div className="exp-field full-width">
                                <label>📋 Opsi Dropdown (pisahkan dengan koma)</label>
                                <input
                                  type="text"
                                  value={(field.options || []).join(', ')}
                                  onChange={(e) => updateConfigField(index, 'options', e.target.value.split(',').map(s => s.trim()).filter(s => s))}
                                  className="exp-input"
                                  placeholder="Contoh: Pending, In Progress, Done"
                                />
                              </div>
                            )}

                            <div className="exp-field checkbox-field">
                              <label className="checkbox-wrap">
                                <input
                                  type="checkbox"
                                  checked={field.required || false}
                                  onChange={(e) => updateConfigField(index, 'required', e.target.checked)}
                                />
                                <span>✅ Wajib diisi</span>
                              </label>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <button type="button" className="btn-add-field-modern" onClick={addConfigField}>
                <span className="add-icon">➕</span>
                <span>Tambah Kolom Baru</span>
              </button>
            </div>

            <div className="modal-footer config-footer">
              <div className="footer-info">
                <span>📊 Total: {configFields.length} kolom</span>
              </div>
              <div className="footer-actions">
                <button type="button" className="btn-secondary" onClick={() => { setConfigFields([...FIELDS]); setExpandedField(null); }}>
                  🔄 Reset
                </button>
                <button type="button" className="btn-secondary" onClick={() => setIsConfigModalOpen(false)}>
                  ✕ Batal
                </button>
                <button type="button" className="btn-primary btn-save-config" onClick={handleSaveConfig} disabled={loading}>
                  {loading ? '⏳ Menyimpan...' : '💾 Simpan & Terapkan'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx>{\`
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', sans-serif;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          min-height: 100vh;
          padding: 0;
          margin: 0;
        }

        .app-root {
          min-height: 100vh;
          padding: 20px;
        }

        .main-header {
          text-align: center;
          margin-bottom: 40px;
          padding: 40px;
          background: rgba(255, 255, 255, 0.15);
          border-radius: 20px;
          backdrop-filter: blur(15px);
          border: 1px solid rgba(255, 255, 255, 0.25);
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
        }

        .main-header h1 {
          font-size: 42px;
          font-weight: 900;
          background: linear-gradient(135deg, #ffffff 0%, #f0f0f0 100%);
          background-clip: text;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          margin-bottom: 12px;
          text-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
          letter-spacing: -1px;
        }

        .subtitle {
          font-size: 17px;
          color: rgba(255, 255, 255, 0.95);
          font-weight: 500;
          letter-spacing: 0.3px;
        }

        .actions-section {
          margin-bottom: 32px;
          text-align: center;
          display: flex;
          gap: 16px;
          justify-content: center;
          flex-wrap: wrap;
        }

        .btn-primary, .btn-config {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border: none;
          padding: 16px 36px;
          border-radius: 14px;
          font-size: 17px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
          box-shadow: 0 8px 28px rgba(102, 126, 234, 0.5);
          display: inline-flex;
          align-items: center;
          gap: 12px;
          letter-spacing: 0.3px;
          text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }

        .btn-config {
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
          box-shadow: 0 8px 28px rgba(16, 185, 129, 0.5);
        }

        .btn-export {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          padding: 14px 28px;
          font-size: 15px;
          font-weight: 700;
          color: white;
          border: none;
          border-radius: 14px;
          cursor: pointer;
          transition: all 0.3s ease;
          background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
          box-shadow: 0 8px 28px rgba(245, 158, 11, 0.5);
        }

        .btn-export:hover {
          transform: translateY(-3px) scale(1.03);
          box-shadow: 0 12px 36px rgba(245, 158, 11, 0.7);
        }

        .btn-export:disabled {
          opacity: 0.6;
          cursor: not-allowed;
          transform: none;
        }

        .btn-primary:hover, .btn-config:hover {
          transform: translateY(-3px) scale(1.03);
          box-shadow: 0 12px 36px rgba(102, 126, 234, 0.7);
        }

        .btn-config:hover {
          box-shadow: 0 12px 36px rgba(16, 185, 129, 0.7);
        }

        .filters-section {
          margin-bottom: 32px;
          padding: 28px;
          background: rgba(255, 255, 255, 0.15);
          border-radius: 18px;
          backdrop-filter: blur(15px);
          border: 1px solid rgba(255, 255, 255, 0.25);
        }

        .filter-group label {
          font-size: 14px;
          font-weight: 700;
          color: white;
          display: block;
          margin-bottom: 10px;
          text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }

        .filter-input {
          padding: 12px 16px;
          border-radius: 10px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          background: rgba(255, 255, 255, 0.95);
          color: #1a1a1a;
          font-size: 14px;
          font-weight: 600;
          width: 100%;
          backdrop-filter: blur(5px);
          transition: all 0.3s ease;
        }

        .filter-input:focus {
          outline: none;
          border-color: #3b82f6;
          background: white;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.2);
        }

        .card {
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 16px;
          padding: 24px;
          margin-bottom: 24px;
          box-shadow: none;
          transition: none;
        }

        .card h3 {
          margin: 0 0 24px 0;
          font-size: 22px;
          font-weight: 800;
          color: #111827;
          text-shadow: none;
        }

        .table-wrap {
          overflow-x: auto;
          border-radius: 12px;
        }

        .table {
          width: 100%;
          border-collapse: collapse;
          background: white;
        }

        .table thead {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
        }

        .table th {
          padding: 16px;
          text-align: left;
          font-weight: 700;
          font-size: 13px;
          text-transform: uppercase;
        }

        .table td {
          padding: 14px 16px;
          border-bottom: 1px solid #e5e7eb;
          font-size: 14px;
          color: #374151;
        }

        .table tbody tr:hover {
          background: #f9fafb;
        }

        .action-cell {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }

        .edit-btn, .delete-btn {
          padding: 8px 16px;
          border-radius: 8px;
          border: none;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
        }

        .edit-btn {
          background: #3b82f6;
          color: white;
        }

        .edit-btn:hover {
          background: #2563eb;
          transform: translateY(-2px);
        }

        .delete-btn {
          background: #ef4444;
          color: white;
        }

        .delete-btn:hover {
          background: #dc2626;
          transform: translateY(-2px);
        }

        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.75);
          backdrop-filter: blur(10px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 20px;
        }

        .modal-content {
          background: white;
          border-radius: 24px;
          width: 100%;
          max-width: 1200px;
          max-height: 90vh;
          overflow-y: auto;
          box-shadow: 0 25px 70px rgba(0, 0, 0, 0.4);
        }

        .file-viewer-modal {
          max-width: 900px;
        }

        .file-viewer-body {
          padding: 20px;
          background: #f9fafb;
        }

        .file-viewer-overlay {
          z-index: 1100;
        }

        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 32px;
          border-bottom: 1px solid #e5e7eb;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border-radius: 24px 24px 0 0;
        }

        .modal-header h3 {
          margin: 0;
          font-size: 24px;
          font-weight: 900;
        }

        .close-btn {
          background: rgba(255, 255, 255, 0.2);
          border: none;
          color: white;
          font-size: 24px;
          cursor: pointer;
          padding: 10px;
          border-radius: 50%;
          width: 44px;
          height: 44px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.3s ease;
        }

        .close-btn:hover {
          background: rgba(255, 255, 255, 0.3);
          transform: rotate(90deg);
        }

        .modal-body {
          padding: 32px;
          display: grid;
          gap: 24px;
        }

        .form-field {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .form-field label {
          font-size: 14px;
          font-weight: 700;
          color: #374151;
        }

        .form-hint {
          font-size: 12px;
          color: #6b7280;
          font-style: italic;
          white-space: pre-wrap;
          background: #f3f4f6;
          padding: 8px 12px;
          border-radius: 6px;
          border-left: 3px solid #3b82f6;
        }

        .form-input, .form-textarea, .form-select {
          padding: 12px 16px;
          border-radius: 10px;
          border: 2px solid #e5e7eb;
          font-size: 14px;
          font-weight: 500;
          transition: all 0.3s ease;
          font-family: inherit;
        }

        .form-input:focus, .form-textarea:focus, .form-select:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .form-textarea {
          min-height: 100px;
          resize: vertical;
        }

        .file-field-wrapper {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .file-preview {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px 12px;
          background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
          border-radius: 8px;
          border: 1px solid #a7f3d0;
        }

        .file-preview a {
          color: #059669;
          text-decoration: none;
          font-weight: 500;
          flex: 1;
          word-break: break-all;
        }

        .file-preview a:hover {
          text-decoration: underline;
        }

        .btn-remove-file {
          background: #fecaca;
          border: none;
          color: #dc2626;
          padding: 4px 8px;
          border-radius: 4px;
          cursor: pointer;
          font-weight: bold;
        }

        .btn-remove-file:hover {
          background: #fca5a5;
        }

        .required {
          color: #ef4444;
          margin-left: 4px;
        }

        .modal-footer {
          display: flex;
          gap: 12px;
          justify-content: flex-end;
          padding: 24px 32px;
          border-top: 1px solid #e5e7eb;
          background: #f9fafb;
          border-radius: 0 0 24px 24px;
        }

        .btn-secondary {
          background: #6b7280;
          color: white;
          border: none;
          padding: 12px 24px;
          border-radius: 10px;
          font-size: 15px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
        }

        .btn-secondary:hover {
          background: #4b5563;
        }

        /* Config Modal Modern Styles */
        .config-overlay {
          backdrop-filter: blur(8px);
        }

        .config-modal-wide {
          width: 95%;
          max-width: 900px;
          max-height: 90vh;
        }

        .config-header {
          background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%);
          padding: 24px 32px !important;
        }

        .config-header-content h3 {
          margin: 0;
          font-size: 22px;
        }

        .config-subtitle {
          margin: 8px 0 0 0;
          font-size: 14px;
          opacity: 0.9;
        }

        .config-modal-body {
          padding: 24px 32px;
          max-height: calc(90vh - 180px);
          overflow-y: auto;
          background: #f3f4f6;
        }

        .quick-add-section {
          background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
          border: 2px solid #86efac;
          border-radius: 16px;
          padding: 20px;
          margin-bottom: 20px;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 12px;
        }

        .quick-add-label {
          font-weight: 700;
          color: #166534;
          font-size: 15px;
        }

        .quick-add-buttons {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }

        .quick-btn {
          background: white;
          border: 2px solid #86efac;
          color: #166534;
          padding: 10px 16px;
          border-radius: 10px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .quick-btn:hover {
          background: #166534;
          color: white;
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(22, 101, 52, 0.3);
        }

        .config-preview {
          background: white;
          border-radius: 16px;
          padding: 20px;
          margin-bottom: 20px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
        }

        .preview-header {
          font-weight: 700;
          color: #374151;
          margin-bottom: 12px;
          font-size: 15px;
        }

        .preview-columns {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .preview-col {
          background: #f3f4f6;
          border: 2px solid #e5e7eb;
          padding: 8px 14px;
          border-radius: 8px;
          font-size: 13px;
          font-weight: 600;
          color: #4b5563;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .preview-col:hover {
          border-color: #3b82f6;
          background: #eff6ff;
        }

        .preview-col.preview-active {
          background: #3b82f6;
          color: white;
          border-color: #3b82f6;
        }

        .preview-col.preview-no, .preview-col.preview-action {
          background: #1e40af;
          color: white;
          border-color: #1e40af;
          cursor: default;
        }

        .config-fields-container {
          background: white;
          border-radius: 16px;
          padding: 20px;
          margin-bottom: 20px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
        }

        .config-fields-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
          padding-bottom: 12px;
          border-bottom: 2px solid #e5e7eb;
        }

        .config-fields-header span:first-child {
          font-weight: 700;
          color: #374151;
          font-size: 15px;
        }

        .drag-hint {
          font-size: 12px;
          color: #9ca3af;
          background: #f9fafb;
          padding: 6px 12px;
          border-radius: 20px;
        }

        .empty-config {
          text-align: center;
          padding: 40px;
          color: #9ca3af;
        }

        .empty-config span {
          font-size: 48px;
          display: block;
          margin-bottom: 12px;
        }

        .config-field-card {
          background: #f9fafb;
          border: 2px solid #e5e7eb;
          border-radius: 12px;
          margin-bottom: 12px;
          transition: all 0.3s ease;
          overflow: hidden;
        }

        .config-field-card.dragging {
          opacity: 0.5;
          transform: scale(0.98);
          border-color: #3b82f6;
        }

        .config-field-card.expanded {
          border-color: #3b82f6;
          box-shadow: 0 4px 16px rgba(59, 130, 246, 0.15);
        }

        .field-card-main {
          display: flex;
          align-items: center;
          padding: 16px;
          cursor: pointer;
          gap: 12px;
        }

        .field-card-main:hover {
          background: #f3f4f6;
        }

        .field-drag-handle {
          color: #9ca3af;
          font-size: 16px;
          cursor: grab;
          user-select: none;
          padding: 4px;
        }

        .field-drag-handle:active {
          cursor: grabbing;
        }

        .field-number-badge {
          background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%);
          color: white;
          width: 28px;
          height: 28px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          font-size: 13px;
        }

        .field-type-badge {
          font-size: 20px;
        }

        .field-info-main {
          flex: 1;
          min-width: 0;
        }

        .field-label-text {
          display: block;
          font-weight: 600;
          color: #1f2937;
          font-size: 15px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .field-key-text {
          display: block;
          font-size: 12px;
          color: #9ca3af;
          margin-top: 2px;
        }

        .field-badges {
          display: flex;
          gap: 8px;
        }

        .type-badge {
          background: #e0e7ff;
          color: #3730a3;
          padding: 4px 10px;
          border-radius: 6px;
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
        }

        .required-badge {
          background: #fef3c7;
          color: #92400e;
          padding: 4px 10px;
          border-radius: 6px;
          font-size: 11px;
          font-weight: 600;
        }

        .field-quick-actions {
          display: flex;
          gap: 6px;
        }

        .move-btn, .duplicate-btn, .delete-btn-mini {
          width: 32px;
          height: 32px;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 14px;
          transition: all 0.2s ease;
        }

        .move-btn {
          background: #e5e7eb;
          color: #4b5563;
        }

        .move-btn:hover:not(:disabled) {
          background: #3b82f6;
          color: white;
        }

        .move-btn:disabled {
          opacity: 0.3;
          cursor: not-allowed;
        }

        .duplicate-btn {
          background: #dbeafe;
          color: #1d4ed8;
        }

        .duplicate-btn:hover {
          background: #1d4ed8;
          color: white;
        }

        .delete-btn-mini {
          background: #fee2e2;
          color: #991b1b;
        }

        .delete-btn-mini:hover {
          background: #991b1b;
          color: white;
        }

        .expand-indicator {
          color: #9ca3af;
          font-size: 12px;
        }

        .field-card-expanded {
          padding: 0 20px 20px 20px;
          background: white;
          border-top: 2px solid #e5e7eb;
        }

        .expanded-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 16px;
          padding-top: 20px;
        }

        .exp-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .exp-field.full-width {
          grid-column: 1 / -1;
        }

        .exp-field label {
          font-size: 13px;
          font-weight: 600;
          color: #4b5563;
        }

        .exp-input, .exp-select {
          padding: 12px 14px;
          border: 2px solid #e5e7eb;
          border-radius: 10px;
          font-size: 14px;
          transition: all 0.2s ease;
          background: #f9fafb;
        }

        .exp-input:focus, .exp-select:focus {
          border-color: #3b82f6;
          outline: none;
          background: white;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
        }

        .exp-field.checkbox-field {
          grid-column: 1 / -1;
        }

        .checkbox-wrap {
          display: flex;
          align-items: center;
          gap: 10px;
          cursor: pointer;
          padding: 12px 16px;
          background: #f9fafb;
          border-radius: 10px;
          border: 2px solid #e5e7eb;
          transition: all 0.2s ease;
        }

        .checkbox-wrap:hover {
          border-color: #3b82f6;
        }

        .checkbox-wrap input[type="checkbox"] {
          width: 18px;
          height: 18px;
          accent-color: #3b82f6;
        }

        .btn-add-field-modern {
          width: 100%;
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
          color: white;
          border: none;
          padding: 16px 24px;
          border-radius: 12px;
          font-size: 15px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.3s ease;
          box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
        }

        .btn-add-field-modern:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 16px rgba(16, 185, 129, 0.4);
        }

        .add-icon {
          font-size: 18px;
        }

        .config-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 20px 32px !important;
          background: #f9fafb;
          border-top: 2px solid #e5e7eb;
        }

        .footer-info {
          font-size: 14px;
          color: #6b7280;
          font-weight: 600;
        }

        .footer-actions {
          display: flex;
          gap: 12px;
        }

        .btn-save-config {
          background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%) !important;
          box-shadow: 0 4px 12px rgba(59, 130, 246, 0.4);
        }

        .btn-save-config:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 16px rgba(59, 130, 246, 0.5);
        }
      \`}</style>
    </div>
  );
}
`;
}

function generateAPITemplate(pageId, entryFields) {
  return `import fs from 'fs';
import path from 'path';

export const config = {
  api: { bodyParser: { sizeLimit: '20mb' } }
};

const dataDir = path.join(process.cwd(), 'data', 'entries');
const dataFile = path.join(dataDir, '${pageId}.json');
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
      const safeName = \`${pageId}-\${Date.now()}-\${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}\`;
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
`;
}

function generateDashboardPageTemplate(pageName, icon, routeName, pageId, entryFields, dashboardFields) {
  // Calculate relative path depth based on routeName (e.g., "folder/page" = 2 levels deep)
  const folderDepth = routeName.split('/').length;
  const configRelativePath = '../'.repeat(folderDepth) + 'config/app.config';
  
  const dashFieldsArray = entryFields.map(field => {
    const obj = {
      key: field.key || field.id,
      label: field.label || field.name,
      type: field.type
    };
    if (field.hint) obj.hint = field.hint;
    if (field.required) obj.required = field.required;
    if (field.options) obj.options = field.options;
    return `  ${JSON.stringify(obj)}`;
  }).join(',\n');

  const dashDefaultFormInit = entryFields.map(field => {
    const key = field.key || field.id;
    if (field.type === 'select' && field.options?.length > 0) {
      return `  ${key}: '${field.options[0]}'`;
    }
    return `  ${key}: ''`;
  }).join(',\n');

  return `import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { getCurrentYear } from '${configRelativePath}';

// Field configuration - bisa diupdate via UI configuration
const FIELDS = [
${dashFieldsArray}
];

const DEFAULT_FORM = {
${dashDefaultFormInit}
};

export default function ${pageName.replace(/[^a-zA-Z0-9]/g, '')}Page() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [configFields, setConfigFields] = useState([...FIELDS]);
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [expandedField, setExpandedField] = useState(null);
  const searchInputRef = useRef(null);

  const [form, setForm] = useState(DEFAULT_FORM);

  // Load entries from dedicated API
  useEffect(() => {
    if (hasLoaded) return;
    
    const fetchEntries = async () => {
      try {
        const res = await fetch('/api/custom-pages/${pageId}?action=list');
        if (res.ok) {
          const data = await res.json();
          setEntries(data);
          localStorage.setItem('entries_${pageId}', JSON.stringify(data));
        } else {
          const saved = localStorage.getItem('entries_${pageId}');
          if (saved) {
            setEntries(JSON.parse(saved));
          }
        }
      } catch (error) {
        console.error('Error fetching entries:', error);
        const saved = localStorage.getItem('entries_${pageId}');
        if (saved) {
          try {
            setEntries(JSON.parse(saved));
          } catch (e) {
            console.error('Error loading entries:', e);
          }
        }
      } finally {
        setHasLoaded(true);
      }
    };
    fetchEntries();
  }, [hasLoaded]);

  // Auto-focus search
  useEffect(() => {
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, []);

  const onChangeField = useCallback((key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const method = editingEntry ? 'PUT' : 'POST';
      const entryData = {
        ...form,
        id: editingEntry?.id || Date.now().toString(),
        createdAt: editingEntry?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      const res = await fetch('/api/custom-pages/${pageId}', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entryData)
      });
      
      if (res.ok) {
        const result = await res.json();
        const updatedEntries = editingEntry
          ? entries.map(e => e.id === editingEntry.id ? result : e)
          : [...entries, result];
        
        setEntries(updatedEntries);
        localStorage.setItem('entries_${pageId}', JSON.stringify(updatedEntries));
        
        setIsModalOpen(false);
        setForm(DEFAULT_FORM);
        setEditingEntry(null);
        
        alert(editingEntry ? 'Data berhasil diupdate!' : 'Data berhasil ditambahkan!');
      } else {
        alert('Gagal menyimpan data');
      }
    } catch (error) {
      console.error('Submit error:', error);
      alert('Terjadi kesalahan saat menyimpan');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (entry) => {
    setEditingEntry(entry);
    setForm(entry);
    setIsModalOpen(true);
  };

  const handleDelete = async (entryId) => {
    if (!confirm('Yakin ingin menghapus data ini?')) return;
    
    try {
      const res = await fetch(\`/api/custom-pages/${pageId}?id=\${entryId}\`, {
        method: 'DELETE'
      });
      
      if (res.ok) {
        const updated = entries.filter(e => e.id !== entryId);
        setEntries(updated);
        localStorage.setItem('entries_${pageId}', JSON.stringify(updated));
        alert('Data berhasil dihapus!');
      } else {
        alert('Gagal menghapus data');
      }
    } catch (error) {
      console.error('Delete error:', error);
      alert('Terjadi kesalahan');
    }
  };

  const handleSaveConfig = async () => {
    if (!confirm('Yakin ingin mengubah konfigurasi kolom? Halaman akan direload.')) return;
    
    setLoading(true);
    try {
      const res = await fetch('/api/update-page-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageId: '${pageId}',
          entryFields: configFields,
          pageName: '${pageName}',
          routeName: '${routeName}'
        })
      });
      
      if (res.ok) {
        alert('✅ Konfigurasi berhasil diupdate! Halaman akan direload.');
        window.location.reload();
      } else {
        alert('❌ Gagal mengupdate konfigurasi');
      }
    } catch (error) {
      console.error('Config update error:', error);
      alert('Terjadi kesalahan: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Drag & Drop functions
  const handleDragStart = (index) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    
    const newFields = [...configFields];
    const draggedItem = newFields[draggedIndex];
    newFields.splice(draggedIndex, 1);
    newFields.splice(index, 0, draggedItem);
    setConfigFields(newFields);
    setDraggedIndex(index);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  const moveField = (index, direction) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= configFields.length) return;
    
    const newFields = [...configFields];
    [newFields[index], newFields[newIndex]] = [newFields[newIndex], newFields[index]];
    setConfigFields(newFields);
    setExpandedField(newIndex);
  };

  const duplicateField = (index) => {
    const field = configFields[index];
    const newField = { ...field, key: field.key + '_copy_' + Date.now(), label: field.label + ' (Copy)' };
    const newFields = [...configFields];
    newFields.splice(index + 1, 0, newField);
    setConfigFields(newFields);
    setExpandedField(index + 1);
  };

  const addQuickField = (preset) => {
    const presets = {
      text: { key: 'text_' + Date.now(), label: 'Text Field', type: 'text', hint: '', required: false },
      textarea: { key: 'desc_' + Date.now(), label: 'Deskripsi', type: 'textarea', hint: '', required: false },
      date: { key: 'tanggal_' + Date.now(), label: 'Tanggal', type: 'date', hint: '', required: false },
      number: { key: 'jumlah_' + Date.now(), label: 'Jumlah', type: 'number', hint: '', required: false },
      status: { key: 'status_' + Date.now(), label: 'Status', type: 'select', options: ['Pending', 'In Progress', 'Done'], required: true },
      file: { key: 'file_' + Date.now(), label: 'File/Dokumen', type: 'file', hint: 'Upload file terkait', required: false }
    };
    setConfigFields([...configFields, presets[preset] || presets.text]);
    setExpandedField(configFields.length);
  };

  const addConfigField = () => {
    setConfigFields([...configFields, {
      key: 'field_' + Date.now(),
      label: 'Field Baru',
      type: 'text',
      hint: '',
      required: false
    }]);
  };

  const removeConfigField = (index) => {
    setConfigFields(configFields.filter((_, i) => i !== index));
    setExpandedField(null);
  };

  const updateConfigField = (index, field, value) => {
    const updated = [...configFields];
    updated[index] = { ...updated[index], [field]: value };
    setConfigFields(updated);
  };

  // Export to Excel
  const exportToExcel = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/export-custom-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entries: filteredEntries,
          fields: FIELDS,
          pageName: '${pageName}'
        })
      });
      
      if (!response.ok) throw new Error('Export failed');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = '${pageName}-export.xlsx';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Export error:', error);
      alert('Gagal export ke Excel');
    } finally {
      setLoading(false);
    }
  };

  const filteredEntries = useMemo(() => {
    if (!searchText) return entries;
    
    return entries.filter(entry => {
      return FIELDS.some(field => {
        const value = entry[field.key];
        return value && value.toString().toLowerCase().includes(searchText.toLowerCase());
      });
    });
  }, [entries, searchText]);

  return (
    <div className="app-root">
      <header className="main-header">
        <h1>${icon} ${pageName}</h1>
        <div className="subtitle">Kelola data ${pageName.toLowerCase()} dengan mudah dan efisien</div>
      </header>

      <div className="actions-section">
        <button className="btn-config" onClick={() => setIsConfigModalOpen(true)}>
          <span>⚙️</span>
          <span>Konfigurasi Kolom</span>
        </button>
        <button className="btn-export" onClick={exportToExcel} disabled={loading}>
          <span>📥</span>
          <span>{loading ? 'Exporting...' : 'Export Excel'}</span>
        </button>
        <button className="btn-primary" onClick={() => setIsModalOpen(true)}>
          <span>✨</span>
          <span>Tambah Data Baru</span>
        </button>
      </div>

      <div className="filters-section">
        <div className="filter-group">
          <label>🔍 Cari Data</label>
          <input
            ref={searchInputRef}
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Cari berdasarkan data..."
            className="filter-input"
          />
        </div>
      </div>

      <section className="card">
        <h3>📊 Data ${pageName} ({filteredEntries.length})</h3>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>No</th>
                {FIELDS.map(field => (
                  <th key={field.key} title={field.hint || ''}>
                    {field.label}
                  </th>
                ))}
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={FIELDS.length + 2} style={{ textAlign: 'center', padding: '40px' }}>
                    Belum ada data. Klik tombol "Tambah Data Baru" untuk menambahkan.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry, idx) => (
                  <tr key={entry.id}>
                    <td>{idx + 1}</td>
                    {FIELDS.map(field => {
                      const raw = entry[field.key] || '';
                      if (field.type === 'file' && raw) {
                        return (
                          <td key={field.key}>
                            <a href={\`/uploads/\${raw}\`} target="_blank" rel="noopener noreferrer" style={{ color: '#059669' }}>
                              📎 {raw.length > 30 ? raw.substring(0, 30) + '...' : raw}
                            </a>
                          </td>
                        );
                      }
                      const text = raw.toString();
                      const short = text.length > 80 ? \`\${text.substring(0, 80)}...\` : (text || '-');
                      return <td key={field.key}>{short}</td>;
                    })}
                    <td className="action-cell">
                      <button onClick={() => handleEdit(entry)} className="edit-btn">✏️ Edit</button>
                      <button onClick={() => handleDelete(entry.id)} className="delete-btn">🗑️</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
        <div className="subtitle">Kelola dan pantau data dengan mudah</div>
      </header>

      {/* DASHBOARD SECTION */}
      <div className="monitoring-section">
        <h2 className="section-title">📊 Status Real-Time</h2>
        <div className="monitoring-grid">
          {DASHBOARD_FIELDS && DASHBOARD_FIELDS.length > 0
            ? DASHBOARD_FIELDS.map((field, idx) => {
                const colors = ['#667eea', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#14b8a6'];
                const bgColor = field.color && field.color.includes('#') ? field.color : colors[idx % colors.length];
                return (
                  <div
                    key={field.id}
                    className="monitoring-card"
                    style={{ borderLeftColor: bgColor, borderLeftWidth: 4, borderLeftStyle: 'solid' }}
                  >
                    <div className="card-header-mini">
                      <div className="card-icon">${field.icon || '📊'}</div>
                      <div className="card-label">${field.name || field.label}</div>
                    </div>
                    <div className="card-value">{dashboardStats[field.id] || 0}</div>
                  </div>
                );
              })
            : (
              <div className="monitoring-card" style={{ borderLeft: '4px solid #667eea' }}>
                <div className="card-header-mini">
                  <div className="card-icon">📊</div>
                  <div className="card-label">Total Data</div>
                </div>
                <div className="card-value">{entries.length}</div>
              </div>
            )}
        </div>
      </div>

      {/* CHARTS SECTION */}
      <div className="charts-row">
        <section className="card chart-card">
          <h3>📈 Grafik Status Bar Chart</h3>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={getChartData()} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" stroke="#374151" />
                <YAxis stroke="#374151" />
                <Tooltip contentStyle={{ background: 'rgba(255, 255, 255, 0.95)', border: '1px solid #e5e7eb', borderRadius: '8px' }} />
                <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                  {getChartData().map((entry, index) => (
                    <Cell key={\`cell-\${index}\`} fill={getChartColor(index)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card chart-card">
          <h3>🥧 Distribusi Pie Chart</h3>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={getChartData()}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => \`\${name}: \${(percent * 100).toFixed(0)}%\`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {getChartData().map((entry, index) => (
                    <Cell key={\`cell-\${index}\`} fill={getChartColor(index)} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* TOP ACTION BAR */}
      <div className="action-bar">
        <button className="btn-add" onClick={() => { resetForm(); setIsModalOpen(true); }}>
          ✨ Tambah Data Baru
        </button>
        <div className="search-section-inline">
          <span className="search-icon">🔍</span>
          <input
            type="text"
            placeholder="Cari data..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="search-input-inline"
          />
        </div>
      </div>

      {/* LATEST ENTRIES SECTION */}
      <section className="card">
        <h3>🕒 Entri Terbaru</h3>
        <div className="recent-list">
          {entries.slice(0, 5).map((entry, idx) => (
            <div key={entry.id || idx} className="recent-item">
              <div className="recent-header">
                <strong>{entry[FIELDS[0]?.key] || 'Entri ' + (idx + 1)}</strong>
                <span className="recent-time">{new Date(entry.createdAt || entry.updatedAt).toLocaleDateString('id-ID')}</span>
              </div>
              <div className="recent-details">
                {FIELDS.slice(0, 2).map(f => (
                  <div key={f.key} className="detail-item">
                    <span className="detail-label">{f.label}:</span>
                    <span className="detail-value">{entry[f.key] || '-'}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* DATA TABLE */}
      <div className="table-section">
        <h3>📋 Semua Data</h3>
        <table className="data-table">
          <thead>
            <tr>
              <th>No</th>
              {FIELDS.map(f => <th key={f.key}>{f.label}</th>)}
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filteredEntries.length === 0 ? (
              <tr>
                <td colSpan={FIELDS.length + 2} className="empty-state">
                  {searchText ? '🔍 Tidak ada data yang cocok' : '📭 Belum ada data'}
                </td>
              </tr>
            ) : (
              filteredEntries.map((entry, index) => (
                <tr key={entry.id}>
                  <td>{index + 1}</td>
                  {FIELDS.map(f => {
                    const value = entry[f.key];
                    let display = value || '-';
                    if (f.type === 'date' && value) {
                      try {
                        display = new Date(value).toLocaleDateString('id-ID');
                      } catch (e) {
                        display = value;
                      }
                    }
                    return <td key={f.key}>{display}</td>;
                  })}
                  <td className="action-cell">
                    <button className="btn-icon edit" onClick={() => handleEdit(entry)} title="Edit">✏️</button>
                    <button className="btn-icon delete" onClick={() => handleDelete(entry.id)} title="Hapus">🗑️</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingEntry ? '✏️ Edit Data' : '➕ Tambah Data Baru'}</h3>
              <button className="close-btn" onClick={() => setIsModalOpen(false)}>✕</button>
            </div>
            
            <form onSubmit={handleSubmit} className="modal-body">
              {FIELDS.map(field => (
                <div key={field.key} className="form-field">
                  <label>{field.label} {field.required && <span className="required">*</span>}</label>
                  {field.hint && <div className="form-hint">{field.hint}</div>}
                  
                  {field.type === 'textarea' ? (
                    <textarea
                      value={form[field.key] || ''}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      required={field.required}
                      className="form-input"
                      rows={4}
                      placeholder={\`Masukkan \${field.label}...\`}
                    />
                  ) : field.type === 'select' ? (
                    <select
                      value={form[field.key] || ''}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      required={field.required}
                      className="form-input"
                    >
                      <option value="">-- Pilih --</option>
                      {field.options?.map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  ) : field.type === 'date' ? (
                    <input
                      type="date"
                      value={form[field.key] || ''}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      required={field.required}
                      className="form-input"
                    />
                  ) : field.type === 'number' ? (
                    <input
                      type="number"
                      value={form[field.key] || ''}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      required={field.required}
                      className="form-input"
                      placeholder={\`Masukkan \${field.label}...\`}
                    />
                  ) : field.type === 'file' ? (
                    <div className="file-field-wrapper">
                      <input
                        type="file"
                        onChange={(e) => {
                          const f = e.target.files[0];
                          if (f) {
                            const formData = new FormData();
                            formData.append('file', f);
                            formData.append('prefix', 'field-${pageId}');
                            fetch('/api/upload', { method: 'POST', body: formData })
                              .then(res => res.json())
                              .then(data => {
                                if (data.fileName) {
                                  onChangeField(field.key, data.fileName);
                                }
                              })
                              .catch(err => console.error('Upload error:', err));
                          }
                        }}
                        className="form-input file-input"
                      />
                      {form[field.key] && (
                        <div className="file-preview">
                          <a href={\`/uploads/\${form[field.key]}\`} target="_blank" rel="noopener noreferrer">
                            📎 {form[field.key]}
                          </a>
                          <button type="button" className="btn-remove-file" onClick={() => onChangeField(field.key, '')}>✕</button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={form[field.key] || ''}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      required={field.required}
                      className="form-input"
                      placeholder={\`Masukkan \${field.label}...\`}
                    />
                  )}
                </div>
              ))}
              
              <div className="modal-footer">
                <button type="button" className="btn-cancel" onClick={() => setIsModalOpen(false)}>
                  Batal
                </button>
                <button type="submit" className="btn-submit" disabled={loading}>
                  {loading ? '⏳ Menyimpan...' : (editingEntry ? '💾 Update' : '➕ Simpan')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style jsx>{\`
        * {
          box-sizing: border-box;
        }

        .dashboard-root {
          min-height: 100vh;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          padding: 32px 20px;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }

        .main-header {
          text-align: center;
          margin-bottom: 32px;
          color: white;
        }

        .main-header h1 {
          font-size: 42px;
          font-weight: 900;
          margin: 0 0 8px 0;
          text-shadow: 0 4px 20px rgba(0,0,0,0.2);
        }

        .subtitle {
          font-size: 16px;
          opacity: 0.95;
          margin: 0;
          letter-spacing: 0.5px;
        }

        .monitoring-section {
          margin-bottom: 32px;
        }

        .section-title {
          font-size: 20px;
          font-weight: 700;
          color: white;
          margin: 0 0 20px 0;
          text-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }

        .monitoring-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 20px;
          margin-bottom: 24px;
        }

        .monitoring-card {
          background: rgba(255,255,255,0.95);
          border-radius: 12px;
          padding: 24px;
          box-shadow: 0 8px 24px rgba(0,0,0,0.1);
          transition: all 0.3s ease;
        }

        .monitoring-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 12px 32px rgba(0,0,0,0.15);
        }

        .card-header-mini {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 12px;
        }

        .card-icon {
          font-size: 24px;
          opacity: 0.8;
        }

        .card-label {
          font-size: 13px;
          color: #6b7280;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .card-value {
          font-size: 36px;
          font-weight: 900;
          color: #1f2937;
          margin: 0;
        }

        .charts-row {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
          gap: 20px;
          margin-bottom: 32px;
        }

        .card {
          background: rgba(255,255,255,0.95);
          border-radius: 12px;
          padding: 24px;
          box-shadow: 0 8px 24px rgba(0,0,0,0.1);
        }

        .card h3 {
          font-size: 18px;
          font-weight: 700;
          color: #1f2937;
          margin: 0 0 20px 0;
        }

        .chart-card {
          min-height: 400px;
        }

        .chart-container {
          width: 100%;
          height: 300px;
        }

        .action-bar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
          margin-bottom: 32px;
          flex-wrap: wrap;
        }

        .btn-add {
          background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
          color: white;
          border: none;
          padding: 14px 32px;
          border-radius: 12px;
          font-weight: 600;
          cursor: pointer;
          font-size: 15px;
          box-shadow: 0 4px 12px rgba(245, 87, 108, 0.3);
          transition: all 0.3s ease;
        }

        .btn-add:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(245, 87, 108, 0.4);
        }

        .search-section-inline {
          position: relative;
          flex: 1;
          max-width: 300px;
        }

        .search-icon {
          position: absolute;
          left: 16px;
          top: 50%;
          transform: translateY(-50%);
          font-size: 18px;
        }

        .search-input-inline {
          width: 100%;
          padding: 12px 48px;
          border: 2px solid rgba(255,255,255,0.3);
          border-radius: 12px;
          font-size: 14px;
          background: rgba(255,255,255,0.95);
          transition: all 0.3s;
        }

        .search-input-inline:focus {
          outline: none;
          border-color: white;
          box-shadow: 0 0 0 3px rgba(255,255,255,0.2);
        }

        .recent-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .recent-item {
          padding: 16px;
          background: #f9fafb;
          border-radius: 8px;
          border-left: 4px solid #667eea;
          transition: all 0.2s;
        }

        .recent-item:hover {
          background: #f3f4f6;
          transform: translateX(4px);
        }

        .recent-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 8px;
        }

        .recent-header strong {
          color: #1f2937;
          font-size: 14px;
        }

        .recent-time {
          font-size: 12px;
          color: #9ca3af;
        }

        .recent-details {
          display: flex;
          gap: 16px;
          font-size: 13px;
          flex-wrap: wrap;
        }

        .detail-label {
          color: #6b7280;
          font-weight: 600;
        }

        .detail-value {
          color: #374151;
        }

        .table-section {
          background: rgba(255,255,255,0.95);
          border-radius: 12px;
          padding: 24px;
          box-shadow: 0 8px 24px rgba(0,0,0,0.1);
          overflow-x: auto;
          margin-top: 32px;
        }

        .table-section h3 {
          font-size: 18px;
          font-weight: 700;
          color: #1f2937;
          margin: 0 0 20px 0;
        }

        .data-table {
          width: 100%;
          border-collapse: collapse;
        }

        .data-table thead {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
        }

        .data-table th {
          padding: 16px;
          text-align: left;
          font-weight: 600;
          white-space: nowrap;
        }

        .data-table td {
          padding: 14px 16px;
          border-bottom: 1px solid #e5e7eb;
        }

        .data-table tbody tr:hover {
          background: #f9fafb;
        }

        .action-cell {
          text-align: center;
          display: flex;
          gap: 8px;
          justify-content: center;
        }

        .btn-icon {
          background: none;
          border: none;
          cursor: pointer;
          font-size: 16px;
          padding: 4px 8px;
          border-radius: 4px;
          transition: all 0.2s;
        }

        .btn-icon.edit:hover {
          background: #dbeafe;
        }

        .btn-icon.delete:hover {
          background: #fee2e2;
        }

        .empty-state {
          text-align: center;
          padding: 40px 20px;
          color: #9ca3af;
          font-size: 16px;
        }

        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0,0,0,0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
        }

        .modal-box {
          background: white;
          border-radius: 16px;
          width: 90%;
          max-width: 500px;
          max-height: 90vh;
          overflow-y: auto;
          box-shadow: 0 20px 64px rgba(0,0,0,0.2);
        }

        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 20px 24px;
          border-bottom: 1px solid #e5e7eb;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border-radius: 16px 16px 0 0;
        }

        .modal-header h3 {
          margin: 0;
          font-size: 18px;
          font-weight: 700;
        }

        .close-btn {
          background: none;
          border: none;
          color: white;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          cursor: pointer;
          font-size: 18px;
          transition: background 0.2s;
        }

        .close-btn:hover {
          background: rgba(255,255,255,0.3);
        }

        .modal-body {
          padding: 24px;
        }

        .form-field {
          margin-bottom: 20px;
        }

        .form-field label {
          display: block;
          margin-bottom: 8px;
          font-weight: 600;
          color: #374151;
        }

        .required {
          color: #ef4444;
        }

        .form-hint {
          background: #f0fdf4;
          border-left: 3px solid #10b981;
          padding: 8px 12px;
          margin-bottom: 8px;
          font-size: 13px;
          color: #047857;
          border-radius: 4px;
        }

        .form-input {
          width: 100%;
          padding: 12px;
          border: 2px solid #e5e7eb;
          border-radius: 8px;
          font-size: 15px;
          transition: border-color 0.3s;
        }

        .form-input:focus {
          outline: none;
          border-color: #667eea;
        }

        .form-input[type="textarea"] {
          resize: vertical;
          min-height: 100px;
        }

        .file-field-wrapper {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .file-preview {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px 12px;
          background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
          border-radius: 8px;
          border: 1px solid #a7f3d0;
        }

        .file-preview a {
          color: #059669;
          text-decoration: none;
          font-weight: 500;
          flex: 1;
          word-break: break-all;
        }

        .file-preview a:hover {
          text-decoration: underline;
        }

        .btn-remove-file {
          background: #fecaca;
          border: none;
          color: #dc2626;
          padding: 4px 8px;
          border-radius: 4px;
          cursor: pointer;
          font-weight: bold;
        }

        .btn-remove-file:hover {
          background: #fca5a5;
        }

        .modal-footer {
          display: flex;
          gap: 12px;
          justify-content: flex-end;
          padding-top: 20px;
          border-top: 1px solid #e5e7eb;
          margin-top: 20px;
        }

        .btn-cancel {
          padding: 10px 20px;
          border: 2px solid #e5e7eb;
          background: white;
          color: #374151;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }

        .btn-cancel:hover {
          background: #f3f4f6;
          border-color: #d1d5db;
        }

        .btn-submit {
          padding: 10px 20px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border: none;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }

        .btn-submit:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
        }

        .btn-submit:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        @media (max-width: 768px) {
          .charts-row {
            grid-template-columns: 1fr;
          }

          .main-header h1 {
            font-size: 28px;
          }

          .action-bar {
            flex-direction: column;
            align-items: stretch;
          }

          .search-section-inline {
            max-width: 100%;
          }

          .card-value {
            font-size: 28px;
          }

          .monitoring-grid {
            grid-template-columns: 1fr;
          }
        }
      \`}</style>
    </div>
  );
}
`;
  // Generate field constants
  const fieldsArray = entryFields.map(field => {
    const obj = {
      key: field.key || field.id,
      label: field.label || field.name,
      type: field.type
    };
    if (field.hint) obj.hint = field.hint;
    if (field.required) obj.required = field.required;
    if (field.options) obj.options = field.options;
    return `  ${JSON.stringify(obj)}`;
  }).join(',\n');

  const defaultFormInit = entryFields.map(field => {
    const key = field.key || field.id;
    if (field.type === 'select' && field.options?.length > 0) {
      return `  ${key}: '${field.options[0]}'`;
    }
    return `  ${key}: ''`;
  }).join(',\n');

  return `import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { getCurrentYear } from '\${configRelativePath}';

// ⚙️ FIELDS - Dikonfigurasi via UI
const FIELDS = [
${fieldsArray}
];

const DEFAULT_FORM = {
${defaultFormInit}
};

// 🔄 Last Updated: ${new Date().toISOString()}
export default function ${pageName.replace(/[^a-zA-Z0-9]/g, '')}Page() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [configFields, setConfigFields] = useState([...FIELDS]);
  const searchInputRef = useRef(null);

  const [form, setForm] = useState(DEFAULT_FORM);

  useEffect(() => {
    if (hasLoaded) return;
    
    const fetchEntries = async () => {
      try {
        const res = await fetch('/api/custom-pages/${pageId}');
        if (res.ok) {
          const data = await res.json();
          setEntries(data);
          localStorage.setItem('entries_${pageId}', JSON.stringify(data));
        } else {
          const saved = localStorage.getItem('entries_${pageId}');
          if (saved) setEntries(JSON.parse(saved));
        }
      } catch (error) {
        console.error('Error:', error);
        const saved = localStorage.getItem('entries_${pageId}');
        if (saved) {
          try { setEntries(JSON.parse(saved)); } catch (e) {}
        }
      } finally {
        setHasLoaded(true);
      }
    };

    fetchEntries();
  }, [hasLoaded]);

  const resetForm = useCallback(() => {
    setForm(DEFAULT_FORM);
    setEditingEntry(null);
  }, []);

  const onChangeField = useCallback((key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const payload = editingEntry 
        ? { ...form, id: editingEntry.id }
        : { ...form, id: Date.now().toString(), createdAt: new Date().toISOString() };

      const method = editingEntry ? 'PUT' : 'POST';
      const res = await fetch('/api/custom-pages/${pageId}', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const result = await res.json();
        let updatedEntries;
        
        if (editingEntry) {
          updatedEntries = entries.map(e => e.id === editingEntry.id ? result : e);
        } else {
          updatedEntries = [result, ...entries];
        }
        
        setEntries(updatedEntries);
        localStorage.setItem('entries_${pageId}', JSON.stringify(updatedEntries));
        
        alert(editingEntry ? '✅ Data berhasil diupdate!' : '✅ Data berhasil disimpan!');
        resetForm();
        setIsModalOpen(false);
      } else {
        alert('❌ Gagal menyimpan data');
      }
    } catch (error) {
      alert('❌ Error: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (entry) => {
    setEditingEntry(entry);
    setForm(entry);
    setIsModalOpen(true);
  };

  const handleDelete = async (entryId) => {
    if (!confirm('Yakin hapus?')) return;
    
    try {
      const res = await fetch(\`/api/custom-pages/${pageId}?id=\${entryId}\`, {
        method: 'DELETE'
      });
      
      if (res.ok) {
        const updated = entries.filter(e => e.id !== entryId);
        setEntries(updated);
        localStorage.setItem('entries_${pageId}', JSON.stringify(updated));
        alert('✅ Dihapus!');
      }
    } catch (error) {
      alert('❌ Error');
    }
  };

  const handleSaveConfig = async () => {
    if (!confirm('Yakin ingin mengubah konfigurasi kolom? Halaman akan direload.')) return;
    
    setLoading(true);
    try {
      const res = await fetch('/api/update-page-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageId: '${pageId}',
          entryFields: configFields,
          pageName: '${pageName}',
          routeName: '${routeName}',
          pageType: 'dashboard'
        })
      });
      
      if (res.ok) {
        alert('✅ Konfigurasi berhasil diupdate! Halaman akan direload.');
        window.location.reload();
      } else {
        alert('❌ Gagal mengupdate konfigurasi');
      }
    } catch (error) {
      console.error('Config update error:', error);
      alert('Terjadi kesalahan: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Drag & Drop functions
  const handleDragStart = (index) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    
    const newFields = [...configFields];
    const draggedItem = newFields[draggedIndex];
    newFields.splice(draggedIndex, 1);
    newFields.splice(index, 0, draggedItem);
    setConfigFields(newFields);
    setDraggedIndex(index);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  const moveField = (index, direction) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= configFields.length) return;
    
    const newFields = [...configFields];
    [newFields[index], newFields[newIndex]] = [newFields[newIndex], newFields[index]];
    setConfigFields(newFields);
    setExpandedField(newIndex);
  };

  const duplicateField = (index) => {
    const field = configFields[index];
    const newField = { ...field, key: field.key + '_copy_' + Date.now(), label: field.label + ' (Copy)' };
    const newFields = [...configFields];
    newFields.splice(index + 1, 0, newField);
    setConfigFields(newFields);
    setExpandedField(index + 1);
  };

  const addQuickField = (preset) => {
    const presets = {
      text: { key: 'text_' + Date.now(), label: 'Text Field', type: 'text', hint: '', required: false },
      textarea: { key: 'desc_' + Date.now(), label: 'Deskripsi', type: 'textarea', hint: '', required: false },
      date: { key: 'tanggal_' + Date.now(), label: 'Tanggal', type: 'date', hint: '', required: false },
      number: { key: 'jumlah_' + Date.now(), label: 'Jumlah', type: 'number', hint: '', required: false },
      status: { key: 'status_' + Date.now(), label: 'Status', type: 'select', options: ['Pending', 'In Progress', 'Done'], required: true },
      file: { key: 'file_' + Date.now(), label: 'File/Dokumen', type: 'file', hint: 'Upload file terkait', required: false }
    };
    setConfigFields([...configFields, presets[preset] || presets.text]);
    setExpandedField(configFields.length);
  };

  const addConfigField = () => {
    const newField = {
      key: 'field_' + Date.now(),
      label: 'Field Baru',
      type: 'text',
      hint: '',
      required: false
    };
    setConfigFields([...configFields, newField]);
  };

  const removeConfigField = (index) => {
    if (configFields.length <= 1) {
      alert('⚠️ Minimal harus ada 1 field');
      return;
    }
    setConfigFields(configFields.filter((_, i) => i !== index));
    setExpandedField(null);
  };

  const updateConfigField = (index, field, value) => {
    const updated = [...configFields];
    updated[index] = { ...updated[index], [field]: value };
    setConfigFields(updated);
  };

  // Export to Excel
  const exportToExcel = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/export-custom-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entries: filteredEntries,
          fields: FIELDS,
          pageName: '${pageName}'
        })
      });
      
      if (!response.ok) throw new Error('Export failed');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = '${pageName}-export.xlsx';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Export error:', error);
      alert('Gagal export ke Excel');
    } finally {
      setLoading(false);
    }
  };

  const filteredEntries = useMemo(() => {
    if (!searchText.trim()) return entries;
    
    const search = searchText.toLowerCase();
    return entries.filter(entry => {
      return FIELDS.some(field => {
        const value = entry[field.key];
        return value && String(value).toLowerCase().includes(search);
      });
    });
  }, [entries, searchText]);

  // Dashboard stats
  const dashboardStats = useMemo(() => {
    return {
      totalData: entries.length,
      thisMonth: entries.filter(e => {
        const date = new Date(e.createdAt);
        const now = new Date();
        return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
      }).length,
      thisYear: entries.filter(e => {
        const date = new Date(e.createdAt);
        return date.getFullYear() === new Date().getFullYear();
      }).length
    };
  }, [entries]);

  return (
    <div className="page-container">
      {/* DASHBOARD STATS */}
      <section className="dashboard-stats">
        <div className="stat-card">
          <div className="stat-icon">📊</div>
          <div className="stat-content">
            <div className="stat-value">{dashboardStats.totalData}</div>
            <div className="stat-label">Total Data</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">📅</div>
          <div className="stat-content">
            <div className="stat-value">{dashboardStats.thisMonth}</div>
            <div className="stat-label">Bulan Ini</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">📈</div>
          <div className="stat-content">
            <div className="stat-value">{dashboardStats.thisYear}</div>
            <div className="stat-label">Tahun Ini</div>
          </div>
        </div>
      </section>

      <section className="actions-section">
        <h1 className="page-title">📋 ${pageName}</h1>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button className="btn-config" onClick={() => setIsConfigModalOpen(true)}>
            <span>⚙️</span>
            <span>Konfigurasi Kolom</span>
          </button>
          <button className="btn-export" onClick={exportToExcel} disabled={loading}>
            <span>📥</span>
            <span>{loading ? 'Exporting...' : 'Export Excel'}</span>
          </button>
          <button className="btn-primary" onClick={() => { resetForm(); setIsModalOpen(true); }}>
            <span>✨</span>
            <span>Tambah Data Baru</span>
          </button>
        </div>
      </section>

      <section className="filters-section">
        <div className="search-box">
          <span className="search-icon">🔍</span>
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Cari data..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="search-input"
          />
          {searchText && (
            <button className="clear-search" onClick={() => { setSearchText(''); searchInputRef.current?.focus(); }}>✕</button>
          )}
        </div>
        <div className="search-info">
          {searchText ? \`Ditemukan \${filteredEntries.length} dari \${entries.length} data\` : \`Total: \${entries.length} data\`}
        </div>
      </section>

      <section className="card-wrapper">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: '50px' }}>No</th>
                {FIELDS.map(f => <th key={f.key}>{f.label}</th>)}
                <th style={{ width: '180px' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={FIELDS.length + 2} className="empty-state">
                    {searchText ? '🔍 Tidak ada data yang cocok' : '📭 Belum ada data'}
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry, index) => (
                  <tr key={entry.id}>
                    <td>{index + 1}</td>
                    {FIELDS.map(f => {
                      const value = entry[f.key];
                      let display = value || '-';
                      
                      if (f.type === 'date' && value) {
                        try {
                          display = new Date(value).toLocaleDateString('id-ID');
                        } catch (e) {
                          display = value;
                        }
                      }
                      
                      return <td key={f.key}>{display}</td>;
                    })}
                    <td>
                      <div className="action-buttons">
                        <button className="btn-edit" onClick={() => handleEdit(entry)} title="Edit">✏️</button>
                        <button className="btn-delete" onClick={() => handleDelete(entry.id)} title="Hapus">🗑️</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ADD/EDIT MODAL */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingEntry ? '✏️ Edit Data' : '➕ Tambah Data Baru'}</h3>
              <button className="close-btn" onClick={() => setIsModalOpen(false)}>✕</button>
            </div>
            
            <form onSubmit={handleSubmit} className="modal-body">
              {FIELDS.map(field => (
                <div key={field.key} className="form-field">
                  <label>{field.label} {field.required && <span className="required">*</span>}</label>
                  {field.hint && <div className="form-hint">{field.hint}</div>}
                  
                  {field.type === 'textarea' ? (
                    <textarea
                      value={form[field.key] || ''}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      required={field.required}
                      className="form-textarea"
                      rows={4}
                      placeholder={\`Masukkan \${field.label}...\`}
                    />
                  ) : field.type === 'select' ? (
                    <select
                      value={form[field.key] || ''}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      required={field.required}
                      className="form-select"
                    >
                      <option value="">-- Pilih --</option>
                      {field.options?.map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  ) : field.type === 'date' ? (
                    <input
                      type="date"
                      value={form[field.key] || ''}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      required={field.required}
                      className="form-input"
                    />
                  ) : field.type === 'number' ? (
                    <input
                      type="number"
                      value={form[field.key] || ''}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      required={field.required}
                      className="form-input"
                      placeholder={\`Masukkan \${field.label}...\`}
                    />
                  ) : field.type === 'file' ? (
                    <div className="file-field-wrapper">
                      <input
                        type="file"
                        onChange={(e) => {
                          const f = e.target.files[0];
                          if (f) {
                            const formData = new FormData();
                            formData.append('file', f);
                            formData.append('prefix', 'field-${pageId}');
                            fetch('/api/upload', { method: 'POST', body: formData })
                              .then(res => res.json())
                              .then(data => {
                                if (data.fileName) {
                                  onChangeField(field.key, data.fileName);
                                }
                              })
                              .catch(err => console.error('Upload error:', err));
                          }
                        }}
                        className="form-input file-input"
                      />
                      {form[field.key] && (
                        <div className="file-preview">
                          <a href={\`/uploads/\${form[field.key]}\`} target="_blank" rel="noopener noreferrer">
                            📎 {form[field.key]}
                          </a>
                          <button type="button" className="btn-remove-file" onClick={() => onChangeField(field.key, '')}>✕</button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={form[field.key] || ''}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      required={field.required}
                      className="form-input"
                      placeholder={\`Masukkan \${field.label}...\`}
                    />
                  )}
                </div>
              ))}
              
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setIsModalOpen(false)}>
                  Batal
                </button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? '⏳ Menyimpan...' : (editingEntry ? '💾 Update' : '➕ Simpan')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FILE VIEWER MODAL */}
      {viewingFile && (
        <div className="modal-overlay file-viewer-overlay" onClick={() => setViewingFile(null)}>
          <div className="modal-content file-viewer-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3> {viewingFile.name}</h3>
              <button className="close-btn" onClick={() => setViewingFile(null)}></button>
            </div>
            <div className="file-viewer-body">
              <iframe 
                src={viewingFile.url} 
                style={{ width: '100%', height: '600px', border: 'none', borderRadius: '8px' }}
                title={viewingFile.name}
              />
            </div>
            <div className="modal-footer">
              <a 
                href={viewingFile.url} 
                download={viewingFile.name}
                className="btn-primary"
                style={{ textDecoration: 'none' }}
              >
                 Download File
              </a>
              <button type="button" className="btn-secondary" onClick={() => setViewingFile(null)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FILE VIEWER MODAL */}
      {viewingFile && (
        <div className="modal-overlay file-viewer-overlay" onClick={() => setViewingFile(null)}>
          <div className="modal-content file-viewer-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3> {viewingFile.name}</h3>
              <button className="close-btn" onClick={() => setViewingFile(null)}>✕</button>
            </div>
            <div className="file-viewer-body">
              <iframe 
                src={viewingFile.url} 
                style={{ width: '100%', height: '600px', border: 'none', borderRadius: '8px' }}
                title={viewingFile.name}
              />
            </div>
            <div className="modal-footer">
              <a 
                href={viewingFile.url} 
                download={viewingFile.name}
                className="btn-primary"
                style={{ textDecoration: 'none' }}
              >
                 Download File
              </a>
              <button type="button" className="btn-secondary" onClick={() => setViewingFile(null)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIGURATION MODAL */}
      {isConfigModalOpen && (
        <div className="modal-overlay" onClick={() => setIsConfigModalOpen(false)}>
          <div className="modal-content config-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>⚙️ Konfigurasi Kolom</h3>
              <button className="close-btn" onClick={() => setIsConfigModalOpen(false)}>✕</button>
            </div>
            
            <div className="config-modal-body">
              <div className="config-info">
                <p>📝 Kelola field/kolom yang akan ditampilkan di halaman ini. Klik "Tambah Field" untuk menambah kolom baru.</p>
              </div>

              {configFields.map((field, index) => (
                <div key={index} className="config-field-item">
                  <div className="config-field-header">
                    <h4>Field #{index + 1}</h4>
                    <button 
                      type="button" 
                      className="btn-remove-field" 
                      onClick={() => removeConfigField(index)}
                      disabled={configFields.length <= 1}
                    >
                      🗑️ Hapus
                    </button>
                  </div>
                  
                  <div className="config-field-grid">
                    <div>
                      <label>Key (ID Unik)</label>
                      <input
                        type="text"
                        value={field.key}
                        onChange={(e) => updateConfigField(index, 'key', e.target.value)}
                        className="form-input"
                        placeholder="namaField"
                      />
                    </div>
                    
                    <div>
                      <label>Label</label>
                      <input
                        type="text"
                        value={field.label}
                        onChange={(e) => updateConfigField(index, 'label', e.target.value)}
                        className="form-input"
                        placeholder="Nama Field"
                      />
                    </div>
                    
                    <div>
                      <label>Tipe Input</label>
                      <select
                        value={field.type}
                        onChange={(e) => updateConfigField(index, 'type', e.target.value)}
                        className="form-select"
                      >
                        <option value="text">Text</option>
                        <option value="textarea">Textarea</option>
                        <option value="number">Number</option>
                        <option value="date">Date</option>
                        <option value="select">Select/Dropdown</option>
                      </select>
                    </div>
                    
                    <div>
                      <label>Hint (Petunjuk)</label>
                      <input
                        type="text"
                        value={field.hint || ''}
                        onChange={(e) => updateConfigField(index, 'hint', e.target.value)}
                        className="form-input"
                        placeholder="Petunjuk pengisian..."
                      />
                    </div>
                    
                    {field.type === 'select' && (
                      <div style={{ gridColumn: '1 / -1' }}>
                        <label>Options (pisahkan dengan koma)</label>
                        <input
                          type="text"
                          value={Array.isArray(field.options) ? field.options.join(', ') : ''}
                          onChange={(e) => {
                            const opts = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
                            updateConfigField(index, 'options', opts);
                          }}
                          className="form-input"
                          placeholder="Opsi 1, Opsi 2, Opsi 3"
                        />
                      </div>
                    )}
                    
                    <div>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={field.required || false}
                          onChange={(e) => updateConfigField(index, 'required', e.target.checked)}
                        />
                        <span>Wajib diisi</span>
                      </label>
                    </div>
                  </div>
                </div>
              ))}

              <button type="button" className="btn-add-field" onClick={addConfigField}>
                ➕ Tambah Field Baru
              </button>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setIsConfigModalOpen(false)}>
                Batal
              </button>
              <button type="button" className="btn-primary" onClick={handleSaveConfig} disabled={loading}>
                {loading ? '⏳ Menyimpan...' : '💾 Simpan Konfigurasi'}
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{\`
        .page-container {
          min-height: 100vh;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          padding: 24px;
        }

        .dashboard-stats {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 16px;
          margin-bottom: 24px;
        }

        .stat-card {
          background: rgba(255,255,255,0.95);
          backdrop-filter: blur(10px);
          border-radius: 16px;
          padding: 20px;
          display: flex;
          align-items: center;
          gap: 20px;
          box-shadow: 0 8px 32px rgba(0,0,0,0.1);
          transition: transform 0.3s ease;
        }

        .stat-card:hover {
          transform: translateY(-4px);
        }

        .stat-icon {
          font-size: 32px;
        }

        .stat-content {
          flex: 1;
        }

        .stat-value {
          font-size: 28px;
          font-weight: 700;
          color: #667eea;
        }

        .stat-label {
          font-size: 14px;
          color: #9ca3af;
          margin-top: 4px;
        }

        .actions-section {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 24px;
          flex-wrap: wrap;
          gap: 16px;
        }

        .page-title {
          font-size: 28px;
          font-weight: 700;
          color: white;
          text-shadow: 0 2px 4px rgba(0,0,0,0.1);
          margin: 0;
        }

        .btn-primary, .btn-config {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 12px 24px;
          border: none;
          border-radius: 12px;
          font-weight: 600;
          font-size: 15px;
          cursor: pointer;
          transition: all 0.3s ease;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        }

        .btn-primary {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
        }

        .btn-config {
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
          color: white;
        }

        .btn-primary:hover, .btn-config:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(0,0,0,0.2);
        }

        .filters-section {
          background: rgba(255,255,255,0.95);
          backdrop-filter: blur(10px);
          border-radius: 16px;
          padding: 20px;
          margin-bottom: 24px;
          box-shadow: 0 8px 32px rgba(0,0,0,0.1);
        }

        .search-box {
          position: relative;
          margin-bottom: 12px;
        }

        .search-icon {
          position: absolute;
          left: 16px;
          top: 50%;
          transform: translateY(-50%);
          font-size: 18px;
        }

        .search-input {
          width: 100%;
          padding: 14px 48px 14px 48px;
          border: 2px solid #e5e7eb;
          border-radius: 12px;
          font-size: 15px;
          transition: all 0.3s ease;
        }

        .search-input:focus {
          outline: none;
          border-color: #667eea;
          box-shadow: 0 0 0 3px rgba(102,126,234,0.1);
        }

        .clear-search {
          position: absolute;
          right: 12px;
          top: 50%;
          transform: translateY(-50%);
          background: #ef4444;
          color: white;
          border: none;
          border-radius: 50%;
          width: 24px;
          height: 24px;
          cursor: pointer;
          font-size: 12px;
        }

        .search-info {
          color: #6b7280;
          font-size: 14px;
          text-align: right;
        }

        .card-wrapper {
          background: rgba(255,255,255,0.95);
          backdrop-filter: blur(10px);
          border-radius: 16px;
          padding: 24px;
          box-shadow: 0 8px 32px rgba(0,0,0,0.1);
        }

        .table-wrap {
          overflow-x: auto;
        }

        .data-table {
          width: 100%;
          border-collapse: collapse;
        }

        .data-table thead {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
        }

        .data-table th {
          padding: 16px;
          text-align: left;
          font-weight: 600;
          white-space: nowrap;
        }

        .data-table td {
          padding: 14px 16px;
          border-bottom: 1px solid #e5e7eb;
        }

        .data-table tbody tr:hover {
          background: #f9fafb;
        }

        .empty-state {
          text-align: center;
          padding: 48px 16px;
          color: #9ca3af;
          font-size: 16px;
        }

        .action-buttons {
          display: flex;
          gap: 8px;
        }

        .btn-edit, .btn-delete {
          padding: 8px 12px;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          font-size: 16px;
          transition: all 0.2s ease;
        }

        .btn-edit {
          background: #3b82f6;
          color: white;
        }

        .btn-delete {
          background: #ef4444;
          color: white;
        }

        .btn-edit:hover { transform: scale(1.1); }
        .btn-delete:hover { transform: scale(1.1); }

        .modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.6);
          backdrop-filter: blur(4px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 20px;
        }

        .modal-content {
          background: white;
          border-radius: 20px;
          width: 100%;
          max-width: 600px;
          max-height: 90vh;
          overflow-y: auto;
          box-shadow: 0 25px 50px rgba(0,0,0,0.3);
        }

        .modal-content.config-modal {
          max-width: 800px;
        }

        .modal-header {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          padding: 20px 24px;
          border-radius: 20px 20px 0 0;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .modal-header h3 {
          margin: 0;
          font-size: 20px;
        }

        .close-btn {
          background: rgba(255,255,255,0.2);
          border: none;
          color: white;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          cursor: pointer;
          font-size: 18px;
          transition: background 0.2s;
        }

        .close-btn:hover {
          background: rgba(255,255,255,0.3);
        }

        .modal-body {
          padding: 24px;
        }

        .form-field {
          margin-bottom: 20px;
        }

        .form-field label {
          display: block;
          margin-bottom: 8px;
          font-weight: 600;
          color: #374151;
        }

        .required {
          color: #ef4444;
        }

        .form-hint {
          background: #f0fdf4;
          border-left: 3px solid #10b981;
          padding: 8px 12px;
          margin-bottom: 8px;
          font-size: 13px;
          color: #047857;
          border-radius: 4px;
        }

        .form-input, .form-textarea, .form-select {
          width: 100%;
          padding: 12px;
          border: 2px solid #e5e7eb;
          border-radius: 8px;
          font-size: 15px;
          transition: border-color 0.3s;
        }

        .form-input:focus, .form-textarea:focus, .form-select:focus {
          outline: none;
          border-color: #667eea;
        }

        .form-textarea {
          resize: vertical;
          min-height: 100px;
        }

        .file-field-wrapper {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .file-preview {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px 12px;
          background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
          border-radius: 8px;
          border: 1px solid #a7f3d0;
        }

        .file-preview a {
          color: #059669;
          text-decoration: none;
          font-weight: 500;
          flex: 1;
          word-break: break-all;
        }

        .file-preview a:hover {
          text-decoration: underline;
        }

        .btn-remove-file {
          background: #fecaca;
          border: none;
          color: #dc2626;
          padding: 4px 8px;
          border-radius: 4px;
          cursor: pointer;
          font-weight: bold;
        }

        .btn-remove-file:hover {
          background: #fca5a5;
        }

        .modal-footer {
          display: flex;
          gap: 12px;
          justify-content: flex-end;
          padding-top: 20px;
          border-top: 1px solid #e5e7eb;
          margin-top: 20px;
        }

        .btn-secondary {
          padding: 10px 20px;
          border: 2px solid #e5e7eb;
          background: white;
          color: #374151;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }

        .btn-secondary:hover {
          background: #f3f4f6;
          border-color: #d1d5db;
        }

        .config-modal-body {
          padding: 24px;
          max-height: 60vh;
          overflow-y: auto;
        }

        .config-info {
          background: #eff6ff;
          border-left: 3px solid #3b82f6;
          padding: 12px 16px;
          margin-bottom: 24px;
          border-radius: 8px;
        }

        .config-info p {
          margin: 0;
          color: #1e40af;
          font-size: 14px;
        }

        .config-field-item {
          background: #f9fafb;
          border: 2px solid #e5e7eb;
          border-radius: 12px;
          padding: 20px;
          margin-bottom: 20px;
        }

        .config-field-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        }

        .config-field-header h4 {
          margin: 0;
          color: #374151;
          font-size: 16px;
        }

        .btn-remove-field {
          padding: 6px 12px;
          background: #ef4444;
          color: white;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 13px;
          transition: background 0.2s;
        }

        .btn-remove-field:hover:not(:disabled) {
          background: #dc2626;
        }

        .btn-remove-field:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .config-field-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }

        .config-field-grid > div {
          display: flex;
          flex-direction: column;
        }

        .config-field-grid label {
          font-size: 13px;
          font-weight: 600;
          color: #6b7280;
          margin-bottom: 6px;
        }

        .btn-add-field {
          width: 100%;
          padding: 14px;
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
          color: white;
          border: none;
          border-radius: 12px;
          font-weight: 600;
          font-size: 15px;
          cursor: pointer;
          transition: transform 0.2s;
        }

        .btn-add-field:hover {
          transform: translateY(-2px);
        }

        @media (max-width: 768px) {
          .dashboard-stats {
            grid-template-columns: 1fr;
          }

          .config-field-grid {
            grid-template-columns: 1fr;
          }
          
          .actions-section {
            flex-direction: column;
            align-items: stretch;
          }
          
          .actions-section > div {
            width: 100%;
          }
          
          .btn-primary, .btn-config {
            width: 100%;
            justify-content: center;
          }
        }
      \`}</style>
    </div>
  );
}
`;

}
