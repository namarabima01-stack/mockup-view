import fs from 'fs';
import path from 'path';
import { generateGlassDashboardTemplate } from './generate-dashboard-simple';

export default async function handler(req, res) {
  if (req.method !== 'PUT') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { pageId, entryFields, pageName, routeName, pageType, dashboardConfig } = req.body;

  if (!pageId || !entryFields || !routeName) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    const results = {
      pageFile: null,
      apiFile: null,
      configFile: null,
      errors: []
    };

    // 1. Update physical page file (regenerate dengan config baru)
    try {
      const pageFilePath = path.join(process.cwd(), 'pages', `${routeName}.js`);
      if (fs.existsSync(pageFilePath)) {
        let pageContent;
        if (pageType === 'dashboard') {
          // Use the same template function from generate-dashboard-simple
          pageContent = generateGlassDashboardTemplate(pageName, '📊', routeName, pageId, entryFields, dashboardConfig);
        } else {
          pageContent = generateUpdatedPageTemplate(pageName, routeName, pageId, entryFields);
        }
        fs.writeFileSync(pageFilePath, pageContent);
        results.pageFile = `Updated pages/${routeName}.js`;
      }
    } catch (error) {
      results.errors.push(`Page file: ${error.message}`);
    }

    // 2. Update API file (regenerate dengan validation baru)
    try {
      const apiFilePath = path.join(process.cwd(), 'pages', 'api', 'custom-pages', `${pageId}.js`);
      if (fs.existsSync(apiFilePath)) {
        const apiContent = generateUpdatedAPITemplate(pageId, entryFields);
        fs.writeFileSync(apiFilePath, apiContent);
        results.apiFile = `Updated pages/api/custom-pages/${pageId}.js`;
      }
    } catch (error) {
      results.errors.push(`API file: ${error.message}`);
    }

    // 3. Update config file
    try {
      const configDir = path.join(process.cwd(), 'data', 'page-configs');
      const configFilePath = path.join(configDir, `${pageId}.json`);
      
      const config = {
        pageId,
        entryFields,
        updatedAt: new Date().toISOString()
      };
      
      fs.writeFileSync(configFilePath, JSON.stringify(config, null, 2));
      results.configFile = 'Updated config file';
    } catch (error) {
      results.errors.push(`Config file: ${error.message}`);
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
      message: 'Configuration updated and files regenerated',
      results 
    });
  } catch (error) {
    console.error('Error updating config:', error);
    res.status(500).json({ error: error.message });
  }
}

function generateUpdatedPageTemplate(pageName, routeName, pageId, entryFields) {
  // Same as generate but with updated fields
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

  return `// Auto-generated and updated via UI Configuration
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { getCurrentYear } from '../config/app.config';

// ⚙️ FIELDS - Dikonfigurasi via UI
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

  useEffect(() => {
    searchInputRef.current?.focus();
  }, []);

  const onChangeField = useCallback((key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      // Handle file upload
      const files = editingEntry?.files ? [...editingEntry.files.map(f => ({ name: typeof f === 'string' ? f : f.name, dataBase64: null }))] : [];
      
      if (file) {
        const base64 = await toBase64(file);
        files.push({ name: file.name, dataBase64: base64.split(',')[1] });
      }

      const entryData = {
        ...form,
        id: editingEntry?.id || Date.now().toString(),
        createdAt: editingEntry?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      // Add files to entry if any
      if (!editingEntry) {
        entryData.files = files.length > 0 ? files : [];
      } else {
        if (files.some(f => f.dataBase64)) entryData.files = files;
      }
      
      const res = await fetch('/api/custom-pages/${pageId}', {
        method: editingEntry ? 'PUT' : 'POST',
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
        setFile(null);
        alert(editingEntry ? '✅ Data diupdate!' : '✅ Data ditambahkan!');
      } else {
        alert('❌ Gagal menyimpan');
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
    setFile(null);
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
          routeName: '${routeName}'
        })
      });
      
      if (res.ok) {
        alert('\u2705 Konfigurasi berhasil diupdate! Halaman akan direload.');
        window.location.reload();
      } else {
        alert('\u274c Gagal mengupdate konfigurasi');
      }
    } catch (error) {
      console.error('Config update error:', error);
      alert('Terjadi kesalahan: ' + error.message);
    } finally {
      setLoading(false);
    }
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
  };

  const updateConfigField = (index, field, value) => {
    const updated = [...configFields];
    updated[index] = { ...updated[index], [field]: value };
    setConfigFields(updated);
  };

  const filteredEntries = useMemo(() => {
    if (!searchText) return entries;
    return entries.filter(entry => 
      FIELDS.some(f => entry[f.key]?.toString().toLowerCase().includes(searchText.toLowerCase()))
    );
  }, [entries, searchText]);

  return (
    <div className="app-root">
      <header className="main-header">
        <h1>📊 ${pageName}</h1>
        <div className="subtitle">Kelola data ${pageName.toLowerCase()} dengan mudah dan efisien</div>
      </header>

      <div className="actions-section">        <button className="btn-config" onClick={() => setIsConfigModalOpen(true)}>
          <span>\u2699\ufe0f</span>
          <span>Konfigurasi Kolom</span>
        </button>        <button className="btn-primary" onClick={() => setIsModalOpen(true)}>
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
                {FIELDS.map(f => <th key={f.key}>{f.label}</th>)}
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
                filteredEntries.map((e, i) => (
                  <tr key={e.id}>
                    <td>{i + 1}</td>
                    {FIELDS.map(f => {
                      const raw = e[f.key] || '';
                      const text = raw.toString();
                      const short = text.length > 80 ? \`\${text.substring(0, 80)}...\` : (text || '-');
                      return <td key={f.key}>{short}</td>;
                    })}
                    <td className="action-cell">
                      <button onClick={() => handleEdit(e)} className="edit-btn">✏️ Edit</button>
                      <button onClick={() => handleDelete(e.id)} className="delete-btn">🗑️</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => { resetForm(); setIsModalOpen(false); }}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingEntry ? '✏️ Edit Data' : '✨ Tambah Data Baru'}</h3>
              <button onClick={() => { resetForm(); setIsModalOpen(false); }} className="close-btn">✕</button>
            </div>

            <form onSubmit={handleSubmit} className="modal-body">
              {FIELDS.map(f => (
                <div key={f.key} className="form-field">
                  <label>{f.label} {f.required && <span className="required">*</span>}</label>
                  {f.hint && <div className="form-hint">{f.hint}</div>}
                  {f.type === 'textarea' ? (
                    <textarea
                      value={form[f.key] || ''}
                      onChange={(e) => onChangeField(f.key, e.target.value)}
                      required={f.required}
                      className="form-textarea"
                      placeholder={\`Masukkan \${f.label}...\`}
                      rows={4}
                    />
                  ) : f.type === 'select' ? (
                    <select
                      value={form[f.key] || ''}
                      onChange={(e) => onChangeField(f.key, e.target.value)}
                      required={f.required}
                      className="form-select"
                    >
                      <option value="">-- Pilih --</option>
                      {f.options?.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : f.type === 'date' ? (
                    <input
                      type="date"
                      value={form[f.key] || ''}
                      onChange={(e) => onChangeField(f.key, e.target.value)}
                      required={f.required}
                      className="form-input"
                    />
                  ) : f.type === 'number' ? (
                    <input
                      type="number"
                      value={form[f.key] || ''}
                      onChange={(e) => onChangeField(f.key, e.target.value)}
                      required={f.required}
                      className="form-input"
                      placeholder={\`Masukkan \${f.label}...\`}
                    />
                  ) : (
                    <input
                      type="text"
                      value={form[f.key] || ''}
                      onChange={(e) => onChangeField(f.key, e.target.value)}
                      required={f.required}
                      className="form-input"
                      placeholder={\`Masukkan \${f.label}...\`}
                    />
                  )}
                </div>
              ))}

              {/* File type input - when any field is type 'file' */}
              {FIELDS.some(f => f.type === 'file') && (
                <div className="form-field">
                  <label>📎 Upload File</label>
                  <input
                    type="file"
                    onChange={onFileChange}
                    className="form-input"
                  />
                  {file && <div style={{ marginTop: '8px', color: '#10b981' }}>✅ File: {file.name}</div>}
                </div>
              )}

              {/* File Evidence Upload Section */}
              <div className="form-field">
                <label>📄 Upload Evidence (Opsional)</label>
                <input
                  type="file"
                  onChange={onFileChange}
                  className="form-input"
                />
                {file && <div style={{ marginTop: '8px', color: '#10b981' }}>✅ File: {file.name}</div>}
                
                {/* Show existing files */}
                {editingEntry?.files && editingEntry.files.length > 0 && (
                  <div style={{ marginTop: '12px', padding: '12px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '8px' }}>
                    <div style={{ fontSize: '14px', fontWeight: '500', marginBottom: '8px' }}>📁 File yang sudah ada:</div>
                    {editingEntry.files.map((f, i) => {
                      const fName = typeof f === 'string' ? f : f.name;
                      return (
                        <div key={i} style={{ fontSize: '13px', padding: '4px 0' }}>
                          <a href={\`/uploads/\${fName}\`} target="_blank" rel="noopener noreferrer" style={{ color: '#10b981' }}>
                            📎 {fName}
                          </a>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              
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

      {/* CONFIGURATION MODAL */}
      {isConfigModalOpen && (
        <div className="modal-overlay" onClick={() => setIsConfigModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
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
                    {configFields.length > 1 && (
                      <button 
                        type="button" 
                        className="btn-remove-field" 
                        onClick={() => removeConfigField(index)}
                      >
                        🗑️ Hapus
                      </button>
                    )}
                  </div>
                  
                  <div className="config-field-grid">
                    <div className="form-field">
                      <label>Key (ID unik)</label>
                      <input
                        type="text"
                        value={field.key}
                        onChange={(e) => updateConfigField(index, 'key', e.target.value)}
                        className="form-input"
                        placeholder="contoh: namaField"
                      />
                    </div>

                    <div className="form-field">
                      <label>Label</label>
                      <input
                        type="text"
                        value={field.label}
                        onChange={(e) => updateConfigField(index, 'label', e.target.value)}
                        className="form-input"
                        placeholder="contoh: Nama Lengkap"
                      />
                    </div>

                    <div className="form-field">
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

                    <div className="form-field">
                      <label>Hint/Petunjuk</label>
                      <input
                        type="text"
                        value={field.hint || ''}
                        onChange={(e) => updateConfigField(index, 'hint', e.target.value)}
                        className="form-input"
                        placeholder="Petunjuk pengisian untuk user"
                      />
                    </div>

                    {field.type === 'select' && (
                      <div className="form-field">
                        <label>Options (pisahkan dengan koma)</label>
                        <input
                          type="text"
                          value={(field.options || []).join(', ')}
                          onChange={(e) => updateConfigField(index, 'options', e.target.value.split(',').map(s => s.trim()))}
                          className="form-input"
                          placeholder="Opsi 1, Opsi 2, Opsi 3"
                        />
                      </div>
                    )}

                    <div className="form-field">
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input
                          type="checkbox"
                          checked={field.required || false}
                          onChange={(e) => updateConfigField(index, 'required', e.target.checked)}
                        />
                        <span>Wajib diisi (required)</span>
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

        .config-modal-body {
          padding: 32px;
          max-height: 70vh;
          overflow-y: auto;
        }

        .config-info {
          background: #eff6ff;
          border-left: 4px solid #3b82f6;
          padding: 16px;
          border-radius: 8px;
          margin-bottom: 24px;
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
          padding-bottom: 12px;
          border-bottom: 2px solid #e5e7eb;
        }

        .config-field-header h4 {
          margin: 0;
          color: #374151;
          font-size: 16px;
        }

        .btn-remove-field {
          background: #fee2e2;
          color: #991b1b;
          border: none;
          padding: 6px 12px;
          border-radius: 6px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
        }

        .btn-remove-field:hover {
          background: #fecaca;
          transform: scale(1.05);
        }

        .config-field-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 16px;
        }

        .config-field-grid .form-field:last-child {
          grid-column: 1 / -1;
        }

        .btn-add-field {
          width: 100%;
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
          color: white;
          border: none;
          padding: 14px 24px;
          border-radius: 10px;
          font-size: 15px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.3s ease;
          box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
        }

        .btn-add-field:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 16px rgba(16, 185, 129, 0.4);
        }
      \`}</style>
    </div>
  );
}
`;
}

function generateUpdatedAPITemplate(pageId, entryFields) {
  return `// Auto-updated via UI Configuration
import fs from 'fs';
import path from 'path';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '20mb'
    }
  }
};

const dataFile = path.join(process.cwd(), 'data', 'entries', '${pageId}.json');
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
        const safeName = \`${pageId}-\${Date.now()}-\${(f.name || 'upload').replace(/[^a-zA-Z0-9.-]/g, '_')}\`;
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
      ${entryFields.filter(f => f.required).map(f => 
        `if (!newEntry['${f.key || f.id}']) return res.status(400).json({ error: '${f.label || f.name} required' });`
      ).join('\n      ')}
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
`;
}

// NOTE: generateUpdatedDashboardTemplate has been removed
// Dashboard pages now use generateGlassDashboardTemplate from generate-dashboard-simple.js
