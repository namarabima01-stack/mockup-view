// Auto-generated Dashboard Configuration Page
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { getCurrentYear } from '../../config/app.config';

// ⚙️ FIELDS - Dikonfigurasi via Dashboard Builder
const FIELDS = [
  {
    "key": "nama",
    "label": "Nama Lengkap",
    "type": "text",
    "hint": "Masukkan nama lengkap",
    "required": true,
    "options": []
  }
];

const DEFAULT_FORM = {
  "nama": ""
};

// 🔄 Last Updated: 2025-12-24T03:51:33.157Z
export default function Dashboard_dawdwaPage() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [hasLoaded, setHasLoaded] = useState(false);
  const searchInputRef = useRef(null);

  const [form, setForm] = useState(DEFAULT_FORM);

  // Load entries from localStorage (fallback)
  useEffect(() => {
    if (hasLoaded) return;
    
    const saved = localStorage.getItem('dashboard_dawdwa_entries');
    if (saved) {
      try {
        setEntries(JSON.parse(saved));
      } catch (e) {
        console.error('Error loading entries:', e);
      }
    }
    setHasLoaded(true);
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

      let updatedEntries;
      
      if (editingEntry) {
        updatedEntries = entries.map(e => e.id === editingEntry.id ? payload : e);
      } else {
        updatedEntries = [payload, ...entries];
      }
      
      setEntries(updatedEntries);
      localStorage.setItem('dashboard_dawdwa_entries', JSON.stringify(updatedEntries));
      
      alert(editingEntry ? '✅ Data berhasil diupdate!' : '✅ Data berhasil disimpan!');
      resetForm();
      setIsModalOpen(false);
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

  const handleDelete = (entryId) => {
    if (!confirm('Yakin hapus?')) return;
    const updated = entries.filter(e => e.id !== entryId);
    setEntries(updated);
    localStorage.setItem('dashboard_dawdwa_entries', JSON.stringify(updated));
    alert('✅ Dihapus!');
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
    <div className="dashboard-root">
      {/* HEADER */}
      <div className="dashboard-header">
        <h1 className="dashboard-title">📊 dawdwa</h1>
        <p className="dashboard-subtitle">dawdaw</p>
      </div>

      {/* STATS */}
      <section className="stats-section">
        <div className="stat-card">
          <div className="stat-number">{dashboardStats.totalData}</div>
          <div className="stat-label">Total Data</div>
          <div className="stat-icon">📈</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{dashboardStats.thisMonth}</div>
          <div className="stat-label">Bulan Ini</div>
          <div className="stat-icon">📅</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{dashboardStats.thisYear}</div>
          <div className="stat-label">Tahun Ini</div>
          <div className="stat-icon">🎯</div>
        </div>
      </section>

      {/* ACTION BUTTON */}
      <div className="action-bar">
        <button className="btn-add" onClick={() => { resetForm(); setIsModalOpen(true); }}>
          ✨ Tambah Data Baru
        </button>
      </div>

      {/* SEARCH */}
      <div className="search-section">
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
        </div>
        <div className="result-info">
          {searchText ? `Ditemukan ${filteredEntries.length} dari ${entries.length} data` : `Total: ${entries.length} data`}
        </div>
      </div>

      {/* TABLE */}
      <div className="table-section">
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
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <span className="modal-icon">📝</span>
                <div>
                  <h3>{editingEntry ? 'Edit Data' : 'Tambah Data Baru'}</h3>
                  <p className="modal-subtitle">
                    {editingEntry ? 'Edit data yang sudah ada' : 'Tambahkan data baru ke dalam sistem'}
                  </p>
                </div>
              </div>
              <button className="close-btn" onClick={() => setIsModalOpen(false)}>✕</button>
            </div>
            
            <form onSubmit={handleSubmit} className="modal-body form-grid">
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
                      placeholder={`Masukkan ${field.label}...`}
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
                      placeholder={`Masukkan ${field.label}...`}
                    />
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
                <button type="submit" className="btn-submit" disabled={loading}>
                  {loading ? '⏳ Menyimpan...' : (editingEntry ? '💾 Update' : '➕ Simpan')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style jsx>{`
        .dashboard-root {
          min-height: 100vh;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          padding: 32px 20px;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }

        .dashboard-header {
          text-align: center;
          margin-bottom: 40px;
          padding: 40px;
          background: rgba(255,255,255,0.15);
          border-radius: 24px;
          backdrop-filter: blur(15px);
          border: 1px solid rgba(255,255,255,0.25);
          box-shadow: 0 8px 32px rgba(0,0,0,0.15);
        }

        .dashboard-title {
          font-size: 42px;
          font-weight: 900;
          color: white;
          margin: 0 0 8px 0;
          text-shadow: 0 4px 20px rgba(0,0,0,0.2);
        }

        .dashboard-subtitle {
          font-size: 16px;
          color: rgba(255,255,255,0.9);
          margin: 0;
          letter-spacing: 0.5px;
        }

        .stats-section {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 20px;
          margin-bottom: 40px;
        }

        .stat-card {
          background: rgba(255,255,255,0.95);
          border-radius: 16px;
          padding: 28px;
          box-shadow: 0 8px 32px rgba(0,0,0,0.1);
          position: relative;
          overflow: hidden;
          transition: all 0.3s ease;
        }

        .stat-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 12px 40px rgba(0,0,0,0.15);
        }

        .stat-card::before {
          content: '';
          position: absolute;
          top: 0;
          right: 0;
          width: 100px;
          height: 100px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          opacity: 0.1;
          border-radius: 50%;
          transform: translate(40%, -40%);
        }

        .stat-number {
          font-size: 32px;
          font-weight: 800;
          color: #667eea;
          margin-bottom: 8px;
        }

        .stat-label {
          font-size: 14px;
          color: #9ca3af;
          margin-bottom: 12px;
          text-transform: uppercase;
          letter-spacing: 1px;
        }

        .stat-icon {
          font-size: 24px;
          position: absolute;
          top: 20px;
          right: 20px;
          opacity: 0.6;
        }

        .action-bar {
          margin-bottom: 24px;
          display: flex;
          justify-content: flex-end;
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

        .search-section {
          background: rgba(255,255,255,0.95);
          border-radius: 16px;
          padding: 20px;
          margin-bottom: 24px;
          box-shadow: 0 8px 24px rgba(0,0,0,0.1);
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
          padding: 14px 48px;
          border: 2px solid #e5e7eb;
          border-radius: 12px;
          font-size: 15px;
          transition: all 0.3s;
        }

        .search-input:focus {
          outline: none;
          border-color: #667eea;
          box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
        }

        .result-info {
          font-size: 14px;
          color: #9ca3af;
          text-align: right;
        }

        .table-section {
          background: rgba(255,255,255,0.95);
          border-radius: 16px;
          padding: 24px;
          box-shadow: 0 8px 24px rgba(0,0,0,0.1);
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

        .action-cell {
          display: flex;
          gap: 8px;
        }

        .btn-icon {
          padding: 8px 12px;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          font-size: 16px;
          transition: all 0.2s;
        }

        .btn-icon.edit {
          background: #3b82f6;
          color: white;
        }

        .btn-icon.delete {
          background: #ef4444;
          color: white;
        }

        .btn-icon:hover {
          transform: scale(1.1);
        }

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

        .modal-header {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          padding: 24px 32px;
          border-radius: 20px 20px 0 0;
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 16px;
        }

        .modal-title {
          display: flex;
          align-items: flex-start;
          gap: 16px;
          flex: 1;
        }

        .modal-icon {
          font-size: 32px;
          flex-shrink: 0;
          margin-top: 4px;
        }

        .modal-title h3 {
          margin: 0 0 4px 0;
          font-size: 20px;
          font-weight: 700;
        }

        .modal-subtitle {
          font-size: 13px;
          opacity: 0.9;
          margin: 0;
        }

        .close-btn {
          background: rgba(255,255,255,0.2);
          border: none;
          color: white;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          cursor: pointer;
          font-size: 18px;
          transition: background 0.2s;
          flex-shrink: 0;
        }

        .close-btn:hover {
          background: rgba(255,255,255,0.3);
        }

        .modal-body {
          padding: 32px;
        }

        .form-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 0;
        }

        .form-field {
          margin-bottom: 28px;
          display: flex;
          flex-direction: column;
        }

        .form-field:last-child {
          margin-bottom: 0;
        }

        .form-field label {
          display: block;
          margin-bottom: 8px;
          font-weight: 600;
          color: #374151;
          font-size: 14px;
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
          font-weight: 500;
        }

        .form-input {
          width: 100%;
          padding: 12px 16px;
          border: 2px solid #e5e7eb;
          border-radius: 10px;
          font-size: 14px;
          transition: border-color 0.3s;
          font-family: inherit;
        }

        .form-input:focus {
          outline: none;
          border-color: #667eea;
          box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
        }

        .form-input[type="textarea"] {
          resize: vertical;
          min-height: 100px;
        }

        .modal-footer {
          display: flex;
          gap: 12px;
          justify-content: flex-end;
          padding: 20px 32px;
          border-top: 1px solid #e5e7eb;
          background: #f9fafb;
          border-radius: 0 0 20px 20px;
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
          .stats-section {
            grid-template-columns: 1fr;
          }

          .dashboard-title {
            font-size: 28px;
          }

          .action-bar {
            justify-content: center;
          }

          .modal-content {
            max-width: 100%;
          }
        }
      `}</style>
    </div>
  );
}
