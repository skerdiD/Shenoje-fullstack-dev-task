import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getUsers } from '../api/client.js';

const UserContext = createContext(null);
const storageKey = 'shenoje.selectedUserId';

function readSavedUserId() {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

export function UserProvider({ children }) {
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  const userChangeGuard = useRef(null);

  const registerUserChangeGuard = useCallback((guard) => {
    userChangeGuard.current = guard;
    return () => {
      if (userChangeGuard.current === guard) userChangeGuard.current = null;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    getUsers(controller.signal)
      .then((availableUsers) => {
        if (controller.signal.aborted) return;
        const savedId = readSavedUserId();
        const initialUser = availableUsers.find((user) => String(user.id) === savedId) ?? availableUsers[0];
        setUsers(availableUsers);
        setSelectedUserId(initialUser?.id ?? null);
        setLoading(false);
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError);
        setLoading(false);
      });

    return () => controller.abort();
  }, [version]);

  useEffect(() => {
    if (selectedUserId == null) return;
    try {
      localStorage.setItem(storageKey, String(selectedUserId));
    } catch {
      // User switching still works when browser storage is unavailable.
    }
  }, [selectedUserId]);

  function selectUser(id) {
    const user = users.find((candidate) => String(candidate.id) === String(id));
    if (!user || user.id === selectedUserId) return;

    const changeUser = () => setSelectedUserId(user.id);
    if (userChangeGuard.current) userChangeGuard.current(changeUser);
    else changeUser();
  }

  return (
    <UserContext.Provider value={{
      users,
      selectedUser: users.find((user) => user.id === selectedUserId) ?? null,
      selectUser,
      registerUserChangeGuard,
      loading,
      error,
      refreshUsers: () => setVersion((current) => current + 1),
    }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (!context) throw new Error('useUser must be used within UserProvider.');
  return context;
}
