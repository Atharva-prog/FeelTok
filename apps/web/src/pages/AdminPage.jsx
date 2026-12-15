import React, { useCallback, useEffect, useState } from 'react';
import { HI_SIX, HI_SIX_MAP } from '@feeltok/shared/constants';
import { api } from '../api/http.js';

export function AdminPage() {
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [charts, setCharts] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [reports, setReports] = useState([]);
  const [stories, setStories] = useState([]);
  const [users, setUsers] = useState([]);
  const [userQuery, setUserQuery] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [activity, setActivity] = useState([]);
  const [activityFrom, setActivityFrom] = useState('');
  const [activityTo, setActivityTo] = useState('');
  const [groups, setGroups] = useState([]);
  const [posts, setPosts] = useState([]);
  const [chats, setChats] = useState([]);
  const [chatDrafts, setChatDrafts] = useState({});
  const [storyTitle, setStoryTitle] = useState('');
  const [storyBody, setStoryBody] = useState('');
  const [storyEmotion, setStoryEmotion] = useState('gratitude');
  const [error, setError] = useState('');

  const loadAdminData = useCallback(async () => {
    setError('');
    try {
      const [statsRes, reportsRes, storiesRes, usersRes, actRes, groupsRes, postsRes, chatsRes] =
        await Promise.all([
          api.getAdminStats(),
          api.getAdminReports(),
          api.getAdminStories().catch(() => ({ items: [] })),
          api
            .getAdminUsers({ q: userQuery || undefined, status: userStatusFilter || undefined })
            .catch(() => ({ items: [] })),
          api
            .getAdminActivity({
              from: activityFrom || undefined,
              to: activityTo || undefined
            })
            .catch(() => ({ items: [] })),
          api.getAdminGroups().catch(() => ({ items: [] })),
          api.getAdminPosts().catch(() => ({ items: [] })),
          api.getAdminChats().catch(() => ({ items: [] }))
        ]);
      setStats(statsRes.stats);
      setCharts(statsRes.charts || null);
      setAuditLogs(statsRes.recentAuditLogs || []);
      setReports(reportsRes.items || []);
      setStories(storiesRes.items || []);
      setUsers(usersRes.items || []);
      setActivity(actRes.items || []);
      setGroups(groupsRes.items || []);
      setPosts(postsRes.items || []);
      setChats(chatsRes.items || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Admin access required');
    }
  }, [userQuery, userStatusFilter, activityFrom, activityTo]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleAction = async (reportId, status, removeTarget = false) => {
    await api.updateAdminReport(reportId, { status, removeTarget });
    await loadAdminData();
  };

  const handleInspectUser = async (userId) => {
    const res = await api.getAdminUserDetail(userId);
    setSelectedUser(res);
  };

  const handleUserStatus = async (userId, status) => {
    await api.updateAdminUserStatus(userId, {
      status,
      reason: suspendReason.trim() || `Admin marked ${status}`,
      durationHours: status === 'suspended' ? 72 : undefined
    });
    setSuspendReason('');
    await loadAdminData();
    if (selectedUser?.user?.id === userId) {
      await handleInspectUser(userId);
    }
  };

  const handleCreateStory = async (e) => {
    e.preventDefault();
    if (!storyTitle.trim() || !storyBody.trim()) return;
    await api.createStory({
      title: storyTitle.trim(),
      body: storyBody.trim(),
      emotion: storyEmotion,
      status: 'published'
    });
    setStoryTitle('');
    setStoryBody('');
    await loadAdminData();
  };

  const handleToggleStoryPublish = async (story) => {
    if (story.status === 'published') {
      await api.unpublishStory(story.id);
    } else {
      await api.publishStory(story.id);
    }
    await loadAdminData();
  };

  const handleRemoveGroup = async (groupId) => {
    await api.deleteAdminGroup(groupId);
    await loadAdminData();
  };

  const handleRemovePost = async (postId) => {
    await api.deleteAdminPost(postId);
    await loadAdminData();
  };

  const handleAddChatMessage = async (e, chatId) => {
    e.preventDefault();
    const text = (chatDrafts[chatId] || '').trim();
    if (!text) return;
    await api.addAdminChatMessage(chatId, text);
    setChatDrafts((prev) => ({ ...prev, [chatId]: '' }));
    await loadAdminData();
  };

  const handleDeleteChatMessage = async (messageId) => {
    await api.deleteAdminMessage(messageId);
    await loadAdminData();
  };

  if (error) {
    return (
      <div className="glass-card">
        <div className="error-banner">{error}</div>
      </div>
    );
  }

  const dailySeries = charts?.daily || [];
  const maxDau = Math.max(...dailySeries.map((d) => d.dau), 1);

  return (
    <>
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ margin: 0, color: 'var(--gold)' }}>Super Admin Control Panel</h2>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[
              ['overview', 'Overview & Charts'],
              ['chats', 'Chats & Messages'],
              ['users', 'Users'],
              ['activity', 'Activity Monitor'],
              ['moderation', 'Moderation & Stories']
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`btn-ghost chip ${tab === id ? 'active' : ''}`}
                style={{ minHeight: 36 }}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {tab === 'overview' && (
        <>
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h3 style={{ margin: 0, color: 'var(--gold)' }}>Platform Metrics</h3>
            {stats && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }}>
                {[
                  ['Users', stats.users],
                  ['Active Users', stats.activeUsers],
                  ['Suspended/Banned', stats.suspendedUsers],
                  ['Posts', stats.posts],
                  ['Feels', stats.feels],
                  ['Groups', stats.groups],
                  ['Stories', stats.stories],
                  ['Pending Reports', stats.pendingReports]
                ].map(([label, val]) => (
                  <div
                    key={label}
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      background: '#EEF2F6',
                      border: '1px solid var(--card-border)',
                      textAlign: 'center'
                    }}
                  >
                    <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--gold)' }}>{val}</div>
                    <div className="muted" style={{ fontSize: '0.78rem' }}>{label}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {charts && (
            <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <h3 style={{ margin: 0, color: 'var(--gold)' }}>7-Day DAU &amp; Signups</h3>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                  gap: 8,
                  alignItems: 'end',
                  height: 110,
                  padding: '10px 8px',
                  borderRadius: 14,
                  background: '#EEF2F6'
                }}
              >
                {dailySeries.map((d) => (
                  <div
                    key={d.date}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      height: '100%',
                      gap: 4
                    }}
                  >
                    <span style={{ fontSize: '0.72rem', color: 'var(--gold)' }}>
                      {d.dau}/{d.signups}
                    </span>
                    <div
                      style={{
                        width: '70%',
                        height: `${Math.max(8, Math.round((d.dau / maxDau) * 100))}%`,
                        borderRadius: 8,
                        background: 'linear-gradient(180deg, var(--gold), var(--primary-start))'
                      }}
                    />
                    <span className="muted" style={{ fontSize: '0.68rem' }}>{d.label}</span>
                  </div>
                ))}
              </div>

              <h3 style={{ margin: 0, color: 'var(--gold)' }}>Hi Six Emotions Distribution</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {(charts.emotionsDistribution || []).map((e) => (
                  <span key={e.id} className="vibe-badge" style={{ borderColor: e.color }}>
                    {e.emoji} {e.label}: {e.count}
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'chats' && (
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 style={{ margin: 0, color: 'var(--gold)' }}>All Chats &amp; Messages ({chats.length})</h3>
          {chats.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>No conversations found.</p>
          ) : (
            chats.map((chat) => (
              <div
                key={chat.id}
                style={{
                  padding: 12,
                  borderRadius: 12,
                  border: '1px solid var(--card-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <strong>{chat.name || `Direct Chat (${chat.members.map((m) => `@${m.handle}`).join(', ')})`}</strong>{' '}
                    <span className="muted" style={{ fontSize: '0.82rem' }}>
                      · {chat.type} · {chat.messages.length} messages
                    </span>
                  </div>
                </div>

                {chat.messages.length === 0 ? (
                  <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>No messages in this chat.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {chat.messages.map((m) => (
                      <div
                        key={m.id}
                        style={{
                          padding: 8,
                          borderRadius: 10,
                          background: '#F5F7FA',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          flexWrap: 'wrap'
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <span style={{ fontWeight: 600 }}>@{m.senderHandle}</span>{' '}
                          <span className="muted" style={{ fontSize: '0.78rem' }}>
                            ({new Date(m.createdAt).toLocaleString()})
                          </span>
                          <div style={{ marginTop: 2, overflowWrap: 'anywhere' }}>{m.body}</div>
                        </div>
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ minHeight: 32, padding: '4px 10px', color: 'var(--danger)' }}
                          onClick={() => handleDeleteChatMessage(m.id)}
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={(e) => handleAddChatMessage(e, chat.id)}
                  style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
                >
                  <input
                    className="input-field"
                    style={{ flex: 1, minWidth: 200 }}
                    placeholder="Add an admin message to this chat..."
                    value={chatDrafts[chat.id] || ''}
                    onChange={(e) =>
                      setChatDrafts((prev) => ({ ...prev, [chat.id]: e.target.value }))
                    }
                  />
                  <button type="submit" className="btn-primary">
                    Add Message
                  </button>
                </form>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 style={{ margin: 0, color: 'var(--gold)' }}>User Management</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              className="input-field"
              style={{ flex: 1, minWidth: 180 }}
              placeholder="Search email, @handle, or name..."
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
            />
            <select
              className="input-field"
              style={{ width: 160 }}
              value={userStatusFilter}
              onChange={(e) => setUserStatusFilter(e.target.value)}
            >
              <option value="" style={{ background: '#FFFFFF' }}>All Statuses</option>
              <option value="active" style={{ background: '#FFFFFF' }}>Active</option>
              <option value="suspended" style={{ background: '#FFFFFF' }}>Suspended</option>
              <option value="banned" style={{ background: '#FFFFFF' }}>Banned</option>
            </select>
          </div>

          <input
            className="input-field"
            placeholder="Reason for suspend/ban action (logged in AuditLog)..."
            value={suspendReason}
            onChange={(e) => setSuspendReason(e.target.value)}
          />

          {selectedUser && (
            <div
              style={{
                padding: 12,
                borderRadius: 14,
                border: '1px solid var(--gold)',
                background: '#EEF2F6',
                display: 'flex',
                flexDirection: 'column',
                gap: 6
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong>
                  {selectedUser.user.profile?.displayName} (@{selectedUser.user.profile?.handle})
                </strong>
                <button type="button" className="btn-ghost" onClick={() => setSelectedUser(null)}>
                  Close
                </button>
              </div>
              <div className="muted" style={{ fontSize: '0.84rem' }}>
                Status: {selectedUser.user.status} · Role: {selectedUser.user.role} · Emotions Index:{' '}
                {selectedUser.emotionIndex?.score || 0} · Reports against:{' '}
                {selectedUser.reportsAgainst?.length || 0}
              </div>
            </div>
          )}

          {users.map((u) => (
            <div
              key={u.id}
              style={{
                padding: 10,
                borderRadius: 12,
                border: '1px solid var(--card-border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap'
              }}
            >
              <div>
                <strong>@{u.profile?.handle || 'user'}</strong> ({u.email}){' '}
                <span className="vibe-badge">{u.status}</span>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="btn-ghost" style={{ minHeight: 34 }} onClick={() => handleInspectUser(u.id)}>
                  Details
                </button>
                {u.status === 'active' ? (
                  <>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ minHeight: 34 }}
                      onClick={() => handleUserStatus(u.id, 'suspended')}
                    >
                      Suspend
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ minHeight: 34 }}
                      onClick={() => handleUserStatus(u.id, 'banned')}
                    >
                      Ban
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn-gold"
                    style={{ minHeight: 34 }}
                    onClick={() => handleUserStatus(u.id, 'active')}
                  >
                    Unsuspend
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'activity' && (
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 style={{ margin: 0, color: 'var(--gold)' }}>Activity Monitor</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              type="date"
              className="input-field"
              style={{ width: 170 }}
              value={activityFrom}
              onChange={(e) => setActivityFrom(e.target.value)}
            />
            <input
              type="date"
              className="input-field"
              style={{ width: 170 }}
              value={activityTo}
              onChange={(e) => setActivityTo(e.target.value)}
            />
          </div>
          {activity.map((item) => (
            <div key={item.id} className="muted" style={{ fontSize: '0.84rem' }}>
              [{new Date(item.createdAt).toLocaleString()}] <strong>{item.type.toUpperCase()}</strong>{' '}
              — {item.summary}
            </div>
          ))}
        </div>
      )}

      {tab === 'moderation' && (
        <>
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h3 style={{ margin: 0, color: 'var(--gold)' }}>Reports Queue</h3>
            {reports.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>No reports found.</p>
            ) : (
              reports.map((r) => (
                <div
                  key={r.id}
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    border: '1px solid var(--card-border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <span>
                      <strong>{r.targetType.toUpperCase()}</strong> ({r.targetId.slice(0, 8)}...) · by @
                      {r.reporter?.profile?.handle || 'user'}
                    </span>
                    <span className="vibe-badge">{r.status}</span>
                  </div>
                  <p style={{ margin: 0 }}>{r.reason}</p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" className="btn-ghost" style={{ minHeight: 36 }} onClick={() => handleAction(r.id, 'reviewed', false)}>
                      Review
                    </button>
                    <button type="button" className="btn-ghost" style={{ minHeight: 36 }} onClick={() => handleAction(r.id, 'dismissed', false)}>
                      Dismiss
                    </button>
                    <button type="button" className="btn-primary" style={{ minHeight: 36 }} onClick={() => handleAction(r.id, 'removed', true)}>
                      Remove Content
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ margin: 0, color: 'var(--gold)' }}>Posts &amp; Groups Moderation</h3>
            {posts.slice(0, 8).map((p) => (
              <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                <span className="muted" style={{ fontSize: '0.84rem' }}>
                  @{p.author?.profile?.handle}: {p.caption.slice(0, 60)}
                </span>
                <button type="button" className="btn-ghost" style={{ minHeight: 32 }} onClick={() => handleRemovePost(p.id)}>
                  Remove Post
                </button>
              </div>
            ))}
            {groups.map((g) => (
              <div key={g.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                <span className="muted" style={{ fontSize: '0.84rem' }}>
                  Group &quot;{g.name}&quot; ({g._count?.members || 0} members)
                </span>
                <button type="button" className="btn-ghost" style={{ minHeight: 32 }} onClick={() => handleRemoveGroup(g.id)}>
                  Remove Group
                </button>
              </div>
            ))}
          </div>

          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h3 style={{ margin: 0, color: 'var(--gold)' }}>Curated Hi Six Stories</h3>
            <form onSubmit={handleCreateStory} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <input
                className="input-field"
                placeholder="Story title"
                value={storyTitle}
                onChange={(e) => setStoryTitle(e.target.value)}
                required
              />
              <select
                className="input-field"
                value={storyEmotion}
                onChange={(e) => setStoryEmotion(e.target.value)}
              >
                {HI_SIX.map((h) => (
                  <option key={h.id} value={h.id} style={{ background: '#FFFFFF' }}>
                    {h.emoji} {h.label}
                  </option>
                ))}
              </select>
              <textarea
                className="input-field"
                rows={2}
                placeholder="Curated story body (min 10 chars)"
                value={storyBody}
                onChange={(e) => setStoryBody(e.target.value)}
                required
              />
              <button type="submit" className="btn-gold">
                Publish Curated Story
              </button>
            </form>
            {stories.map((s) => (
              <div
                key={s.id}
                style={{
                  padding: 10,
                  borderRadius: 12,
                  border: '1px solid var(--card-border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  flexWrap: 'wrap'
                }}
              >
                <div>
                  <strong>{s.title}</strong>{' '}
                  <span className="muted">
                    ({HI_SIX_MAP[s.emotion]?.label || s.emotion} · {s.status})
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ minHeight: 34 }}
                  onClick={() => handleToggleStoryPublish(s)}
                >
                  {s.status === 'published' ? 'Unpublish' : 'Publish'}
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h3 style={{ margin: 0, color: 'var(--gold)' }}>Audit Logs</h3>
        {auditLogs.map((log) => (
          <div key={log.id} className="muted" style={{ fontSize: '0.82rem' }}>
            [{new Date(log.createdAt).toLocaleString()}] <strong>{log.action}</strong> by @
            {log.actor?.profile?.handle || 'system'}
          </div>
        ))}
      </div>
    </>
  );
}
