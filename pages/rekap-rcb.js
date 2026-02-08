import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { getCurrentYear } from '../config/app.config';

const FIELDS = [
  { key: 'folder', label: 'Kategori' },
  { key: 'type80', label: '80 / Type' },
  { key: 'hariTanggal', label: 'Hari / Tanggal' },
  { key: 'usulanAktivitas', label: 'Usulan / Aktivitas' },
  { key: 'pengusul', label: 'Pengusul' },
  { key: 'keterangan', label: 'Keterangan' },
  { key: 'statusUsulan', label: 'Status Usulan' },
  { key: 'status', label: 'Status (Open/Closure)' },
  { key: 'reqPromoteDate', label: 'Req Promote Date' },
  { key: 'actualPromoteDate', label: 'Actual Promote Date' },
  { key: 'summaryHasil', label: 'Summary Hasil' },
  { key: 'rcb', label: 'RCB' },
  { key: 'dmpStatus', label: 'DMP Status' },
  { key: 'dmpFile', label: 'Upload DMP' },
  { key: 'notulenStatus', label: 'Status Notulen' },
  { key: 'notulenFile', label: 'Upload Notulen' },
  { key: 'arsipNotulen', label: 'Arsip Notulen' },
  { key: 'notulis', label: 'Notulis' },
  { key: 'ba', label: 'BA' },
  { key: 'ptrPirFallback', label: 'PTR / PIR / Fallback' }
];

const DEFAULT_FORM = FIELDS.reduce((s, f) => (s[f.key] = '', s), {});
const CATEGORIES = ['CISO', 'APS', 'IFM', 'STA', 'Lainnya'];
const TYPE_OPTIONS = ['RCB-A', 'RCB-B', 'RCB-C'];

const categoryColors = {
  CISO: '#3b82f6',
  APS: '#10b981',
  IFM: '#f59e0b',
  STA: '#ef4444',
  Lainnya: '#8b5cf6'
};

const categoryIcons = {
  CISO: '🛡️',
  APS: '⚙️',
  IFM: '🏗️',
  STA: '📡',
  Lainnya: '📁'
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
    const name = fileData.replace(/^\/uploads\//, '');
    return name;
  }
  
  if (fileData.name) {
    return fileData.name.replace(/^\/uploads\//, '');
  }
  
  return 'Unknown';
};

export default function RekapRCB() {
  const [entries, setEntries] = useState([]);
  const [file, setFile] = useState(null);
  const [dmpFile, setDmpFile] = useState(null);
  const [notulenFile, setNotulenFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [customCategory, setCustomCategory] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [currentView, setCurrentView] = useState('home');
  const [selectedLogo, setSelectedLogo] = useState('A');
  const [itemType, setItemType] = useState('file');
  const [currentFolder, setCurrentFolder] = useState(null);
  
  // Filters
  const [filterStatusUsulan, setFilterStatusUsulan] = useState('All');
  const [filterKategori, setFilterKategori] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterNotulenStatus, setFilterNotulenStatus] = useState('All');
  const [searchText, setSearchText] = useState('');
  const [viewingFile, setViewingFile] = useState(null);
  const searchInputRef = useRef(null);

  const defaultForm = useMemo(() => ({
    ...DEFAULT_FORM,
    folder: 'CISO',
    type80: 'RCB-A',
    status: 'Open'
  }), []);

  const [form, setForm] = useState(defaultForm);

  const [hasLoaded, setHasLoaded] = useState(false);

  // Load entries from API
  useEffect(() => {
    if (hasLoaded) return; // Prevent multiple fetches
    
    const fetchEntries = async () => {
      try {
        const res = await fetch('/api/entries');
        if (res.ok) {
          const data = await res.json();
          setEntries(data);
          // Also save to localStorage as backup
          localStorage.setItem('rcbEntries', JSON.stringify(data));
        } else {
          // Fallback to localStorage if API fails
          const saved = localStorage.getItem('rcbEntries');
          if (saved) {
            setEntries(JSON.parse(saved));
          }
        }
      } catch (error) {
        console.error('Error fetching entries:', error);
        // Fallback to localStorage
        const saved = localStorage.getItem('rcbEntries');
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

  // Save entries to localStorage
  const saveEntries = useCallback((newEntries) => {
    setEntries(newEntries);
    localStorage.setItem('rcbEntries', JSON.stringify(newEntries));
  }, []);

  const onChangeField = useCallback((key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
  }, []);

  const onFileChange = useCallback((e) => {
    setFile(e.target.files[0] || null);
  }, []);

  const onDmpFileChange = useCallback((e) => {
    setDmpFile(e.target.files[0] || null);
  }, []);

  const onNotulenFileChange = useCallback((e) => {
    setNotulenFile(e.target.files[0] || null);
  }, []);

  const editEntry = useCallback((entry) => {
    setEditingEntry(entry);
    setForm({ ...entry });
    setFile(null);
    setDmpFile(null);
    setNotulenFile(null);
    setCustomCategory(entry.folder === 'Lainnya' ? entry.customCategory || '' : '');
    setSelectedLogo(entry.logo || 'A');
    setItemType(entry.itemType || 'file');
    setIsModalOpen(true);
  }, []);

  const resetForm = useCallback(() => {
    setForm(defaultForm);
    setFile(null);
    setDmpFile(null);
    setNotulenFile(null);
    setEditingEntry(null);
    setCustomCategory('');
    setSelectedLogo('A');
    setItemType('file');
  }, [defaultForm]);

  const handleSearchChange = useCallback((e) => {
    setSearchText(e.target.value);
  }, []);

  const onSubmit = useCallback(async (e) => {
    e.preventDefault();
    console.log('🚀 onSubmit called');

    const currentForm = { ...form };
    console.log('📝 Form data:', currentForm);

    // Basic validation
    if (!currentForm.usulanAktivitas?.trim() || !currentForm.pengusul?.trim() || !currentForm.statusUsulan) {
      alert('Mohon lengkapi field yang wajib: Usulan Aktivitas, Pengusul, dan Status Usulan');
      return;
    }

    setLoading(true);
    
    try {
      // Prepare files for API - only include files with actual base64 data
      const filesToUpload = [];
      const dmpFilesToUpload = [];
      const notulenFilesToUpload = [];

      if (file) {
        const base64 = await toBase64(file);
        filesToUpload.push({ name: file.name, dataBase64: base64.split(',')[1] });
      }
      if (dmpFile) {
        const base64 = await toBase64(dmpFile);
        dmpFilesToUpload.push({ name: dmpFile.name, dataBase64: base64.split(',')[1] });
      }
      if (notulenFile) {
        const base64 = await toBase64(notulenFile);
        notulenFilesToUpload.push({ name: notulenFile.name, dataBase64: base64.split(',')[1] });
      }

      const finalForm = {
        ...currentForm,
        folder: currentForm.folder === 'Lainnya' ? customCategory : currentForm.folder,
        customCategory: currentForm.folder === 'Lainnya' ? customCategory : '',
        logo: selectedLogo,
        itemType: itemType,
        updatedAt: new Date().toISOString()
      };

      // Only include files arrays if there are new files to upload
      if (filesToUpload.length > 0) {
        finalForm.files = filesToUpload;
      }
      if (dmpFilesToUpload.length > 0) {
        finalForm.dmpFiles = dmpFilesToUpload;
      }
      if (notulenFilesToUpload.length > 0) {
        finalForm.notulenFiles = notulenFilesToUpload;
      }

      console.log('📤 Sending data to API:', editingEntry ? 'PUT' : 'POST', finalForm);

      let res;
      if (editingEntry) {
        // Update existing entry
        res = await fetch(`/api/entries/${editingEntry.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(finalForm)
        });
      } else {
        // Create new entry - don't send id/createdAt, API will create them
        res = await fetch('/api/entries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(finalForm)
        });
      }

      console.log('📥 API Response status:', res.status);
      const resData = await res.json();
      console.log('📥 API Response data:', resData);

      if (res.ok) {
        // Refresh entries from API
        const refreshRes = await fetch('/api/entries');
        if (refreshRes.ok) {
          const data = await refreshRes.json();
          setEntries(data);
          localStorage.setItem('rcbEntries', JSON.stringify(data));
        }
        resetForm();
        setIsModalOpen(false);
        alert(editingEntry ? 'Data berhasil diupdate' : 'Data berhasil dibuat');
      } else {
        throw new Error(resData.error || 'Failed to save data');
      }
    } catch (err) {
      console.error('❌ Error during submission:', err);
      alert('Error: ' + (err.message || err));
    } finally {
      setLoading(false);
    }
  }, [form, file, dmpFile, notulenFile, customCategory, editingEntry, resetForm]);

  const deleteEntry = useCallback(async (idToDelete) => {
    console.log('🚀 deleteEntry called with ID:', idToDelete);
    
    if (!idToDelete || idToDelete === undefined || idToDelete === null) {
      console.error('❌ Invalid ID:', idToDelete);
      alert('ID tidak valid: ' + idToDelete);
      return;
    }
    
    const confirmed = window.confirm('Apakah Anda yakin ingin menghapus entri ini?');
    console.log('User confirmed:', confirmed);
    if (!confirmed) return;

    try {
      console.log('=== START DELETE ===');
      console.log('ID to delete:', idToDelete, 'Type:', typeof idToDelete);
      console.log('Current entries count:', entries.length);
      
      const deleteUrl = `/api/entries/${idToDelete}`;
      console.log('Delete URL:', deleteUrl);
      
      const res = await fetch(deleteUrl, { 
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' }
      });
      
      console.log('Delete response status:', res.status, res.statusText);
      
      if (!res.ok) {
        const errorText = await res.text();
        console.error('Delete failed - Status:', res.status);
        console.error('Error response:', errorText);
        alert(`Gagal menghapus: ${res.status} - ${errorText || 'Unknown error'}`);
        return;
      }
      
      console.log('Delete successful from API');
      
      // Update local state immediately
      const updatedEntries = entries.filter(entry => {
        const matches = String(entry.id) === String(idToDelete);
        if (matches) console.log('Filtering out entry:', entry.id);
        return !matches;
      });
      
      console.log('Updated entries count:', updatedEntries.length);
      setEntries(updatedEntries);
      localStorage.setItem('rcbEntries', JSON.stringify(updatedEntries));
      
      // Try to sync with API
      try {
        const refreshRes = await fetch('/api/entries');
        if (refreshRes.ok) {
          const freshData = await refreshRes.json();
          console.log('Synced with API, fresh data count:', freshData.length);
          setEntries(freshData);
          localStorage.setItem('rcbEntries', JSON.stringify(freshData));
        }
      } catch (syncError) {
        console.warn('Could not sync with API, using local update:', syncError);
      }
      
      console.log('=== DELETE SUCCESS ===');
      alert('Data berhasil dihapus');
    } catch (err) {
      console.error('=== DELETE ERROR ===');
      console.error('Error:', err);
      console.error('Stack:', err.stack);
      alert('Error saat menghapus: ' + (err.message || String(err)));
    }
  }, [entries]);

  const visible = useMemo(() => entries.filter(entry => {
    const matchesKategori = filterKategori === 'All' || entry.folder === filterKategori;
    const matchesStatusUsulan = filterStatusUsulan === 'All' || entry.statusUsulan === filterStatusUsulan;
    const matchesStatus = filterStatus === 'All' || entry.status === filterStatus;
    const matchesNotulenStatus = filterNotulenStatus === 'All' || entry.notulenStatus === filterNotulenStatus;
    
    // Search functionality - real-time filtering mirip usulan-aktivitas-infra
    if (!searchText.trim()) {
      return matchesKategori && matchesStatusUsulan && matchesStatus && matchesNotulenStatus;
    }
    
    const search = searchText.toLowerCase();
    const matchesSearch = FIELDS.some(field => 
      (entry[field.key] || '').toString().toLowerCase().includes(search)
    );
    
    return matchesKategori && matchesStatusUsulan && matchesStatus && matchesNotulenStatus && matchesSearch;
  }), [entries, filterKategori, filterStatusUsulan, filterStatus, filterNotulenStatus, searchText]);

  const stats = useMemo(() => ({
    total: visible.length,
    disetujui: visible.filter(e => e.statusUsulan === 'Disetujui').length,
    ditolak: visible.filter(e => e.statusUsulan === 'Ditolak').length,
    dalamProses: visible.filter(e => e.statusUsulan === 'Dalam Proses').length,
    open: visible.filter(e => e.status === 'Open').length,
    closure: visible.filter(e => e.status === 'Closure').length,
    draft: visible.filter(e => e.notulenStatus === 'Draft').length,
    dibuat: visible.filter(e => e.notulenStatus === 'Dibuat').length,
    direvisi: visible.filter(e => e.notulenStatus === 'Direvisi').length,
    final: visible.filter(e => e.notulenStatus === 'Final').length
  }), [visible]);

  // Export Excel function
  const handleExportExcel = useCallback(() => {
    const params = new URLSearchParams();
    if (filterKategori !== 'All') params.append('kategori', filterKategori);
    if (filterStatus !== 'All') params.append('status', filterStatus);
    if (filterStatusUsulan !== 'All') params.append('statusUsulan', filterStatusUsulan);
    
    const url = `/api/export-rcb-excel${params.toString() ? '?' + params.toString() : ''}`;
    window.open(url, '_blank');
  }, [filterKategori, filterStatus, filterStatusUsulan]);

  // Kumpulkan semua file dari semua entri
  const allFiles = useMemo(() => {
    const files = [];
    entries.forEach(entry => {
      // File umum
      (entry.files || []).forEach(fileData => {
        const fileName = getFileName(fileData);
        const fileUrl = getFileUrl(fileData);
        files.push({
          name: fileName,
          url: fileUrl,
          fromEntry: entry.usulanAktivitas || 'Tanpa judul',
          category: entry.folder || 'Tidak dikategorikan',
          type: 'File Umum'
        });
      });
      // DMP Files
      (entry.dmpFiles || []).forEach(fileData => {
        const fileName = getFileName(fileData);
        const fileUrl = getFileUrl(fileData);
        files.push({
          name: fileName,
          url: fileUrl,
          fromEntry: entry.usulanAktivitas || 'Tanpa judul',
          category: entry.folder || 'Tidak dikategorikan',
          type: 'DMP'
        });
      });
      // Notulen Files
      (entry.notulenFiles || []).forEach(fileData => {
        const fileName = getFileName(fileData);
        const fileUrl = getFileUrl(fileData);
        files.push({
          name: fileName,
          url: fileUrl,
          fromEntry: entry.usulanAktivitas || 'Tanpa judul',
          category: entry.folder || 'Tidak dikategorikan',
          type: 'Notulen'
        });
      });
    });
    // Urutkan dari yang terbaru (berdasarkan updatedAt atau createdAt)
    return files.sort((a, b) => {
      const entryA = entries.find(e => 
        (e.files?.some(f => (typeof f === 'string' ? f : f.name) === a.name) || 
         e.dmpFiles?.some(f => (typeof f === 'string' ? f : f.name) === a.name) || 
         e.notulenFiles?.some(f => (typeof f === 'string' ? f : f.name) === a.name))
      );
      const entryB = entries.find(e => 
        (e.files?.some(f => (typeof f === 'string' ? f : f.name) === b.name) || 
         e.dmpFiles?.some(f => (typeof f === 'string' ? f : f.name) === b.name) || 
         e.notulenFiles?.some(f => (typeof f === 'string' ? f : f.name) === b.name))
      );
      const dateA = new Date(entryA?.updatedAt || entryA?.createdAt || 0);
      const dateB = new Date(entryB?.updatedAt || entryB?.createdAt || 0);
      return dateB - dateA;
    });
  }, [entries]);

  const HomePage = () => {
    const chartData = CATEGORIES.map(c => ({ 
      name: c, 
      value: entries.filter(e => e.folder === c).length 
    }));

    return (
      <div>
        <header className="main-header">
          <h1>Dashboard Monitoring RCB System</h1>
          <div className="subtitle">Kelola rekap RCB dengan integrasi OneDrive & Excel</div>
        </header>

        <div className="monitoring-section">
          <h2 className="section-title">📊 Monitoring Status Real-Time</h2>
          <div className="monitoring-grid">
            <div className="monitoring-card disetujui-card">
              <div className="card-header-mini">
                <div className="card-icon disetujui-icon">✅</div>
                <div className="card-label">Disetujui</div>
              </div>
              <div className="card-value">{stats.disetujui}</div>
            </div>

            <div className="monitoring-card ditolak-card">
              <div className="card-header-mini">
                <div className="card-icon ditolak-icon">❌</div>
                <div className="card-label">Ditolak</div>
              </div>
              <div className="card-value">{stats.ditolak}</div>
            </div>

            <div className="monitoring-card dalamproses-card">
              <div className="card-header-mini">
                <div className="card-icon dalamproses-icon">⏳</div>
                <div className="card-label">Dalam Proses</div>
              </div>
              <div className="card-value">{stats.dalamProses}</div>
            </div>

            <div className="monitoring-card open-card">
              <div className="card-header-mini">
                <div className="card-icon open-icon">🔓</div>
                <div className="card-label">Open</div>
              </div>
              <div className="card-value">{stats.open}</div>
            </div>

            <div className="monitoring-card closure-card">
              <div className="card-header-mini">
                <div className="card-icon closure-icon">🔒</div>
                <div className="card-label">Closure</div>
              </div>
              <div className="card-value">{stats.closure}</div>
            </div>

            <div className="monitoring-card draft-card">
              <div className="card-header-mini">
                <div className="card-icon draft-icon">📝</div>
                <div className="card-label">Draft</div>
              </div>
              <div className="card-value">{stats.draft}</div>
            </div>

            <div className="monitoring-card dibuat-card">
              <div className="card-header-mini">
                <div className="card-icon dibuat-icon">✍️</div>
                <div className="card-label">Dibuat</div>
              </div>
              <div className="card-value">{stats.dibuat}</div>
            </div>

            <div className="monitoring-card direvisi-card">
              <div className="card-header-mini">
                <div className="card-icon direvisi-icon">🔄</div>
                <div className="card-label">Direvisi</div>
              </div>
              <div className="card-value">{stats.direvisi}</div>
            </div>

            <div className="monitoring-card final-card">
              <div className="card-header-mini">
                <div className="card-icon final-icon">⭐</div>
                <div className="card-label">Final</div>
              </div>
              <div className="card-value">{stats.final}</div>
            </div>
          </div>
        </div>

        <section className="card chart-card monitoring-chart">
          <h3>📈 Grafik Status Monitoring</h3>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height={350}>
              <BarChart
                data={[
                  { name: '✅ Disetujui', value: stats.disetujui },
                  { name: '❌ Ditolak', value: stats.ditolak },
                  { name: '⏳ Dalam Proses', value: stats.dalamProses },
                  { name: '🔓 Open', value: stats.open },
                  { name: '🔒 Closure', value: stats.closure },
                  { name: '📝 Draft', value: stats.draft },
                  { name: '✍️ Dibuat', value: stats.dibuat },
                  { name: '🔄 Direvisi', value: stats.direvisi },
                  { name: '⭐ Final', value: stats.final }
                ]}
                margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis
                  dataKey="name"
                  stroke="#374151"
                  angle={-45}
                  textAnchor="end"
                  height={80}
                  interval={0}
                  fontSize={12}
                />
                <YAxis stroke="#374151" />
                <Tooltip
                  contentStyle={{
                    background: 'rgba(255, 255, 255, 0.95)',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px',
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)'
                  }}
                  formatter={(value) => [value, 'Jumlah']}
                />
                <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                  {['#00ff88', '#ff4757', '#ffa502', '#3742fa', '#9c88ff', '#7bed9f', '#00d2d3', '#ff6348', '#ffd700'].map((color, index) => (
                    <Cell key={`cell-${index}`} fill={color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card chart-card">
          <h3>📊 Distribusi Entri per Kategori</h3>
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
                    <Cell key={`cell-${index}`} fill={categoryColors[entry.name] || '#3b82f6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <h3>🕒 Entri Terbaru</h3>
          <div className="recent-list">
            {entries.slice(0, 5).map((r, i) => (
              <div
                key={r.id || i}
                className="recent-item"
                style={{ borderLeft: `4px solid ${categoryColors[r.folder] || '#6b7280'}` }}
              >
                <div className="recent-avatar" style={{ background: categoryColors[r.folder] || '#6b7280' }}>
                  {categoryIcons[r.folder] || '📄'}
                </div>
                <div className="recent-content">
                  <div className="recent-title">{r.usulanAktivitas || 'Tanpa judul'}</div>
                  <div className="recent-meta">
                    {r.folder || 'Tidak dikategorikan'} • {r.hariTanggal || 'Tanpa tanggal'}
                  </div>
                  <div
                    className="recent-status"
                    style={{
                      color: r.statusUsulan === 'Disetujui' ? '#10b981' : r.statusUsulan === 'Dalam Proses' ? '#f59e0b' : '#6b7280'
                    }}
                  >
                    {r.statusUsulan || 'Status belum ditentukan'}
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
                    {file.fromEntry} • {file.category}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    );
  };

  const FolderPage = () => (
    <div>
      <header className="main-header rekap-header">
        <h1 className="rekap-title">Folder: {currentFolder}</h1>
        <div className="rekap-subtitle">Kelola item di dalam folder ini</div>
        <button onClick={() => { setCurrentView('home'); setCurrentFolder(null); }} className="btn-secondary back-btn">← Kembali</button>
      </header>

      <div className="rekap-actions">
        <button onClick={() => setIsModalOpen(true)} className="btn-primary">
          <span className="btn-icon">✨</span>
          <span className="btn-text">Tambah Item</span>
          <span className="btn-plus">+</span>
        </button>
      </div>

      <section className="card rekap-card">
        <div className="card-header">
          <div>
            <h3>📁 Item di Folder ({folderItems.length})</h3>
            <div className="card-subtitle">Kelola item dalam folder ini</div>
          </div>
        </div>
        <div className="folder-grid">
          {folderItems.map((item, index) => (
            <div key={item.id} className="folder-item-card" onClick={() => item.itemType === 'folder' ? openFolder(item.usulanAktivitas) : editEntry(item)}>
              <div className="folder-item-icon">{getLogoIcon(item.logo)}</div>
              <div className="folder-item-name">{item.usulanAktivitas}</div>
              <div className="folder-item-type">{item.itemType === 'folder' ? '📁' : '📄'}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );

  const folderItems = useMemo(() => entries.filter(e => e.folder === currentFolder && e.itemType), [entries, currentFolder]);

  const getLogoIcon = useCallback((logo) => {
    const icons = { A: '🔴', B: '🔵', C: '🟡', D: '🟢' };
    return icons[logo] || '📄';
  }, []);

  const openFolder = useCallback((folderName) => {
    setCurrentFolder(folderName);
    setCurrentView('folder');
  }, []);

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
          background: rgba(255, 255, 255, 0.1);
          padding: 32px;
          border-radius: 20px;
          border: 1px solid rgba(255, 255, 255, 0.2);
          backdrop-filter: blur(15px);
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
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
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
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
          transform: none;
          box-shadow: none;
        }

        .disetujui-card {
          background: linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(5, 150, 105, 0.2));
          border-color: #10b981;
        }

        .disetujui-card:hover {
          background: inherit;
          box-shadow: none;
          transform: none;
        }

        .ditolak-card {
          background: linear-gradient(135deg, rgba(239, 68, 68, 0.2), rgba(220, 38, 38, 0.2));
          border-color: #ef4444;
        }

        .ditolak-card:hover {
          background: inherit;
          box-shadow: none;
          transform: none;
        }

        .dalamproses-card {
          background: linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(217, 119, 6, 0.2));
          border-color: #f59e0b;
        }

        .dalamproses-card:hover {
          background: inherit;
          box-shadow: none;
          transform: none;
        }

        .open-card {
          background: linear-gradient(135deg, rgba(59, 130, 246, 0.2), rgba(37, 99, 235, 0.2));
          border-color: #3b82f6;
        }

        .open-card:hover {
          background: inherit;
          box-shadow: none;
          transform: none;
        }

        .closure-card {
          background: linear-gradient(135deg, rgba(139, 92, 246, 0.2), rgba(109, 40, 217, 0.2));
          border-color: #8b5cf6;
        }

        .closure-card:hover {
          background: inherit;
          box-shadow: none;
          transform: none;
        }

        .draft-card {
          background: linear-gradient(135deg, rgba(107, 114, 128, 0.2), rgba(75, 85, 99, 0.2));
          border-color: #6b7280;
        }

        .draft-card:hover {
          background: inherit;
          box-shadow: none;
          transform: none;
        }

        .dibuat-card {
          background: linear-gradient(135deg, rgba(236, 72, 153, 0.2), rgba(219, 39, 119, 0.2));
          border-color: #ec4899;
        }

        .dibuat-card:hover {
          background: inherit;
          box-shadow: none;
          transform: none;
        }

        .direvisi-card {
          background: linear-gradient(135deg, rgba(14, 165, 233, 0.2), rgba(2, 132, 199, 0.2));
          border-color: #0ea5e9;
        }

        .direvisi-card:hover {
          background: inherit;
          box-shadow: none;
          transform: none;
        }

        .final-card {
          background: linear-gradient(135deg, rgba(251, 146, 60, 0.2), rgba(234, 88, 12, 0.2));
          border-color: #fb923c;
        }

        .final-card:hover {
          background: inherit;
          box-shadow: none;
          transform: none;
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

        .monitoring-chart {
          position: relative;
          overflow: hidden;
        }

        .monitoring-chart::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 5px;
          background: linear-gradient(90deg, #00ff88, #ff4757, #ffa502, #3742fa, #9c88ff, #7bed9f, #00d2d3, #ff6348, #ffd700);
        }

        .chart-container {
          width: 100%;
          height: 100%;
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
          cursor: pointer;
        }

        .folder-item-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
          border-color: #3b82f6;
        }

        .folder-item-icon {
          font-size: 32px;
          margin-bottom: 8px;
        }

        .folder-item-name {
          font-weight: 600;
          color: #1a1a1a;
          margin-bottom: 4px;
          word-wrap: break-word;
        }

        .folder-item-type {
          font-size: 12px;
          color: #6b7280;
        }

        .rekap-actions {
          margin-bottom: 32px;
          text-align: center;
          display: flex;
          gap: 16px;
          justify-content: center;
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

        .category-badge {
          padding: 6px 12px;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
          display: inline-block;
        }

        .category-ciso {
          background: rgba(59, 130, 246, 0.15);
          color: #3b82f6;
        }

        .category-aps {
          background: rgba(16, 185, 129, 0.15);
          color: #10b981;
        }

        .category-ifm {
          background: rgba(245, 158, 11, 0.15);
          color: #f59e0b;
        }

        .category-sta {
          background: rgba(239, 68, 68, 0.15);
          color: #ef4444;
        }

        .category-lainnya {
          background: rgba(139, 92, 246, 0.15);
          color: #8b5cf6;
        }

        .type-cell, .date-cell, .user-cell {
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

        .status-badge {
          padding: 6px 12px;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
          display: inline-block;
        }

        .status-disetujui {
          background: rgba(16, 185, 129, 0.15);
          color: #10b981;
        }

        .status-dalam-proses {
          background: rgba(245, 158, 11, 0.15);
          color: #f59e0b;
        }

        .status-ditolak {
          background: rgba(239, 68, 68, 0.15);
          color: #ef4444;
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

        .status-open {
          background: linear-gradient(135deg, #10b981, #059669);
          color: white;
          box-shadow: 0 2px 8px rgba(16, 185, 129, 0.3);
        }

        .status-closure {
          background: linear-gradient(135deg, #ef4444, #dc2626);
          color: white;
          box-shadow: 0 2px 8px rgba(239, 68, 68, 0.3);
        }

        .action-cell {
          text-align: right;
          display: flex;
          flex-direction: column;
          gap: 8px;
          justify-content: center;
          align-items: flex-end;
          min-width: 100px;
          padding-right: 16px !important;
        }

        .edit-btn, .delete-btn {
          background: linear-gradient(135deg, #f59e0b, #d97706);
          color: white;
          border: none;
          padding: 8px 16px;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
          min-width: 80px;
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

        .notulen-badge {
          padding: 6px 12px;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
        }

        .notulen-draft { background: rgba(107, 114, 128, 0.15); color: #6b7280; }
        .notulen-dibuat { background: rgba(16, 185, 129, 0.15); color: #10b981; }
        .notulen-direvisi { background: rgba(245, 158, 11, 0.15); color: #f59e0b; }
        .notulen-final { background: rgba(59, 130, 246, 0.15); color: #3b82f6; }

        .dmp-badge, .arsip-badge, .notulis-badge {
          padding: 6px 12px;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
        }

        .dmp-badge { background: rgba(59, 130, 246, 0.15); color: #3b82f6; }
        .arsip-badge { background: rgba(16, 185, 129, 0.15); color: #10b981; }
        .notulis-badge { background: rgba(139, 92, 246, 0.15); color: #8b5cf6; }

        .ba-ptr-cell {
          min-width: 150px;
          max-width: 200px;
          white-space: normal;
          word-wrap: break-word;
        }

        .files-cell {
          max-width: 250px;
        }

        .files-list {
          display: flex;
          flex-direction: column;
          gap: 6px;
          max-width: 100%;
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

        .no-files, .no-data {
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

        .form-input, .form-select {
          width: 100%;
          padding: 12px 16px;
          border-radius: 10px;
          border: 2px solid #d1d5db;
          background: white;
          color: #374151;
          font-size: 14px;
          transition: all 0.3s ease;
        }

        .form-input:focus, .form-select:focus {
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
            <h1 className="rekap-title">Rekap RCB {getCurrentYear()}</h1>
            <div className="rekap-subtitle">Kelola dan pantau rekap RCB serta aktivitas terkait</div>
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
                placeholder="Cari berdasarkan usulan, pengusul, keterangan, dll..."
                value={searchText}
                onChange={handleSearchChange}
                className="filter-input"
              />
            </div>
            <div className="filter-group">
              <label>✔️📊 Status Usulan</label>
              <select
                value={filterStatusUsulan}
                onChange={e => setFilterStatusUsulan(e.target.value)}
                className="filter-select"
              >
                <option value="All">Semua Status Usulan</option>
                <option value="Disetujui">Disetujui</option>
                <option value="Dalam Proses">Dalam Proses</option>
                <option value="Ditolak">Ditolak</option>
              </select>
            </div>
            <div className="filter-group">
              <label>🏷️ Kategori</label>
              <select
                value={filterKategori}
                onChange={e => setFilterKategori(e.target.value)}
                className="filter-select"
              >
                <option value="All">Semua Kategori</option>
                {CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label>🔓 Status (Open/Closure)</label>
              <select
                value={filterStatus}
                onChange={e => setFilterStatus(e.target.value)}
                className="filter-select"
              >
                <option value="All">Semua Status</option>
                <option value="Open">Open</option>
                <option value="Closure">Closure</option>
              </select>
            </div>
            <div className="filter-group">
              <label>📝 Status Notulen</label>
              <select
                value={filterNotulenStatus}
                onChange={e => setFilterNotulenStatus(e.target.value)}
                className="filter-select"
              >
                <option value="All">Semua Status Notulen</option>
                <option value="Draft">Draft</option>
                <option value="Dibuat">Dibuat</option>
                <option value="Direvisi">Direvisi</option>
                <option value="Final">Final</option>
              </select>
            </div>
          </div>

          <section className="card rekap-card">
            <div className="card-header">
              <div>
                <h3>📋 Daftar Entri ({visible.length})</h3>
                <div className="card-subtitle">Kelola dan pantau semua usulan serta aktivitas</div>
              </div>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Kategori</th>
                    <th>Type</th>
                    <th>Hari/Tanggal</th>
                    <th>Usulan/Aktivitas</th>
                    <th>Pengusul</th>
                    <th>Keterangan</th>
                    <th>Status Usulan</th>
                    <th>Status</th>
                    <th>Req Promote Date</th>
                    <th>Actual Promote Date</th>
                    <th>Summary Hasil RCB</th>
                    <th>🗃️ DMP</th>
                    <th>📄 Upload DMP</th>
                    <th>Status Notulen</th>
                    <th>📄 Upload Notulen</th>
                    <th>📑 Arsip Notulen</th>
                    <th>Notulis</th>
                    <th>BA</th>
                    <th>BA PTR</th>
                    <th>Files</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.length === 0 ? (
                    <tr>
                      <td colSpan="22" style={{ textAlign: 'center', padding: '40px' }}>
                        Belum ada data. Klik tombol "Buat Entri Baru" untuk menambahkan.
                      </td>
                    </tr>
                  ) : (
                    visible.map((r, i) => (
                      <tr key={r.id || i}>
                        <td className="number-cell">{i + 1}</td>
                        <td>
                          <span className={`category-badge category-${(r.folder || '').toLowerCase()}`}>
                            {r.folder || 'Tidak ada'}
                          </span>
                        </td>
                        <td>
                          <span className="type-cell">🔢 {r.type80 || 'Tidak ada'}</span>
                        </td>
                        <td>
                          <span className="date-cell">📅 {r.hariTanggal || 'Belum ditentukan'}</span>
                        </td>
                        <td className="activity-cell">{r.usulanAktivitas || 'Tidak ada usulan'}</td>
                        <td>
                          <span className="user-cell">👤 {r.pengusul || 'Anonim'}</span>
                        </td>
                        <td className="description-cell">{r.keterangan || 'Tidak ada keterangan'}</td>
                        <td>
                          <span
                            className={`status-badge status-${(r.statusUsulan || '')
                              .toLowerCase()
                              .replace(/\s+/g, '-')}`}
                          >
                            {r.statusUsulan || 'Belum ditentukan'}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`status-oc-badge ${
                              r.status === 'Open' ? 'status-open' : 'status-closure'
                            }`}
                          >
                            {r.status || 'Open'}
                          </span>
                        </td>
                        <td className="date-cell-small">{r.reqPromoteDate || '-'}</td>
                        <td className="date-cell-small">{r.actualPromoteDate || '-'}</td>
                        <td className="summary-cell">{r.summaryHasil || '-'}</td>
                        <td className="dmp-cell">
                          {r.dmpStatus ? (
                            <span className="dmp-badge">📁 {r.dmpStatus}</span>
                          ) : (
                            <span className="no-data">-</span>
                          )}
                        </td>
                        <td className="files-cell">
                          {(r.dmpFiles || []).length > 0 ? (
                            <div className="files-list">
                              {r.dmpFiles.map((u, idx) => {
                                const fileName = getFileName(u);
                                const fileUrl = getFileUrl(u);
                                return (
                                  <button
                                    key={idx}
                                    className="file-link-btn"
                                    onClick={() =>
                                      setViewingFile({ name: fileName, url: fileUrl })
                                    }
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
                        <td className="notulen-status-cell">
                          <span className={`notulen-badge notulen-${(r.notulenStatus || '').toLowerCase()}`}>
                            {r.notulenStatus || 'Belum ada'}
                          </span>
                        </td>
                        <td className="files-cell">
                          {(r.notulenFiles || []).length > 0 ? (
                            <div className="files-list">
                              {r.notulenFiles.map((u, idx) => {
                                const fileName = getFileName(u);
                                const fileUrl = getFileUrl(u);
                                return (
                                  <button
                                    key={idx}
                                    className="file-link-btn"
                                    onClick={() =>
                                      setViewingFile({ name: fileName, url: fileUrl })
                                    }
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
                        <td className="arsip-cell">
                          {r.arsipNotulen ? (
                            <span className="arsip-badge">📑 {r.arsipNotulen}</span>
                          ) : (
                            <span className="no-data">-</span>
                          )}
                        </td>
                        <td className="notulis-cell">
                          <span className="notulis-badge">✍️ {r.notulis || 'Belum ditentukan'}</span>
                        </td>
                        <td className="ba-cell">{r.ba || '-'}</td>
                        <td className="ba-ptr-cell">{r.ptrPirFallback || '-'}</td>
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
                                    onClick={() =>
                                      setViewingFile({ name: fileName, url: fileUrl })
                                    }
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
                        <td className="action-cell">
                          <button onClick={() => editEntry(r)} className="edit-btn">
                            ✏️ Edit
                          </button>
                          <button 
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              console.log('Delete button clicked for ID:', r.id);
                              deleteEntry(r.id);
                            }} 
                            className="delete-btn"
                            type="button"
                          >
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

      {currentView === 'folder' && <FolderPage />}

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <span className="modal-icon">📝</span>
                <div>
                  <h3>{editingEntry ? 'Edit Entry' : 'Buat Entri Baru'}</h3>
                  <p className="modal-subtitle">
                    {editingEntry ? 'Edit data usulan atau aktivitas' : 'Tambahkan usulan atau aktivitas baru ke dalam sistem'}
                  </p>
                </div>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="close-btn">✕</button>
            </div>

            <div className="form-grid">
              <div className="col">
                <div className="form-field">
                  <label>🏷️ Kategori</label>
                  <select value={form.folder} onChange={e => onChangeField('folder', e.target.value)} className="form-select">
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                {form.folder === 'Lainnya' && (
                  <div className="form-field">
                    <label>✏️ Kategori Custom</label>
                    <input 
                      value={customCategory} 
                      onChange={e => setCustomCategory(e.target.value)} 
                      placeholder="Masukkan kategori..." 
                      className="form-input" 
                    />
                  </div>
                )}

                <div className="form-field">
                  <label>🔢 80 / Type</label>
                  <select value={form.type80} onChange={e => onChangeField('type80', e.target.value)} className="form-select">
                    {TYPE_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>

                <div className="form-field">
                  <label>📅 Hari / Tanggal</label>
                  <input
                    value={form.hariTanggal}
                    onChange={e => onChangeField('hariTanggal', e.target.value)}
                    className="form-input"
                    placeholder="Contoh: 19 Desember 2025"
                  />
                </div>

                <div className="form-field">
                  <label>💡 Usulan / Aktivitas *</label>
                  <input
                    value={form.usulanAktivitas}
                    onChange={e => onChangeField('usulanAktivitas', e.target.value)}
                    className="form-input"
                    placeholder="Jelaskan usulan atau aktivitas..."
                  />
                </div>

                <div className="form-field">
                  <label>👤 Pengusul *</label>
                  <input
                    value={form.pengusul}
                    onChange={e => onChangeField('pengusul', e.target.value)}
                    className="form-input"
                    placeholder="Nama pengusul..."
                  />
                </div>

                <div className="form-field">
                  <label>📝 Keterangan</label>
                  <input
                    value={form.keterangan}
                    onChange={e => onChangeField('keterangan', e.target.value)}
                    className="form-input"
                    placeholder="Keterangan tambahan..."
                  />
                </div>

                <div className="form-field">
                  <label>📊 Status Usulan *</label>
                  <select value={form.statusUsulan} onChange={e => onChangeField('statusUsulan', e.target.value)} className="form-select">
                    <option value="">Pilih Status</option>
                    <option value="Disetujui">Disetujui</option>
                    <option value="Dalam Proses">Dalam Proses</option>
                    <option value="Ditolak">Ditolak</option>
                  </select>
                </div>

                <div className="form-field">
                  <label>📋 Status (Open/Closure)</label>
                  <select value={form.status} onChange={e => onChangeField('status', e.target.value)} className="form-select">
                    <option value="Open">Open</option>
                    <option value="Closure">Closure</option>
                  </select>
                </div>

                <div className="form-field">
  <label>📈 Req Promote Date</label>
  <input
    value={form.reqPromoteDate || ''}
    onChange={e => onChangeField('reqPromoteDate', e.target.value)}
    className="form-input"
    placeholder="YYYY-MM-DD"
  />
</div>

                <div className="form-field">
  <label>✅ Actual Promote Date</label>
  <input
    value={form.actualPromoteDate || ''}
    onChange={e => onChangeField('actualPromoteDate', e.target.value)}
    className="form-input"
    placeholder="YYYY-MM-DD"
  />
</div>
              </div>

              <div className="col">
                <div className="form-field">
  <label>📋 Summary Hasil RCB</label>
  <input
    value={form.summaryHasil || ''}
    onChange={e => onChangeField('summaryHasil', e.target.value)}
    className="form-input"
    placeholder="Ringkasan hasil RCB..."
  />
</div>

                <div className="form-field">
  <label>🗃️ DMP Status</label>
  <input
    value={form.dmpStatus || ''}
    onChange={e => onChangeField('dmpStatus', e.target.value)}
    className="form-input"
    placeholder="Status DMP..."
  />
</div>

                <div className="form-field">
                  <label>📄 Upload DMP</label>
                  <input 
                    type="file" 
                    onChange={onDmpFileChange} 
                    className="form-input" 
                  />
                  {dmpFile && <div className="file-selected">📎 {dmpFile.name}</div>}
                </div>

                <div className="form-field">
                  <label>📝 Status Notulen</label>
                  <select value={form.notulenStatus} onChange={e => onChangeField('notulenStatus', e.target.value)} className="form-select">
                    <option value="">Pilih Status</option>
                    <option value="Draft">Draft</option>
                    <option value="Dibuat">Dibuat</option>
                    <option value="Direvisi">Direvisi</option>
                    <option value="Final">Final</option>
                  </select>
                </div>

                <div className="form-field">
                  <label>📄 Upload Notulen</label>
                  <input 
                    type="file" 
                    onChange={onNotulenFileChange} 
                    className="form-input" 
                  />
                  {notulenFile && <div className="file-selected">📎 {notulenFile.name}</div>}
                </div>

                <div className="form-field">
  <label>📑 Arsip Notulen</label>
  <input
    value={form.arsipNotulen || ''}
    onChange={e => onChangeField('arsipNotulen', e.target.value)}
    className="form-input"
    placeholder="Status arsip notulen..."
  />
</div>

                <div className="form-field">
  <label>✍️ Notulis</label>
  <input
    value={form.notulis || ''}
    onChange={e => onChangeField('notulis', e.target.value)}
    className="form-input"
    placeholder="Nama notulis..."
  />
</div>

                <div className="form-field">
  <label>📄 BA</label>
  <input
    value={form.ba || ''}
    onChange={e => onChangeField('ba', e.target.value)}
    className="form-input"
    placeholder="Berita Acara..."
  />
</div>

                <div className="form-field">
  <label>📋 BA PTR (PTR/PIR/Fallback)</label>
  <input
    value={form.ptrPirFallback || ''}
    onChange={e => onChangeField('ptrPirFallback', e.target.value)}
    className="form-input"
    placeholder="PTR, PIR, atau Fallback..."
  />
</div>

                <div className="form-field">
                  <label>📎 File (opsional)</label>
                  <input 
                    type="file" 
                    onChange={onFileChange} 
                    className="form-input" 
                  />
                  {file && <div className="file-selected">📎 {file.name}</div>}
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
    </div>
  );
}