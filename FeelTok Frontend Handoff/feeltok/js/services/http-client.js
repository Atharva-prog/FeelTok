'use strict';

// HTTP transport aligned with FeelTok Express backend (/api/*).
// Access token is kept strictly in memory; refresh token uses httpOnly cookie + X-CSRF-Token.
function createHttpClient({ baseUrl = 'http://localhost:4000', credentials = 'include', getHeaders = () => ({}) } = {}) {
  if (!baseUrl) throw new Error('An API base URL must be configured.');
  const root = baseUrl.replace(/\/+$/, '');
  let accessToken = null;

  return {
    setAccessToken(token) {
      accessToken = token || null;
    },
    getAccessToken() {
      return accessToken;
    },
    async request(path, { method = 'GET', body, signal, headers = {}, _retry = false } = {}) {
      const isForm = body instanceof FormData;
      const isBlob = body instanceof Blob;
      const authHeader = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
      const response = await fetch(root + '/' + path.replace(/^\/+/, ''), {
        method,
        credentials,
        signal,
        headers: {
          Accept: 'application/json',
          ...(body !== undefined && !isForm && !isBlob ? { 'Content-Type': 'application/json' } : {}),
          ...authHeader,
          ...getHeaders(),
          ...headers
        },
        ...(body === undefined ? {} : { body: isForm || isBlob ? body : JSON.stringify(body) })
      });

      if (response.status === 401 && !_retry && !path.includes('/api/auth/')) {
        try {
          const refreshed = await this.request('/api/auth/refresh', {
            method: 'POST',
            headers: { 'X-CSRF-Token': 'feeltok-refresh' },
            body: {},
            _retry: true
          });
          if (refreshed?.accessToken) {
            accessToken = refreshed.accessToken;
            return this.request(path, { method, body, signal, headers, _retry: true });
          }
        } catch {
          accessToken = null;
        }
      }

      const type = response.headers.get('content-type') || '';
      const data = response.status === 204 ? null : type.includes('json') ? await response.json() : await response.text();
      if (!response.ok) {
        const error = new Error(data?.message || `Request failed (${response.status}).`);
        error.status = response.status;
        error.data = data;
        throw error;
      }
      return data;
    }
  };
}

// Endpoint bindings matching server/src/routes/*.routes.js
function createFeelTokClient(baseUrl = 'http://localhost:4000') {
  const http = createHttpClient({ baseUrl });
  return {
    http,
    health: () => http.request('/api/health'),
    register: (data) => http.request('/api/auth/register', { method: 'POST', body: data }),
    login: (data) => http.request('/api/auth/login', { method: 'POST', body: data }),
    refresh: () => http.request('/api/auth/refresh', { method: 'POST', headers: { 'X-CSRF-Token': 'feeltok-refresh' }, body: {} }),
    logout: () => http.request('/api/auth/logout', { method: 'POST', body: {} }),
    getMe: () => http.request('/api/users/me'),
    updateMe: (data) => http.request('/api/users/me', { method: 'PATCH', body: data }),
    saveInterests: (vibes) => http.request('/api/users/me/interests', { method: 'PUT', body: { vibes } }),
    getProfile: (handle) => http.request(`/api/users/${encodeURIComponent(handle)}`),
    getFeed: (params = {}) => {
      const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
      return http.request('/api/feed' + (qs ? `?${qs}` : ''));
    },
    createPost: (data) => http.request('/api/posts', { method: 'POST', body: data }),
    getPost: (id) => http.request(`/api/posts/${encodeURIComponent(id)}`),
    updatePost: (id, data) => http.request(`/api/posts/${encodeURIComponent(id)}`, { method: 'PATCH', body: data }),
    deletePost: (id) => http.request(`/api/posts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    signUpload: (data) => http.request('/api/uploads/sign', { method: 'POST', body: data }),
    reactToPost: (id, type) => http.request(`/api/posts/${encodeURIComponent(id)}/reaction`, { method: 'PUT', body: { type } }),
    removeReaction: (id) => http.request(`/api/posts/${encodeURIComponent(id)}/reaction`, { method: 'DELETE' }),
    addComment: (id, body) => http.request(`/api/posts/${encodeURIComponent(id)}/comments`, { method: 'POST', body: { body } }),
    follow: (userId) => http.request(`/api/follows/${encodeURIComponent(userId)}`, { method: 'POST' }),
    unfollow: (userId) => http.request(`/api/follows/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
    search: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return http.request('/api/search' + (qs ? `?${qs}` : ''));
    },
    getNotifications: () => http.request('/api/notifications'),
    markNotificationsRead: (ids) => http.request('/api/notifications/read', { method: 'POST', body: { ids } }),
    getConversations: () => http.request('/api/conversations'),
    createConversation: (recipientId) => http.request('/api/conversations', { method: 'POST', body: { recipientId } }),
    getMessages: (convId) => http.request(`/api/conversations/${encodeURIComponent(convId)}/messages`),
    blockUser: (userId) => http.request(`/api/blocks/${encodeURIComponent(userId)}`, { method: 'POST' }),
    unblockUser: (userId) => http.request(`/api/blocks/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
    submitReport: (data) => http.request('/api/reports', { method: 'POST', body: data }),
    getAdminStats: () => http.request('/api/admin/stats'),
    getAdminReports: () => http.request('/api/admin/reports'),
    updateAdminReport: (id, data) => http.request(`/api/admin/reports/${encodeURIComponent(id)}`, { method: 'PATCH', body: data })
  };
}
