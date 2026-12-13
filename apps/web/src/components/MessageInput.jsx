import React, { useRef, useState } from 'react';
import { Send } from 'lucide-react';

export function MessageInput({ onSend, onTyping }) {
  const [text, setText] = useState('');
  const typingTimerRef = useRef(null);

  const handleChange = (e) => {
    setText(e.target.value);
    onTyping?.(true);
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      onTyping?.(false);
    }, 1500);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSend(text);
    setText('');
    clearTimeout(typingTimerRef.current);
    onTyping?.(false);
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 10, marginTop: 12 }}>
      <input
        className="input-field"
        value={text}
        onChange={handleChange}
        maxLength={2000}
        placeholder="Write an encrypted message..."
        aria-label="Message text"
      />
      <button type="submit" className="btn-primary touch-target" aria-label="Send message">
        <Send size={18} />
      </button>
    </form>
  );
}
