import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Cake,
  CalendarHeart,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Palette,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import PushPromptModal from './PushPromptModal';
import Footer from './Footer';

const ALL_NAV_ITEMS = [
  { to: '/', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard, end: true },
  { to: '/guests', label: 'Guests', shortLabel: 'Guests', icon: Users },
  { to: '/visits', label: 'Visit Stories', shortLabel: 'Visits', icon: CalendarHeart },
  { to: '/birthdays', label: 'Birthdays', shortLabel: 'Birthdays', icon: Cake },
  { to: '/assets', label: 'Assets', shortLabel: 'Assets', icon: ImageIcon },
  { to: '/themes', label: 'Theme Builder', shortLabel: 'Themes', icon: Palette },
  { to: '/profile', label: 'Profile', shortLabel: 'Profile', icon: UserCircle },
];

const MOBILE_PRIMARY = ALL_NAV_ITEMS.slice(0, 4);
const MOBILE_MORE = ALL_NAV_ITEMS.slice(4);

export default function Layout() {
  const { profile, user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);

  const isMoreActive = MOBILE_MORE.some((item) => location.pathname.startsWith(item.to));

  const handleLogout = async () => {
    setMoreOpen(false);
    await signOut();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-60 lg:w-64 shrink-0 flex-col justify-between p-4 border-r border-gold-400/15 bg-[#1b0408]/90 backdrop-blur-xl sticky top-0 h-screen">
        <div>
          <div className="flex items-center gap-3 px-2 mb-7">
            <img
              src="/assets/dcr-logo.png"
              alt="DCR Studio"
              className="w-10 h-10 rounded-full object-contain bg-amber-50/5 shadow-lg shadow-gold-500/20"
            />
            <div className="min-w-0">
              <h1 className="font-display font-extrabold text-base text-gold-300 leading-tight">
                DCR Studio
              </h1>
              <p className="text-[11px] text-amber-100/70 truncate">ડબગરવાડ ચા રાજા</p>
            </div>
          </div>

          <nav className="space-y-1">
            {ALL_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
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
          <div className="flex items-center gap-2.5 px-1.5">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name || 'User'}
                className="w-9 h-9 rounded-full object-cover border border-gold-400/40 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-gold-400/15 border border-gold-400/35 flex items-center justify-center text-gold-300 font-bold text-sm shrink-0">
                {(profile?.full_name || user?.email || 'D')[0].toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-amber-50 truncate">
                {profile?.full_name || user?.email?.split('@')[0] || 'Admin'}
              </p>
              <p className="text-[11px] text-gold-300/75 truncate">
                {profile?.role_title || 'Owner'}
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

      {/* Main Content Area — Full Width! */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-[#1c0408]/95 backdrop-blur-xl border-b border-gold-400/15">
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

        <main className="flex-1 w-full px-4 py-5 md:px-6 lg:px-8 md:py-6 animate-fade-in">
          <Outlet />
        </main>
        <Footer />
      </div>

      <PushPromptModal />

      {/* Mobile "More" Drawer Sheet */}
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end" onClick={() => setMoreOpen(false)}>
          <div
            className="w-full glass-card rounded-b-none rounded-t-3xl p-5 space-y-3 border-t border-gold-400/35"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-gold-400/15">
              <span className="font-display font-bold text-base text-gold-200">More Menu</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="p-1.5 rounded-lg text-amber-100/70 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {MOBILE_MORE.map(({ to, shortLabel, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) =>
                    `flex flex-col items-center gap-2 p-3.5 rounded-2xl border text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-gold-400/20 border-gold-400/45 text-gold-200'
                        : 'bg-black/30 border-gold-400/15 text-amber-100/80'
                    }`
                  }
                >
                  <Icon className="w-5 h-5" />
                  <span>{shortLabel}</span>
                </NavLink>
              ))}
            </div>

            <button
              onClick={handleLogout}
              className="w-full mt-2 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold text-red-200 bg-red-500/10 border border-red-400/25"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation (4 Primary + More) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around px-1 py-2 bg-[#1a0307]/95 backdrop-blur-xl border-t border-gold-400/20">
        {MOBILE_PRIMARY.map(({ to, shortLabel, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[10px] font-medium transition-colors ${
                isActive ? 'text-gold-300' : 'text-amber-100/60'
              }`
            }
          >
            <Icon className="w-5 h-5" />
            <span>{shortLabel}</span>
          </NavLink>
        ))}

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[10px] font-medium transition-colors ${
            moreOpen || isMoreActive ? 'text-gold-300' : 'text-amber-100/60'
          }`}
        >
          <MoreHorizontal className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
