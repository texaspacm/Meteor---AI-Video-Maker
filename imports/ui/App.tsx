import React, { useState } from 'react';
import { useTracker } from 'meteor/react-meteor-data';
import { Meteor } from 'meteor/meteor';
import { WorkflowRunner } from './pages/WorkflowRunner';
import { Favorites } from './pages/Favorites';
import { ProviderAdmin } from './pages/ProviderAdmin';
import { Login } from './pages/Login';

export const App: React.FC = () => {
  const [route, setRoute] = useState<'run' | 'favorites' | 'providers' | 'login'>('run');
  const user = useTracker(() => Meteor.user(), []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50">
      <header className="flex justify-between px-6 py-4 border-b border-slate-800">
        <h1 className="text-lg font-semibold">AI Real Estate Workflows</h1>
        <nav className="space-x-4 text-sm">
          <button onClick={() => setRoute('run')}>Run Workflows</button>
          <button onClick={() => setRoute('favorites')}>Favorites</button>
          <button onClick={() => setRoute('providers')}>Provider Admin</button>
          <button onClick={() => setRoute('login')}>
            {user ? 'Account' : 'Login'}
          </button>
        </nav>
      </header>
      <main className="p-6 max-w-5xl mx-auto">
        {route === 'run' && <WorkflowRunner />}
        {route === 'favorites' && <Favorites />}
        {route === 'providers' && <ProviderAdmin />}
        {route === 'login' && <Login />}
      </main>
    </div>
  );
};
