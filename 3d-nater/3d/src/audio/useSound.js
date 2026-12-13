import { useEffect, useState } from 'react';
import { audio } from './AudioEngine.js';

export function useSound() {
  const [enabled, setEnabled] = useState(audio.enabled);
  useEffect(() => audio.subscribe(setEnabled), []);
  return { enabled, toggle: () => audio.toggle() };
}
