import React from 'react';
import { Waves, Zap, Smile, Coffee, Palette, Target, CloudRain, Flame, Heart, Music, Moon, Wind, Sparkles } from 'lucide-react';

const moods = { calm: [Waves, 'blue'], energetic: [Zap, 'amber'], happy: [Smile, 'amber'], cozy: [Coffee, 'green'], inspired: [Palette, 'violet'], focused: [Target, 'blue'], melancholy: [CloudRain, 'blue'], hype: [Flame, 'amber'], grateful: [Heart, 'green'], nostalgic: [Music, 'violet'], chill: [Moon, 'violet'], anxious: [Wind, 'blue'] };

export function MoodIcon({ vibe, size = 20 }) {
  const [Icon, tone] = moods[vibe] || [Sparkles, 'green'];
  return <span className={`mood-icon mood-${tone}`} aria-hidden="true"><Icon size={size} strokeWidth={1.8}/></span>;
}
