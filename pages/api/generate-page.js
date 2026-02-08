import fs from 'fs';
import path from 'path';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { pageName, icon, routeName } = req.body;

  if (!pageName || !routeName) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    // Generate file content with modern design similar to rekap-rcb.js
    const fileContent = `import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { getCurrentYear } from '../config/app.config';

const FIELDS = [
  { key: 'title', label: 'Judul' },
  { key: 'description', label: 'Deskripsi' },
  { key: 'status', label: 'Status' },
  { key: 'date', label: 'Tanggal' }
];

const DEFAULT_FORM = FIELDS.reduce((s, f) => (s[f.key] = '', s), {});
const STATUS_OPTIONS = ['Pending', 'In Progress', 'Done'];

const statusColors = {
  'Pending': '#f59e0b',
  'In Progress': '#3b82f6',
  'Done': '#10b981'
};

const statusIcons = {
  'Pending': '⏳',
  'In Progress': '🔄',
  'Done': '✅'
};

const toBase64 = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = (error) => reject(error);
  });
};

// Helper function to normalize file URL
const getFileUrl = (fileData) => {
  if (!fileData) return '';
  if (typeof fileData === 'string') {
    if (fileData.startsWith('/uploads/')) return fileData;
    if (fileData.startsWith('http')) return fileData;
    return \`/uploads/\${fileData}\`;
  }
  if (fileData.url) {
    if (fileData.url.startsWith('/uploads/')) return fileData.url;
    if (fileData.url.startsWith('http')) return fileData.url;
    return \`/uploads/\${fileData.url}\`;
  }
  if (fileData.name) {
    if (fileData.name.startsWith('/uploads/')) return fileData.name;
    return \`/uploads/\${fileData.name}\`;
  }
  return '';
};

// Helper function to get file name
const getFileName = (fileData) => {
  if (!fileData) return '';
  if (typeof fileData === 'string') {
    return fileData.replace(/^\\/uploads\\//, '');
  }
  if (fileData.name) {
    return fileData.name.replace(/^\\/uploads\\//, '');
  }
  return '';
};

export default function ${pageName.replace(/\s+/g, '')}Page() {
  const [entries, setEntries] = useState([]);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [currentView, setCurrentView] = useState('home');
  const [filterStatus, setFilterStatus] = useState('All');
  const [searchText, setSearchText] = useState('');
  const [hasLoaded, setHasLoaded] = useState(false);
  const [viewingFile, setViewingFile] = useState(null);
  const searchInputRef = useRef(null);

  const defaultForm = useMemo(() => ({
    ...DEFAULT_FORM,
    status: 'Pending'
  }), []);

  const [form, setForm] = useState(defaultForm);

  // Load entries from API
  useEffect(() => {
    if (hasLoaded) return;
    
    const fetchEntries = async () => {
      try {
        const res = await fetch('/api/custom-pages/entries?pageId=${routeName}');
        if (res.ok) {
          const data = await res.json();
          setEntries(data);
          localStorage.setItem('${routeName}Entries', JSON.stringify(data));
        } else {
          const saved = localStorage.getItem('${routeName}Entries');
          if (saved) {
            setEntries(JSON.parse(saved));
          }
        }
      } catch (error) {
        console.error('Error fetching entries:', error);
        const saved = localStorage.getItem('${routeName}Entries');
        if (saved) {
          try {
            setEntries(JSON.parse(saved));
          } catch (e) {
            console.error('Error loading entries from localStorage:', e);
          }
        }
      } finally {
        setHasLoaded(true);
      }
    };
    fetchEntries();
  }, [hasLoaded]);

  // Auto-focus search - only when first entering Rekap view
  useEffect(() => {
    if (currentView === 'rekap' && searchInputRef.current) {
      // Only focus if input is not already focused
      if (document.activeElement !== searchInputRef.current) {
        const timer = setTimeout(() => {
          searchInputRef.current?.focus();
        }, 150);
        return () => clearTimeout(timer);
      }
    }
  }, [currentView]); // Only depends on currentView

  // Get unique values for select fields to create dynamic filters
  const selectFilters = useMemo(() => {
    const filters = {};
    FIELDS.forEach(field => {
      if (field.type === 'select' && field.options) {
        filters[field.key] = field.options;
      }
    });
    return filters;
  }, []);

  // Dynamic filter states
  const [dynamicFilters, setDynamicFilters] = useState({});

  // Filtered entries with search - mirip usulan-aktivitas-infra
  const visible = useMemo(() => {
    return entries.filter(entry => {
      // Apply dynamic filters
      for (const [key, value] of Object.entries(dynamicFilters)) {
        if (value !== 'all' && entry[key] !== value) {
          return false;
        }
      }
      
      // Search functionality - real-time filtering mirip usulan-aktivitas-infra
      if (!searchText.trim()) {
        return true;
      }
      
      const search = searchText.toLowerCase();
      const matchesSearch = FIELDS.some(field => 
        (entry[field.key] || '').toString().toLowerCase().includes(search)
      );
      
      return matchesSearch;
    });
  }, [entries, dynamicFilters, searchText]);

  // Auto-focus search input (only on rekap view)
  useEffect(() => {
    if (currentView === 'rekap' && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [currentView]);

  // Stats calculation based on first select field
  const stats = useMemo(() => {
    const firstSelect = FIELDS.find(f => f.type === 'select');
    const result = {
      total: visible.length
    };
    
    if (firstSelect && firstSelect.options) {
      firstSelect.options.forEach(option => {
        const key = option.toLowerCase().replace(/\s+/g, '');
        result[key] = visible.filter(e => e[firstSelect.key] === option).length;
      });
    }
    
    return result;
  }, [visible]);

  // Chart data
  const chartData = useMemo(() => 
    STATUS_OPTIONS.map(status => ({
      name: status,
      value: visible.filter(e => e.status === status).length,
      color: statusColors[status]
    })).filter(item => item.value > 0)
  , [visible]);

  // File upload handler
  const handleFileChange = async (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('pageId', '${routeName}');
      formData.append('fieldId', 'attachment');

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });

      if (res.ok) {
        const data = await res.json();
        setForm(prev => ({ ...prev, attachment: data.filePath }));
      } else {
        alert('Upload gagal');
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('Terjadi kesalahan saat upload');
    }
  };

  // Submit handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const method = editingEntry ? 'PUT' : 'POST';
      const endpoint = editingEntry
        ? \`/api/custom-pages/entries?pageId=${routeName}&id=\${editingEntry.id}\`
        : \`/api/custom-pages/entries?pageId=${routeName}\`;

      const entryData = {
        ...form,
        id: editingEntry?.id || Date.now().toString(),
        createdAt: editingEntry?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entryData)
      });

      if (res.ok) {
        const updatedEntries = editingEntry
          ? entries.map(e => e.id === editingEntry.id ? entryData : e)
          : [...entries, entryData];

        setEntries(updatedEntries);
        localStorage.setItem('${routeName}Entries', JSON.stringify(updatedEntries));

        setIsModalOpen(false);
        setForm(defaultForm);
        setEditingEntry(null);
        setFile(null);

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

  // Delete entry
  const deleteEntry = async (entryId) => {
    if (!confirm('Yakin ingin menghapus data ini?')) return;

    try {
      const res = await fetch(\`/api/custom-pages/entries?pageId=${routeName}&id=\${entryId}\`, {
        method: 'DELETE'
      });

      if (res.ok) {
        const updated = entries.filter(e => e.id !== entryId);
        setEntries(updated);
        localStorage.setItem('${routeName}Entries', JSON.stringify(updated));
        alert('Data berhasil dihapus!');
      } else {
        alert('Gagal menghapus data');
      }
    } catch (error) {
      console.error('Delete error:', error);
      alert('Terjadi kesalahan');
    }
  };

  // Edit entry
  const editEntry = (entry) => {
    setEditingEntry(entry);
    setForm(entry);
    setIsModalOpen(true);
  };

  // Export to CSV
  const exportToCSV = () => {
    if (visible.length === 0) {
      alert('Tidak ada data untuk diexport');
      return;
    }

    const headers = FIELDS.map(f => f.label).join(',');
    const rows = visible.map(entry =>
      FIELDS.map(f => \`"\${entry[f.key] || ''}"\`).join(',')
    );

    const csv = [headers, ...rows].join('\\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = \`${pageName}_\${new Date().toISOString().split('T')[0]}.csv\`;
    a.click();
  };

  // Export to Excel
  const handleExportExcel = async () => {
    try {
      const res = await fetch(\`/api/export-custom-excel?pageId=${routeName}\`);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Export failed');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = \`${pageName}_\${new Date().toISOString().split('T')[0]}.xlsx\`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export Excel error:', error);
      alert('Gagal export Excel: ' + error.message);
    }
  };

  return (
    <div className="app-root">
      {/* HOME VIEW */}
      {currentView === 'home' && (
        <>
          <header className="main-header">
            <h1>${icon} ${pageName} {getCurrentYear()}</h1>
            <div className="subtitle">Kelola dan pantau data ${pageName}</div>
          </header>

          {/* Dashboard Section - Kosong jika tidak ada konfigurasi */}
          {entries.length === 0 ? (
            <section className="card" style={{ textAlign: 'center', padding: '60px 20px' }}>
              <div style={{ fontSize: '64px', marginBottom: '20px' }}>📊</div>
              <h3 style={{ color: 'white', marginBottom: '10px' }}>Dashboard Kosong</h3>
              <p style={{ color: 'rgba(255,255,255,0.7)', marginBottom: '20px' }}>
                Belum ada data untuk ditampilkan. Mulai tambahkan data pertama Anda!
              </p>
              <button className="primary-action-btn" onClick={() => setIsModalOpen(true)}>
                ➕ Tambah Data Pertama
              </button>
            </section>
          ) : (
            <>
              {/* Recent Entries */}
              <section className="card">
                <h3>🕒 Entri Terbaru</h3>
                <div className="recent-list">
                  {entries.slice(0, 5).map((entry, index) => {
                    const firstField = FIELDS[0];
                    const firstSelectField = FIELDS.find(f => f.type === 'select');
                    const title = entry[firstField?.key] || 'Tanpa judul';
                    const statusValue = firstSelectField ? entry[firstSelectField.key] : '';
                    const statusColor = statusColors[statusValue] || '#6b7280';
                    const statusIcon = statusIcons[statusValue] || '📄';
                    
                    return (
                      <div
                        key={entry.id || index}
                        className="recent-item"
                        style={{ borderLeft: \`4px solid \${statusColor}\` }}
                      >
                        <div className="recent-avatar" style={{ background: statusColor }}>
                          {statusIcon}
                        </div>
                        <div className="recent-content">
                          <div className="recent-title">{title}</div>
                          <div className="recent-meta">
                            {new Date(entry.createdAt).toLocaleDateString('id-ID')}
                          </div>
                          {statusValue && (
                            <div className="recent-status" style={{ color: statusColor }}>
                              {statusValue}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {/* Action Buttons */}
          <div className="action-buttons">
            <button className="primary-action-btn" onClick={() => setIsModalOpen(true)}>
              ➕ Tambah Data Baru
            </button>
            <button className="secondary-action-btn" onClick={() => setCurrentView('rekap')}>
              📋 Lihat Semua Data
            </button>
            <button className="back-btn" onClick={() => window.location.href = '/'}>
              ← Kembali
            </button>
          </div>
        </>
      )}

      {/* REKAP VIEW */}
      {currentView === 'rekap' && (
        <>
          <div className="rekap-header">
            <h1 className="rekap-title">Rekap ${pageName} {getCurrentYear()}</h1>
            <button className="back-to-home-btn" onClick={() => setCurrentView('home')}>
              ← Kembali ke Dashboard
            </button>
          </div>

          {/* Filters */}
          <div className="filters-section">
            <div className="filter-group">
              <label>🔍 Cari Data</label>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Cari data..."
                value={searchText}
                onChange={e => setSearchText(e.target.value)}
                className="filter-input"
                autoComplete="off"
              />
            </div>
            {selectFilters.map(field => (
              <div key={field.key} className="filter-group">
                <label>📊 {field.label}</label>
                <select
                  value={dynamicFilters[field.key] || 'all'}
                  onChange={(e) => setDynamicFilters({
                    ...dynamicFilters,
                    [field.key]: e.target.value
                  })}
                  className="filter-select"
                >
                  <option value="all">Semua {field.label}</option>
                  {field.options.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
            ))}
            <div className="filter-group" style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
              <button className="export-btn" onClick={exportToCSV}>
                📥 Export CSV
              </button>
              <button className="btn-export" onClick={handleExportExcel}>
                📊 Export Excel
              </button>
              <button className="add-btn" onClick={() => setIsModalOpen(true)}>
                ➕ Tambah Data
              </button>
            </div>
          </div>

          {/* Data Table */}
          <section className="card rekap-card">
            <div className="card-header">
              <div>
                <h3>📋 Daftar Entri ({visible.length})</h3>
                <div className="card-subtitle">Kelola dan pantau semua data ${pageName}</div>
              </div>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    {FIELDS.map(field => <th key={field.key}>{field.label}</th>)}
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.length === 0 ? (
                    <tr>
                      <td colSpan={FIELDS.length + 2} style={{ textAlign: 'center', padding: '40px' }}>
                        Belum ada data. Klik "Tambah Data" untuk menambahkan.
                      </td>
                    </tr>
                  ) : (
                    visible.map((entry, i) => (
                      <tr key={entry.id || i}>
                        <td className="number-cell">{i + 1}</td>
                        {FIELDS.map(field => (
                          <td key={field.key}>
                            {field.type === 'select' ? (
                              <span className={\`status-badge status-\${entry[field.key]?.toLowerCase().replace(/\\s/g, '-')}\`}>
                                {statusIcons[entry[field.key]] || '📌'} {entry[field.key]}
                              </span>
                            ) : field.type === 'file' ? (
                              entry[field.key] ? (
                                <button 
                                  className="view-file-btn" 
                                  onClick={() => setViewingFile({ name: getFileName(entry[field.key]), url: getFileUrl(entry[field.key]) })}
                                  title="Lihat file"
                                >
                                  📎 Lihat File
                                </button>
                              ) : '-'
                            ) : (
                              entry[field.key] || '-'
                            )}
                          </td>
                        ))}
                        <td className="action-cell">
                          <button onClick={() => editEntry(entry)} className="edit-btn">✏️ Edit</button>
                          <button onClick={() => deleteEntry(entry.id)} className="delete-btn">🗑️</button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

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
                  <label>{field.label}</label>
                  {field.type === 'textarea' ? (
                    <textarea
                      value={form[field.key] || ''}
                      onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                      className="form-textarea"
                      rows={4}
                      placeholder={\`Masukkan \${field.label}\`}
                    />
                  ) : field.type === 'select' ? (
                    <select
                      value={form[field.key] || ''}
                      onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                      className="form-select"
                    >
                      {field.options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  ) : field.type === 'date' ? (
                    <input
                      type="date"
                      value={form[field.key] || ''}
                      onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                      className="form-input"
                    />
                  ) : field.type === 'file' ? (
                    <div>
                      <input
                        type="file"
                        onChange={handleFileChange}
                        className="form-input"
                      />
                      {form[field.key] && (
                        <div style={{ marginTop: '8px', fontSize: '14px', color: '#10b981' }}>
                          ✓ File terupload: {form[field.key].split('/').pop()}
                        </div>
                      )}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={form[field.key] || ''}
                      onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                      className="form-input"
                      placeholder={\`Masukkan \${field.label}\`}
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
        <div className="file-viewer-modal-modern" onClick={() => setViewingFile(null)}>
          <div className="file-viewer-content-modern" onClick={(e) => e.stopPropagation()}>
            <div className="file-viewer-header-modern">
              <div className="file-info-modern">
                <div className="file-icon-modern">📎</div>
                <div>
                  <div className="file-title-modern">{viewingFile?.name || 'File'}</div>
                  <div className="file-meta-modern">Dokumen lampiran</div>
                </div>
              </div>
              <button className="close-btn-modern" onClick={() => setViewingFile(null)}>✕</button>
            </div>
            <div className="file-viewer-body-modern">
              <iframe
                src={viewingFile?.url}
                className="file-frame-modern"
                title="File Preview"
              />
            </div>
            <div className="file-viewer-footer-modern">
              <a
                href={viewingFile?.url}
                download
                className="btn-download-modern"
              >
                <span className="btn-icon-modern">💾</span>
                <span>Download File</span>
              </a>
              <a
                href={viewingFile?.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-open-modern"
              >
                <span className="btn-icon-modern">🔗</span>
                <span>Buka di Tab Baru</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
`;

    // Write the file
    const pagesDir = path.join(process.cwd(), 'pages');
    const filePath = path.join(pagesDir, `${routeName}.js`);

    // Check if file already exists
    if (fs.existsSync(filePath)) {
      return res.status(409).json({ error: 'File already exists' });
    }

    fs.writeFileSync(filePath, fileContent, 'utf8');

    return res.status(201).json({
      success: true,
      message: 'Page file created successfully',
      filePath: `pages/${routeName}.js`,
      routeName
    });

  } catch (error) {
    console.error('Error generating page:', error);
    return res.status(500).json({ error: 'Failed to generate page file' });
  }
}
