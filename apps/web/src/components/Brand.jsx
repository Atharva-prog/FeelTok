import React from 'react';

export function Brand({ compact = false }) {
  return <div className="brand-lockup">
    <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M4 17h4c3 0 3-9 7-9s3 16 7 16c2 0 3-9 6-9" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
    {!compact && <span className="brand-text"><span className="brand-name">Feel<span>Tok</span></span><small>Share. Feel. Connect.</small></span>}
  </div>;
}
