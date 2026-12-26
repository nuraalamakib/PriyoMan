import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register service worker for full offline capability & automatic updates
registerSW({immediate: true});

// Disable right-click, long-press context menu, image drag, and common inspect shortcuts
const isEditableTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
};

document.addEventListener(
  'contextmenu',
  (e) => {
    if (!isEditableTarget(e.target)) {
      e.preventDefault();
    }
  },
  true
);

document.addEventListener(
  'dragstart',
  (e) => {
    if (e.target instanceof HTMLElement && (e.target.tagName === 'IMG' || e.target.tagName === 'A')) {
      e.preventDefault();
    }
  },
  true
);

document.addEventListener(
  'keydown',
  (e) => {
    const key = e.key.toLowerCase();
    const ctrlOrCmd = e.ctrlKey || e.metaKey;
    const isF12 = e.key === 'F12';
    const isDevTools =
      (ctrlOrCmd && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) ||
      (e.metaKey && e.altKey && (key === 'i' || key === 'j' || key === 'c' || key === 'u'));
    const isViewSourceOrSave = ctrlOrCmd && (key === 'u' || key === 's');

    if (isF12 || isDevTools || isViewSourceOrSave) {
      e.preventDefault();
      e.stopPropagation();
    }
  },
  true
);

createRoot(document.getElementById('root')!).render(<App />);
