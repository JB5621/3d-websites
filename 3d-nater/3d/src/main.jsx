import { createRoot } from 'react-dom/client';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource-variable/inter-tight';
import './index.css';
import './sections.css';
import App from './App.jsx';

// The 3D scene owns a single WebGL context, so StrictMode's dev double-mount is avoided.
createRoot(document.getElementById('root')).render(<App />);
