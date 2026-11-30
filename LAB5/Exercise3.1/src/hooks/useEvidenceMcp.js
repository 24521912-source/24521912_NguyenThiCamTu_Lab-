import { useEffect, useState } from 'react';
import { evidenceTool } from '../mcp/evidenceTool';

/**
 * Feature detection for the verified WebMCP entry point.
 * Guards the document global so it is safe outside a browser.
 *
 * @returns {{ registerTool: Function } | null}
 */
export function getModelContext() {
    if (typeof document === 'undefined') {
        return null;
    }

    const modelContext = document.modelContext;

    if (!modelContext || typeof modelContext.registerTool !== 'function') {
        return null;
    }

    return modelContext;
}

function getInitialState() {
    return {
        status: getModelContext() ? 'registering' : 'unsupported',
        errorName: null,
    };
}

// Only the error name is exposed, never the message or stack. A duck-typed
// check is used because DOMException may not inherit from this realm's Error.
function getErrorName(error) {
    if (error !== null && typeof error === 'object' && typeof error.name === 'string' && error.name) {
        return error.name;
    }

    return 'Error';
}

/**
 * Registers the read-only searchEvidenceClips tool with
 * document.modelContext while the calling component is mounted.
 *
 * Registration happens in useEffect because it synchronizes React with an
 * external browser system. Each effect run owns its own AbortController,
 * and its cleanup aborts that signal, which unregisters only the tool
 * registered by that run.
 *
 * @returns {{ status: 'unsupported' | 'registering' | 'registered' | 'error', errorName: string | null }}
 */
export function useEvidenceMcp() {
    const [state, setState] = useState(getInitialState);

    useEffect(() => {
        const modelContext = getModelContext();

        if (!modelContext) {
            return undefined;
        }

        const controller = new AbortController();
        let isCurrent = true;

        let registration;
        try {
            registration = Promise.resolve(
                modelContext.registerTool(evidenceTool, { signal: controller.signal }),
            );
        } catch (error) {
            registration = Promise.reject(error);
        }

        registration.then(
            () => {
                if (isCurrent) {
                    setState({ status: 'registered', errorName: null });
                }
            },
            (error) => {
                if (isCurrent) {
                    setState({ status: 'error', errorName: getErrorName(error) });
                }
            },
        );

        return () => {
            isCurrent = false;
            controller.abort();
        };
    }, []);

    return state;
}
