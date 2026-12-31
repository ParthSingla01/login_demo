import { useEffect, useState } from 'react';

export default function App() {
  const [signup, setSignup] = useState(false);
  const [token, setToken] = useState(() => sessionStorage.getItem('token'));
  const [user, setUser] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  function logout() {
    sessionStorage.removeItem('token');
    setToken(null);
    setUser(null);
  }

  useEffect(() => {
    if (!token) return;
    fetch('/api/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(async res => (res.ok ? setUser(await res.json()) : logout()))
      .catch(() => setMessage('Couldn’t reach the server. Try again.'));
  }, [token]);

  async function submit(e) {
    e.preventDefault();
    setMessage('');
    setBusy(true);
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await fetch(signup ? '/api/signup' : '/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) return setMessage(data.message);
      sessionStorage.setItem('token', data.token);
      setToken(data.token);
    } catch {
      setMessage('Couldn’t reach the server. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (user) {
    return (
      <main>
        <h1>You’re logged in</h1>
        <p>{user.email}</p>
        <button className="primary" onClick={logout}>Log out</button>
      </main>
    );
  }

  return (
    <main>
      <h1>{signup ? 'Sign up' : 'Log in'}</h1>
      <form onSubmit={submit}>
        <label>Email <input name="email" type="email" autoComplete="email" required /></label>
        <label>Password
          <input name="password" type="password" minLength={8} maxLength={72} required
                 autoComplete={signup ? 'new-password' : 'current-password'} />
        </label>
        <button className="primary" disabled={busy}>{signup ? 'Sign up' : 'Log in'}</button>
      </form>
      <p className="error" role="alert">{message}</p>
      <button className="link" onClick={() => { setSignup(!signup); setMessage(''); }}>
        {signup ? 'Have an account? Log in' : 'New here? Create an account'}
      </button>
    </main>
  );
}
