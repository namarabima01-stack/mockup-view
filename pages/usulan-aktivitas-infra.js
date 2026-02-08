import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';

const FIELDS = [
  { key: 'linkDmp', label: '🗃️ Link DMP', hint: 'INSERT LINK DMP DAN SHARE ACCESS TO VIEW\nAhmad.Muhajir@bni.co.id\nNoor.Muhammad@bni.co.id\nWinanda.Sinaga@bni.co.id' },
  { key: 'hariTanggalPraRcb', label: '📅 Hari/Tanggal Pra-RCB', hint: 'Hari/Tanggal Pelaksanaan Pra-RCB diisi oleh Sekretariat RCB' },
  { key: 'usulanAktivitas', label: '📝 Usulan/Aktivitas', hint: 'Isi Usulan Aktivitas Infra' },
  { key: 'pengusul', label: '👤 Pengusul', hint: 'Divisi?' },
  { key: 'deskripsiAktivitas', label: '📄 Deskripsi Aktivitas', hint: 'Berikan deskripsi/penjelasan singkat terkait usulan aktivitas' },
  { key: 'picPmPo', label: '👨‍💼 PIC PM/PO', hint: 'Nama PIC PM/PO *bila ada' },
  { key: 'uic', label: '🏢 UIC', hint: 'Siapa saja yang terlibat dalam usulan? (BNI & Vendor)' },
  { key: 'skenarioFallback', label: '🔄 Skenario Fallback/Rollback', hint: 'Apakah sudah memiliki skenario Fallback/Rollback?' },
  { key: 'rundownActivity', label: '📋 Rundown Activity', hint: 'Apakah sudah mempersiapkan Rundown Activity?' },
  { key: 'skenarioPirPtr', label: '🎯 Skenario PIR/PTR', hint: 'Apakah sudah memiliki skenario PIR/PTR?' },
  { key: 'reviewKesiapan', label: '✅ Review Kesiapan Infrastruktur', hint: 'Kesiapan Server/Network?' },
  { key: 'impactToSystem', label: '⚠️ Impact to System', hint: 'Jika usulan ini tidak dilakukan, berakibat apa terhadap sistem?' },
  { key: 'dependencyIntra', label: '🔗 Dependency Intra System', hint: 'Apakah terdapat object yang di deliver?' },
  { key: 'transactionalType', label: '💳 Transactional Type', hint: 'Apakah usulan termasuk trasaksional atau non-transaksional?' },
  { key: 'impactExternal', label: '👥 Impact to External User', hint: 'Apakah usulan berdampak pada pengguna eksternal / nasabah?' },
  { key: 'downtime', label: '⏱️ Downtime', hint: 'Apakah terjadi downtime? Estimasi lamanya downtime?' }
];

const DEFAULT_FORM = FIELDS.reduce((s, f) => (s[f.key] = '', s), {});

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

export default function UsulanAktivitasInfra() {
  const [entries, setEntries] = useState([]);
  const [dmpFile, setDmpFile] = useState(null);
  const [evidenceFile, setEvidenceFile] = useState(null);
  const [notulenFile, setNotulenFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [currentView, setCurrentView] = useState('home');
  const [searchText, setSearchText] = useState('');
  const [hasLoaded, setHasLoaded] = useState(false);
  const [viewingFile, setViewingFile] = useState(null);
  const searchInputRef = useRef(null);

  const defaultForm = useMemo(() => ({ ...DEFAULT_FORM }), []);
  const [form, setForm] = useState(defaultForm);

  // Load entries from API
  useEffect(() => {
    if (hasLoaded) return;
    
    const fetchEntries = async () => {
      try {
        const res = await fetch('/api/usulan-aktivitas-infra');
        if (res.ok) {
          const data = await res.json();
          setEntries(data);
          localStorage.setItem('usulanInfraEntries', JSON.stringify(data));
        } else {
          const saved = localStorage.getItem('usulanInfraEntries');
          if (saved) {
            setEntries(JSON.parse(saved));
          }
        }
      } catch (error) {
        console.error('Error fetching entries:', error);
        const saved = localStorage.getItem('usulanInfraEntries');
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

  const onChangeField = useCallback((key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
  }, []);

  const onDmpFileChange = useCallback((e) => {
    setDmpFile(e.target.files[0] || null);
  }, []);

  const onEvidenceFileChange = useCallback((e) => {
    setEvidenceFile(e.target.files[0] || null);
  }, []);

  const onNotulenFileChange = useCallback((e) => {
    setNotulenFile(e.target.files[0] || null);
  }, []);

  const editEntry = useCallback((entry) => {
    setEditingEntry(entry);
    setForm({ ...entry });
    setDmpFile(null);
    setEvidenceFile(null);
    setNotulenFile(null);
    setIsModalOpen(true);
  }, []);

  const resetForm = useCallback(() => {
    setForm(defaultForm);
    setDmpFile(null);
    setEvidenceFile(null);
    setNotulenFile(null);
    setEditingEntry(null);
  }, [defaultForm]);

  const onSubmit = useCallback(async (e) => {
    e.preventDefault();
    console.log('🚀 onSubmit called');

    const currentForm = { ...form };

    if (!currentForm.usulanAktivitas?.trim()) {
      alert('Mohon lengkapi field Usulan/Aktivitas');
      return;
    }

    setLoading(true);
    
    try {
      // Prepare files for API - only include files with actual base64 data
      const dmpFilesToUpload = [];
      const evidenceFilesToUpload = [];
      const notulenFilesToUpload = [];

      if (dmpFile) {
        const base64 = await toBase64(dmpFile);
        dmpFilesToUpload.push({ name: dmpFile.name, dataBase64: base64.split(',')[1] });
      }

      if (evidenceFile) {
        const base64 = await toBase64(evidenceFile);
        evidenceFilesToUpload.push({ name: evidenceFile.name, dataBase64: base64.split(',')[1] });
      }

      if (notulenFile) {
        const base64 = await toBase64(notulenFile);
        notulenFilesToUpload.push({ name: notulenFile.name, dataBase64: base64.split(',')[1] });
      }

      const finalForm = {
        ...currentForm,
        updatedAt: new Date().toISOString()
      };

      // Only include files if there are new files to upload
      if (dmpFilesToUpload.length > 0) {
        finalForm.dmpFiles = dmpFilesToUpload;
      }
      if (evidenceFilesToUpload.length > 0) {
        finalForm.evidenceFiles = evidenceFilesToUpload;
      }
      if (notulenFilesToUpload.length > 0) {
        finalForm.notulenFiles = notulenFilesToUpload;
      }

      console.log('📤 Sending data to API:', editingEntry ? 'PUT' : 'POST');

      let res;
      if (editingEntry) {
        res = await fetch(`/api/usulan-aktivitas-infra/${editingEntry.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(finalForm)
        });
      } else {
        // Create new entry - don't send id/createdAt, API will create them
        res = await fetch('/api/usulan-aktivitas-infra', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(finalForm)
        });
      }

      console.log('📥 API Response status:', res.status);

      if (res.ok) {
        const refreshRes = await fetch('/api/usulan-aktivitas-infra');
        if (refreshRes.ok) {
          const data = await refreshRes.json();
          setEntries(data);
          localStorage.setItem('usulanInfraEntries', JSON.stringify(data));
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
  }, [form, dmpFile, evidenceFile, notulenFile, editingEntry, resetForm]);

  const deleteEntry = useCallback(async (idToDelete) => {
    if (!idToDelete) {
      alert('ID tidak valid: ' + idToDelete);
      return;
    }
    if (!confirm('Apakah Anda yakin ingin menghapus entri ini?')) return;

    try {
      const res = await fetch(`/api/usulan-aktivitas-infra/${idToDelete}`, { 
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
      localStorage.setItem('usulanInfraEntries', JSON.stringify(updatedEntries));
      
      try {
        const refreshRes = await fetch('/api/usulan-aktivitas-infra');
        if (refreshRes.ok) {
          const freshData = await refreshRes.json();
          setEntries(freshData);
          localStorage.setItem('usulanInfraEntries', JSON.stringify(freshData));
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
    if (!searchText.trim()) return true;
    
    const search = searchText.toLowerCase();
    return FIELDS.some(field => 
      (entry[field.key] || '').toLowerCase().includes(search)
    );
  }), [entries, searchText]);

  const allFiles = useMemo(() => {
    const files = [];
    entries.forEach(entry => {
      (entry.dmpFiles || []).forEach(fileData => {
        const fileName = getFileName(fileData);
        const fileUrl = getFileUrl(fileData);
        files.push({
          name: fileName,
          url: fileUrl,
          fromEntry: entry.usulanAktivitas || 'Tanpa judul',
          type: 'DMP File'
        });
      });
      (entry.evidenceFiles || []).forEach(fileData => {
        const fileName = getFileName(fileData);
        const fileUrl = getFileUrl(fileData);
        files.push({
          name: fileName,
          url: fileUrl,
          fromEntry: entry.usulanAktivitas || 'Tanpa judul',
          type: 'Evidence File'
        });
      });
      (entry.notulenFiles || []).forEach(fileData => {
        const fileName = getFileName(fileData);
        const fileUrl = getFileUrl(fileData);
        files.push({
          name: fileName,
          url: fileUrl,
          fromEntry: entry.usulanAktivitas || 'Tanpa judul',
          type: 'Notulen File'
        });
      });
    });
    return files;
  }, [entries]);

  // Export Excel function
  const handleExportExcel = useCallback(() => {
    const url = '/api/export-infra-excel';
    window.open(url, '_blank');
  }, []);

  const viewFile = useCallback((fileData) => {
    if (typeof fileData === 'string') {
      setViewingFile({ name: getFileName(fileData), url: getFileUrl(fileData) });
    } else {
      setViewingFile({ name: fileData.name || getFileName(fileData), url: fileData.url || getFileUrl(fileData) });
    }
  }, []);

  const getFileType = (fileName) => {
    if (!fileName) return 'unknown';
    const ext = fileName.toLowerCase().split('.').pop();
    if (['pdf'].includes(ext)) return 'pdf';
    if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext)) return 'image';
    if (['txt', 'log', 'md'].includes(ext)) return 'text';
    if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(ext)) return 'office';
    return 'unknown';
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

        .actions-section {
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

        .card-subtitle {
          font-size: 14px;
          color: #6b7280;
          margin-top: 6px;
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

        .edit-btn, .delete-btn, .view-btn {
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

        .view-btn {
          background: #10b981;
          color: white;
          font-size: 12px;
          padding: 4px 8px;
        }

        .view-btn:hover {
          background: #059669;
        }

        .file-link {
          color: #3b82f6;
          cursor: pointer;
          text-decoration: underline;
          font-size: 13px;
        }

        .file-link:hover {
          color: #2563eb;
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

        .modal {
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

        .modal-header h2 {
          margin: 0;
          font-size: 28px;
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
        }

        .close-btn:hover {
          background: rgba(255, 255, 255, 0.3);
          transform: rotate(90deg);
        }

        .form-content {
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

        .form-input, .form-textarea {
          padding: 12px 16px;
          border-radius: 10px;
          border: 2px solid #e5e7eb;
          font-size: 14px;
          font-weight: 500;
          transition: all 0.3s ease;
          font-family: inherit;
        }

        .form-input:focus, .form-textarea:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .form-textarea {
          min-height: 100px;
          resize: vertical;
        }

        .file-selected {
          margin-top: 8px;
          padding: 8px 12px;
          background: #f0fdf4;
          border: 1px solid #86efac;
          border-radius: 8px;
          font-size: 13px;
          color: #166534;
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
        }

        .btn-secondary:hover {
          background: #4b5563;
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

        .file-viewer-body {
          padding: 24px;
          background: #f9fafb;
          overflow-y: auto;
          max-height: calc(90vh - 100px);
        }

        .file-preview {
          margin-bottom: 20px;
        }

        .file-actions {
          display: flex;
          gap: 12px;
          justify-content: flex-end;
        }

        .btn-download,
        .btn-open {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 10px 18px;
          border-radius: 10px;
          border: none;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          text-decoration: none;
        }

        .btn-download {
          background: #3b82f6;
          color: white;
        }

        .btn-download:hover {
          background: #2563eb;
        }

        .btn-open {
          background: #10b981;
          color: white;
        }

        .btn-open:hover {
          background: #059669;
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

      <header className="main-header">
        <h1>🏗️ Usulan Aktivitas Infrastruktur</h1>
        <div className="subtitle">Kelola usulan aktivitas infrastruktur dengan mudah dan efisien</div>
      </header>

      {currentView === 'home' && (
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
                  onClick={() => viewFile(file.name)}
                >
                  <div className="folder-item-icon">📄</div>
                  <div className="folder-item-name" style={{ fontSize: '14px', fontWeight: '600' }}>
                    {file.name}
                  </div>
                  <div className="folder-item-type" style={{ fontSize: '12px', color: '#6b7280' }}>
                    {file.fromEntry} • {file.type}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {currentView === 'rekap' && (
        <>
          <div className="actions-section">
            <button onClick={() => setIsModalOpen(true)} className="btn-primary">
              <span>✨</span>
              <span>Tambah Usulan Baru</span>
            </button>
            <button onClick={handleExportExcel} className="btn-export">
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
                placeholder="Cari berdasarkan usulan, pengusul, deskripsi, dll..." 
                value={searchText}
                onChange={e => setSearchText(e.target.value)}
                className="filter-input"
              />
            </div>
          </div>

          <section className="card">
            <h3>📊 Data Usulan ({visible.length})</h3>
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
                    <th>Files</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.length === 0 ? (
                    <tr>
                      <td colSpan={FIELDS.length + 3} style={{ textAlign: 'center', padding: '40px' }}>
                        Belum ada data. Klik tombol "Tambah Usulan Baru" untuk menambahkan.
                      </td>
                    </tr>
                  ) : (
                    visible.map((r, i) => (
                      <tr key={r.id || i}>
                        <td>{i + 1}</td>
                        {FIELDS.map(field => {
                          const raw = r[field.key] || '';
                          const text = raw.toString();
                          const short = text.length > 80 ? `${text.substring(0, 80)}...` : (text || '-');
                          return <td key={field.key}>{short}</td>;
                        })}
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            {r.dmpFiles?.map((file, idx) => (
                              <span key={`dmp-${idx}`} className="file-link" onClick={() => viewFile(file)}>
                                📄 {file}
                              </span>
                            ))}
                            {r.evidenceFiles?.map((file, idx) => (
                              <span key={`evi-${idx}`} className="file-link" onClick={() => viewFile(file)}>
                                📎 {file}
                              </span>
                            ))}
                            {r.notulenFiles?.map((file, idx) => (
                              <span key={`not-${idx}`} className="file-link" onClick={() => viewFile(file)}>
                                📝 {file}
                              </span>
                            ))}
                            {!r.dmpFiles?.length && !r.evidenceFiles?.length && !r.notulenFiles?.length && '-'}
                          </div>
                        </td>
                        <td className="action-cell">
                          <button onClick={() => editEntry(r)} className="edit-btn">✏️ Edit</button>
                          <button onClick={() => deleteEntry(r.id)} className="delete-btn">🗑️</button>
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

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => { resetForm(); setIsModalOpen(false); }}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingEntry ? '✏️ Edit Usulan' : '✨ Tambah Usulan Baru'}</h2>
              <button onClick={() => { resetForm(); setIsModalOpen(false); }} className="close-btn">✕</button>
            </div>

            <div className="form-content">
              {FIELDS.map(field => (
                <div key={field.key} className="form-field">
                  <label>{field.label}</label>
                  {field.hint && <div className="form-hint">{field.hint}</div>}
                  <textarea
                    value={form[field.key]}
                    onChange={e => onChangeField(field.key, e.target.value)}
                    className="form-textarea"
                    placeholder={`Masukkan ${field.label}...`}
                  />
                </div>
              ))}

              <div className="form-field">
                <label>📎 Upload DMP File</label>
                <input type="file" onChange={onDmpFileChange} className="form-input" />
                {dmpFile && <div className="file-selected">📎 {dmpFile.name}</div>}
                {editingEntry?.dmpFiles && editingEntry.dmpFiles.length > 0 && (
                  <div style={{ marginTop: '8px' }}>
                    <small style={{ color: '#6b7280' }}>File saat ini:</small>
                    {editingEntry.dmpFiles.map((f, idx) => (
                      <div key={idx} style={{ fontSize: '12px', color: '#374151' }}>📄 {f}</div>
                    ))}
                  </div>
                )}
              </div>

              <div className="form-field">
                <label>📎 Upload Evidence File</label>
                <input type="file" onChange={onEvidenceFileChange} className="form-input" />
                {evidenceFile && <div className="file-selected">📎 {evidenceFile.name}</div>}
                {editingEntry?.evidenceFiles && editingEntry.evidenceFiles.length > 0 && (
                  <div style={{ marginTop: '8px' }}>
                    <small style={{ color: '#6b7280' }}>File saat ini:</small>
                    {editingEntry.evidenceFiles.map((f, idx) => (
                      <div key={idx} style={{ fontSize: '12px', color: '#374151' }}>📎 {f}</div>
                    ))}
                  </div>
                )}
              </div>

              <div className="form-field">
                <label>📎 Upload Notulen File</label>
                <input type="file" onChange={onNotulenFileChange} className="form-input" />
                {notulenFile && <div className="file-selected">📎 {notulenFile.name}</div>}
                {editingEntry?.notulenFiles && editingEntry.notulenFiles.length > 0 && (
                  <div style={{ marginTop: '8px' }}>
                    <small style={{ color: '#6b7280' }}>File saat ini:</small>
                    {editingEntry.notulenFiles.map((f, idx) => (
                      <div key={idx} style={{ fontSize: '12px', color: '#374151' }}>📝 {f}</div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="modal-footer">
              <button 
                type="button" 
                onClick={() => { resetForm(); setIsModalOpen(false); }} 
                className="btn-secondary"
              >
                Batal
              </button>
              <button onClick={onSubmit} disabled={loading} className="btn-primary">
                {loading ? 'Menyimpan...' : editingEntry ? 'Perbarui Data' : 'Simpan Data'}
              </button>
            </div>
          </div>
        </div>
      )}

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
                  src={viewingFile.url || getFileUrl(viewingFile)} 
                  style={{ width: '100%', height: '600px', border: 'none', borderRadius: '8px' }}
                  title={viewingFile.name || viewingFile}
                />
              </div>
              <div className="file-actions">
                <a 
                  href={viewingFile.url || getFileUrl(viewingFile)} 
                  download={viewingFile.name || viewingFile}
                  className="btn-download"
                >
                  💾 Download File
                </a>
                <a 
                  href={viewingFile.url || getFileUrl(viewingFile)} 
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
