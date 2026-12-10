import {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  executeCopilotCommand,
} from '../agent/localCopilot.js';

import './copilot.css';

const INITIAL_MESSAGES = [
  {
    id: 0,
    role: 'assistant',

    text:
      'Welcome. Enter help to see supported evidence commands.',
  },
];

const MAX_MESSAGES = 60;

function ChatMessage({ message }) {
  const result = message.result;

  return (
    <article
      className={
        `chat-message chat-${message.role}`
      }
    >
      <strong className="chat-sender">
        {message.role === 'user'
          ? 'You'
          : 'Copilot'}
      </strong>

      {message.text && (
        <p>{message.text}</p>
      )}

      {result && (
        <>
          <p className="chat-tool-name">
            {result.toolName ??
              'Copilot response'}
          </p>

          <p
            className={
              result.ok
                ? 'chat-result-success'
                : 'chat-result-error'
            }
          >
            {result.ok
              ? 'Request completed'
              : 'Request failed'}
          </p>

          <pre
            className="chat-result"
            tabIndex={0}
            aria-label="Structured tool result"
          >
            {JSON.stringify(
              result.ok
                ? result.data
                : result.error,
              null,
              2,
            )}
          </pre>
        </>
      )}
    </article>
  );
}

export default function ChatCopilot({
  workflow,
}) {
  const [messages, setMessages] =
    useState(INITIAL_MESSAGES);

  const [input, setInput] =
    useState('');

  const [pending, setPending] =
    useState(false);

  const controllerRef =
    useRef(null);

  const nextMessageId =
    useRef(1);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();

      controllerRef.current = null;
    };
  }, []);

  function appendMessage(message) {
    const entry = {
      ...message,

      id: nextMessageId.current++,
    };

    setMessages((previous) =>
      [...previous, entry]
        .slice(-MAX_MESSAGES),
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const command = input.trim();

    if (
      !command ||
      controllerRef.current
    ) {
      return;
    }

    const controller =
      new AbortController();

    controllerRef.current =
      controller;

    appendMessage({
      role: 'user',
      text: command,
    });

    setInput('');
    setPending(true);

    try {
      const result =
        await executeCopilotCommand(
          command,
          workflow,
          {
            signal:
              controller.signal,
          },
        );

      if (
        controllerRef.current !==
        controller
      ) {
        return;
      }

      appendMessage({
        role: 'assistant',
        result,
      });
    } catch {
      if (
        controllerRef.current ===
        controller
      ) {
        appendMessage({
          role: 'assistant',

          text:
            'Unable to complete the request.',
        });
      }
    } finally {
      if (
        controllerRef.current ===
        controller
      ) {
        controllerRef.current =
          null;

        setPending(false);
      }
    }
  }

  function cancelRequest() {
    controllerRef.current?.abort();
  }

  function clearConversation() {
    if (controllerRef.current) {
      return;
    }

    setMessages(INITIAL_MESSAGES);
  }

  return (
    <section
      className="panel copilot-panel"
      aria-labelledby="copilot-title"
    >
      <div className="copilot-heading">
        <div>
          <h2 id="copilot-title">
            Chat Copilot
          </h2>

          <p className="muted">
            Local demo. Command-based
            execution without an external LLM.
          </p>
        </div>

        <button
          type="button"
          className="secondary-button"
          disabled={pending}
          onClick={clearConversation}
        >
          Clear chat
        </button>
      </div>

      <div className="copilot-help">
        <strong>
          Example commands
        </strong>

        <p>
          <code>
            telemetry reel-001
          </code>
        </p>

        <p>
          <code>
            timeline reel-001
          </code>
        </p>

        <p>
          <code>
            appeal reel-001 telemetry timeline event-001
          </code>
        </p>
      </div>

      <div
        className="chat-history"
        role="log"
        aria-label="Copilot conversation"
        aria-live="polite"
        tabIndex={0}
      >
        {messages.map((message) => (
          <ChatMessage
            key={message.id}
            message={message}
          />
        ))}
      </div>

      <form
        className="copilot-form"
        onSubmit={handleSubmit}
      >
        <label htmlFor="copilot-command">
          Copilot command
        </label>

        <div className="copilot-controls">
          <input
            id="copilot-command"
            className="copilot-input"
            type="text"
            value={input}
            maxLength={1500}
            autoComplete="off"
            disabled={pending}
            placeholder="Enter help or a supported command"
            onChange={(event) =>
              setInput(
                event.target.value,
              )
            }
          />

          <button
            type="submit"
            className="copilot-send"
            disabled={
              pending ||
              input.trim().length === 0
            }
          >
            Send
          </button>
        </div>
      </form>

      {pending && (
        <div className="copilot-pending">
          <p role="status">
            Executing tool...
          </p>

          <button
            type="button"
            className="secondary-button"
            onClick={cancelRequest}
          >
            Cancel request
          </button>
        </div>
      )}

      <p className="muted copilot-note">
        Appeal requests require explicit
        human approval. Drafts are never
        published or sent.
      </p>
    </section>
  );
}