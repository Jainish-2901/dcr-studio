import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Cake,
  CalendarHeart,
  LayoutDashboard,
  LogOut,
  Palette,
  UserCircle,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import PushPromptModal from './PushPromptModal';
import Footer from './Footer';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/guests', label: 'Guests', icon: Users },
  { to: '/visits', label: 'Visit Stories', icon: CalendarHeart },
  { to: '/birthdays', label: 'Birthdays', icon: Cake },
  { to: '/themes', label: 'Theme Builder', icon: Palette },
  { to: '/profile', label: 'Profile', icon: UserCircle },
];

export default function Layout() {
  const { profile, user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 flex-col justify-between p-5 border-r border-gold-400/15 bg-[#1b0408]/85 backdrop-blur-xl sticky top-0 h-screen">
        <div>
          <div className="flex items-center gap-3 px-2 mb-8">
            <img src="/assets/dcr-logo.png" alt="DCR Studio" className="w-11 h-11 rounded-full object-contain bg-amber-50/5 shadow-lg shadow-gold-500/20" />
            <div>
              <h1 className="font-display font-extrabold text-lg text-gold-300 leading-tight">
                DCR Studio
              </h1>
              <p className="text-[11px] text-amber-100/70">ડબગરવાડ ચા રાજા • અમદાવાદ</p>
            </div>
          </div>

          <nav className="space-y-1.5">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-gold-400/20 to-gold-500/5 text-gold-200 border border-gold-400/35 shadow-inner'
                      : 'text-amber-100/75 hover:text-gold-200 hover:bg-white/5'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="pt-4 border-t border-gold-400/15 space-y-3">
          <div className="flex items-center gap-3 px-2">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name || 'User'}
                className="w-9 h-9 rounded-full object-cover border border-gold-400/40"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-gold-400/15 border border-gold-400/35 flex items-center justify-center text-gold-300 font-bold text-sm">
                {(profile?.full_name || user?.email || 'D')[0].toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-amber-50 truncate">
                {profile?.full_name || user?.email?.split('@')[0] || 'Admin'}
              </p>
              <p className="text-[11px] text-gold-300/75 truncate">
                {profile?.role_title || 'Committee Member'}
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-red-200 bg-red-500/10 border border-red-400/25 hover:bg-red-500/20 transition-all"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-6">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-[#1c0408]/90 backdrop-blur-xl border-b border-gold-400/15">
          <div className="flex items-center gap-2.5">
            <img src="/assets/dcr-logo.png" alt="DCR Studio" className="w-9 h-9 rounded-full object-contain" />
            <div>
              <p className="font-display font-bold text-sm text-gold-300 leading-none">DCR Studio</p>
              <p className="text-[10px] text-amber-100/70">ડબગરવાડ ચા રાજા</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="p-2 rounded-lg text-red-200 bg-red-500/10 border border-red-400/25"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-5 md:px-8 md:py-7 animate-fade-in">
          <Outlet />
        </main>
        <Footer />
      </div>

      <PushPromptModal />

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around px-1 py-2 bg-[#1a0307]/95 backdrop-blur-xl border-t border-gold-400/20">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-medium transition-colors ${
                isActive ? 'text-gold-300' : 'text-amber-100/60'
              }`
            }
          >
            <Icon className="w-5 h-5" />
            <span className="truncate max-w-[56px]">{label.split(' ')[0]}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
