import { useState, useEffect } from 'react';
import { listFiles, shredFile } from '../utils/fileService';
import { supabase } from '../utils/supabaseClient';

function formatTimeLeft(expiresAt) {
  const diff = new Date(expiresAt) - new Date();
  if (diff <= 0) return 'EXPIRED';
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  return `${hours}h ${minutes}m`;
}

function Dashboard() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [shredding, setShredding] = useState(null);

  async function fetchFiles() {
    setLoading(true);
    setError(null);
    try {
      const data = await listFiles();
      setFiles(data);
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchFiles();
    // Refresh the countdown timer every minute
    const interval = setInterval(() => {
      setFiles(prev => [...prev]); // trigger re-render to update timers
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  async function handleShred(fileId) {
    if (!window.confirm('CONFIRM SHRED: This will permanently destroy the file and its link. Continue?')) return;
    setShredding(fileId);
    try {
      await shredFile(fileId);
      setFiles(prev => prev.filter(f => f.id !== fileId));
    } catch (err) {
      setError('Shred failed: ' + err.message);
    }
    setShredding(null);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  function copyLink(fileId) {
    // We can't reconstruct the key here (it was never stored server-side)
    // So we'll copy just the drop URL, and note that the full link with key is only from the upload session
    navigator.clipboard.writeText(`${window.location.origin}/drop/${fileId}`);
    alert('Drop URL copied (without key). The full key link was shown only at upload time.)');
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--term-muted)', paddingBottom: '0.75rem' }}>
        <span style={{ color: 'var(--term-blue)' }}>// Active Drops — Secure Vault</span>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <button className="term-btn" onClick={fetchFiles} style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }}>
            [REFRESH]
          </button>
          <button className="term-btn" onClick={handleLogout} style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem', borderColor: 'var(--term-error)', color: 'var(--term-error)' }}>
            [LOGOUT]
          </button>
        </div>
      </div>

      {loading && <div style={{ color: 'var(--term-muted)' }}>Loading vault contents...</div>}
      {error && <div style={{ color: 'var(--term-error)' }}>ERROR: {error}</div>}

      {!loading && files.length === 0 && (
        <div style={{ color: 'var(--term-muted)' }}>
          No active drops found. Use the terminal below to encrypt and upload a file.
        </div>
      )}

      {!loading && files.length > 0 && (
        <div>
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: '1fr 1fr 1fr auto', 
            gap: '0.5rem', 
            padding: '0.4rem 0',
            borderBottom: '1px solid var(--term-muted)',
            color: 'var(--term-muted)',
            fontSize: '0.8rem',
            marginBottom: '0.5rem'
          }}>
            <span>DROP ID</span>
            <span>CREATED</span>
            <span>EXPIRES IN</span>
            <span>ACTION</span>
          </div>

          {files.map(file => {
            const expired = new Date(file.expires_at) < new Date();
            return (
              <div key={file.id} style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr auto',
                gap: '0.5rem',
                padding: '0.5rem 0',
                borderBottom: '1px solid #1a1a1a',
                alignItems: 'center',
                opacity: expired ? 0.5 : 1,
              }}>
                <span style={{ color: 'var(--term-blue)', fontSize: '0.8rem', fontFamily: 'var(--term-font)' }}>
                  {file.id.slice(0, 8)}...
                </span>
                <span style={{ color: 'var(--term-fg)', fontSize: '0.8rem' }}>
                  {new Date(file.created_at).toLocaleDateString()}
                </span>
                <span style={{ 
                  color: expired ? 'var(--term-error)' : '#ffaa00',
                  fontSize: '0.8rem'
                }}>
                  {formatTimeLeft(file.expires_at)}
                </span>
                <button
                  className="term-btn"
                  onClick={() => handleShred(file.id)}
                  disabled={shredding === file.id}
                  style={{ 
                    fontSize: '0.75rem', 
                    padding: '0.2rem 0.5rem',
                    borderColor: 'var(--term-error)',
                    color: 'var(--term-error)',
                  }}
                >
                  {shredding === file.id ? '...' : '[SHRED]'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default Dashboard;
