import fs from 'fs';
import path from 'path';

// API khusus untuk generate dashboard dengan style Glassmorphism + Tab Dashboard/Rekap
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
    // Dashboard feature toggles dari user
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

  // Konfigurasi dashboard features
  const dashboardConfig = {
    showCharts,
    showEvidence,
    showRecentEntries,
    showMonitoring,
    statusOptions: Array.isArray(statusOptions) ? statusOptions : ['Pending', 'Done'],
    enableFileUpload
  };

  try {
    // Generate page file dengan template Glassmorphism
    const pageFilePath = path.join(process.cwd(), 'pages', `${routeName}.js`);
    const pageContent = generateGlassDashboardTemplate(pageName, icon, routeName, pageId, entryFields, dashboardConfig);
    fs.writeFileSync(pageFilePath, pageContent);

    // Generate API file
    const apiDir = path.join(process.cwd(), 'pages', 'api', 'custom-pages');
    if (!fs.existsSync(apiDir)) {
      fs.mkdirSync(apiDir, { recursive: true });
    }
    
    const apiFilePath = path.join(apiDir, `${pageId}.js`);
    const apiContent = generateAPIFile(pageId, entryFields);
    fs.writeFileSync(apiFilePath, apiContent);

    res.status(200).json({
      success: true,
      pageFile: `pages/${routeName}.js`,
      apiFile: `pages/api/custom-pages/${pageId}.js`
    });
  } catch (error) {
    console.error('Generation error:', error);
    res.status(500).json({ error: error.message });
  }
}

// Export template generator untuk digunakan oleh update-page-config.js
export function generateGlassDashboardTemplate(pageName, icon, routeName, pageId, entryFields, dashboardConfig) {
  const { showCharts = true, showEvidence = true, showRecentEntries = true, showMonitoring = true, statusOptions = ['Pending', 'Done'], enableFileUpload = true } = dashboardConfig || {};
  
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

  // Generate status options string
  const statusOptionsStr = JSON.stringify(statusOptions);

  return `import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend } from 'recharts';

// Dashboard Configuration
const DASHBOARD_CONFIG = {
  showCharts: ${showCharts},
  showEvidence: ${showEvidence},
  showRecentEntries: ${showRecentEntries},
  showMonitoring: ${showMonitoring},
  statusOptions: ${statusOptionsStr},
  enableFileUpload: ${enableFileUpload}
};

const FIELDS = [
${fieldsArray}
];

const DEFAULT_FORM = {
${defaultFormInit}
};

const statusColors = {
  Pending: '#f59e0b',
  Done: '#10b981',
  'In Progress': '#3b82f6',
  Cancelled: '#ef4444'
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

// Helper function to convert file to base64
const toBase64 = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = (error) => reject(error);
  });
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
  const [currentView, setCurrentView] = useState('dashboard');
  const [viewingFile, setViewingFile] = useState(null);
  const [file, setFile] = useState(null);
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [expandedField, setExpandedField] = useState(null);
  const [chartField, setChartField] = useState('status'); // Field untuk chart - bisa dipilih
  const searchInputRef = useRef(null);

  const [form, setForm] = useState(DEFAULT_FORM);

  // File change handler
  const onFileChange = useCallback((e) => {
    setFile(e.target.files[0] || null);
  }, []);

  // Get available fields for chart (select & text fields work best)
  const chartableFields = useMemo(() => {
    const fields = [{ key: 'status', label: 'Status', options: DASHBOARD_CONFIG.statusOptions }];
    FIELDS.forEach(f => {
      if (f.type === 'select' && f.options) {
        fields.push({ key: f.key, label: f.label, options: f.options });
      } else if (f.type === 'text' || f.type === 'number') {
        // For text/number fields, get unique values from entries
        const uniqueValues = [...new Set(entries.map(e => e[f.key]).filter(Boolean))];
        if (uniqueValues.length > 0 && uniqueValues.length <= 20) {
          fields.push({ key: f.key, label: f.label, options: uniqueValues });
        }
      }
    });
    return fields;
  }, [entries]);

  // Dynamic chart data based on selected field
  const chartData = useMemo(() => {
    const selectedField = chartableFields.find(f => f.key === chartField);
    if (!selectedField) {
      return DASHBOARD_CONFIG.statusOptions.map(status => ({
        name: status,
        value: entries.filter(e => e.status === status).length
      }));
    }
    return (selectedField.options || []).map(option => ({
      name: String(option),
      value: entries.filter(e => String(e[chartField]) === String(option)).length
    }));
  }, [entries, chartField, chartableFields]);

  const pieData = useMemo(() => {
    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];
    return chartData.map((item, idx) => ({
      ...item,
      fill: statusColors[item.name] || colors[idx % colors.length]
    }));
  }, [chartData]);

  // Get all files from entries with proper URL handling
  const allFiles = useMemo(() => {
    const files = [];
    entries.forEach((entry) => {
      if (entry.files && Array.isArray(entry.files)) {
        entry.files.forEach(fileItem => {
          const fileName = getFileName(fileItem);
          const fileUrl = getFileUrl(fileItem);
          files.push({
            name: fileName,
            url: fileUrl,
            fromEntry: entry[FIELDS[0]?.key] || 'Entry',
            type: 'Evidence'
          });
        });
      }
    });
    return files;
  }, [entries]);

  // Export Excel function
  const handleExportExcel = useCallback(() => {
    const url = \`/api/export-custom-excel?pageId=${pageId}\`;
    window.open(url, '_blank');
  }, []);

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
    if (currentView === 'rekap' && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [currentView]);

  const onChangeField = useCallback((key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      // Build files array - only include NEW files with base64 data
      const newFiles = [];
      
      if (file) {
        const base64 = await toBase64(file);
        newFiles.push({ name: file.name, dataBase64: base64.split(',')[1] });
      }

      const method = editingEntry ? 'PUT' : 'POST';
      const entryData = {
        ...form,
        id: editingEntry?.id || Date.now().toString(),
        createdAt: editingEntry?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      // Only send files array if there are new files to upload
      if (newFiles.length > 0) {
        entryData.files = newFiles;
      }
      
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

  const handleEdit = (entry) => {
    setEditingEntry(entry);
    setForm(entry);
    setFile(null);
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

  const filteredEntries = useMemo(() => {
    if (!searchText) return entries;
    
    return entries.filter(entry => {
      return FIELDS.some(field => {
        const value = entry[field.key];
        return value && value.toString().toLowerCase().includes(searchText.toLowerCase());
      });
    });
  }, [entries, searchText]);

  const handleSaveConfig = async () => {
    if (!confirm('Yakin ingin mengubah konfigurasi kolom? Halaman akan direload.')) return;
    
    setLoading(true);
    try {
      const res = await fetch('/api/update-page-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageId: \`${pageId}\`,
          entryFields: configFields,
          pageName: \`${pageName}\`,
          routeName: \`${routeName}\`,
          pageType: 'dashboard',
          dashboardConfig: DASHBOARD_CONFIG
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
    setConfigFields([...configFields, {
      key: 'field_' + Date.now(),
      label: 'Field Baru',
      type: 'text',
      hint: '',
      required: false
    }]);
    setExpandedField(configFields.length);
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

  const removeConfigField = (index) => {
    setConfigFields(configFields.filter((_, i) => i !== index));
    setExpandedField(null);
  };

  const updateConfigField = (index, field, value) => {
    const updated = [...configFields];
    updated[index] = { ...updated[index], [field]: value };
    setConfigFields(updated);
  };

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

  return (
    <div className="app-root">
      <div className="nav-tabs">
        <button
          className={\`nav-tab \${currentView === 'dashboard' ? 'active' : ''}\`}
          onClick={() => setCurrentView('dashboard')}
        >
          🏠 Dashboard
        </button>
        <button
          className={\`nav-tab \${currentView === 'rekap' ? 'active' : ''}\`}
          onClick={() => setCurrentView('rekap')}
        >
          📋 Rekap Data
        </button>
      </div>

      {currentView === 'dashboard' && (
        <div className="dashboard-view">
          <header className="main-header">
            <h1>${icon} ${pageName}</h1>
            <div className="subtitle">Kelola dan pantau data ${pageName.toLowerCase()} dengan mudah</div>
          </header>
          
          {DASHBOARD_CONFIG.showMonitoring && (
          <div className="monitoring-section">
            <h2 className="section-title">📊 Status Real-Time</h2>
            <div className="monitoring-grid">
              <div className="monitoring-card total-card">
                <div className="card-header-mini">
                  <div className="card-icon total-icon">📊</div>
                  <div className="card-label">Total Entri</div>
                </div>
                <div className="card-value">{entries.length}</div>
              </div>

              {DASHBOARD_CONFIG.statusOptions.map((status, idx) => (
                <div key={idx} className={\`monitoring-card \${status.toLowerCase().replace(/\\s+/g, '-')}-card\`}>
                  <div className="card-header-mini">
                    <div className="card-icon">{status === 'Done' ? '✅' : status === 'Pending' ? '⏳' : '📋'}</div>
                    <div className="card-label">{status}</div>
                  </div>
                  <div className="card-value">{entries.filter(e => e.status === status).length}</div>
                </div>
              ))}
            </div>
          </div>
          )}

          {DASHBOARD_CONFIG.showCharts && (
            <div className="charts-section">
              {/* Chart Field Selector */}
              <div className="chart-controls">
                <label className="chart-control-label">📊 Analisis Berdasarkan:</label>
                <select 
                  value={chartField} 
                  onChange={(e) => setChartField(e.target.value)}
                  className="chart-field-select"
                >
                  {chartableFields.map(f => (
                    <option key={f.key} value={f.key}>{f.label}</option>
                  ))}
                </select>
              </div>
              
              <div className="charts-row">
              <section className="card chart-card">
                <h3>📈 Grafik {chartableFields.find(f => f.key === chartField)?.label || 'Data'}</h3>
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="name" stroke="#374151" />
                      <YAxis stroke="#374151" />
                      <Tooltip contentStyle={{ background: 'rgba(255, 255, 255, 0.95)', border: '1px solid #e5e7eb', borderRadius: '8px' }} />
                      <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                        {pieData.map((entry, index) => (
                          <Cell key={\`cell-\${index}\`} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="card chart-card">
                <h3>🥧 Distribusi {chartableFields.find(f => f.key === chartField)?.label || 'Data'}</h3>
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => \`\${name}: \${(percent * 100).toFixed(0)}%\`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={\`cell-\${index}\`} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>
            </div>
          )}

          {DASHBOARD_CONFIG.showRecentEntries && (
            <section className="card">
              <h3>🕒 Entri Terbaru</h3>
              <div className="recent-list">
                {entries.slice(0, 5).map((r, i) => (
                  <div
                    key={r.id || i}
                    className="recent-item"
                    style={{ borderLeft: \`4px solid \${statusColors[r.status] || '#6b7280'}\` }}
                  >
                    <div className="recent-avatar" style={{ background: statusColors[r.status] || '#6b7280' }}>
                      {r.status === 'Done' ? '✅' : r.status === 'Pending' ? '⏳' : '📄'}
                    </div>
                    <div className="recent-content">
                      <div className="recent-title">{r[FIELDS[0]?.key] || 'Tanpa judul'}</div>
                      <div className="recent-meta">
                        {r.createdAt ? new Date(r.createdAt).toLocaleDateString('id-ID') : 'Tanpa tanggal'}
                      </div>
                      <div
                        className="recent-status"
                        style={{ color: statusColors[r.status] || '#6b7280' }}
                      >
                        {r.status || 'Status belum ditentukan'}
                      </div>
                    </div>
                  </div>
                ))}
                {entries.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '40px', color: '#9ca3af' }}>
                    Belum ada entri. Tambahkan data baru di tab "Rekap Data".
                  </div>
                )}
              </div>
            </section>
          )}

          {DASHBOARD_CONFIG.showEvidence && (
            <section className="card">
              <h3>📂 Evidence Files</h3>
              <div className="folder-grid">
                {allFiles.length === 0 ? (
                  <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px', color: '#9ca3af', fontStyle: 'italic' }}>
                    Belum ada file yang di-upload.
                  </div>
                ) : (
                  allFiles.map((file, index) => (
                    <div key={index} className="folder-item-card" style={{ cursor: 'pointer' }} onClick={() => setViewingFile({ name: file.name, url: file.url || getFileUrl(file.name) })}>
                      <div className="folder-item-icon">📄</div>
                      <div className="folder-item-name" style={{ fontSize: '14px', fontWeight: '600' }}>{file.name}</div>
                      <div className="folder-item-type" style={{ fontSize: '12px', color: '#6b7280' }}>{file.fromEntry}</div>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {currentView === 'rekap' && (
        <div className="rekap-view">
          <header className="main-header">
            <h1>${icon} ${pageName}</h1>
            <div className="subtitle">Kelola data ${pageName.toLowerCase()} dengan mudah dan efisien</div>
          </header>

          <div className="actions-section">
            <button className="btn-config" onClick={() => setIsConfigModalOpen(true)}>
              <span>⚙️</span>
              <span>Konfigurasi Kolom</span>
            </button>
            <button className="btn-primary" onClick={() => { setForm(DEFAULT_FORM); setEditingEntry(null); setIsModalOpen(true); }}>
              <span>✨</span>
              <span>Tambah Data Baru</span>
            </button>
            <button className="btn-export" onClick={handleExportExcel}>
              <span>📥</span>
              <span>Export Excel</span>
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

          <section className="card rekap-card">
            <div className="card-header">
              <div>
                <h3>📊 Data ${pageName} ({filteredEntries.length})</h3>
              </div>
            </div>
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
                    {DASHBOARD_CONFIG.enableFileUpload && <th>📎 Files</th>}
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEntries.length === 0 ? (
                    <tr>
                      <td colSpan={FIELDS.length + (DASHBOARD_CONFIG.enableFileUpload ? 3 : 2)} style={{ textAlign: 'center', padding: '40px' }}>
                        Belum ada data. Klik tombol "Tambah Data Baru" untuk menambahkan.
                      </td>
                    </tr>
                  ) : (
                    filteredEntries.map((entry, idx) => (
                      <tr key={entry.id}>
                        <td className="number-cell">{idx + 1}</td>
                        {FIELDS.map(field => {
                          const raw = entry[field.key] || '';
                          if (field.type === 'file' && raw) {
                            return (
                              <td key={field.key} className="files-cell">
                                <button 
                                  className="file-link-btn"
                                  onClick={() => setViewingFile({ name: getFileName(raw), url: getFileUrl(raw) })}
                                  title="Klik untuk preview"
                                >
                                  📎 {getFileName(raw).length > 30 ? getFileName(raw).substring(0, 30) + '...' : getFileName(raw)}
                                </button>
                              </td>
                            );
                          }
                          const text = raw.toString();
                          const short = text.length > 80 ? \`\${text.substring(0, 80)}...\` : (text || '-');
                          return <td key={field.key}>{short}</td>;
                        })}
                        {/* Files column for evidence files */}
                        {DASHBOARD_CONFIG.enableFileUpload && (
                          <td className="files-cell">
                            {(entry.files || []).length > 0 ? (
                              <div className="files-list">
                                {entry.files.map((fileItem, fileIdx) => {
                                  const fileName = getFileName(fileItem);
                                  const fileUrl = getFileUrl(fileItem);
                                  return (
                                    <button
                                      key={fileIdx}
                                      className="file-link-btn"
                                      onClick={() => setViewingFile({ name: fileName, url: fileUrl })}
                                      title="Klik untuk preview"
                                    >
                                      📎 {fileName.length > 25 ? fileName.substring(0, 25) + '...' : fileName}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="no-files">-</span>
                            )}
                          </td>
                        )}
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
        </div>
      )}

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
                            formData.append('prefix', \`field-${pageId}\`);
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
                          <button 
                            type="button"
                            className="file-preview-btn"
                            onClick={() => setViewingFile({ name: form[field.key], url: \`/uploads/\${form[field.key]}\` })}
                            style={{ background: 'transparent', border: 'none', color: '#059669', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
                          >
                            📎 {form[field.key]}
                          </button>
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

              {/* File Evidence Upload Section - controlled by enableFileUpload */}
              {DASHBOARD_CONFIG.enableFileUpload && (
                <div className="form-field">
                  <label>📎 Upload File Evidence</label>
                  <input
                    type="file"
                    onChange={onFileChange}
                    className="form-input"
                  />
                  {file && (
                    <div style={{ marginTop: '8px', fontSize: '14px', color: '#10b981' }}>
                      ✅ File dipilih: {file.name}
                    </div>
                  )}
                  {editingEntry?.files?.length > 0 && (
                    <div style={{ marginTop: '12px', padding: '12px', background: '#f0f9ff', borderRadius: '8px' }}>
                      <div style={{ fontSize: '13px', fontWeight: '600', marginBottom: '8px', color: '#0369a1' }}>
                        📁 File yang sudah ada:
                      </div>
                      {editingEntry.files.map((fileName, idx) => {
                        const fName = typeof fileName === 'string' ? fileName : fileName.name;
                        return (
                          <div key={idx} style={{ fontSize: '13px', padding: '4px 0' }}>
                            <a href={\`/uploads/\${fName}\`} target="_blank" rel="noopener noreferrer" style={{ color: '#0369a1', textDecoration: 'underline' }}>
                              📄 {fName}
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
              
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

      {/* FILE VIEWER MODAL */}
      {viewingFile && (
        <div className="modal-overlay" onClick={() => setViewingFile(null)}>
          <div className="modal-content file-viewer-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📎 {viewingFile.name}</h3>
              <button className="close-btn" onClick={() => setViewingFile(null)}>✕</button>
            </div>
            <div className="modal-body file-viewer-body">
              <div className="file-preview">
                <iframe 
                  src={viewingFile.url} 
                  style={{ width: '100%', height: '600px', border: 'none', borderRadius: '8px' }}
                  title={viewingFile.name}
                />
              </div>
              <div className="file-actions">
                <a 
                  href={viewingFile.url} 
                  download={viewingFile.name}
                  className="btn-download"
                >
                  💾 Download File
                </a>
                <a 
                  href={viewingFile.url} 
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-open"
                >
                  🔗 Buka di Tab Baru
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx global>{\`
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', sans-serif;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          min-height: 100vh;
        }

        .app-root {
          min-height: 100vh;
          padding: 20px;
        }

        .nav-tabs {
          display: flex;
          gap: 12px;
          margin-bottom: 30px;
          justify-content: center;
        }

        .nav-tab {
          background: rgba(255, 255, 255, 0.1);
          border: 2px solid rgba(255, 255, 255, 0.2);
          color: white;
          padding: 14px 36px;
          border-radius: 12px;
          font-size: 16px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          backdrop-filter: blur(10px);
          text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }

        .nav-tab:hover {
          background: rgba(255, 255, 255, 0.2);
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
        }

        .nav-tab.active {
          background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
          border-color: transparent;
          box-shadow: 0 8px 24px rgba(240, 147, 251, 0.5);
          transform: translateY(-2px);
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
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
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

        .btn-export {
          background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%);
          color: white;
          border: none;
          padding: 16px 36px;
          border-radius: 14px;
          font-size: 17px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
          box-shadow: 0 8px 28px rgba(34, 197, 94, 0.5);
          display: inline-flex;
          align-items: center;
          gap: 12px;
          letter-spacing: 0.3px;
          text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }

        .btn-export:hover {
          transform: translateY(-3px) scale(1.03);
          box-shadow: 0 12px 36px rgba(34, 197, 94, 0.7);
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

        /* File Viewer Modal Styles */
        .file-viewer-modal {
          max-width: 900px !important;
        }

        .file-viewer-body {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }

        .file-preview {
          background: #f3f4f6;
          border-radius: 12px;
          overflow: hidden;
          border: 1px solid #e5e7eb;
        }

        .file-actions {
          display: flex;
          gap: 12px;
          justify-content: center;
          flex-wrap: wrap;
        }

        .btn-download, .btn-open {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 12px 24px;
          border-radius: 10px;
          font-weight: 700;
          font-size: 14px;
          text-decoration: none;
          transition: all 0.3s ease;
          cursor: pointer;
        }

        .btn-download {
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
          color: white;
        }

        .btn-download:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
        }

        .btn-open {
          background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
          color: white;
        }

        .btn-open:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
        }

        /* Files List and File Link Button */
        .files-list {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .file-link-btn {
          background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
          border: 1px solid #a7f3d0;
          color: #059669;
          padding: 6px 12px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          text-align: left;
          transition: all 0.2s ease;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 200px;
        }

        .file-link-btn:hover {
          background: linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%);
          transform: translateY(-1px);
          box-shadow: 0 2px 8px rgba(16, 185, 129, 0.2);
        }

        .files-cell {
          min-width: 150px;
        }

        .no-files {
          color: #9ca3af;
          font-style: italic;
          font-size: 13px;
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

        /* Quick Add Section */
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

        /* Preview Section */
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

        /* Fields Container */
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

        /* Field Card */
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

        /* Expanded Field Card */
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

        /* Add Field Button Modern */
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

        /* Config Footer */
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

        /* Monitoring Cards */
        .monitoring-section {
          margin-bottom: 32px;
        }

        .section-title {
          color: white;
          font-size: 24px;
          font-weight: 700;
          margin-bottom: 20px;
          text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }

        .monitoring-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 20px;
        }

        .monitoring-card {
          background: #ffffff;
          border-radius: 16px;
          padding: 24px;
          text-align: center;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
          border: 1px solid #e5e7eb;
        }

        .card-header-mini {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin-bottom: 12px;
        }

        .card-icon {
          font-size: 24px;
        }

        .card-label {
          font-size: 14px;
          font-weight: 600;
          color: #6b7280;
        }

        .card-value {
          font-size: 36px;
          font-weight: 800;
          color: #111827;
        }

        .total-card { border-top: 4px solid #3b82f6; }
        .pending-card { border-top: 4px solid #f59e0b; }
        .done-card { border-top: 4px solid #10b981; }
        .in-progress-card { border-top: 4px solid #3b82f6; }
        .cancelled-card { border-top: 4px solid #ef4444; }

        /* Charts Section */
        .charts-section {
          margin-bottom: 24px;
        }

        .chart-controls {
          display: flex;
          align-items: center;
          gap: 16px;
          padding: 20px 24px;
          background: rgba(255, 255, 255, 0.95);
          border-radius: 16px;
          margin-bottom: 20px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
          border: 1px solid #e5e7eb;
        }

        .chart-control-label {
          font-size: 15px;
          font-weight: 700;
          color: #374151;
        }

        .chart-field-select {
          padding: 10px 16px;
          border-radius: 10px;
          border: 2px solid #e5e7eb;
          background: white;
          font-size: 14px;
          font-weight: 600;
          color: #374151;
          cursor: pointer;
          min-width: 200px;
          transition: all 0.3s ease;
        }

        .chart-field-select:hover {
          border-color: #3b82f6;
        }

        .chart-field-select:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.15);
        }

        .charts-row {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
          gap: 24px;
        }

        .chart-card {
          min-height: 380px;
        }

        .chart-container {
          height: 300px;
        }

        /* Recent Entries */
        .recent-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .recent-item {
          display: flex;
          align-items: flex-start;
          gap: 16px;
          padding: 16px;
          background: #f9fafb;
          border-radius: 12px;
          transition: all 0.3s ease;
        }

        .recent-item:hover {
          background: #f3f4f6;
          transform: translateX(4px);
        }

        .recent-avatar {
          width: 40px;
          height: 40px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 18px;
          color: white;
          flex-shrink: 0;
        }

        .recent-content {
          flex: 1;
        }

        .recent-title {
          font-size: 15px;
          font-weight: 600;
          color: #111827;
          margin-bottom: 4px;
        }

        .recent-meta {
          font-size: 13px;
          color: #6b7280;
          margin-bottom: 4px;
        }

        .recent-status {
          font-size: 13px;
          font-weight: 600;
        }

        /* Folder Grid for Evidence */
        .folder-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
          gap: 16px;
        }

        .folder-item-card {
          background: #f9fafb;
          border: 2px solid #e5e7eb;
          border-radius: 12px;
          padding: 20px;
          text-align: center;
          transition: all 0.3s ease;
        }

        .folder-item-card:hover {
          border-color: #3b82f6;
          background: #eff6ff;
          transform: translateY(-4px);
          box-shadow: 0 8px 24px rgba(59, 130, 246, 0.15);
        }

        .folder-item-icon {
          font-size: 36px;
          margin-bottom: 10px;
        }

        .folder-item-name {
          font-size: 14px;
          font-weight: 600;
          color: #111827;
          word-break: break-word;
        }

        .folder-item-type {
          font-size: 12px;
          color: #6b7280;
          margin-top: 4px;
        }
      \`}</style>
    </div>
  );
}
`;
}

function generateAPIFile(pageId, entryFields) {
  return `import fs from 'fs';
import path from 'path';

export const config = {
  api: { bodyParser: { sizeLimit: '20mb' } }
};

const dataFile = path.join(process.cwd(), 'data', 'entries', '${pageId}.json');
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');

function ensureDataFile() {
  const dir = path.dirname(dataFile);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify([], null, 2));
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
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
      const body = req.body || {};
      
      // Handle file uploads if present (base64)
      const filesOut = [];
      if (Array.isArray(body.files)) {
        for (const f of body.files) {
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

      const newEntry = { ...body };
      if (filesOut.length > 0) newEntry.files = filesOut;

      entries.push(newEntry);
      writeEntries(entries);
      return res.status(201).json(newEntry);
    }

    if (req.method === 'PUT') {
      const body = req.body || {};
      
      // Handle file uploads if present (base64)
      const filesOut = [];
      if (Array.isArray(body.files)) {
        for (const f of body.files) {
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

      const updatedEntry = { ...body };
      if (filesOut.length > 0) updatedEntry.files = filesOut;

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
`;
}