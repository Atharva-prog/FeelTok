import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Calendar,
  Compass,
  HeartHandshake,
  Home,
  LogOut,
  Menu,
  MessageCircle,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  User,
  UserPlus
} from 'lucide-react';
import { Brand } from './Brand.jsx';
import { VIBES } from '@feeltok/shared/constants';
import { MoodIcon } from './MoodIcon.jsx';
import { api } from '../api/http.js';
import { useAuthStore } from '../store/authStore.js';
import { useChatStore } from '../store/chatStore.js';

export function Layout() {
  const user = useAuthStore((s) => s.user);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const unreadMessages = useChatStore((s) =>
    s.conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0)
  );
  const unreadNotifications = useChatStore((s) => s.unreadNotifications);
  const [suggestions, setSuggestions] = useState({ suggestedPeople: [], trendingVibes: [] });
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    api
      .getSuggestions()
      .then((res) => setSuggestions(res))
      .catch(() => {});
  }, [user]);

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore logout network failure
    }
    clearAuth();
    navigate('/login');
  };

  const handleFollowSuggestion = async (userId) => {
    try {
      await api.follow(userId);
      setSuggestions((prev) => ({
        ...prev,
        suggestedPeople: prev.suggestedPeople.filter((p) => p.userId !== userId)
      }));
    } catch {
      // Ignore error
    }
  };

  const navItems = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/emotions', label: 'Feels', icon: HeartHandshake },
    { to: '/calendar', label: 'Calendar', icon: Calendar },
    { to: '/stories', label: 'Stories', icon: BookOpen },
    { to: '/search', label: 'Search', icon: Search },
    { to: '/notifications', label: 'Alerts', icon: Bell, badge: unreadNotifications },
    { to: '/messages', label: 'Messages', icon: MessageCircle, badge: unreadMessages },
    { to: `/u/${user?.profile?.handle || 'me'}`, label: 'Profile', icon: User },
    { to: '/create', label: 'Create', icon: Plus }
  ];

  const primaryMobile = [navItems[0], navItems[4], navItems[8], navItems[5], navItems[7]];
  const extraMobile = [navItems[1], navItems[2], navItems[3], navItems[6],
    { to: "/invites", label: "Invites", icon: UserPlus },
    { to: "/settings/blocked", label: "Safety", icon: ShieldAlert }];
  if (user?.role === "admin" || user?.role === "super_admin") extraMobile.push({ to: "/admin", label: "Admin", icon: Shield });

  return (
    <>
      <header className="mobile-header">
        <NavLink to="/" aria-label="FeelTok home"><Brand /></NavLink>
        <div className="mobile-header-actions">
          <NavLink to="/messages" className="icon-link touch-target" aria-label="Messages"><MessageCircle size={22}/>{unreadMessages > 0 && <span className="header-dot"/>}</NavLink>
          <button type="button" className="icon-link touch-target" aria-label="More navigation" aria-expanded={mobileMenuOpen} aria-controls="mobile-more-menu" onClick={() => setMobileMenuOpen(v => !v)}><Menu size={23}/></button>
        </div>
      </header>
      <div className="app-shell">
        {/* Desktop & Tablet Left Navigation Rail */}
        <aside className="left-rail glass-card" style={{ padding: 14 }}>
          <NavLink to="/" aria-label="FeelTok home"><Brand /></NavLink>

          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `nav-item touch-target ${isActive ? 'active' : ''}`}
              >
                <Icon size={20} />
                <span className="nav-label" style={{ flex: 1 }}>
                  {item.label}
                </span>
                {item.badge > 0 && <span className="badge-count">{item.badge}</span>}
              </NavLink>
            );
          })}

          <NavLink
            to="/invites"
            className={({ isActive }) => `nav-item touch-target ${isActive ? 'active' : ''}`}
          >
            <UserPlus size={20} />
            <span className="nav-label">Invites</span>
          </NavLink>

          <NavLink
            to="/settings/blocked"
            className={({ isActive }) => `nav-item touch-target ${isActive ? 'active' : ''}`}
          >
            <ShieldAlert size={20} />
            <span className="nav-label">Safety</span>
          </NavLink>

          {(user?.role === 'admin' || user?.role === 'super_admin') && (
            <NavLink
              to="/admin"
              className={({ isActive }) => `nav-item touch-target ${isActive ? 'active' : ''}`}
            >
              <Shield size={20} />
              <span className="nav-label">Admin</span>
            </NavLink>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="nav-item touch-target"
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', marginTop: 8 }}
          >
            <LogOut size={20} />
            <span className="nav-label">Sign out</span>
          </button>
        </aside>

        {/* Center Feed / Page Content */}
        <main className="center-feed">
          <Outlet />
        </main>

        {/* Desktop Right Panel: Suggested People & Trending Vibes */}
        <aside className="right-panel">
          <section className="glass-card mood-panel">
            <div className="section-kicker">YOUR VIBE</div>
            <div className="current-vibe"><MoodIcon vibe={user?.profile?.currentVibe} size={24}/><div><strong>{VIBES.find(v => v.id === user?.profile?.currentVibe)?.label || 'Not set'}</strong><div className="muted">Your mood today</div></div></div>
            <NavLink className="btn-ghost" to={`/u/${user?.profile?.handle || 'me'}`}>Update on profile</NavLink>
          </section>
          <div className="glass-card">
            <h3 style={{ margin: '0 0 12px', fontSize: '0.95rem', color: 'var(--gold)' }}>
              Suggested People
            </h3>
            {suggestions.suggestedPeople.length === 0 ? (
              <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
                You&apos;re all caught up on new creators!
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {suggestions.suggestedPeople.map((person) => (
                  <div
                    key={person.userId}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}
                  >
                    <NavLink
                      to={`/u/${person.handle}`}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}
                    >
                      <div className="avatar-ring" style={{ width: 38, height: 38 }}>
                        {person.avatarUrl ? (
                          <img src={person.avatarUrl} alt={person.displayName} />
                        ) : (
                          person.displayName[0]?.toUpperCase()
                        )}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{person.displayName}</div>
                        <div className="muted" style={{ fontSize: '0.78rem' }}>
                          @{person.handle}
                        </div>
                      </div>
                    </NavLink>
                    <button
                      type="button"
                      className="btn-gold"
                      style={{ minHeight: 34, padding: '4px 12px', fontSize: '0.8rem' }}
                      onClick={() => handleFollowSuggestion(person.userId)}
                    >
                      Follow
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-card">
            <h3
              style={{
                margin: '0 0 12px',
                fontSize: '0.95rem',
                color: 'var(--gold)',
                display: 'flex',
                alignItems: 'center',
                gap: 6
              }}
            >
              <Compass size={16} /> Trending Vibes
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {suggestions.trendingVibes.map((item) => (
                <NavLink
                  key={item.vibe}
                  to={`/search?type=vibes&q=${encodeURIComponent(item.vibe)}`}
                  className="vibe-badge"
                >
                  <span>{item.meta?.emoji || '✨'}</span>
                  <span>{item.meta?.label || item.vibe}</span>
                </NavLink>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Mobile Navigation">
        {primaryMobile.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              onClick={() => setMobileMenuOpen(false)}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `nav-item touch-target ${item.to === '/create' ? 'mobile-create' : ''} ${isActive ? 'active' : ''}`}
              aria-label={item.label}
              style={{ position: 'relative', padding: 8 }}
            >
              <span className="mobile-nav-icon"><Icon size={22} /></span>
              <span className="mobile-nav-label">{item.label}</span>
              {item.badge > 0 && (
                <span
                  className="badge-count"
                  style={{ position: 'absolute', top: 2, right: 0, minWidth: 18, height: 18, fontSize: '0.68rem' }}
                >
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}

      </nav>
      {mobileMenuOpen && <nav id="mobile-more-menu" className="mobile-more-menu glass-card" aria-label="More navigation">
        {extraMobile.map(({ to, label, icon: Icon, badge }) => {
          const NavIcon = Icon;
          return (
            <NavLink key={to} to={to} className="nav-item touch-target" onClick={() => setMobileMenuOpen(false)}>
              <NavIcon size={20} />
              {label}
              {badge > 0 && <span className="badge-count">{badge}</span>}
            </NavLink>
          );
        })}
        <button type="button" className="btn-ghost" onClick={() => {setMobileMenuOpen(false); handleLogout();}}>Sign out</button>
        <button type="button" className="btn-ghost" onClick={() => setMobileMenuOpen(false)}>Close menu</button>
      </nav>}
    </>
  );
}
