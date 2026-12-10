import { createBrowserRouter } from 'react-router-dom'
import Beranda from './pages/Beranda.jsx'

/**
 * Tambahkan halaman satu per satu, contoh:
 *   { path: '/peta', element: <PetaPage /> }
 */
export const routes = [
  {
    path: '/',
    element: <Beranda />,
  },
  {
    path: '*',
    element: null,
  },
]

export const router = createBrowserRouter(routes)
