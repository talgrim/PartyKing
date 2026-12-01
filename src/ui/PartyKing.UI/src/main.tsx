import { createRoot } from 'react-dom/client';
import './index.css';
import './i18n';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import { loadCompatView } from './compat/compatView';

const root = createRoot(document.getElementById('root') as HTMLElement);

// The compatibility stylesheet (old TV browsers) goes in before the first render, so the page never shows unstyled
void loadCompatView().then(() => root.render(<RouterProvider router={router} />));
