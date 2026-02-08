import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { getCurrentYear } from '../../config/app.config';

// Page Configuration
const PAGE_CONFIG = {
  enableFileUpload: true
};

// Field configuration - bisa diupdate via UI configuration
const FIELDS = [
  {"key":"1766793378921","label":"Apa Aja dOng","type":"file","hint":"cawd","required":true}
];

const DEFAULT_FORM = {
  1766793378921: ''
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
    return `/uploads/${fileData}`;
  }
  
  if (fileData.url) {
    if (fileData.url.startsWith('/uploads/')) return fileData.url;
    return `/uploads/${fileData.url}`;
  }
  
  if (fileData.name) {
    if (fileData.name.startsWith('/uploads/')) return fileData.name;
    return `/uploads/${fileData.name}`;
  }
  
  return '';
};

// Helper untuk mendapatkan nama file
const getFileName = (fileData) => {
  if (!fileData) return 'Unknown';
  
  if (typeof fileData === 'string') {
    return fileData.replace(/^\/uploads\//, '');
  }
  
  if (fileData.name) {
    return fileData.name.replace(/^\/uploads\//, '');
  }
  
  return 'Unknown';
};

export default function DataAnalyticsPage() {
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
        const res = await fetch('/api/custom-pages/1766793384405?action=list');
        if (res.ok) {
          const data = await res.json();
          setEntries(data);
          localStorage.setItem('entries_1766793384405', JSON.stringify(data));
        } else {
          const saved = localStorage.getItem('entries_1766793384405');
          if (saved) {
            setEntries(JSON.parse(saved));
          }
        }
      } catch (error) {
        console.error('Error fetching entries:', error);
        const saved = localStorage.getItem('entries_1766793384405');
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
      
      const res = await fetch('/api/custom-pages/1766793384405', {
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
        localStorage.setItem('entries_1766793384405', JSON.stringify(updatedEntries));
        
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
      const res = await fetch(`/api/custom-pages/1766793384405?id=${entryId}`, {
        method: 'DELETE'
      });
      
      if (res.ok) {
        const updated = entries.filter(e => e.id !== entryId);
        setEntries(updated);
        localStorage.setItem('entries_1766793384405', JSON.stringify(updated));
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
          pageId: '1766793384405',
          entryFields: configFields,
          pageName: 'Data Analytics',
          routeName: 'apa-aja-dong/data-analytics'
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
          pageName: 'Data Analytics'
        })
      });
      
      if (!response.ok) throw new Error('Export failed');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Data Analytics-export.xlsx';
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
        <h1>📗 Data Analytics</h1>
        <div className="subtitle">Kelola data data analytics dengan mudah dan efisien</div>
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
        <h3>📊 Data Data Analytics ({filteredEntries.length})</h3>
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
                            <a href={`/uploads/${raw}`} target="_blank" rel="noopener noreferrer" style={{ color: '#059669' }}>
                              📎 {raw.length > 30 ? raw.substring(0, 30) + '...' : raw}
                            </a>
                          </td>
                        );
                      }
                      const text = raw.toString();
                      const short = text.length > 80 ? `${text.substring(0, 80)}...` : (text || '-');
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
                      placeholder={`Masukkan ${field.label}...`}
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
                      placeholder={`Masukkan ${field.label}...`}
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
                            formData.append('prefix', 'field-1766793384405');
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
                          <a href={`/uploads/${form[field.key]}`} target="_blank" rel="noopener noreferrer">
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
                      placeholder={`Masukkan ${field.label}...`}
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
                    <span key={i} className={`preview-col ${expandedField === i ? 'preview-active' : ''}`} onClick={() => setExpandedField(expandedField === i ? null : i)}>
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
                      className={`config-field-card ${expandedField === index ? 'expanded' : ''} ${draggedIndex === index ? 'dragging' : ''}`}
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
                                onChange={(e) => updateConfigField(index, 'key', e.target.value.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, ''))}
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

      <style jsx>{`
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
      `}</style>
    </div>
  );
}
