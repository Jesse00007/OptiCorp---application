import React from 'react';
import { User } from '../types/opticorp';

export interface NavItem {
  id: string;
  label: string;
  count?: string | number;
}

interface PortalShellProps {
  portalTitle: string;
  activeSectionLabel: string;
  currentUser: User;
  navItems: NavItem[];
  activeNavId: string;
  onSelectNav: (id: string) => void;
  onLogout: () => void;
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
}

export const PortalShell: React.FC<PortalShellProps> = ({
  portalTitle,
  activeSectionLabel,
  currentUser,
  navItems,
  activeNavId,
  onSelectNav,
  onLogout,
  headerExtra,
  children,
}) => {
  return (
    <div className="min-h-screen w-full bg-opticorp-canvas text-slate-900 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
            <img
              src="/Gemini_Generated_Image_th2j2jth2j2jth2j.png"
              alt="OptiCorp"
              referrerPolicy="no-referrer"
              className="h-7 w-7 rounded object-contain bg-slate-900 p-0.5"
            />
            <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
              OptiCorp
            </span>
          </div>

          <div className="px-4 py-4">
            <div className="px-2 pb-2 text-xs font-semibold text-slate-400">
              {portalTitle}
            </div>
            <nav className="flex lg:flex-col gap-1 overflow-x-auto">
              {navItems.map((item) => {
                const active = item.id === activeNavId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectNav(item.id)}
                    className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 text-left ${
                      active
                        ? 'bg-sky-50 text-sky-800 font-semibold'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.count !== undefined && (
                      <span
                        className={`font-mono-ui text-xs ${
                          active ? 'text-sky-700' : 'text-slate-400'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="hidden lg:block border-t border-slate-200 px-5 py-4">
          <div className="text-sm font-semibold text-slate-800 truncate">
            {currentUser.User_Name} {currentUser.User_Surname}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
            <span>{currentUser.Role}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-ui">{currentUser.City}</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, primary action on right */}
        <header className="flex items-center justify-between gap-6 border-b border-slate-200 bg-white px-6 py-3.5">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="font-medium text-slate-500 whitespace-nowrap">
              {portalTitle}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <h1 className="font-semibold text-slate-900 truncate">
              {activeSectionLabel}
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {headerExtra}
            <button
              type="button"
              onClick={onLogout}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Sign out
            </button>
          </div>
        </header>

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
};
