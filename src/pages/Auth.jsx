import { useState } from 'react';
import { supabase } from '../utils/supabaseClient';

function Auth() {
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [logs, setLogs] = useState([
    { text: 'CipherDrop Authentication Portal', type: 'info' },
    { text: 'Type your credentials and press [ENTER] to authenticate.', type: 'muted' },
  ]);
  const [loading, setLoading] = useState(false);

  function addLog(text, type = 'info') {
    setLogs(prev => [...prev, { text, type }]);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email || !password) {
      addLog('ERROR: Email and password are required.', 'error');
      return;
    }
    setLoading(true);
    addLog(`Attempting ${mode === 'login' ? 'authentication' : 'registration'}...`);

    let result;
    if (mode === 'login') {
      result = await supabase.auth.signInWithPassword({ email, password });
    } else {
      result = await supabase.auth.signUp({ email, password });
    }

    if (result.error) {
      addLog('ERROR: ' + result.error.message, 'error');
    } else {
      if (mode === 'signup') {
        addLog('Registration successful. Check your email to confirm your account.', 'success');
      } else {
        addLog('Authentication successful. Loading secure vault...', 'success');
      }
    }
    setLoading(false);
  }

  function getLogStyle(type) {
    switch (type) {
      case 'error': return { color: 'var(--term-error)' };
      case 'success': return { color: '#00ff88' };
      case 'muted': return { color: 'var(--term-muted)' };
      default: return { color: 'var(--term-fg)' };
    }
  }

  return (
    <div>
      <div style={{ marginBottom: '1rem', borderBottom: '1px solid var(--term-muted)', paddingBottom: '1rem' }}>
        {logs.map((log, i) => (
          <div key={i} style={{ ...getLogStyle(log.type), margin: '2px 0' }}>{log.text}</div>
        ))}
      </div>

      <form onSubmit={handleSubmit}>
        <div className="cli-input-wrapper" style={{ marginBottom: '0.75rem' }}>
          <span className="cli-prompt">email:</span>
          <input
            className="cli-input"
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="user@domain.com"
            autoFocus
            spellCheck={false}
          />
        </div>

        <div className="cli-input-wrapper" style={{ marginBottom: '1rem' }}>
          <span className="cli-prompt">pass: </span>
          <input
            className="cli-input"
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </div>

        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <button className="term-btn" type="submit" disabled={loading}>
            {loading ? 'Processing...' : mode === 'login' ? '[ LOGIN ]' : '[ REGISTER ]'}
          </button>
          <span
            style={{ color: 'var(--term-blue)', cursor: 'pointer', fontSize: '0.85rem' }}
            onClick={() => {
              setMode(mode === 'login' ? 'signup' : 'login');
              setLogs([{ text: mode === 'login' ? 'Switched to registration mode.' : 'Switched to login mode.', type: 'muted' }]);
            }}
          >
            {mode === 'login' ? '→ Create an account' : '→ Already have an account? Login'}
          </span>
        </div>
      </form>
    </div>
  );
}

export default Auth;
