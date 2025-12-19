import React, { useState } from 'react';
import { useTracker } from 'meteor/react-meteor-data';
import { Meteor } from 'meteor/meteor';
import { WorkflowRunner } from './pages/WorkflowRunner';
import { Favorites } from './pages/Favorites';
import { ProviderAdmin } from './pages/ProviderAdmin';
import { Login } from './pages/Login';
import { WorkflowEditor } from './components/WorkflowEditor';

type Route = 'run' | 'favorites' | 'providers' | 'login' | 'editor';

interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  isActive: boolean;
  onClick: () => void;
}

const NavItem: React.FC<NavItemProps> = ({ icon, label, isActive, onClick }) => (
  <button
    onClick={onClick}
    className={`
      group relative w-10 h-10 flex items-center justify-center rounded-lg
      transition-all duration-200 ease-out
      ${isActive 
        ? 'bg-amber-500/20 text-amber-400' 
        : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800/60'
      }
    `}
    title={label}
  >
    {icon}
    <span className="
      absolute left-12 px-2 py-1 rounded-md text-xs font-medium
      bg-slate-800 text-slate-200 whitespace-nowrap
      opacity-0 scale-95 pointer-events-none
      group-hover:opacity-100 group-hover:scale-100
      transition-all duration-150 ease-out
      shadow-lg shadow-black/30
    ">
      {label}
    </span>
  </button>
);

// Icons as inline SVGs to avoid dependencies
const PlayIcon = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" />
  </svg>
);

const HeartIcon = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z" />
  </svg>
);

const CogIcon = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
  </svg>
);

const UserIcon = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
  </svg>
);

const LogoIcon = () => (
  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none">
    <path 
      d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" 
      stroke="currentColor" 
      strokeWidth={1.5} 
      strokeLinecap="round" 
      strokeLinejoin="round"
    />
    <path 
      d="M9 22V12h6v10" 
      stroke="currentColor" 
      strokeWidth={1.5} 
      strokeLinecap="round" 
      strokeLinejoin="round"
    />
  </svg>
);

const NodeEditorIcon = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6h3M10.5 18h3M6 10.5v3M18 10.5v3" />
  </svg>
);

export const App: React.FC = () => {
  const [route, setRoute] = useState<Route>('run');
  const user = useTracker(() => Meteor.user(), []);

  return (
    <div className="h-screen flex bg-slate-950 text-slate-50 overflow-hidden">
      {/* Narrow Side Navigation */}
      <aside className="
        w-14 flex-shrink-0 flex flex-col items-center py-4
        bg-slate-900/50 border-r border-slate-800/60
      ">
        {/* Logo */}
        <div className="w-10 h-10 flex items-center justify-center text-amber-400 mb-6">
          <LogoIcon />
        </div>

        {/* Main Navigation */}
        <nav className="flex-1 flex flex-col items-center space-y-2">
          <NavItem 
            icon={<PlayIcon />} 
            label="Run Workflows" 
            isActive={route === 'run'} 
            onClick={() => setRoute('run')} 
          />
          <NavItem 
            icon={<NodeEditorIcon />} 
            label="Workflow Editor" 
            isActive={route === 'editor'} 
            onClick={() => setRoute('editor')} 
          />
          <NavItem 
            icon={<HeartIcon />} 
            label="Favorites" 
            isActive={route === 'favorites'} 
            onClick={() => setRoute('favorites')} 
          />
          <NavItem 
            icon={<CogIcon />} 
            label="Provider Admin" 
            isActive={route === 'providers'} 
            onClick={() => setRoute('providers')} 
          />
        </nav>

        {/* Bottom: User */}
        <div className="mt-auto pt-4 border-t border-slate-800/60 w-10 flex justify-center">
          <NavItem 
            icon={<UserIcon />} 
            label={user ? 'Account' : 'Login'} 
            isActive={route === 'login'} 
            onClick={() => setRoute('login')} 
          />
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto bg-white">
        {route === 'editor' ? (
          <div className="h-full">
            <WorkflowEditor onClose={() => setRoute('run')} />
          </div>
        ) : (
          <div className="p-6 max-w-[1500px] mx-auto h-full">
            {route === 'run' && <WorkflowRunner />}
            {route === 'favorites' && <Favorites />}
            {route === 'providers' && <ProviderAdmin />}
            {route === 'login' && <Login />}
          </div>
        )}
      </main>
    </div>
  );
};
