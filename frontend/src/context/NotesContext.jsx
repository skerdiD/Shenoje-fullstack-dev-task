import { createContext, useContext } from 'react';
import { getOwnNotes, getSharedNotes, getTrashedNotes } from '../api/client.js';
import useNotesList from '../hooks/useNotesList.js';

const NotesContext = createContext(null);

export function NotesProvider({ userId, children }) {
  const own = useNotesList(getOwnNotes, userId);
  const shared = useNotesList(getSharedNotes, userId);
  const trash = useNotesList(getTrashedNotes, userId);

  // Future mutations can refresh all lists and sidebar counts through one call.
  function refreshLists() {
    own.refresh();
    shared.refresh();
    trash.refresh();
  }

  return (
    <NotesContext.Provider value={{ own, shared, trash, refreshLists }}>
      {children}
    </NotesContext.Provider>
  );
}

export function useNotes() {
  const context = useContext(NotesContext);
  if (!context) throw new Error('useNotes must be used within NotesProvider.');
  return context;
}
