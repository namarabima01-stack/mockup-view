import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useRouter } from 'next/router';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend } from 'recharts';
import { getCurrentYear } from '../config/app.config';

// Status colors untuk berbagai status
const STATUS_COLORS = {
  'Open': '#f59e0b',
  'Closure': '#10b981',
  'Pending': '#f59e0b',
  'Done': '#10b981',
  'Disetujui': '#10b981',
  'Dalam Proses': '#3b82f6',
  'Ditolak': '#ef4444',
  'Draft': '#6b7280',
  'Final': '#10b981'
};

const STATUS_ICONS = {
  'Open': '⏳',
  'Closure': '✅',
  'Pending': '⏳',
  'Done': '✅',
  'Disetujui': '✅',
  'Dalam Proses': '🔄',
  'Ditolak': '❌',
  'Draft': '📝',
  'Final': '🎯'
};

// Helper function to normalize file URL
const getFileUrl = (fileData) => {
  if (!fileData) return '';
  if (typeof fileData === 'string') {
    if (fileData.startsWith('/uploads/')) return fileData;
    if (fileData.startsWith('http')) return fileData;
    return `/uploads/${fileData}`;
  }
  if (fileData.url) {
    if (fileData.url.startsWith('/uploads/')) return fileData.url;
    if (fileData.url.startsWith('http')) return fileData.url;
    return `/uploads/${fileData.url}`;
  }
  if (fileData.name) {
    if (fileData.name.startsWith('/uploads/')) return fileData.name;
    return `/uploads/${fileData.name}`;
  }
  return '';
};

// Helper function to get file name
const getFileName = (fileData) => {
  if (!fileData) return '';
  if (typeof fileData === 'string') {
    return fileData.replace(/^\/uploads\//, '');
  }
  if (fileData.name) {
    return fileData.name.replace(/^\/uploads\//, '');
  }
  return '';
};

export default function DynamicPage({ pageConfig }) {
  const router = useRouter();
  const [entries, setEntries] = useState([]);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [currentView, setCurrentView] = useState('home');
  const [filterStatus, setFilterStatus] = useState('All');
  const [hasLoaded, setHasLoaded] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [viewingFile, setViewingFile] = useState(null);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [configEntryFields, setConfigEntryFields] = useState([]);
  const [configDashboardFields, setConfigDashboardFields] = useState([]);
  const searchInputRef = useRef(null);

  // Extract fields from pageConfig
  const [entryFields, setEntryFields] = useState(pageConfig?.config?.entryFields || []);
  const [dashboardFields, setDashboardFields] = useState(pageConfig?.config?.dashboardFields || []);
  const hasDashboard = pageConfig?.config?.hasDashboard !== false;

  // Debug logging untuk melihat konfigurasi
  useEffect(() => {
    console.log('📋 DynamicPage Config:', {
      pageId: pageConfig?.id,
      pageName: pageConfig?.name,
      entryFields: entryFields,
      dashboardFields: dashboardFields,
      hasDashboard: hasDashboard
    });
  }, [pageConfig, entryFields, dashboardFields, hasDashboard]);

  // Generate default form from entryFields
  const defaultForm = useMemo(() => {
    const form = {};
    entryFields.forEach(field => {
      const fieldKey = field.key || field.id;
      const fieldId = field.id;
      
      const defaultValue = field.type === 'select' && field.options?.length > 0 
        ? field.options[0] 
        : '';
      
      // Set value for both key and id
      if (fieldKey) form[fieldKey] = defaultValue;
      if (fieldId && fieldId !== fieldKey) form[fieldId] = defaultValue;
    });
    return form;
  }, [entryFields]);

  const [form, setForm] = useState(defaultForm);

  // Helper function untuk update form field
  const updateFormField = (field, value) => {
    const updates = {};
    const fieldKey = field.key || field.id;
    const fieldId = field.id;
    
    updates[fieldKey] = value;
    if (fieldId && fieldId !== fieldKey) {
      updates[fieldId] = value;
    }
    
    setForm(prev => ({ ...prev, ...updates }));
  };

  // Helper function untuk get form field value
  const getFormFieldValue = (field) => {
    const fieldKey = field.key || field.id;
    const fieldId = field.id;
    return form[fieldKey] || form[fieldId] || '';
  };

  // Load entries from API
  useEffect(() => {
    if (hasLoaded || !pageConfig?.id) return;
    
    const fetchEntries = async () => {
      try {
        const res = await fetch(`/api/custom-pages/entries?pageId=${pageConfig.id}`);
        if (res.ok) {
          const data = await res.json();
          setEntries(data);
          localStorage.setItem(`entries_${pageConfig.id}`, JSON.stringify(data));
        } else {
          const saved = localStorage.getItem(`entries_${pageConfig.id}`);
          if (saved) {
            setEntries(JSON.parse(saved));
          }
        }
      } catch (error) {
        console.error('Error fetching entries:', error);
        const saved = localStorage.getItem(`entries_${pageConfig.id}`);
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
  }, [hasLoaded, pageConfig]);

  // Auto-focus search
  useEffect(() => {
    if (currentView === 'rekap' && searchInputRef.current && document.activeElement !== searchInputRef.current) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [currentView]);

  // Calculate dashboard stats
  const dashboardStats = useMemo(() => {
    const stats = {};
    
    dashboardFields.forEach(field => {
      if (field.type === 'count') {
        stats[field.id] = entries.length;
      } else if (field.type === 'status-count') {
        // Count by status field
        const statusField = entryFields.find(f => f.type === 'select' && f.name.toLowerCase().includes('status'));
        if (statusField) {
          const filtered = entries.filter(e => e[statusField.id] === field.name);
          stats[field.id] = filtered.length;
        }
      }
    });
    
    return stats;
  }, [entries, dashboardFields, entryFields]);

  // Chart data
  const chartData = useMemo(() => {
    const statusField = entryFields.find(f => f.type === 'select' && f.name.toLowerCase().includes('status'));
    if (!statusField) return [];
    
    const grouped = {};
    entries.forEach(entry => {
      const status = entry[statusField.id] || 'Unknown';
      grouped[status] = (grouped[status] || 0) + 1;
    });
    
    return Object.keys(grouped).map(status => ({
      name: status,
      value: grouped[status],
      color: STATUS_COLORS[status] || '#6b7280'
    }));
  }, [entries, entryFields]);

  // All files from entries
  const allFiles = useMemo(() => {
    const files = [];
    entries.forEach(entry => {
      entryFields.forEach(field => {
        if (field.type === 'file' && entry[field.id]) {
          const fileValue = entry[field.id];
          const firstField = entryFields[0];
          const fileName = getFileName(fileValue);
          
          files.push({
            name: fileName,
            url: getFileUrl(fileValue),
            fromEntry: firstField ? entry[firstField.id] : 'Tanpa judul',
            type: field.name
          });
        }
      });
    });
    
    return files.sort((a, b) => {
      const entryA = entries.find(e => 
        entryFields.some(f => f.type === 'file' && 
          (typeof e[f.id] === 'string' ? e[f.id] : e[f.id]?.name) === a.name)
      );
      const entryB = entries.find(e => 
        entryFields.some(f => f.type === 'file' && 
          (typeof e[f.id] === 'string' ? e[f.id] : e[f.id]?.name) === b.name)
      );
      const dateA = new Date(entryA?.updatedAt || entryA?.createdAt || 0);
      const dateB = new Date(entryB?.updatedAt || entryB?.createdAt || 0);
      return dateB - dateA;
    });
  }, [entries, entryFields]);

  // Filtered entries
  const filteredEntries = useMemo(() => {
    let filtered = entries;
    
    // Filter by status
    if (filterStatus !== 'All') {
      const statusField = entryFields.find(f => f.type === 'select' && f.name.toLowerCase().includes('status'));
      if (statusField) {
        filtered = filtered.filter(e => e[statusField.id] === filterStatus);
      }
    }
    
    // Filter by search
    if (searchText) {
      const searchLower = searchText.toLowerCase();
      filtered = filtered.filter(entry => {
        return Object.values(entry).some(value => 
          value && value.toString().toLowerCase().includes(searchLower)
        );
      });
    }
    
    return filtered;
  }, [entries, filterStatus, searchText, entryFields]);

  // File upload handler
  const handleFileChange = async (e, fieldId) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;
    
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('pageId', pageConfig.id);
      formData.append('fieldId', fieldId);
      
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      
      if (res.ok) {
        const data = await res.json();
        setForm(prev => ({ ...prev, [fieldId]: data.filePath }));
      } else {
        alert('Upload gagal');
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('Terjadi kesalahan saat upload');
    }
  };

  // Submit entry
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const method = editingEntry ? 'PUT' : 'POST';
      const endpoint = editingEntry 
        ? `/api/custom-pages/entries?pageId=${pageConfig.id}&id=${editingEntry.id}`
        : `/api/custom-pages/entries?pageId=${pageConfig.id}`;
      
      // Normalize data untuk menyimpan dengan field.key
      const normalizedData = {};
      entryFields.forEach(field => {
        const fieldKey = field.key || field.id;
        const fieldId = field.id;
        const value = form[fieldKey] || form[fieldId] || '';
        
        // Simpan dengan key (preferred) dan id (backward compatibility)
        normalizedData[fieldKey] = value;
        if (fieldId && fieldId !== fieldKey) {
          normalizedData[fieldId] = value;
        }
      });
      
      const entryData = {
        ...normalizedData,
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
        localStorage.setItem(`entries_${pageConfig.id}`, JSON.stringify(updatedEntries));
        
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
  const handleDelete = async (entryId) => {
    if (!confirm('Yakin ingin menghapus data ini?')) return;
    
    try {
      const res = await fetch(`/api/custom-pages/entries?pageId=${pageConfig.id}&id=${entryId}`, {
        method: 'DELETE'
      });
      
      if (res.ok) {
        const updated = entries.filter(e => e.id !== entryId);
        setEntries(updated);
        localStorage.setItem(`entries_${pageConfig.id}`, JSON.stringify(updated));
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
  const handleEdit = (entry) => {
    setEditingEntry(entry);
    // Normalize form data untuk edit
    const normalizedForm = {};
    entryFields.forEach(field => {
      const fieldKey = field.key || field.id;
      const fieldId = field.id;
      const value = entry[fieldKey] || entry[fieldId] || '';
      
      normalizedForm[fieldKey] = value;
      if (fieldId && fieldId !== fieldKey) {
        normalizedForm[fieldId] = value;
      }
    });
    setForm(normalizedForm);
    setIsModalOpen(true);
  };

  // Export to CSV
  const handleExport = () => {
    if (filteredEntries.length === 0) {
      alert('Tidak ada data untuk diexport');
      return;
    }
    
    const headers = entryFields.map(f => f.name).join(',');
    const rows = filteredEntries.map(entry => 
      entryFields.map(f => `"${entry[f.id] || ''}"`).join(',')
    );
    
    const csv = [headers, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${pageConfig.name}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  // Export to Excel
  const handleExportExcel = async () => {
    try {
      const res = await fetch(`/api/export-custom-excel?pageId=${pageConfig.id}`);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Export failed');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${pageConfig.name}_${new Date().toISOString().split('T')[0]}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export Excel error:', error);
      alert('Gagal export Excel: ' + error.message);
    }
  };

  // Open config modal
  const openConfigModal = () => {
    setConfigEntryFields([...entryFields]);
    setConfigDashboardFields([...dashboardFields]);
    setIsConfigModalOpen(true);
  };

  // Save configuration
  const saveConfiguration = async () => {
    try {
      const res = await fetch(`/api/custom-pages/config?pageId=${pageConfig.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dashboardFields: configDashboardFields,
          entryFields: configEntryFields
        })
      });

      if (res.ok) {
        setEntryFields(configEntryFields);
        setDashboardFields(configDashboardFields);
        setIsConfigModalOpen(false);
        alert('Konfigurasi berhasil disimpan! 🎉');
      } else {
        alert('Gagal menyimpan konfigurasi');
      }
    } catch (error) {
      console.error('Save config error:', error);
      alert('Terjadi kesalahan saat menyimpan');
    }
  };

  // Add entry field
  const addEntryField = () => {
    const newField = {
      id: `field_${Date.now()}`,
      name: 'Field Baru',
      type: 'text',
      required: false
    };
    setConfigEntryFields([...configEntryFields, newField]);
  };

  // Remove entry field
  const removeEntryField = (fieldId) => {
    setConfigEntryFields(configEntryFields.filter(f => f.id !== fieldId));
  };

  // Update entry field
  const updateEntryField = (fieldId, key, value) => {
    setConfigEntryFields(configEntryFields.map(f => 
      f.id === fieldId ? { ...f, [key]: value } : f
    ));
  };

  // Get unique status values
  const statusOptions = useMemo(() => {
    const statusField = entryFields.find(f => f.type === 'select' && f.name.toLowerCase().includes('status'));
    if (!statusField) return [];
    
    const unique = new Set();
    entries.forEach(entry => {
      if (entry[statusField.id]) {
        unique.add(entry[statusField.id]);
      }
    });
    
    return ['All', ...Array.from(unique)];
  }, [entries, entryFields]);

  if (!pageConfig) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div className="app-root">
      {/* HOME VIEW - Dashboard */}
      {currentView === 'home' && (
        <>
          <header className="main-header">
            <h1>Dashboard {pageConfig.icon} {pageConfig.name}</h1>
            <div className="subtitle">Kelola dan pantau data {pageConfig.name} serta aktivitas terkait</div>
          </header>

          {hasDashboard && (
            <>
              <div className="monitoring-section">
                <h2 className="section-title">📊 Monitoring Status Real-Time</h2>
                <div className="monitoring-grid">
                  {dashboardFields.map(field => (
                    <div key={field.id} className="monitoring-card">
                      <div className="card-header-mini">
                        <div className="card-icon">{field.icon}</div>
                        <div className="card-label">{field.name}</div>
                      </div>
                      <div className="card-value">{dashboardStats[field.id] || 0}</div>
                    </div>
                  ))}
                </div>
              </div>

              {chartData.length > 0 && (
                <section className="card chart-card">
                  <h3>📈 Grafik Distribusi Status</h3>
                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis dataKey="name" stroke="#374151" />
                        <YAxis stroke="#374151" />
                        <Tooltip 
                          contentStyle={{ 
                            background: 'rgba(255, 255, 255, 0.95)', 
                            border: '1px solid #e5e7eb',
                            borderRadius: '8px' 
                          }} 
                        />
                        <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                          {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              )}

              <section className="card">
                <h3>🕒 Entri Terbaru</h3>
                <div className="recent-list">
                  {entries.slice(0, 5).map((entry, index) => {
                    const firstField = entryFields[0];
                    const statusField = entryFields.find(f => f.type === 'select');
                    const title = firstField ? entry[firstField.id] : 'Tanpa judul';
                    const status = statusField ? entry[statusField.id] : '';
                    
                    return (
                      <div
                        key={entry.id || index}
                        className="recent-item"
                        style={{ borderLeft: `4px solid ${STATUS_COLORS[status] || '#6b7280'}` }}
                      >
                        <div className="recent-avatar" style={{ background: STATUS_COLORS[status] || '#6b7280' }}>
                          {STATUS_ICONS[status] || '📄'}
                        </div>
                        <div className="recent-content">
                          <div className="recent-title">{title || 'Tanpa judul'}</div>
                          <div className="recent-meta">
                            {new Date(entry.createdAt).toLocaleDateString('id-ID')}
                          </div>
                          {status && (
                            <div
                              className="recent-status"
                              style={{ color: STATUS_COLORS[status] || '#6b7280' }}
                            >
                              {status}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="card">
                <h3>📂 Files</h3>
                <div className="folder-grid">
                  {allFiles.length === 0 ? (
                    <div style={{ 
                      gridColumn: '1 / -1', 
                      textAlign: 'center', 
                      padding: '40px', 
                      color: '#9ca3af', 
                      fontStyle: 'italic' 
                    }}>
                      Belum ada file yang di-upload.
                    </div>
                  ) : (
                    allFiles.map((fileItem, index) => (
                      <div 
                        key={index} 
                        className="folder-item-card" 
                        style={{ cursor: 'pointer' }}
                        onClick={() => setViewingFile({ name: getFileName(fileItem), url: fileItem.url || getFileUrl(fileItem.name) })}
                      >
                        <div className="folder-item-icon">📄</div>
                        <div className="folder-item-name" style={{ fontSize: '14px', fontWeight: '600' }}>
                          {getFileName(fileItem)}
                        </div>
                        <div className="folder-item-type" style={{ fontSize: '12px', color: '#6b7280' }}>
                          {fileItem.fromEntry}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </>
          )}

          <div className="action-buttons">
            <button className="primary-action-btn" onClick={() => setIsModalOpen(true)}>
              ➕ Tambah Data Baru
            </button>
            <button className="secondary-action-btn" onClick={() => setCurrentView('rekap')}>
              📋 Lihat Semua Data
            </button>
            <button className="config-btn" onClick={openConfigModal}>
              ⚙️ Konfigurasi
            </button>
            <button className="back-btn" onClick={() => router.push('/')}>
              ← Kembali
            </button>
          </div>
        </>
      )}

      {/* REKAP VIEW - Data Table */}
      {currentView === 'rekap' && (
        <>
          <div className="rekap-header">
            <h1 className="rekap-title">Rekap {pageConfig.name} {getCurrentYear()}</h1>
            <button className="back-to-home-btn" onClick={() => setCurrentView('home')}>
              ← Kembali ke Dashboard
            </button>
          </div>

          <div className="rekap-controls">
            <div className="search-filter-section">
              <input
                ref={searchInputRef}
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="🔍 Cari data..."
                className="search-input"
              />
              
              {statusOptions.length > 1 && (
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="filter-select"
                >
                  {statusOptions.map(status => (
                    <option key={status} value={status}>
                      {status === 'All' ? '📊 Semua Status' : `${STATUS_ICONS[status] || '📌'} ${status}`}
                    </option>
                  ))}
                </select>
              )}
              
              <button className="add-btn" onClick={() => setIsModalOpen(true)}>
                ➕ Tambah Data
              </button>
              
              <button className="export-btn" onClick={handleExport}>
                📥 Export CSV
              </button>
              
              <button className="btn-export" onClick={handleExportExcel}>
                📊 Export Excel
              </button>
            </div>
          </div>

          <div className="data-table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  {entryFields.map(field => (
                    <th key={field.id || field.key}>{field.label || field.name}</th>
                  ))}
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td colSpan={entryFields.length + 2} className="empty-cell">
                      Belum ada data. Klik "Tambah Data" untuk menambahkan.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((entry, idx) => (
                    <tr key={entry.id}>
                      <td>{idx + 1}</td>
                      {entryFields.map(field => {
                        const fieldKey = field.id || field.key;
                        const fieldValue = entry[fieldKey] || entry[field.key] || entry[field.id];
                        return (
                          <td key={fieldKey}>
                            {field.type === 'file' && fieldValue ? (
                              <button 
                                className="file-view-btn"
                                onClick={() => setViewingFile({ name: getFileName(fieldValue), url: getFileUrl(fieldValue) })}
                              >
                                📎 Lihat File
                              </button>
                            ) : field.type === 'select' ? (
                              <span className={`status-badge status-${fieldValue?.toLowerCase().replace(/\s/g, '-')}`}>
                                {STATUS_ICONS[fieldValue] || '📌'} {fieldValue}
                              </span>
                            ) : (
                              fieldValue || '-'
                            )}
                          </td>
                        );
                      })}
                      <td>
                        <div className="action-btns">
                          <button className="edit-btn" onClick={() => handleEdit(entry)}>✏️</button>
                          <button className="delete-btn" onClick={() => handleDelete(entry.id)}>🗑️</button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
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
              {entryFields.map(field => (
                <div key={field.id || field.key} className="form-field">
                  <label>
                    {field.label || field.name} {field.required && <span className="required">*</span>}
                    {field.hint && <span className="field-hint-indicator" title={field.hint}>💡</span>}
                  </label>
                  
                  {field.type === 'textarea' ? (
                    <textarea
                      value={getFormFieldValue(field)}
                      onChange={(e) => updateFormField(field, e.target.value)}
                      required={field.required}
                      className="form-textarea"
                      rows={4}
                      placeholder={field.hint || `Masukkan ${field.label || field.name}`}
                    />
                  ) : field.type === 'select' ? (
                    <select
                      value={getFormFieldValue(field)}
                      onChange={(e) => updateFormField(field, e.target.value)}
                      required={field.required}
                      className="form-select"
                    >
                      {field.options?.map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  ) : field.type === 'date' ? (
                    <input
                      type="date"
                      value={getFormFieldValue(field)}
                      onChange={(e) => updateFormField(field, e.target.value)}
                      required={field.required}
                      className="form-input"
                    />
                  ) : field.type === 'number' ? (
                    <input
                      type="number"
                      value={getFormFieldValue(field)}
                      onChange={(e) => updateFormField(field, e.target.value)}
                      required={field.required}
                      className="form-input"
                      placeholder={field.hint || `Masukkan ${field.label || field.name}`}
                    />
                  ) : field.type === 'file' ? (
                    <div className="file-upload">
                      <input
                        type="file"
                        onChange={(e) => handleFileChange(e, field.key || field.id)}
                        className="file-input"
                      />
                      {getFormFieldValue(field) && (
                        <div className="file-preview">
                          📎 File: {getFormFieldValue(field).split('/').pop()}
                        </div>
                      )}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={getFormFieldValue(field)}
                      onChange={(e) => updateFormField(field, e.target.value)}
                      required={field.required}
                      className="form-input"
                      placeholder={field.hint || `Masukkan ${field.label || field.name}`}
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

      {/* FILE VIEWER MODAL - Modern Design */}
      {viewingFile && (
        <div className="modal-overlay" onClick={() => setViewingFile(null)}>
          <div className="modal-content file-viewer-modal-modern" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header file-viewer-header">
              <div className="file-header-info">
                <span className="file-header-icon">📎</span>
                <div className="file-header-text">
                  <h3>Preview File</h3>
                  <p className="file-subtitle">{(() => {
                    const fileName = typeof viewingFile === 'string' 
                      ? viewingFile.split('/').pop()
                      : (viewingFile?.name || 'File');
                    return fileName;
                  })()}</p>
                </div>
              </div>
              <button className="close-btn close-btn-modern" onClick={() => setViewingFile(null)}>✕</button>
            </div>
            <div className="modal-body file-viewer-body-modern">
              {(() => {
                const fileUrl = typeof viewingFile === 'string' 
                  ? (viewingFile.startsWith('/') ? viewingFile : `/uploads/${viewingFile}`)
                  : (viewingFile?.url || viewingFile?.name ? `/uploads/${viewingFile.name}` : '');
                const fileName = typeof viewingFile === 'string' 
                  ? viewingFile.split('/').pop()
                  : (viewingFile?.name || 'File');
                const fileExt = fileName.split('.').pop()?.toLowerCase();
                const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(fileExt);
                const isPdf = fileExt === 'pdf';
                
                return (
                  <div className="file-viewer-container">
                    {/* File Type Badge */}
                    <div className="file-type-badge">
                      <span className="file-type-icon">
                        {isImage ? '🖼️' : isPdf ? '📄' : '📁'}
                      </span>
                      <span className="file-type-text">
                        {fileExt?.toUpperCase() || 'FILE'}
                      </span>
                    </div>
                    
                    {/* Preview Area */}
                    <div className="file-preview-area">
                      {isImage ? (
                        <img 
                          src={fileUrl} 
                          alt={fileName} 
                          className="file-preview-image"
                          onError={(e) => {
                            e.target.style.display = 'none';
                            e.target.nextSibling.style.display = 'flex';
                          }}
                        />
                      ) : null}
                      <iframe 
                        src={fileUrl} 
                        style={{ 
                          width: '100%', 
                          height: isImage ? '0' : '500px', 
                          border: 'none', 
                          borderRadius: '12px',
                          display: isImage ? 'none' : 'block'
                        }}
                        title={fileName}
                      />
                      <div className="file-error-fallback" style={{ display: 'none' }}>
                        <span className="error-icon">⚠️</span>
                        <p>Preview tidak tersedia</p>
                      </div>
                    </div>
                    
                    {/* File Info Card */}
                    <div className="file-info-card">
                      <div className="file-info-item">
                        <span className="info-label">📁 Nama File</span>
                        <span className="info-value">{fileName}</span>
                      </div>
                      <div className="file-info-item">
                        <span className="info-label">📋 Tipe</span>
                        <span className="info-value">{fileExt?.toUpperCase() || 'Unknown'}</span>
                      </div>
                    </div>
                    
                    {/* Action Buttons */}
                    <div className="file-viewer-actions-modern">
                      <a 
                        href={fileUrl} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="file-action-btn btn-view"
                      >
                        <span className="btn-icon">🔗</span>
                        <span>Buka di Tab Baru</span>
                      </a>
                      <a 
                        href={fileUrl} 
                        download={fileName} 
                        className="file-action-btn btn-download-modern"
                      >
                        <span className="btn-icon">💾</span>
                        <span>Download File</span>
                      </a>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* CONFIG MODAL - Modern Design */}
      {isConfigModalOpen && (
        <div className="modal-overlay" onClick={() => setIsConfigModalOpen(false)}>
          <div className="modal-content config-modal-modern" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header config-modal-header">
              <div className="config-header-title">
                <span className="config-header-icon">⚙️</span>
                <div>
                  <h3>Konfigurasi Kolom Data</h3>
                  <p className="config-subtitle">Sesuaikan kolom entry sesuai kebutuhan Anda</p>
                </div>
              </div>
              <button className="close-btn close-btn-modern" onClick={() => setIsConfigModalOpen(false)}>✕</button>
            </div>
            
            <div className="modal-body config-body-modern">
              {/* Section: Entry Fields */}
              <div className="config-section-modern">
                <div className="config-section-header-modern">
                  <div className="config-icon-wrap">
                    <span className="config-icon">📝</span>
                    <div className="config-icon-glow"></div>
                  </div>
                  <div className="config-section-title">
                    <h4>Kolom Form Entry</h4>
                    <p>Konfigurasi field untuk form input data</p>
                  </div>
                </div>

                <div className="fields-container-modern">
                  <div className="fields-list-modern">
                    {configEntryFields.map((field, index) => (
                      <div key={field.id} className="field-card-modern">
                        <div className="field-card-header">
                          <span className="field-number-badge">{index + 1}</span>
                          <input
                            type="text"
                            value={field.name}
                            onChange={(e) => updateEntryField(field.id, 'name', e.target.value)}
                            placeholder="Nama Kolom"
                            className="field-name-input-modern"
                          />
                          <button 
                            className="field-remove-btn-modern" 
                            onClick={() => removeEntryField(field.id)}
                            title="Hapus Kolom"
                          >
                            🗑️
                          </button>
                        </div>
                        
                        <div className="field-card-body">
                          <div className="field-config-row-modern">
                            <div className="field-config-item-modern">
                              <label>Tipe</label>
                              <select
                                value={field.type}
                                onChange={(e) => updateEntryField(field.id, 'type', e.target.value)}
                                className="field-type-select-modern"
                              >
                                <option value="text">📝 Text</option>
                                <option value="textarea">📄 Textarea</option>
                                <option value="select">📋 Select</option>
                                <option value="date">📅 Date</option>
                                <option value="number">🔢 Number</option>
                                <option value="file">📎 File Upload</option>
                              </select>
                            </div>
                            <div className="field-config-item-modern">
                              <label className="field-required-toggle">
                                <input
                                  type="checkbox"
                                  checked={field.required || false}
                                  onChange={(e) => updateEntryField(field.id, 'required', e.target.checked)}
                                />
                                <span className="toggle-slider"></span>
                                <span className="toggle-label">Wajib diisi</span>
                              </label>
                            </div>
                          </div>
                          
                          {field.type === 'select' && (
                            <div className="field-options-modern">
                              <label>Opsi Pilihan</label>
                              <input
                                type="text"
                                value={(field.options || []).join(', ')}
                                onChange={(e) => updateEntryField(field.id, 'options', e.target.value.split(',').map(s => s.trim()))}
                                placeholder="Pisahkan dengan koma: Pending, Done, In Progress"
                                className="field-options-input-modern"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Add New Field Button */}
                  <button className="add-field-btn-modern" onClick={addEntryField}>
                    <span className="btn-icon">➕</span>
                    <span>Tambah Kolom Baru</span>
                  </button>
                </div>
              </div>

              {/* Info Box */}
              <div className="config-info-modern">
                <div className="info-icon-wrap">💡</div>
                <div className="info-content">
                  <strong>Tips Penggunaan:</strong>
                  <ul>
                    <li>Gunakan tipe "Select" untuk kolom dengan pilihan terbatas</li>
                    <li>Aktifkan "Wajib diisi" untuk field yang harus ada</li>
                    <li>Untuk file, pengguna bisa upload dokumen pendukung</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="modal-footer config-footer-modern">
              <button className="btn-cancel-modern" onClick={() => setIsConfigModalOpen(false)}>
                ✕ Batal
              </button>
              <button className="btn-save-modern" onClick={saveConfiguration}>
                <span className="btn-icon">💾</span>
                Simpan Konfigurasi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
