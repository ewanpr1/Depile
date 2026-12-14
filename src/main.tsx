import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, RouterProvider } from 'react-router-dom';

import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/800.css';
import './styles/tokens.css';
import './styles/global.css';

import { Layout } from './components/Layout';
import Library from './screens/Library';
import GameDetail from './screens/GameDetail';
import AddGame from './screens/AddGame';
import Wishlist from './screens/Wishlist';
import Stats from './screens/Stats';
import Search from './screens/Search';
import ImportCollection from './screens/ImportCollection';
import { NotFound } from './screens/Simple';
import Settings from './screens/Settings';
import About from './screens/About';

// Routeur par hash : marche sur GitHub Pages sans réécriture d'URL, et hors ligne.
const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Library /> },
      { path: '/recherche', element: <Search /> },
      { path: '/souhaits', element: <Wishlist /> },
      { path: '/stats', element: <Stats /> },
      { path: '/ajouter', element: <AddGame /> },
      { path: '/souhaits/ajouter', element: <AddGame mode="souhait" /> },
      { path: '/jeu/:id', element: <GameDetail /> },
      { path: '/importer', element: <ImportCollection /> },
      { path: '/reglages', element: <Settings /> },
      { path: '/a-propos', element: <About /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

// Demande au navigateur de ne pas effacer la base en cas de manque de place (important sur iOS).
void navigator.storage?.persist?.().catch(() => {});
