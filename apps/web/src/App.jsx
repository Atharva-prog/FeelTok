import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { api } from './api/http.js';
import { useAuthStore } from './store/authStore.js';
import { useSocket } from './hooks/useSocket.js';
import { Layout } from './components/Layout.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { OnboardingPage } from './pages/OnboardingPage.jsx';
import { FeedPage } from './pages/FeedPage.jsx';
import { CreatePostPage } from './pages/CreatePostPage.jsx';
import { SearchPage } from './pages/SearchPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { PostDetailPage } from './pages/PostDetailPage.jsx';
import { MessagesPage } from './pages/MessagesPage.jsx';
import { NotificationsPage } from './pages/NotificationsPage.jsx';
import { BlockedUsersPage } from './pages/BlockedUsersPage.jsx';
import { AdminPage } from './pages/AdminPage.jsx';
import { EmotionsPage } from './pages/EmotionsPage.jsx';
import { CalendarPage } from './pages/CalendarPage.jsx';
import { InvitesPage } from './pages/InvitesPage.jsx';
import { StoriesPage } from './pages/StoriesPage.jsx';
import { ShareCardPage } from './pages/ShareCardPage.jsx';

function ProtectedRoute({ children, adminOnly = false }) {
  const user = useAuthStore((s) => s.user);
  const bootstrapped = useAuthStore((s) => s.bootstrapped);

  if (!bootstrapped) {
    return (
      <div style={{ padding: 40, textAlign: 'center' }} className="muted">
        Restoring your FeelTok session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (adminOnly && user.role !== 'admin' && user.role !== 'super_admin') {
    return <Navigate to="/" replace />;
  }
  return children;
}

export function App() {
  useSocket();

  useEffect(() => {
    api
      .refresh()
      .then((res) => {
        useAuthStore.getState().setAuth({
          user: res.user,
          accessToken: res.accessToken
        });
      })
      .catch(() => {
        useAuthStore.getState().clearAuth();
      });
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        <Route path="/share/:type/:id" element={<ShareCardPage />} />
        <Route
          path="/onboarding"
          element={
            <ProtectedRoute>
              <OnboardingPage />
            </ProtectedRoute>
          }
        />

        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<FeedPage />} />
          <Route path="/create" element={<CreatePostPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/u/:handle" element={<ProfilePage />} />
          <Route path="/post/:id" element={<PostDetailPage />} />
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/messages/:id" element={<MessagesPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/emotions" element={<EmotionsPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/invites" element={<InvitesPage />} />
          <Route path="/stories" element={<StoriesPage />} />
          <Route path="/settings/blocked" element={<BlockedUsersPage />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute adminOnly>
                <AdminPage />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
export default App;
