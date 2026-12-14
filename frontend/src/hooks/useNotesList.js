import { useCallback, useEffect, useState } from 'react';

export default function useNotesList(loadNotes, userId) {
  const [state, setState] = useState({ notes: [], loading: true, error: null });
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setState({ notes: [], loading: true, error: null });

    loadNotes(userId, controller.signal)
      .then((notes) => {
        if (!controller.signal.aborted) setState({ notes, loading: false, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ notes: [], loading: false, error });
      });

    return () => controller.abort();
  }, [loadNotes, userId, version]);

  return { ...state, refresh };
}
