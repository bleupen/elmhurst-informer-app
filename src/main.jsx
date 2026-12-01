import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './styles.css';
import App from './App.jsx';
import { currentTheme } from './lib/theme.js';

document.documentElement.dataset.theme = currentTheme();
window.informerReady = false;   // PDF export waits until the first screen has data

// In origin mode Informer injects a floating button in the bottom-right corner;
// keep our own bottom-right controls (copilot send, phone tab bar) clear of it.
const markFab = () => document.documentElement.classList.toggle('has-fab', !!document.querySelector('informer-app-fab'));
markFab();
new MutationObserver(markFab).observe(document.body, { childList: true });

const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } }
});

// No <StrictMode>: it double-mounts the copilot transport in development.
createRoot(document.getElementById('root')).render(
    <QueryClientProvider client={queryClient}>
        <App />
    </QueryClientProvider>
);
