import React, { useState } from 'react';
import { Meteor } from 'meteor/meteor';
import { useTracker } from 'meteor/react-meteor-data';

export const Login: React.FC = () => {
  const { user, userId } = useTracker(() => {
    return {
      userId: Meteor.userId(),
      user: Meteor.user(),
    };
  });

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    Meteor.loginWithPassword(username, password, err => {
      setLoading(false);
      if (err) {
        setError(err.reason || err.message);
      }
    });
  };

  const onLogout = () => {
    Meteor.logout();
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Login</h2>
        <p className="text-sm text-slate-400">
          Sign in to access the Provider Admin page.
        </p>
      </div>

      {userId ? (
        <div className="space-y-2">
          <div className="text-sm">Signed in as {user?.username || user?.emails?.[0]?.address || userId}</div>
          <button
            className="px-4 py-2 rounded bg-slate-800 border border-slate-700 text-sm"
            onClick={onLogout}
          >
            Log out
          </button>
        </div>
      ) : (
        <form onSubmit={onLogin} className="space-y-3 max-w-sm">
          <label className="space-y-1 block text-sm">
            <span>Username or Email</span>
            <input
              className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2"
              value={username}
              onChange={e => setUsername(e.target.value)}
              required
            />
          </label>
          <label className="space-y-1 block text-sm">
            <span>Password</span>
            <input
              className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </label>
          {error && <div className="text-sm text-rose-400">{error}</div>}
          <button
            type="submit"
            className="px-4 py-2 rounded bg-sky-500 text-sm font-semibold disabled:opacity-50"
            disabled={loading}
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      )}
    </div>
  );
};

