import { useState, useRef } from 'react';
import { generateKey, exportKey, encryptFileMockStream } from '../utils/crypto';
import { uploadFile } from '../utils/fileService';

function Home() {
  const [command, setCommand] = useState('');
  const [logs, setLogs] = useState([
    { type: 'info', text: 'CipherDrop v1.0.0 — Zero-Knowledge File Transfer' },
    { type: 'info', text: 'Type "upload" to encrypt and share a file.' },
    { type: 'muted', text: 'Type "help" for available commands.' },
  ]);
  const [progress, setProgress] = useState(0);
  const [shareLink, setShareLink] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [expiresIn, setExpiresIn] = useState(24); // hours

  const fileInputRef = useRef(null);
  const logsEndRef = useRef(null);

  function addLog(text, type = 'info') {
    setLogs(prev => [...prev, { type, text }]);
    setTimeout(() => logsEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  }

  function buildProgressBar(percent) {
    const width = 30;
    const filled = Math.round((percent / 100) * width);
    const empty = width - filled;
    return `[${'>'.repeat(filled)}${'.'.repeat(empty)}] ${percent}%`;
  }

  async function handleFileSelected(e) {
    const file = e.target.files[0];
    if (!file) return;

    setIsProcessing(true);
    setShareLink(null);
    setProgress(0);

    addLog(`FILE: ${file.name} (${(file.size / 1024).toFixed(1)} KB)  |  EXPIRES IN: ${expiresIn}h`);
    addLog('Generating AES-256-GCM master key...');

    try {
      const key = await generateKey();
      addLog('Key generated. Starting encryption stream...');

      const encryptedBlob = await encryptFileMockStream(file, key, (pct) => {
        setProgress(pct);
        addLog(buildProgressBar(pct), 'progress');
      });

      addLog('Encryption complete. Uploading to Supabase secure vault...');

      // For the encrypted_name field we store a simple placeholder (file.name encoded)
      // In a real scenario you'd encrypt this with the same AES key
      const encryptedName = btoa(unescape(encodeURIComponent(file.name)));

      const fileId = await uploadFile(encryptedBlob, encryptedName, expiresIn);
      const exportedKey = await exportKey(key);

      const link = `${window.location.origin}/drop/${fileId}#key=${exportedKey}`;
      setShareLink(link);

      addLog('Upload successful. Zero-knowledge link generated:', 'success');
      addLog(link, 'link');
      addLog(`Link expires in ${expiresIn} hours. The key never left your browser.`, 'warn');
    } catch (err) {
      addLog('ERROR: ' + err.message, 'error');
    }

    setIsProcessing(false);
    e.target.value = '';
  }

  function handleCommand(e) {
    if (e.key !== 'Enter') return;
    const cmd = command.trim().toLowerCase();
    setCommand('');
    addLog(`> ${cmd}`, 'cmd');

    if (cmd === 'upload') {
      if (isProcessing) {
        addLog('A transfer is already in progress. Please wait.', 'warn');
        return;
      }
      addLog('Opening file system...');
      fileInputRef.current.click();
    } else if (cmd === 'clear') {
      setLogs([{ type: 'info', text: 'Terminal cleared.' }]);
      setShareLink(null);
    } else if (cmd === 'help') {
      addLog('Available commands:', 'info');
      addLog('  upload   — Select a file to encrypt and upload', 'muted');
      addLog('  clear    — Clear the terminal output', 'muted');
      addLog('  help     — Show this message', 'muted');
    } else {
      addLog(`Command not found: "${cmd}". Type "help".`, 'error');
    }
  }

  function getLogStyle(type) {
    switch (type) {
      case 'error':    return { color: 'var(--term-error)' };
      case 'success':  return { color: '#00ff88' };
      case 'warn':     return { color: '#ffaa00' };
      case 'muted':    return { color: 'var(--term-muted)' };
      case 'cmd':      return { color: '#aaaaaa' };
      case 'link':     return { color: 'var(--term-blue)', wordBreak: 'break-all' };
      case 'progress': return { color: 'var(--term-blue)' };
      default:         return { color: 'var(--term-fg)' };
    }
  }

  return (
    <div>
      {/* Expiry selector */}
      <div style={{ marginBottom: '0.75rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <span style={{ color: 'var(--term-muted)', fontSize: '0.85rem' }}>link-ttl:</span>
        {[1, 6, 24, 72].map(h => (
          <button
            key={h}
            className="term-btn"
            onClick={() => setExpiresIn(h)}
            style={{
              fontSize: '0.75rem',
              padding: '0.2rem 0.5rem',
              background: expiresIn === h ? 'var(--term-fg)' : 'transparent',
              color: expiresIn === h ? 'var(--term-bg)' : 'var(--term-fg)',
            }}
          >
            {h}h
          </button>
        ))}
      </div>

      {/* Terminal log output */}
      <div style={{ height: '50vh', overflowY: 'auto', borderBottom: '1px solid var(--term-muted)', paddingBottom: '1rem' }}>
        {logs.map((log, i) => (
          <div key={i} style={{ ...getLogStyle(log.type), margin: '2px 0' }}>
            {log.type === 'link' ? (
              <a href={log.text} target="_blank" rel="noreferrer" style={{ color: 'var(--term-blue)' }}>
                {log.text}
              </a>
            ) : log.text}
          </div>
        ))}
        <div ref={logsEndRef} />
      </div>

      {isProcessing && (
        <div style={{ margin: '0.5rem 0', color: 'var(--term-blue)' }}>
          {buildProgressBar(progress)}
        </div>
      )}

      {shareLink && (
        <div style={{ margin: '0.75rem 0', padding: '0.75rem', border: '1px solid #00ff88' }}>
          <div style={{ color: '#00ff88' }}>✓ SHARE LINK READY — Click to copy</div>
          <div
            style={{ color: 'var(--term-blue)', wordBreak: 'break-all', marginTop: '0.25rem', fontSize: '0.82rem', cursor: 'pointer' }}
            onClick={() => navigator.clipboard.writeText(shareLink)}
            title="Click to copy"
          >
            {shareLink}
          </div>
          <div style={{ color: 'var(--term-muted)', fontSize: '0.75rem', marginTop: '0.25rem' }}>
            Expires in {expiresIn}h. Save this link now — the key cannot be recovered.
          </div>
        </div>
      )}

      {/* CLI input */}
      <div className="cli-input-wrapper">
        <span className="cli-prompt">user@cipherdrop:~$</span>
        <input
          className="cli-input"
          type="text"
          value={command}
          onChange={e => setCommand(e.target.value)}
          onKeyDown={handleCommand}
          placeholder={isProcessing ? 'Encrypting...' : 'type a command...'}
          disabled={isProcessing}
          autoFocus
          spellCheck={false}
        />
      </div>

      <input ref={fileInputRef} type="file" className="hidden-file-input" onChange={handleFileSelected} />
    </div>
  );
}

export default Home;
