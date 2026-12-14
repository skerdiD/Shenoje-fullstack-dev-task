import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import AppLayout from './components/AppLayout.jsx';
import { UserProvider, useUser } from './context/UserContext.jsx';
import { NotesProvider } from './context/NotesContext.jsx';
import NotesPage from './pages/NotesPage.jsx';
import NotePage from './pages/NotePage.jsx';
import TrashPage from './pages/TrashPage.jsx';
import PlaceholderPage from './pages/PlaceholderPage.jsx';
import PageState from './components/PageState.jsx';

function Application() {
  const { selectedUser, loading, error, refreshUsers } = useUser();

  if (loading || error || !selectedUser) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 className="mb-6 text-xl font-semibold">Shënime Takimesh</h1>
        <PageState
          loading={loading}
          error={error}
          onRetry={refreshUsers}
          title="Nuk ka përdorues"
          description="Nuk ka përdorues të disponueshëm për të hapur aplikacionin."
        />
      </main>
    );
  }

  // A new provider also resets page state and cancels the previous user's requests.
  return (
    <NotesProvider key={selectedUser.id} userId={selectedUser.id}>
      <AppLayout />
    </NotesProvider>
  );
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <UserProvider><Application /></UserProvider>,
    errorElement: (
      <main className="mx-auto max-w-xl p-6">
        <PageState error={{ message: 'Faqja nuk mund të shfaqet. Ju lutemi ringarkoni aplikacionin.' }} onRetry={() => window.location.reload()} />
      </main>
    ),
    children: [
      { index: true, element: <Navigate to="/notes" replace /> },
      { path: 'notes', element: <NotesPage key="own" kind="own" /> },
      { path: 'notes/shared', element: <NotesPage key="shared" kind="shared" /> },
      { path: 'notes/:id', element: <NotePage /> },
      { path: 'trash', element: <TrashPage /> },
      { path: '*', element: <PlaceholderPage kind="missing" /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
