import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { importKey, decryptFileMockStream } from '../utils/crypto';
import { downloadFile } from '../utils/fileService';

function Drop() {
  const { id } = useParams();
  const [status, setStatus] = useState('INITIALIZING');
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState(null);

  function addLog(text, type = 'info') {
    setLogs(prev => [...prev, { text, type }]);
  }

  function getLogStyle(type) {
    switch (type) {
      case 'error':   return { color: 'var(--term-error)' };
      case 'success': return { color: '#00ff88' };
      case 'warn':    return { color: '#ffaa00' };
      case 'muted':   return { color: 'var(--term-muted)' };
      default:        return { color: 'var(--term-fg)' };
    }
  }

  useEffect(() => {
    async function decryptAndDownload() {
      addLog(`DROP ID: ${id}`);
      addLog('Parsing encryption key from URL hash...');

      const hash = window.location.hash;
      const keyParam = new URLSearchParams(hash.slice(1)).get('key');

      if (!keyParam) {
        setError('ACCESS DENIED: No decryption key found in URL.');
        setStatus('ERROR');
        addLog('No #key parameter found.', 'error');
        return;
      }

      addLog('Key fragment detected. Importing CryptoKey...');

      let key;
      try {
        key = await importKey(keyParam);
        addLog('CryptoKey imported successfully.');
      } catch (err) {
        setError('ACCESS DENIED: Failed to parse key. The URL may be corrupt.');
        setStatus('ERROR');
        addLog('Key import failed: ' + err.message, 'error');
        return;
      }

      addLog('Fetching encrypted payload from Supabase vault...');
      setStatus('FETCHING');

      let encryptedBlob;
      try {
        encryptedBlob = await downloadFile(id);
        addLog(`Encrypted payload received (${(encryptedBlob.size / 1024).toFixed(1)} KB).`);
      } catch (err) {
        setError(err.message);
        setStatus('ERROR');
        addLog(err.message, 'error');
        return;
      }

      addLog('Starting decryption stream in browser memory...');
      setStatus('DECRYPTING');

      let decryptedFile;
      try {
        decryptedFile = await decryptFileMockStream(encryptedBlob, key);
        addLog(`Decryption complete. File: "${decryptedFile.name}"`, 'success');
      } catch (err) {
        setError('ACCESS DENIED: Corrupt Cipher. Authentication tag mismatch. The key or data has been tampered with.');
        setStatus('ERROR');
        addLog('AES-GCM authentication failed: ' + err.message, 'error');
        return;
      }

      addLog('Triggering browser download...', 'success');
      setStatus('DOWNLOADING');

      const url = URL.createObjectURL(decryptedFile);
      const a = document.createElement('a');
      a.href = url;
      a.download = decryptedFile.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      addLog('Download initiated. Supabase vault only ever held ciphertext.', 'success');
      addLog('The decryption key never left your browser.', 'muted');
      setStatus('DONE');
    }

    decryptAndDownload();
  }, [id]);

  return (
    <div>
      <div style={{ marginBottom: '1rem' }}>
        <span style={{ color: 'var(--term-muted)' }}>// Incoming Drop — Decryption Engine Active</span>
      </div>

      <div style={{ padding: '1rem', border: '1px solid var(--term-muted)', minHeight: '200px' }}>
        {logs.map((log, i) => (
          <div key={i} style={{ ...getLogStyle(log.type), margin: '3px 0' }}>
            <span style={{ color: 'var(--term-muted)', marginRight: '0.5rem' }}>[{String(i).padStart(2, '0')}]</span>
            {log.text}
          </div>
        ))}
      </div>

      <div style={{ marginTop: '1rem' }}>
        {status === 'INITIALIZING' && <div style={{ color: 'var(--term-blue)' }}>● Initializing...</div>}
        {status === 'FETCHING'     && <div style={{ color: 'var(--term-blue)' }}>● Fetching from Supabase vault...</div>}
        {status === 'DECRYPTING'   && <div style={{ color: '#ffaa00' }}>● Decrypting in browser memory...</div>}
        {status === 'DOWNLOADING'  && <div style={{ color: '#00ff88' }}>● Preparing download...</div>}
        {status === 'DONE'         && <div style={{ color: '#00ff88' }}>✓ TRANSFER COMPLETE — File delivered securely.</div>}
        {status === 'ERROR'        && (
          <div style={{ marginTop: '1rem', padding: '1rem', border: '1px solid var(--term-error)' }}>
            <div style={{ color: 'var(--term-error)', fontWeight: 'bold', marginBottom: '0.5rem' }}>✖ SYSTEM ALERT</div>
            <div style={{ color: 'var(--term-error)' }}>{error}</div>
          </div>
        )}
      </div>

      <div style={{ marginTop: '2rem' }}>
        <a href="/" style={{ color: 'var(--term-muted)' }}>← Back to terminal</a>
      </div>
    </div>
  );
}

export default Drop;
