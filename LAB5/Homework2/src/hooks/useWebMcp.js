import {
  useEffect,
  useState,
} from 'react';

import {
  registerWebMcpTools,
} from '../agent/webmcpRegistry.js';

export function useWebMcp(
  workflow,
  runtime,
) {
  const [registration, setRegistration] =
    useState({
      status: 'checking',
      mode: null,
      toolNames: [],
    });

  useEffect(() => {
    let active = true;

    const session =
      registerWebMcpTools(
        workflow,
        runtime,
      );

    session.ready
      .then((result) => {
        if (active) {
          setRegistration(result);
        }
      })
      .catch(() => {
        if (active) {
          setRegistration({
            status: 'error',
            mode: null,
            toolNames: [],
          });
        }
      });

    return () => {
      active = false;

      session.dispose()
        .catch((error) => {
          console.error(
            'WebMCP cleanup failed:',
            error,
          );
        });
    };
  }, [workflow, runtime]);

  return registration;
}