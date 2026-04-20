import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { supabase } from './utils/supabaseClient';
import Home from './pages/Home';
import Drop from './pages/Drop';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';

function Nav({ user }) {
  const location = useLocation();
  const isDrop = location.pathname.startsWith('/drop/');

  if (isDrop) return null;

  return (
    <nav style={{ display: 'flex', gap: '1.5rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--term-muted)', paddingBottom: '0.75rem' }}>
      <Link to="/" style={{ color: location.pathname === '/' ? 'var(--term-fg)' : 'var(--term-muted)', textDecoration: 'none' }}>
        [TERMINAL]
      </Link>
      {user && (
        <Link to="/dashboard" style={{ color: location.pathname === '/dashboard' ? 'var(--term-fg)' : 'var(--term-muted)', textDecoration: 'none' }}>
          [VAULT]
        </Link>
      )}
      {!user && (
        <Link to="/auth" style={{ color: location.pathname === '/auth' ? 'var(--term-fg)' : 'var(--term-muted)', textDecoration: 'none' }}>
          [LOGIN]
        </Link>
      )}
    </nav>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="terminal-container">
        <div style={{ color: 'var(--term-muted)' }}>Authenticating session...</div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <div className="terminal-container">
        <header style={{ marginBottom: '1rem' }}>
          <h1>root@cipherdrop:~#</h1>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p style={{ color: 'var(--term-muted)' }}>Secure Zero-Knowledge File Transfer Protocol</p>
            {user && (
              <span style={{ color: 'var(--term-muted)', fontSize: '0.8rem' }}>
                ● {user.email}
              </span>
            )}
          </div>
        </header>

        <main>
          <Nav user={user} />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/drop/:id" element={<Drop />} />
            <Route path="/auth" element={user ? <Home /> : <Auth />} />
            <Route path="/dashboard" element={user ? <Dashboard /> : <Auth />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
