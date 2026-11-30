import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { DATASET_NOTICE } from './data/evidenceClips';
import {
    createMockModelContext,
    installModelContext,
    removeModelContext,
} from './test/mockModelContext';

afterEach(() => {
    removeModelContext();
    vi.restoreAllMocks();
});

function getSearchBox() {
    return screen.getByRole('searchbox', { name: /player name/i });
}

function getResultsRegion() {
    return screen.getByRole('region', { name: /search results/i });
}

describe('App layout', () => {
    it('renders the heading and the fictional data notice', () => {
        render(<App />);

        expect(
            screen.getByRole('heading', { level: 1, name: 'Evidence Clip Search' }),
        ).toBeInTheDocument();
        expect(screen.getByText(DATASET_NOTICE)).toBeInTheDocument();
    });

    it('provides a labelled search field and button', () => {
        render(<App />);

        expect(getSearchBox()).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument();
    });

    it('shows a prompt before the first search', () => {
        render(<App />);

        expect(within(getResultsRegion()).getByText(/enter a player name/i)).toBeInTheDocument();
    });
});

describe('Manual evidence search (no native WebMCP)', () => {
    it('shows matching clips with fictional evidence details', async () => {
        const user = userEvent.setup();
        render(<App />);

        await user.type(getSearchBox(), 'EchoWarden');
        await user.click(screen.getByRole('button', { name: 'Search' }));

        const region = getResultsRegion();
        const items = within(region).getAllByRole('listitem');

        expect(within(region).getByText('2 clips found for "EchoWarden".')).toBeInTheDocument();
        expect(items).toHaveLength(2);
        expect(
            within(items[0]).getByRole('heading', { name: 'Skyline clutch 1v3' }),
        ).toBeInTheDocument();
        expect(within(items[0]).getByText('240')).toBeInTheDocument();
        expect(within(items[0]).getByText('Skyline')).toBeInTheDocument();
        expect(within(items[0]).getByText('clip-004')).toBeInTheDocument();
    });

    it('searches with the Enter key using only the keyboard', async () => {
        const user = userEvent.setup();
        render(<App />);

        await user.tab();
        expect(getSearchBox()).toHaveFocus();

        await user.keyboard('quietlynx{Enter}');

        expect(
            within(getResultsRegion()).getByText('1 clip found for "quietlynx".'),
        ).toBeInTheDocument();
    });

    it('reaches the search button with the Tab key', async () => {
        const user = userEvent.setup();
        render(<App />);

        await user.tab();
        await user.tab();

        expect(screen.getByRole('button', { name: 'Search' })).toHaveFocus();
    });

    it('supports partial, trimmed and case-insensitive queries', async () => {
        const user = userEvent.setup();
        render(<App />);

        await user.type(getSearchBox(), '  NOVA  {Enter}');

        expect(within(getResultsRegion()).getAllByRole('listitem')).toHaveLength(3);
        expect(within(getResultsRegion()).getByText('3 clips found for "NOVA".')).toBeInTheDocument();
    });

    it('gives clear feedback for an empty query', async () => {
        const user = userEvent.setup();
        render(<App />);

        await user.type(getSearchBox(), '   ');
        await user.click(screen.getByRole('button', { name: 'Search' }));

        expect(
            within(getResultsRegion()).getByText('Please enter a player name to search.'),
        ).toBeInTheDocument();
        expect(within(getResultsRegion()).queryByRole('listitem')).not.toBeInTheDocument();
    });

    it('gives clear feedback for an unmatched query', async () => {
        const user = userEvent.setup();
        render(<App />);

        await user.type(getSearchBox(), 'GhostPlayer{Enter}');

        expect(
            within(getResultsRegion()).getByText('No clips found for "GhostPlayer".'),
        ).toBeInTheDocument();
    });

    it('announces result changes through a live region', async () => {
        render(<App />);

        expect(screen.getByTestId('search-summary')).toHaveAttribute('aria-live', 'polite');
    });
});

describe('WebMCP status', () => {
    it('reports that WebMCP is unavailable when the browser does not support it', () => {
        render(<App />);

        const status = screen.getByRole('status', { name: /webmcp status/i });

        expect(status).toHaveTextContent('WebMCP is not available in this browser.');
        expect(status).toHaveTextContent('Manual search still works.');
    });

    it('reports a successful registration (mocked document.modelContext)', async () => {
        installModelContext(createMockModelContext());
        render(<App />);

        const status = screen.getByRole('status', { name: /webmcp status/i });

        await waitFor(() =>
            expect(status).toHaveTextContent(
                'searchEvidenceClips is registered with document.modelContext.',
            ),
        );
    });

    it('reports a registration failure and keeps manual search working', async () => {
        const user = userEvent.setup();
        installModelContext({
            registerTool: vi.fn(() =>
                Promise.reject(new DOMException('Blocked', 'NotAllowedError')),
            ),
        });
        render(<App />);

        const status = screen.getByRole('status', { name: /webmcp status/i });
        await waitFor(() =>
            expect(status).toHaveTextContent('WebMCP registration failed (NotAllowedError).'),
        );

        await user.type(getSearchBox(), 'EchoWarden{Enter}');
        expect(within(getResultsRegion()).getAllByRole('listitem')).toHaveLength(2);
    });

    it('reports the pending state while registration is in progress', () => {
        installModelContext({ registerTool: vi.fn(() => new Promise(() => {})) });
        render(<App />);

        expect(screen.getByRole('status', { name: /webmcp status/i })).toHaveTextContent(
            'Registering searchEvidenceClips',
        );
    });
});
