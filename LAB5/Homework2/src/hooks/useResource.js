import {
  useEffect,
  useState,
} from 'react';

function createLoadingState() {
  return {
    status: 'loading',
    data: null,
    error: null,
  };
}

export function useResource(loadResource) {
  const [state, setState] = useState(
    createLoadingState,
  );

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    let active = true;

    async function load() {
      try {
        const data = await loadResource(
          controller.signal,
        );

        if (
          !active ||
          controller.signal.aborted
        ) {
          return;
        }

        setState({
          status: 'success',
          data,
          error: null,
        });
      } catch (error) {
        if (
          !active ||
          controller.signal.aborted ||
          error.name === 'AbortError'
        ) {
          return;
        }

        setState({
          status: 'error',
          data: null,
          error,
        });
      }
    }

    load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [loadResource, attempt]);

  function retry() {
    setState(createLoadingState());

    setAttempt(
      (previousAttempt) =>
        previousAttempt + 1,
    );
  }

  return {
    ...state,
    retry,
  };
}