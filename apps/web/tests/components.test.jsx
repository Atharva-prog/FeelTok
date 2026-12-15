import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { EmotionsPage } from '../src/pages/EmotionsPage.jsx';
import { CalendarPage } from '../src/pages/CalendarPage.jsx';
import { InvitesPage } from '../src/pages/InvitesPage.jsx';
import { OnboardingPage } from '../src/pages/OnboardingPage.jsx';
import { ChatWindow } from '../src/components/ChatWindow.jsx';
import { NotificationsPage } from '../src/pages/NotificationsPage.jsx';
import { StoriesPage } from '../src/pages/StoriesPage.jsx';
import { AdminPage } from '../src/pages/AdminPage.jsx';
import { ShareCardPage } from '../src/pages/ShareCardPage.jsx';
import { PostCard } from '../src/components/PostCard.jsx';

describe('@feeltok/web Hi Six UI components', () => {
  it('renders PostCard with both Vibe and Hi Six Emotion badges', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PostCard
          post={{
            id: 'p1',
            authorId: 'u1',
            caption: 'Grateful for warm coffee today',
            vibe: 'cozy',
            emotion: 'gratitude',
            visibility: 'public',
            createdAt: new Date().toISOString(),
            author: { id: 'u1', handle: 'maya', displayName: 'Maya', avatarUrl: '' },
            reactionCounts: { heart: 2 },
            totalReactions: 2,
            myReaction: 'heart',
            commentCount: 1
          }}
        />
      </MemoryRouter>
    );
    expect(html).toContain('Gratitude');
    expect(html).toContain('Cozy');
    expect(html).toContain('Grateful for warm coffee today');
  });

  it('renders an outline heart when unliked and a filled accessible heart when liked', () => {
    const post = { id: 'heart-test', authorId: 'u1', caption: 'Hello', vibe: 'calm',
      visibility: 'public', createdAt: new Date().toISOString(),
      author: { handle: 'maya', displayName: 'Maya' }, reactionCounts: {} };
    const renderPost = (myReaction) => renderToStaticMarkup(
      <MemoryRouter><PostCard post={{ ...post, myReaction }} /></MemoryRouter>
    );
    expect(renderPost(null)).toContain('aria-label="Like" aria-pressed="false"');
    expect(renderPost(null)).toContain('fill="none"');
    expect(renderPost('heart')).toContain('aria-label="Unlike" aria-pressed="true"');
    expect(renderPost('heart')).toContain('fill="currentColor"');
  });

  it('renders Send a Feel and Emotions Index Dashboard on EmotionsPage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmotionsPage />
      </MemoryRouter>
    );
    expect(html).toContain('Send a Feel (Hi Six)');
    expect(html).toContain('Emotions Index Dashboard');
    expect(html).toContain('Mindfulness');
  });

  it('renders Emotions Block and Happiness Calendar on CalendarPage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CalendarPage />
      </MemoryRouter>
    );
    expect(html).toContain('Emotions Block');
    expect(html).toContain('Happiness Calendar');
    expect(html).toContain('Save Happiness Check-In');
  });

  it('renders Invite a Friend UI on InvitesPage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <InvitesPage />
      </MemoryRouter>
    );
    expect(html).toContain('Invite a Friend');
    expect(html).toContain('Generate Invite Link');
  });

  it('renders Story-based creative OnboardingPage wizard', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <OnboardingPage />
      </MemoryRouter>
    );
    expect(html).toContain('Your FeelTok Story');
    expect(html).toContain('Pick your Hero Hi Six Emotion');
  });

  it('renders group ChatWindow with Members control and system message bubble', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ChatWindow
          conversation={{
            id: 'c1',
            type: 'group',
            name: 'Hi Six Circle',
            myRole: 'owner',
            members: [
              { id: 'u1', handle: 'maya', displayName: 'Maya', role: 'owner' },
              { id: 'u2', handle: 'leo', displayName: 'Leo', role: 'member' }
            ]
          }}
          messages={[
            {
              id: 'm1',
              type: 'system',
              senderId: 'u1',
              body: '@maya created group "Hi Six Circle"',
              createdAt: new Date().toISOString()
            }
          ]}
          typingUsers={[]}
          myUserId="u1"
          loading={false}
          hasMore={false}
        />
      </MemoryRouter>
    );
    expect(html).toContain('Hi Six Circle');
    expect(html).toContain('Members');
    expect(html).toContain('created group');
  });

  it('renders NotificationsPage with Push & Reminder Preferences', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <NotificationsPage />
      </MemoryRouter>
    );
    expect(html).toContain('Notifications');
    expect(html).toContain('Push &amp; Reminder Preferences');
  });

  it('renders Curated Hi Six Stories feed on StoriesPage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StoriesPage />
      </MemoryRouter>
    );
    expect(html).toContain('Curated Hi Six Stories');
    expect(html).toContain('All Stories');
  });

  it('renders Super Admin Control Panel tabs on AdminPage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>
    );
    expect(html).toContain('Super Admin Control Panel');
    expect(html).toContain('Overview &amp; Charts');
    expect(html).toContain('Activity Monitor');
  });

  it('renders ShareCardPage Smile Card container', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ShareCardPage />
      </MemoryRouter>
    );
    expect(html).toContain('FeelTok Smile Card');
  });
});
