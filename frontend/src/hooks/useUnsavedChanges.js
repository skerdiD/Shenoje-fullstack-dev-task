import { useCallback, useEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { useUser } from '../context/UserContext.jsx';

export default function useUnsavedChanges(isDirty) {
  const { registerUserChangeGuard } = useUser();
  const [pendingUserChange, setPendingUserChange] = useState(null);
  const leaveAllowed = useRef(false);
  const shouldBlock = useCallback(({ currentLocation, nextLocation }) => (
    isDirty && !leaveAllowed.current && currentLocation.pathname !== nextLocation.pathname
  ), [isDirty]);
  const blocker = useBlocker(shouldBlock);

  useEffect(() => {
    if (!isDirty) return;
    function beforeUnload(event) {
      if (leaveAllowed.current) return;
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [isDirty]);

  useEffect(() => registerUserChangeGuard((changeUser) => {
    if (!isDirty || leaveAllowed.current) {
      changeUser();
      return;
    }
    // User changes do not pass through the router, but use the same dialog.
    if (blocker.state === 'blocked') blocker.reset();
    setPendingUserChange(() => changeUser);
  }), [isDirty, registerUserChangeGuard, blocker]);

  useEffect(() => {
    // A save may finish while a navigation confirmation is open.
    if (isDirty) return;
    if (pendingUserChange) {
      setPendingUserChange(null);
      pendingUserChange();
    } else if (blocker.state === 'blocked') {
      blocker.proceed();
    }
  }, [isDirty, pendingUserChange, blocker]);

  function stay() {
    setPendingUserChange(null);
    if (blocker.state === 'blocked') blocker.reset();
  }

  function discard() {
    setPendingUserChange(null);
    if (pendingUserChange) pendingUserChange();
    else if (blocker.state === 'blocked') blocker.proceed();
  }

  return {
    confirmation: isDirty && (pendingUserChange || blocker.state === 'blocked') ? {
      title: 'Keni ndryshime të paruajtura',
      description: 'Nëse largoheni, ndryshimet e paruajtura do të humbasin.',
      confirmLabel: 'Hidh poshtë ndryshimet',
      cancelLabel: 'Qëndro këtu',
      onConfirm: discard,
      onCancel: stay,
    } : null,
    allowLeave: () => { leaveAllowed.current = true; },
  };
}
