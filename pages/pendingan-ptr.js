import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend } from 'recharts';
import { getCurrentYear } from '../config/app.config';

const FIELDS = [
  { key: 'user', label: 'User' },
  { key: 'usulan', label: 'Usulan' },
  { key: 'aktivitasRCB', label: 'Aktivitas RCB' },
  { key: 'tanggalPromote', label: 'Tanggal Promote' },
  { key: 'pmRaiseBy', label: 'PM / Raise By' },
  { key: 'eksekutor', label: 'Eksekutor' },
  { key: 'picSEM', label: 'PIC SEM' },
  { key: 'evidence', label: 'Evidence' },
  { key: 'status', label: 'Status' }
];

const DEFAULT_FORM = FIELDS.reduce((s, f) => (s[f.key] = '', s), {});
const STATUS_OPTIONS = ['Pending', 'Done'];

const statusColors = {
  Pending: '#f59e0b',
  Done: '#10b981'
};

const statusIcons = {
  Pending: '⏳',
  Done: '✅'
};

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
  
  // Jika sudah berupa path lengkap dengan /uploads/
  if (typeof fileData === 'string') {
    if (fileData.startsWith('/uploads/')) {
      return fileData;
    }
    if (fileData.startsWith('http')) {
      return fileData;
    }
    // Jika hanya nama file
    return `/uploads/${fileData}`;
  }
  
  // Jika berupa object dengan url property
  if (fileData.url) {
    if (fileData.url.startsWith('/uploads/')) {
      return fileData.url;
    }
    return `/uploads/${fileData.url}`;
  }
  
  // Jika berupa object dengan name property
  if (fileData.name) {
    if (fileData.name.startsWith('/uploads/')) {
      return fileData.name;
    }
    return `/uploads/${fileData.name}`;
  }
  
  return '';
};

// Helper untuk mendapatkan nama file dari berbagai format
const getFileName = (fileData) => {
  if (!fileData) return 'Unknown';
  
  if (typeof fileData === 'string') {
    // Hapus /uploads/ prefix jika ada
    return fileData.replace(/^\/uploads\//, '');
  }
  
  if (fileData.name) {
    return fileData.name.replace(/^\/uploads\//, '');
  }
  
  return 'Unknown';
};

export default function PendinganPTR() {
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
        const res = await fetch('/api/pendingan-ptr');
        if (res.ok) {
          const data = await res.json();
          setEntries(data);
          localStorage.setItem('pendinganPTREntries', JSON.stringify(data));
        } else {
          const saved = localStorage.getItem('pendinganPTREntries');
          if (saved) {
            setEntries(JSON.parse(saved));
          }
        }
      } catch (error) {
        console.error('Error fetching entries:', error);
        const saved = localStorage.getItem('pendinganPTREntries');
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

  // Auto-focus search input only when first entering Rekap view
  const hasEnteredRekapRef = useRef(false);
  useEffect(() => {
    if (currentView === 'rekap' && searchInputRef.current && !hasEnteredRekapRef.current) {
      hasEnteredRekapRef.current = true;
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
    if (currentView !== 'rekap') {
      hasEnteredRekapRef.current = false;
    }
  }, [currentView]); // Only re-run when view changes, not on every render

  const saveEntries = useCallback((newEntries) => {
    setEntries(newEntries);
    localStorage.setItem('pendinganPTREntries', JSON.stringify(newEntries));
  }, []);

  const onChangeField = useCallback((key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
  }, []);

  const onFileChange = useCallback((e) => {
    setFile(e.target.files[0] || null);
  }, []);

  const editEntry = useCallback((entry) => {
    setEditingEntry(entry);
    setForm({ ...entry });
    setFile(null);
    setIsModalOpen(true);
  }, []);

  const resetForm = useCallback(() => {
    setForm(defaultForm);
    setFile(null);
    setEditingEntry(null);
  }, [defaultForm]);

  const handleSearchChange = useCallback((e) => {
    setSearchText(e.target.value);
  }, []);

  const onSubmit = useCallback(async (e) => {
    e.preventDefault();
    console.log('🚀 onSubmit called');

    const currentForm = { ...form };

    // Basic validation
    if (!currentForm.user?.trim() || !currentForm.usulan?.trim() || !currentForm.status) {
      alert('Mohon lengkapi field yang wajib: User, Usulan, dan Status');
      return;
    }

    setLoading(true);
    
    try {
      // Prepare files for API - only include files with actual base64 data
      const filesToUpload = [];

      if (file) {
        const base64 = await toBase64(file);
        filesToUpload.push({ name: file.name, dataBase64: base64.split(',')[1] });
      }

      const finalForm = {
        ...currentForm,
        updatedAt: new Date().toISOString()
      };

      // Only include files if there are new files to upload
      if (filesToUpload.length > 0) {
        finalForm.files = filesToUpload;
      }

      console.log('📤 Sending data to API:', editingEntry ? 'PUT' : 'POST');

      let res;
      if (editingEntry) {
        res = await fetch(`/api/pendingan-ptr/${editingEntry.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(finalForm)
        });
      } else {
        // Create new entry - don't send id/createdAt, API will create them
        res = await fetch('/api/pendingan-ptr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(finalForm)
        });
      }

      console.log('📥 API Response status:', res.status);

      if (res.ok) {
        const refreshRes = await fetch('/api/pendingan-ptr');
        if (refreshRes.ok) {
          const data = await refreshRes.json();
          setEntries(data);
          localStorage.setItem('pendinganPTREntries', JSON.stringify(data));
        }
        resetForm();
        setIsModalOpen(false);
        alert(editingEntry ? 'Data berhasil diupdate' : 'Data berhasil dibuat');
      } else {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to save data');
      }
    } catch (err) {
      console.error('❌ Error during submission:', err);
      alert('Error: ' + (err.message || err));
    } finally {
      setLoading(false);
    }
  }, [form, file, editingEntry, resetForm]);

  const deleteEntry = useCallback(async (idToDelete) => {
    if (!idToDelete || idToDelete === undefined || idToDelete === null) {
      alert('ID tidak valid: ' + idToDelete);
      return;
    }
    if (!confirm('Apakah Anda yakin ingin menghapus entri ini?')) return;

    try {
      const res = await fetch(`/api/pendingan-ptr/${idToDelete}`, { 
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (!res.ok) {
        const errorText = await res.text();
        alert(`Gagal menghapus: ${res.status} - ${errorText || 'Unknown error'}`);
        return;
      }
      
      const updatedEntries = entries.filter(entry => String(entry.id) !== String(idToDelete));
      setEntries(updatedEntries);
      localStorage.setItem('pendinganPTREntries', JSON.stringify(updatedEntries));
      
      try {
        const refreshRes = await fetch('/api/pendingan-ptr');
        if (refreshRes.ok) {
          const freshData = await refreshRes.json();
          setEntries(freshData);
          localStorage.setItem('pendinganPTREntries', JSON.stringify(freshData));
        }
      } catch (syncError) {
        console.warn('Could not sync with API, using local update:', syncError);
      }
      
      alert('Data berhasil dihapus');
    } catch (err) {
      console.error('Delete error:', err);
      alert('Error saat menghapus: ' + (err.message || String(err)));
    }
  }, [entries]);

  const visible = useMemo(() => entries.filter(entry => {
    const matchesStatus = filterStatus === 'All' || entry.status === filterStatus;
    
    // Search functionality - real-time filtering mirip usulan-aktivitas-infra
    if (!searchText.trim()) {
      return matchesStatus;
    }
    
    const search = searchText.toLowerCase();
    const matchesSearch = FIELDS.some(field => 
      (entry[field.key] || '').toString().toLowerCase().includes(search)
    );
    
    return matchesStatus && matchesSearch;
  }), [entries, filterStatus, searchText]);

  // Stats untuk Dashboard - menggunakan entries (data lengkap, tidak terfilter)
  const stats = useMemo(() => ({
    total: entries.length,
    pending: entries.filter(e => e.status === 'Pending').length,
    done: entries.filter(e => e.status === 'Done').length
  }), [entries]);

  // Export Excel function
  const handleExportExcel = useCallback(() => {
    const params = new URLSearchParams();
    if (filterStatus !== 'All') params.append('status', filterStatus);
    
    const url = `/api/export-ptr-excel${params.toString() ? '?' + params.toString() : ''}`;
    window.open(url, '_blank');
  }, [filterStatus]);

  const allFiles = useMemo(() => {
    const files = [];
    entries.forEach(entry => {
      (entry.files || []).forEach(fileData => {
        const fileName = getFileName(fileData);
        const fileUrl = getFileUrl(fileData);
        files.push({
          name: fileName,
          url: fileUrl,
          fromEntry: entry.usulan || 'Tanpa judul',
          user: entry.user || 'Unknown',
          type: 'Evidence'
        });
      });
    });
    return files.sort((a, b) => {
      const entryA = entries.find(e => e.files?.some(f => getFileName(f) === a.name));
      const entryB = entries.find(e => e.files?.some(f => getFileName(f) === b.name));
      const dateA = new Date(entryA?.updatedAt || entryA?.createdAt || 0);
      const dateB = new Date(entryB?.updatedAt || entryB?.createdAt || 0);
      return dateB - dateA;
    });
  }, [entries]);

  const HomePage = () => {
    const chartData = [
      { name: 'Pending', value: stats.pending },
      { name: 'Done', value: stats.done }
    ];

    const pieData = [
      { name: 'Pending', value: stats.pending, fill: '#f59e0b' },
      { name: 'Done', value: stats.done, fill: '#10b981' }
    ];

    return (
      <div>
        <header className="main-header">
          <h1>Dashboard Pendingan PTR System</h1>
          <div className="subtitle">Kelola dan pantau aktivitas Pendingan PTR dengan mudah</div>
        </header>

        <div className="monitoring-section">
          <h2 className="section-title">📊 Status Real-Time</h2>
          <div className="monitoring-grid">
            <div className="monitoring-card total-card">
              <div className="card-header-mini">
                <div className="card-icon total-icon">📊</div>
                <div className="card-label">Total Entri</div>
              </div>
              <div className="card-value">{stats.total}</div>
            </div>

            <div className="monitoring-card pending-card">
              <div className="card-header-mini">
                <div className="card-icon pending-icon">⏳</div>
                <div className="card-label">Pending</div>
              </div>
              <div className="card-value">{stats.pending}</div>
            </div>

            <div className="monitoring-card done-card">
              <div className="card-header-mini">
                <div className="card-icon done-icon">✅</div>
                <div className="card-label">Done</div>
              </div>
              <div className="card-value">{stats.done}</div>
            </div>
          </div>
        </div>

        <div className="charts-row">
          <section className="card chart-card">
            <h3>📈 Grafik Status Bar Chart</h3>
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
                      <Cell key={`cell-${index}`} fill={statusColors[entry.name] || '#3b82f6'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="card chart-card">
            <h3>🥧 Distribusi Status Pie Chart</h3>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>

        <section className="card">
          <h3>🕒 Entri Terbaru</h3>
          <div className="recent-list">
            {entries.slice(0, 5).map((r, i) => (
              <div
                key={r.id || i}
                className="recent-item"
                style={{ borderLeft: `4px solid ${statusColors[r.status] || '#6b7280'}` }}
              >
                <div className="recent-avatar" style={{ background: statusColors[r.status] || '#6b7280' }}>
                  {statusIcons[r.status] || '📄'}
                </div>
                <div className="recent-content">
                  <div className="recent-title">{r.usulan || 'Tanpa judul'}</div>
                  <div className="recent-meta">
                    {r.user || 'Unknown'} • {r.tanggalPromote || 'Tanpa tanggal'}
                  </div>
                  <div
                    className="recent-status"
                    style={{
                      color: r.status === 'Done' ? '#10b981' : r.status === 'Pending' ? '#f59e0b' : '#6b7280'
                    }}
                  >
                    {r.status || 'Status belum ditentukan'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <h3>📂 Evidence Files</h3>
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
              allFiles.map((file, index) => (
                <div 
                  key={index} 
                  className="folder-item-card" 
                  style={{ cursor: 'pointer' }}
                  onClick={() => setViewingFile({ name: file.name, url: file.url })}
                >
                  <div className="folder-item-icon">📄</div>
                  <div className="folder-item-name" style={{ fontSize: '14px', fontWeight: '600' }}>
                    {file.name}
                  </div>
                  <div className="folder-item-type" style={{ fontSize: '12px', color: '#6b7280' }}>
                    {file.fromEntry} • {file.user}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    );
  };

  return (
    <div className="app-root">
      <style jsx global>{`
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

        .rekap-header {
          background: rgba(255, 255, 255, 0.2);
        }

        .rekap-title {
          background: linear-gradient(135deg, #ffffff 0%, #f5f5f5 100%);
          background-clip: text;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }

        .rekap-subtitle {
          color: rgba(255, 255, 255, 0.95);
        }

        .monitoring-section {
          margin-bottom: 48px;
          background: rgba(255, 255, 255, 0.08);
          padding: 24px;
          border-radius: 20px;
          border: 1px solid rgba(255, 255, 255, 0.18);
          backdrop-filter: blur(18px);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.18);
        }

        .section-title {
          font-size: 24px;
          font-weight: 800;
          color: white;
          margin-bottom: 28px;
          padding-bottom: 16px;
          border-bottom: 3px solid rgba(255, 255, 255, 0.3);
          display: inline-block;
          text-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
        }

        .monitoring-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 20px;
        }

        .monitoring-card {
          padding: 28px;
          border-radius: 16px;
          backdrop-filter: blur(10px);
          border: 2px solid transparent;
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
          position: relative;
          overflow: hidden;
          cursor: pointer;
        }

        .monitoring-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 4px;
          background: inherit;
          opacity: 0.7;
        }

        .monitoring-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 12px 32px rgba(0, 0, 0, 0.2);
        }

        .total-card {
          background: linear-gradient(135deg, rgba(59, 130, 246, 0.2), rgba(37, 99, 235, 0.2));
          border-color: #3b82f6;
        }

        .total-card:hover {
          background: linear-gradient(135deg, rgba(59, 130, 246, 0.35), rgba(37, 99, 235, 0.35));
          box-shadow: 0 20px 40px rgba(59, 130, 246, 0.35);
        }

        .pending-card {
          background: linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(217, 119, 6, 0.2));
          border-color: #f59e0b;
        }

        .pending-card:hover {
          background: linear-gradient(135deg, rgba(245, 158, 11, 0.35), rgba(217, 119, 6, 0.35));
          box-shadow: 0 20px 40px rgba(245, 158, 11, 0.35);
        }

        .done-card {
          background: linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(5, 150, 105, 0.2));
          border-color: #10b981;
        }

        .done-card:hover {
          background: linear-gradient(135deg, rgba(16, 185, 129, 0.35), rgba(5, 150, 105, 0.35));
          box-shadow: 0 20px 40px rgba(16, 185, 129, 0.35);
        }

        .card-header-mini {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-bottom: 20px;
        }

        .card-icon {
          font-size: 36px;
          width: 56px;
          height: 56px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.15);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        }

        .card-label {
          font-size: 15px;
          font-weight: 700;
          color: #111827;
          text-shadow: none;
        }

        .card-value {
          font-size: 54px;
          font-weight: 900;
          color: #111827;
          text-shadow: none;
          line-height: 1;
        }

        .charts-row {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 24px;
          margin-bottom: 24px;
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

        .card:hover {
          background: #ffffff;
          transform: none;
          box-shadow: none;
        }

        .card h3 {
          margin: 0 0 24px 0;
          font-size: 22px;
          font-weight: 800;
          color: #111827;
          text-shadow: none;
        }

        .chart-card {
          background: #ffffff;
        }

        .chart-card h3 {
          color: #1a1a1a;
          text-shadow: none;
        }

        .chart-container {
          width: 100%;
          height: auto;
        }

        .recent-list {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .recent-item {
          display: flex;
          align-items: center;
          padding: 18px;
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          border-left: 4px solid #3b82f6;
          transition: none;
          cursor: default;
        }

        .recent-item:hover {
          background: #ffffff;
          transform: none;
          box-shadow: none;
        }

        .recent-avatar {
          width: 52px;
          height: 52px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-right: 18px;
          font-size: 22px;
          color: white;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
        }

        .recent-content {
          flex: 1;
        }

        .recent-title {
          font-weight: 700;
          color: #111827;
          margin-bottom: 6px;
          font-size: 15px;
          text-shadow: none;
        }

        .recent-meta {
          font-size: 13px;
          color: #6b7280;
          margin-bottom: 6px;
        }

        .recent-status {
          font-size: 13px;
          font-weight: 700;
        }

        .folder-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 16px;
        }

        .folder-item-card {
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          padding: 16px;
          text-align: center;
          transition: all 0.3s ease;
        }

        .folder-item-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        }

        .folder-item-icon {
          font-size: 32px;
          margin-bottom: 8px;
        }

        .folder-item-name {
          font-weight: 600;
          color: #1a1a1a;
          margin-bottom: 4px;
        }

        .folder-item-type {
          font-size: 12px;
          color: #6b7280;
        }

        .rekap-actions {
          margin-bottom: 32px;
          text-align: center;
          display: flex;
          justify-content: center;
          gap: 16px;
          flex-wrap: wrap;
        }

        .btn-primary {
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

        .btn-primary:hover {
          transform: translateY(-3px) scale(1.03);
          box-shadow: 0 12px 36px rgba(102, 126, 234, 0.7);
        }

        .btn-export {
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
          color: white;
          border: none;
          padding: 16px 36px;
          border-radius: 14px;
          font-size: 17px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
          box-shadow: 0 8px 28px rgba(16, 185, 129, 0.5);
          display: inline-flex;
          align-items: center;
          gap: 12px;
          letter-spacing: 0.3px;
          text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }

        .btn-export:hover {
          transform: translateY(-3px) scale(1.03);
          box-shadow: 0 12px 36px rgba(16, 185, 129, 0.7);
        }

        .btn-icon {
          font-size: 22px;
        }

        .btn-plus {
          font-size: 20px;
          font-weight: 900;
        }

        .filters-section {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 20px;
          margin-bottom: 32px;
          padding: 28px;
          background: rgba(255, 255, 255, 0.15);
          border-radius: 18px;
          backdrop-filter: blur(15px);
          border: 1px solid rgba(255, 255, 255, 0.25);
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
        }

        .filter-group {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .filter-group label {
          font-size: 14px;
          font-weight: 700;
          color: white;
          text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }

        .filter-select {
          padding: 12px 16px;
          border-radius: 10px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          background: rgba(255, 255, 255, 0.95);
          color: #1a1a1a;
          font-size: 14px;
          font-weight: 600;
          backdrop-filter: blur(5px);
          transition: all 0.3s ease;
          cursor: pointer;
        }

        .filter-input {
          padding: 12px 16px;
          border-radius: 10px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          background: rgba(255, 255, 255, 0.95);
          color: #1a1a1a;
          font-size: 14px;
          font-weight: 600;
          backdrop-filter: blur(5px);
          transition: all 0.3s ease;
          width: 100%;
        }

        .filter-input:focus {
          outline: none;
          border-color: #3b82f6;
          background: white;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.2);
        }

        .filter-input::placeholder {
          color: #9ca3af;
        }

        .filter-select:focus {
          outline: none;
          border-color: #3b82f6;
          background: white;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.2);
        }

        .rekap-card {
          background: rgba(255, 255, 255, 0.98);
        }

        .card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 28px;
          padding-bottom: 20px;
          border-bottom: 3px solid #e5e7eb;
        }

        .card-header h3 {
          margin: 0 0 6px 0;
          font-size: 26px;
          font-weight: 900;
          color: #1a1a1a;
          text-shadow: none;
        }

        .card-subtitle {
          margin: 0;
          font-size: 14px;
          color: #6b7280;
          font-weight: 500;
        }

        .table-wrap {
          overflow-x: auto;
          border-radius: 14px;
          background: white;
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
        }

        .table {
          width: 100%;
          border-collapse: collapse;
          font-size: 14px;
        }

        .table th {
          background: linear-gradient(135deg, #3b82f6, #2563eb);
          color: white;
          padding: 18px 14px;
          text-align: left;
          font-weight: 700;
          border-bottom: none;
          position: sticky;
          top: 0;
          z-index: 10;
          font-size: 13px;
          letter-spacing: 0.3px;
          text-transform: uppercase;
        }

        .table td {
          padding: 14px;
          border-bottom: 1px solid #e5e7eb;
          color: #374151;
          background: white;
        }

        .table tr:hover {
          background: #f9fafb;
        }

        .number-cell {
          font-weight: 800;
          color: #1a1a1a;
          text-align: center;
          font-size: 15px;
        }

        .user-cell {
          font-weight: 600;
        }

        .activity-cell {
          font-weight: 700;
          color: #1a1a1a;
        }

        .description-cell {
          max-width: 200px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .date-cell {
          font-weight: 600;
        }

        .status-oc-badge {
          padding: 6px 14px;
          border-radius: 20px;
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          display: inline-block;
        }

        .status-pending {
          background: linear-gradient(135deg, #f59e0b, #d97706);
          color: white;
          box-shadow: 0 2px 8px rgba(245, 158, 11, 0.3);
        }

        .status-done {
          background: linear-gradient(135deg, #10b981, #059669);
          color: white;
          box-shadow: 0 2px 8px rgba(16, 185, 129, 0.3);
        }

        .action-cell {
          text-align: center;
          display: flex;
          gap: 8px;
          justify-content: center;
        }

        .edit-btn, .delete-btn {
          background: linear-gradient(135deg, #f59e0b, #d97706);
          color: white;
          border: none;
          padding: 8px 14px;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.3s ease;
          box-shadow: 0 2px 8px rgba(245, 158, 11, 0.3);
        }

        .edit-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(245, 158, 11, 0.5);
        }

        .delete-btn {
          background: linear-gradient(135deg, #ef4444, #dc2626);
        }

        .delete-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(239, 68, 68, 0.5);
        }

        .files-list {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .file-link {
          background: rgba(59, 130, 246, 0.1);
          color: #3b82f6;
          padding: 4px 8px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
          display: inline-block;
        }

        .no-files {
          color: #9ca3af;
          font-size: 12px;
          font-style: italic;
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
          animation: fadeIn 0.3s ease-out;
        }

        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        .modal-content {
          background: white;
          border-radius: 24px;
          width: 100%;
          max-width: 900px;
          max-height: 90vh;
          overflow-y: auto;
          box-shadow: 0 25px 70px rgba(0, 0, 0, 0.4);
          animation: slideUp 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        }

        @keyframes slideUp {
          from {
            opacity: 0;
            transform: scale(0.95) translateY(30px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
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

        .modal-title {
          display: flex;
          align-items: center;
          gap: 18px;
        }

        .modal-title h3 {
          margin: 0;
          font-size: 28px;
          font-weight: 900;
          text-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
        }

        .modal-subtitle {
          font-size: 14px;
          opacity: 0.95;
          font-weight: 500;
          margin-top: 6px;
        }

        .modal-icon {
          font-size: 42px;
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
          transform: rotate(90deg) scale(1.1);
        }

        .file-viewer-modal {
          background: white;
          border-radius: 16px;
          width: 100%;
          max-width: 1000px;
          max-height: 90vh;
          overflow: hidden;
          box-shadow: 0 25px 70px rgba(0, 0, 0, 0.4);
          animation: slideUp 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .file-viewer-content {
          padding: 24px;
          background: #f9fafb;
          overflow-y: auto;
          max-height: calc(90vh - 100px);
        }

        .form-grid {
          padding: 32px;
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 24px;
        }

        .col {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }

        .form-field {
          display: flex;
          flex-direction: column;
        }

        .form-field label {
          font-size: 14px;
          font-weight: 700;
          margin-bottom: 8px;
          color: #374151;
        }

        .form-input, .form-select, .form-textarea {
          width: 100%;
          padding: 12px 16px;
          border-radius: 10px;
          border: 2px solid #d1d5db;
          background: white;
          color: #374151;
          font-size: 14px;
          transition: all 0.3s ease;
          font-family: inherit;
        }

        .form-textarea {
          min-height: 100px;
          resize: vertical;
        }

        .form-input:focus, .form-select:focus, .form-textarea:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .file-selected {
          margin-top: 8px;
          padding: 8px 14px;
          background: rgba(16, 185, 129, 0.1);
          border: 1px solid rgba(16, 185, 129, 0.3);
          border-radius: 8px;
          color: #10b981;
          font-size: 13px;
          font-weight: 600;
        }

        .modal-footer {
          display: flex;
          justify-content: flex-end;
          gap: 14px;
          padding: 24px 32px;
          border-top: 1px solid #e5e7eb;
          background: #f9fafb;
          border-radius: 0 0 24px 24px;
        }

        .btn-secondary {
          padding: 12px 24px;
          border-radius: 10px;
          border: 2px solid #d1d5db;
          background: white;
          color: #374151;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.3s ease;
        }

        .btn-secondary:hover {
          background: #f3f4f6;
          border-color: #9ca3af;
          transform: translateY(-2px);
        }

        .btn-primary:disabled {
          opacity: 0.6;
          cursor: not-allowed;
          transform: none;
        }
      `}</style>

      <div className="nav-tabs">
        <button
          className={`nav-tab ${currentView === 'home' ? 'active' : ''}`}
          onClick={() => setCurrentView('home')}
        >
          🏠 Dashboard
        </button>
        <button
          className={`nav-tab ${currentView === 'rekap' ? 'active' : ''}`}
          onClick={() => setCurrentView('rekap')}
        >
          📋 Rekap Data
        </button>
      </div>

      {currentView === 'home' && <HomePage />}

      {currentView === 'rekap' && (
        <div>
          <header className="main-header rekap-header">
            <h1 className="rekap-title">Rekap Pendingan PTR {getCurrentYear()}</h1>
            <div className="rekap-subtitle">Kelola dan pantau rekap Pendingan PTR serta aktivitas terkait</div>
          </header>

          <div className="rekap-actions">
            <button onClick={() => setIsModalOpen(true)} className="btn-primary">
              <span className="btn-icon">✨</span>
              <span className="btn-text">Buat Entri Baru</span>
              <span className="btn-plus">+</span>
            </button>
            <button onClick={handleExportExcel} className="btn-export">
              <span className="btn-icon">📥</span>
              <span className="btn-text">Export Excel</span>
            </button>
          </div>

          <div className="filters-section">
            <div className="filter-group">
              <label>🔍 Cari Data</label>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Cari berdasarkan user, usulan, aktivitas, dll..."
                value={searchText}
                onChange={handleSearchChange}
                className="filter-input"
              />
            </div>
            <div className="filter-group">
              <label>✔️📊 Status</label>
              <select
                value={filterStatus}
                onChange={e => setFilterStatus(e.target.value)}
                className="filter-select"
              >
                <option value="All">Semua Status</option>
                <option value="Pending">Pending</option>
                <option value="Done">Done</option>
              </select>
            </div>
          </div>

          <section className="card rekap-card">
            <div className="card-header">
              <div>
                <h3>📋 Daftar Entri ({visible.length})</h3>
                <div className="card-subtitle">Kelola dan pantau semua aktivitas Pendingan PTR</div>
              </div>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>User</th>
                    <th>Usulan</th>
                    <th>Aktivitas RCB</th>
                    <th>Tanggal Promote</th>
                    <th>PM / Raise By</th>
                    <th>Eksekutor</th>
                    <th>PIC SEM</th>
                    <th>Evidence</th>
                    <th>Evidence Files</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.length === 0 ? (
                    <tr>
                      <td colSpan="12" style={{ textAlign: 'center', padding: '40px' }}>
                        Belum ada data. Klik tombol "Buat Entri Baru" untuk menambahkan.
                      </td>
                    </tr>
                  ) : (
                    visible.map((r, i) => (
                      <tr key={r.id || i}>
                        <td className="number-cell">{i + 1}</td>
                        <td>
                          <span className="user-cell">👤 {r.user || 'Unknown'}</span>
                        </td>
                        <td className="activity-cell">{r.usulan || 'Tidak ada usulan'}</td>
                        <td className="description-cell">{r.aktivitasRCB || 'Tidak ada aktivitas'}</td>
                        <td>
                          <span className="date-cell">📅 {r.tanggalPromote || 'Belum ditentukan'}</span>
                        </td>
                        <td>
                          <span className="user-cell">👤 {r.pmRaiseBy || '-'}</span>
                        </td>
                        <td>
                          <span className="user-cell">👤 {r.eksekutor || '-'}</span>
                        </td>
                        <td>
                          <span className="user-cell">👤 {r.picSEM || '-'}</span>
                        </td>
                        <td className="description-cell">{r.evidence || '-'}</td>
                        <td className="files-cell">
                          {(r.files || []).length > 0 ? (
                            <div className="files-list">
                              {r.files.map((u, idx) => {
                                const fileName = getFileName(u);
                                const fileUrl = getFileUrl(u);
                                return (
                                  <button
                                    key={idx}
                                    className="file-link-btn"
                                    onClick={() => setViewingFile({ name: fileName, url: fileUrl })}
                                    title="Klik untuk preview"
                                  >
                                    📎 {fileName}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="no-files">-</span>
                          )}
                        </td>
                        <td>
                          <span
                            className={`status-oc-badge ${
                              r.status === 'Done' ? 'status-done' : 'status-pending'
                            }`}
                          >
                            {r.status || 'Pending'}
                          </span>
                        </td>
                        <td className="action-cell">
                          <button onClick={() => editEntry(r)} className="edit-btn">
                            ✏️ Edit
                          </button>
                          <button onClick={() => deleteEntry(r.id)} className="delete-btn">
                            🗑️
                          </button>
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
              <div className="modal-title">
                <span className="modal-icon">📝</span>
                <div>
                  <h3>{editingEntry ? 'Edit Entry' : 'Buat Entri Baru'}</h3>
                  <p className="modal-subtitle">
                    {editingEntry ? 'Edit data Pendingan PTR' : 'Tambahkan data Pendingan PTR baru ke dalam sistem'}
                  </p>
                </div>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="close-btn">✕</button>
            </div>

            <div className="form-grid">
              <div className="col">
                <div className="form-field">
                  <label>👤 User *</label>
                  <input
                    value={form.user}
                    onChange={e => onChangeField('user', e.target.value)}
                    className="form-input"
                    placeholder="Nama user..."
                  />
                </div>

                <div className="form-field">
                  <label>💡 Usulan *</label>
                  <input
                    value={form.usulan}
                    onChange={e => onChangeField('usulan', e.target.value)}
                    className="form-input"
                    placeholder="Jelaskan usulan..."
                  />
                </div>

                <div className="form-field">
                  <label>📋 Aktivitas RCB</label>
                  <textarea
                    value={form.aktivitasRCB}
                    onChange={e => onChangeField('aktivitasRCB', e.target.value)}
                    className="form-textarea"
                    placeholder="Deskripsikan aktivitas RCB..."
                  />
                </div>

                <div className="form-field">
                  <label>📅 Tanggal Promote</label>
                  <input
                    type="date"
                    value={form.tanggalPromote}
                    onChange={e => onChangeField('tanggalPromote', e.target.value)}
                    className="form-input"
                  />
                </div>

                <div className="form-field">
                  <label>👤 PM / Raise By</label>
                  <input
                    value={form.pmRaiseBy}
                    onChange={e => onChangeField('pmRaiseBy', e.target.value)}
                    className="form-input"
                    placeholder="Nama PM atau Raise By..."
                  />
                </div>
              </div>

              <div className="col">
                <div className="form-field">
                  <label>👤 Eksekutor</label>
                  <input
                    value={form.eksekutor}
                    onChange={e => onChangeField('eksekutor', e.target.value)}
                    className="form-input"
                    placeholder="Nama eksekutor..."
                  />
                </div>

                <div className="form-field">
                  <label>👤 PIC SEM</label>
                  <input
                    value={form.picSEM}
                    onChange={e => onChangeField('picSEM', e.target.value)}
                    className="form-input"
                    placeholder="Nama PIC SEM..."
                  />
                </div>

                <div className="form-field">
                  <label>📝 Evidence</label>
                  <textarea
                    value={form.evidence}
                    onChange={e => onChangeField('evidence', e.target.value)}
                    className="form-textarea"
                    placeholder="Deskripsi evidence..."
                  />
                </div>

                <div className="form-field">
                  <label>📎 Evidence File (upload)</label>
                  <input 
                    type="file" 
                    onChange={onFileChange} 
                    className="form-input" 
                  />
                  {file && <div className="file-selected">📎 {file.name}</div>}
                </div>

                <div className="form-field">
                  <label>📊 Status *</label>
                  <select value={form.status} onChange={e => onChangeField('status', e.target.value)} className="form-select">
                    {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button 
                type="button" 
                onClick={() => { 
                  resetForm(); 
                  setIsModalOpen(false); 
                }} 
                className="btn-secondary"
              >
                Batal
              </button>
              <button 
                onClick={onSubmit} 
                disabled={loading} 
                className="btn-primary"
              >
                {loading ? 'Menyimpan...' : editingEntry ? 'Perbarui Data' : 'Buat Entri'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* File Viewer Modal */}
      {viewingFile && (
        <div className="modal-overlay" onClick={() => setViewingFile(null)}>
          <div className="modal-content file-viewer-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📎 {viewingFile.name || viewingFile}</h3>
              <button onClick={() => setViewingFile(null)} className="close-btn">✕</button>
            </div>
            <div className="modal-body file-viewer-body">
              <div className="file-preview">
                <iframe 
                  src={viewingFile.url || `/uploads/${viewingFile}`} 
                  style={{ width: '100%', height: '600px', border: 'none', borderRadius: '8px' }}
                  title={viewingFile.name || viewingFile}
                />
              </div>
              <div className="file-actions">
                <a 
                  href={viewingFile.url || `/uploads/${viewingFile}`} 
                  download={viewingFile.name || viewingFile}
                  className="btn-download"
                >
                  💾 Download File
                </a>
                <a 
                  href={viewingFile.url || `/uploads/${viewingFile}`} 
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
    </div>
  );
}