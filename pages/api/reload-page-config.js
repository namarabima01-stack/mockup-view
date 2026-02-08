import fs from 'fs';
import path from 'path';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { pageId } = req.body;

  if (!pageId) {
    return res.status(400).json({ error: 'Missing pageId' });
  }

  try {
    // 1. Baca config file
    const configFilePath = path.join(process.cwd(), 'data', 'page-configs', `${pageId}.json`);
    
    if (!fs.existsSync(configFilePath)) {
      return res.status(404).json({ error: 'Config file not found' });
    }

    const configData = JSON.parse(fs.readFileSync(configFilePath, 'utf8'));
    const { entryFields } = configData;

    // 2. Cari file halaman yang sesuai
    const pagesDir = path.join(process.cwd(), 'pages');
    const pageFiles = fs.readdirSync(pagesDir).filter(f => 
      f.endsWith('.js') && !f.startsWith('_') && !f.startsWith('index')
    );

    let targetPageFile = null;
    let pageName = null;
    let routeName = null;

    // Cari file yang menggunakan pageId ini
    for (const file of pageFiles) {
      const filePath = path.join(pagesDir, file);
      const content = fs.readFileSync(filePath, 'utf8');
      
      if (content.includes(`/api/custom-pages/${pageId}`)) {
        targetPageFile = filePath;
        routeName = file.replace('.js', '');
        
        // Extract page name dari function name atau gunakan routeName
        const funcMatch = content.match(/export default function (\w+)Page\(\)/);
        if (funcMatch) {
          pageName = funcMatch[1];
        } else {
          pageName = routeName;
        }
        break;
      }
    }

    if (!targetPageFile) {
      return res.status(404).json({ error: 'Page file not found for this pageId' });
    }

    // 3. Regenerate page file dengan config yang ada
    const pageContent = generatePageTemplate(pageName, routeName, pageId, entryFields);
    fs.writeFileSync(targetPageFile, pageContent);

    // 4. Regenerate API file
    const apiFilePath = path.join(process.cwd(), 'pages', 'api', 'custom-pages', `${pageId}.js`);
    const apiContent = generateAPITemplate(pageId, entryFields);
    fs.writeFileSync(apiFilePath, apiContent);

    res.status(200).json({ 
      success: true, 
      message: 'Page reloaded successfully',
      pageFile: `pages/${routeName}.js`,
      apiFile: `pages/api/custom-pages/${pageId}.js`
    });

  } catch (error) {
    console.error('Error reloading page:', error);
    res.status(500).json({ error: error.message });
  }
}

function generatePageTemplate(pageName, routeName, pageId, entryFields) {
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
  };

  const updateConfigField = (index, field, value) => {
    const updated = [...configFields];
    updated[index] = { ...updated[index], [field]: value };
    setConfigFields(updated);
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

  return (
    <div className="page-container">
      <section className="actions-section">
        <h1 className="page-title">📋 ${pageName}</h1>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button className="btn-config" onClick={() => setIsConfigModalOpen(true)}>
            <span>⚙️</span>
            <span>Konfigurasi Kolom</span>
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

function generateAPITemplate(pageId, entryFields) {
  return `// Auto-updated via UI Configuration
import fs from 'fs';
import path from 'path';

const dataFile = path.join(process.cwd(), 'data', 'entries', '${pageId}.json');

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
      ${entryFields.filter(f => f.required).map(f => 
        `if (!newEntry['${f.key || f.id}']) return res.status(400).json({ error: '${f.label || f.name} required' });`
      ).join('\n      ')}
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
`;
}
