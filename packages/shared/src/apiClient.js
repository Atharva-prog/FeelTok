import axios from 'axios';

/**
 * Creates a configured Axios HTTP client that attaches in-memory access tokens
 * and automatically refreshes expired tokens once on 401 responses.
 */
export function createHttpClient({
  baseURL,
  getAccessToken,
  setAccessToken,
  getRefreshPayload,
  onRefreshTokens,
  onAuthFailure,
  withCredentials = true,
  csrfHeaderName = 'X-CSRF-Token',
  csrfHeaderValue = 'feeltok-refresh'
}) {
  const http = axios.create({
    baseURL,
    withCredentials,
    timeout: 15000,
    headers: {
      'Content-Type': 'application/json'
    }
  });

  let refreshPromise = null;

  http.interceptors.request.use((config) => {
    const token = getAccessToken?.();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  http.interceptors.response.use(
    (response) => response,
    async (error) => {
      const originalRequest = error.config;
      if (!originalRequest || error.response?.status !== 401) {
        return Promise.reject(error);
      }

      const url = originalRequest.url || '';
      if (
        originalRequest._retry ||
        url.includes('/api/auth/login') ||
        url.includes('/api/auth/register') ||
        url.includes('/api/auth/refresh')
      ) {
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      try {
        if (!refreshPromise) {
          const payload = getRefreshPayload ? await getRefreshPayload() : undefined;
          refreshPromise = http
            .post('/api/auth/refresh', payload || {}, {
              headers: {
                [csrfHeaderName]: csrfHeaderValue
              }
            })
            .then((res) => {
              const { accessToken, refreshToken, user } = res.data;
              setAccessToken?.(accessToken);
              onRefreshTokens?.({ accessToken, refreshToken, user });
              return accessToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const newToken = await refreshPromise;
        if (newToken) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
        }
        return http(originalRequest);
      } catch (refreshError) {
        setAccessToken?.(null);
        onAuthFailure?.();
        return Promise.reject(refreshError);
      }
    }
  );

  return http;
}

/**
 * Shared FeelTok REST API wrapper usable by both web and mobile.
 */
export function createFeelTokApi(http) {
  return {
    health: () => http.get('/api/health').then((r) => r.data),

    // Auth
    register: (data) => http.post('/api/auth/register', data).then((r) => r.data),
    login: (data) => http.post('/api/auth/login', data).then((r) => r.data),
    refresh: (data = {}) =>
      http
        .post('/api/auth/refresh', data, {
          headers: { 'X-CSRF-Token': 'feeltok-refresh' }
        })
        .then((r) => r.data),
    logout: (data = {}) => http.post('/api/auth/logout', data).then((r) => r.data),

    // Profiles & Interests
    getMe: () => http.get('/api/users/me').then((r) => r.data),
    updateMe: (data) => http.patch('/api/users/me', data).then((r) => r.data),
    getProfile: (handle) => http.get(`/api/users/${encodeURIComponent(handle)}`).then((r) => r.data),
    getSuggestions: () => http.get('/api/users/suggestions').then((r) => r.data),
    saveInterests: (vibes) => http.put('/api/users/me/interests', { vibes }).then((r) => r.data),

    // Follows
    follow: (userId) => http.post(`/api/follows/${encodeURIComponent(userId)}`).then((r) => r.data),
    unfollow: (userId) => http.delete(`/api/follows/${encodeURIComponent(userId)}`).then((r) => r.data),
    getFollowers: (userId) => http.get(`/api/users/${encodeURIComponent(userId)}/followers`).then((r) => r.data),
    getFollowing: (userId) => http.get(`/api/users/${encodeURIComponent(userId)}/following`).then((r) => r.data),

    // Posts & Uploads
    signUpload: (data) => http.post('/api/uploads/sign', data).then((r) => r.data),
    createPost: (data) => http.post('/api/posts', data).then((r) => r.data),
    getPost: (id) => http.get(`/api/posts/${encodeURIComponent(id)}`).then((r) => r.data),
    updatePost: (id, data) => http.patch(`/api/posts/${encodeURIComponent(id)}`, data).then((r) => r.data),
    deletePost: (id) => http.delete(`/api/posts/${encodeURIComponent(id)}`).then((r) => r.data),

    // Feed & Search
    getFeed: (params = {}) => http.get('/api/feed', { params }).then((r) => r.data),
    search: (params = {}) => http.get('/api/search', { params }).then((r) => r.data),

    // Engagement
    reactToPost: (id, type) => http.put(`/api/posts/${encodeURIComponent(id)}/reaction`, { type }).then((r) => r.data),
    removeReaction: (id) => http.delete(`/api/posts/${encodeURIComponent(id)}/reaction`).then((r) => r.data),
    addComment: (id, body) => http.post(`/api/posts/${encodeURIComponent(id)}/comments`, { body }).then((r) => r.data),

    // Messaging
    getConversations: () => http.get('/api/conversations').then((r) => r.data),
    createConversation: (recipientId) => http.post('/api/conversations', { recipientId }).then((r) => r.data),
    createGroupConversation: (data) => http.post('/api/conversations/groups', data).then((r) => r.data),
    renameGroup: (conversationId, name) =>
      http.patch(`/api/conversations/${encodeURIComponent(conversationId)}`, { name }).then((r) => r.data),
    addGroupMembers: (conversationId, memberIds) =>
      http
        .post(`/api/conversations/${encodeURIComponent(conversationId)}/members`, { memberIds })
        .then((r) => r.data),
    removeGroupMember: (conversationId, userId) =>
      http
        .delete(`/api/conversations/${encodeURIComponent(conversationId)}/members/${encodeURIComponent(userId)}`)
        .then((r) => r.data),
    leaveGroup: (conversationId) =>
      http.post(`/api/conversations/${encodeURIComponent(conversationId)}/leave`).then((r) => r.data),
    getMessages: (conversationId, params = {}) =>
      http.get(`/api/conversations/${encodeURIComponent(conversationId)}/messages`, { params }).then((r) => r.data),

    // Notifications
    getNotifications: () => http.get('/api/notifications').then((r) => r.data),
    markNotificationsRead: (ids) => http.post('/api/notifications/read', { ids }).then((r) => r.data),
    registerDeviceToken: (data) => http.post('/api/notifications/devices', data).then((r) => r.data),
    unregisterDeviceToken: (token) =>
      http.delete('/api/notifications/devices', { data: { token } }).then((r) => r.data),
    getNotificationPreferences: () => http.get('/api/notifications/preferences').then((r) => r.data),
    updateNotificationPreferences: (data) =>
      http.patch('/api/notifications/preferences', data).then((r) => r.data),

    // Safety & Admin
    getBlockedUsers: () => http.get('/api/blocks').then((r) => r.data),
    blockUser: (userId) => http.post(`/api/blocks/${encodeURIComponent(userId)}`).then((r) => r.data),
    unblockUser: (userId) => http.delete(`/api/blocks/${encodeURIComponent(userId)}`).then((r) => r.data),
    submitReport: (data) => http.post('/api/reports', data).then((r) => r.data),
    getAdminStats: () => http.get('/api/admin/stats').then((r) => r.data),
    getAdminReports: (params = {}) => http.get('/api/admin/reports', { params }).then((r) => r.data),
    updateAdminReport: (id, data) => http.patch(`/api/admin/reports/${encodeURIComponent(id)}`, data).then((r) => r.data),
    getAdminUsers: (params = {}) => http.get('/api/admin/users', { params }).then((r) => r.data),
    getAdminUserDetail: (id) => http.get(`/api/admin/users/${encodeURIComponent(id)}`).then((r) => r.data),
    updateAdminUserStatus: (id, data) =>
      http.patch(`/api/admin/users/${encodeURIComponent(id)}/status`, data).then((r) => r.data),
    getAdminActivity: (params = {}) => http.get('/api/admin/activity', { params }).then((r) => r.data),
    getAdminGroups: () => http.get('/api/admin/groups').then((r) => r.data),
    deleteAdminGroup: (id) => http.delete(`/api/admin/groups/${encodeURIComponent(id)}`).then((r) => r.data),
    getAdminPosts: () => http.get('/api/admin/posts').then((r) => r.data),
    deleteAdminPost: (id) => http.delete(`/api/admin/posts/${encodeURIComponent(id)}`).then((r) => r.data),
    getAdminChats: () => http.get('/api/admin/chats').then((r) => r.data),
    addAdminChatMessage: (conversationId, body) =>
      http.post(`/api/admin/chats/${encodeURIComponent(conversationId)}/messages`, { body }).then((r) => r.data),
    deleteAdminMessage: (messageId) =>
      http.delete(`/api/admin/messages/${encodeURIComponent(messageId)}`).then((r) => r.data),

    // Hi Six Emotions & Index
    sendFeel: (data) => http.post('/api/emotions/activities', data).then((r) => r.data),
    getFeelActivities: () => http.get('/api/emotions/activities').then((r) => r.data),
    getMyEmotionIndex: () => http.get('/api/emotions/index').then((r) => r.data),
    getEmotionIndexByHandle: (handle) =>
      http.get(`/api/emotions/index/${encodeURIComponent(handle)}`).then((r) => r.data),
    getEmotionsBlock: (period = 'weekly') =>
      http.get('/api/emotions/block', { params: { period } }).then((r) => r.data),
    getCalendar: (month) =>
      http.get('/api/calendar', { params: month ? { month } : {} }).then((r) => r.data),
    saveDailyCheckin: (data) => http.post('/api/calendar/checkin', data).then((r) => r.data),

    // Invites
    getInviteConfig: () => http.get('/api/invites/config').then((r) => r.data),
    createInvite: (data = {}) => http.post('/api/invites', data).then((r) => r.data),
    getMyInvites: () => http.get('/api/invites').then((r) => r.data),
    validateInvite: (code) => http.get(`/api/invites/validate/${encodeURIComponent(code)}`).then((r) => r.data),

    // Curated Stories
    getStories: (params = {}) => http.get('/api/stories', { params }).then((r) => r.data),
    getDailyStory: () => http.get('/api/stories/daily').then((r) => r.data),
    getStory: (id) => http.get(`/api/stories/${encodeURIComponent(id)}`).then((r) => r.data),
    getAdminStories: () => http.get('/api/stories/admin/all').then((r) => r.data),
    createStory: (data) => http.post('/api/stories', data).then((r) => r.data),
    updateStory: (id, data) => http.patch(`/api/stories/${encodeURIComponent(id)}`, data).then((r) => r.data),
    publishStory: (id) => http.post(`/api/stories/${encodeURIComponent(id)}/publish`).then((r) => r.data),
    unpublishStory: (id) => http.post(`/api/stories/${encodeURIComponent(id)}/unpublish`).then((r) => r.data),
    deleteStory: (id) => http.delete(`/api/stories/${encodeURIComponent(id)}`).then((r) => r.data),

    // Platforms to Spread Smiles
    getShareCard: (type, id) =>
      http.get(`/api/share/${encodeURIComponent(type)}/${encodeURIComponent(id)}`).then((r) => r.data)
  };
}
