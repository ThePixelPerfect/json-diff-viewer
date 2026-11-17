import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { forwardRef, useImperativeHandle } from 'react';
import App from '../App';
import { THEME_STORAGE_KEY } from '../hooks/useTheme';

// CodeMirror relies on layout APIs jsdom doesn't implement; a textarea keeps these tests about app behaviour.
vi.mock('../components/CodeEditor/CodeEditor', () => ({
  CodeEditor: forwardRef<unknown, { value: string; onChange: (v: string) => void; ariaLabel: string }>(
    function MockEditor({ value, onChange, ariaLabel }, ref) {
      useImperativeHandle(ref, () => ({ focus: () => {}, focusAt: () => {}, revealOffset: () => {}, getScrollElement: () => null }));
      return <textarea aria-label={ariaLabel} value={value} onChange={(e) => onChange(e.target.value)} />;
    },
  ),
}));

const setEditor = async (label: string, text: string) => {
  const el = screen.getByLabelText(label);
  await userEvent.clear(el);
  if (text) await userEvent.click(el);
  // userEvent.type treats { and [ as key descriptors, so paste instead.
  if (text) await userEvent.paste(text);
};

const compare = () => userEvent.click(screen.getByRole('button', { name: 'Compare' }));

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

describe('App', () => {
  it('shows exactly two editors, Original and Modified, by default', () => {
    render(<App />);
    expect(screen.getByRole('radio', { name: /Side by Side/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Original', 'Modified']);
    expect(screen.getAllByRole('textbox')).toHaveLength(2);
    expect(screen.queryByRole('region', { name: 'Unified diff' })).not.toBeInTheDocument();
  });

  it('compares the sample documents on load', () => {
    render(<App />);
    const summary = screen.getByRole('status', { name: 'Difference summary' });
    expect(summary).toHaveTextContent('3 added');
    expect(summary).toHaveTextContent('1 deleted');
    expect(summary).toHaveTextContent('7 modified');
  });

  it('shows that identical documents are identical', async () => {
    render(<App />);
    await setEditor('Original JSON', '{"a": 1, "b": [1, 2]}');
    await setEditor('Modified JSON', '{"b": [1, 2], "a": 1}');
    await compare();
    expect(screen.getByText('Documents are identical')).toBeInTheDocument();
  });

  it('shows a helpful error for invalid JSON instead of comparing', async () => {
    render(<App />);
    await setEditor('Original JSON', '{\n  "a": 1,\n}');
    await compare();
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Original');
    expect(alert).toHaveTextContent('line 3, column 1');
    expect(alert).toHaveTextContent("Trailing comma before '}'");
    expect(screen.queryByRole('status', { name: 'Difference summary' })).not.toBeInTheDocument();
  });

  it('handles empty editors gracefully', async () => {
    render(<App />);
    await setEditor('Original JSON', '');
    await setEditor('Modified JSON', '');
    await compare();
    expect(screen.getByText(/Paste JSON into both editors/)).toBeInTheDocument();
  });

  it('flags results as stale after editing', async () => {
    render(<App />);
    await setEditor('Modified JSON', '{"x": 1}');
    expect(screen.getByRole('button', { name: /Edited since last compare/ })).toBeInTheDocument();
    await compare();
    expect(screen.queryByRole('button', { name: /Edited since last compare/ })).not.toBeInTheDocument();
  });

  it('formats both editors', async () => {
    render(<App />);
    await setEditor('Original JSON', '{"a":1,"b":[true]}');
    await setEditor('Modified JSON', '[1,2]');
    await userEvent.click(screen.getByRole('button', { name: 'Format All' }));
    expect(screen.getByLabelText('Original JSON')).toHaveValue('{\n  "a": 1,\n  "b": [\n    true\n  ]\n}\n');
    expect(screen.getByLabelText('Modified JSON')).toHaveValue('[\n  1,\n  2\n]\n');
  });

  it('refuses to format invalid JSON and says why', async () => {
    render(<App />);
    await setEditor('Original JSON', '{"a":1');
    await userEvent.click(screen.getByRole('button', { name: 'Format Original' }));
    expect(screen.getByLabelText('Original JSON')).toHaveValue('{"a":1');
    expect(await screen.findByText(/Can't format Original/)).toBeInTheDocument();
  });

  it('switches between side-by-side editors and a single unified view', async () => {
    render(<App />);
    await setEditor('Original JSON', '{"a":1}');
    await setEditor('Modified JSON', '{"a":2}');
    await compare();
    await userEvent.click(screen.getByRole('radio', { name: /Unified/ }));
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
    const unified = screen.getByRole('region', { name: 'Unified diff' });
    const lines = within(unified).getAllByTestId('unified-line').map((l) => l.textContent);
    expect(lines).toEqual(['11{', '2−  "a": 1', '2+  "a": 2', '33}']);
    expect(localStorage.getItem('jdv:view')).toBe('unified');
    await userEvent.click(screen.getByRole('radio', { name: /Side by Side/ }));
    expect(screen.getAllByRole('textbox')).toHaveLength(2);
    expect(screen.queryByRole('region', { name: 'Unified diff' })).not.toBeInTheDocument();
  });

  it('navigates between changes', async () => {
    render(<App />);
    await setEditor('Original JSON', '{"a":1,"b":2}');
    await setEditor('Modified JSON', '{"a":9,"c":3}');
    await compare();
    expect(screen.getByText('3 changes')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next change' }));
    expect(screen.getByText('1 of 3')).toBeInTheDocument();
    expect(screen.getByText('$.a')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Previous change' }));
    expect(screen.getByText('3 of 3')).toBeInTheDocument();
    expect(screen.getByText('$.c')).toBeInTheDocument();
  });

  it('copies the diff and confirms', async () => {
    const user = userEvent.setup();
    render(<App />);
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    await user.click(screen.getByRole('button', { name: 'Copy Diff' }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('--- Original\n+++ Modified'));
    expect(await screen.findByText('Copied diff to clipboard')).toBeInTheDocument();
  });
});

describe('file import', () => {
  const jsonFile = (content: string, name: string, type = 'application/json') => new File([content], name, { type });
  const drop = (panel: HTMLElement, files: File[]) =>
    fireEvent.drop(panel, { dataTransfer: { files, types: ['Files'] } });

  it('imports a file through the picker and shows its name', async () => {
    render(<App />);
    await userEvent.upload(screen.getByTestId('original-file-input'), jsonFile('{"from": "file"}', 'before.json'));
    expect(await screen.findByText('before.json')).toBeInTheDocument();
    expect(screen.getByLabelText('Original JSON')).toHaveValue('{"from": "file"}');
    expect(screen.getByText('Opened “before.json” in Original')).toBeInTheDocument();
  });

  it('drops a file into one editor without touching the other', async () => {
    render(<App />);
    const modifiedBefore = (screen.getByLabelText('Modified JSON') as HTMLTextAreaElement).value;
    drop(screen.getByTestId('original-panel'), [jsonFile('{"a": 1}', 'left.json')]);
    expect(await screen.findByText('left.json')).toBeInTheDocument();
    expect(screen.getByLabelText('Original JSON')).toHaveValue('{"a": 1}');
    expect(screen.getByLabelText('Modified JSON')).toHaveValue(modifiedBefore);
  });

  it('replaces a previously imported file when another is dropped', async () => {
    render(<App />);
    const panel = screen.getByTestId('modified-panel');
    drop(panel, [jsonFile('{"v": 1}', 'one.json')]);
    expect(await screen.findByText('one.json')).toBeInTheDocument();
    drop(panel, [jsonFile('{"v": 2}', 'two.json')]);
    expect(await screen.findByText('two.json')).toBeInTheDocument();
    expect(screen.queryByText('one.json')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Modified JSON')).toHaveValue('{"v": 2}');
  });

  it('keeps the existing content when the file is invalid', async () => {
    render(<App />);
    await setEditor('Original JSON', '{"keep": true}');
    drop(screen.getByTestId('original-panel'), [jsonFile('{"a": }', 'bad.json')]);
    expect(await screen.findByText(/“bad.json” isn't valid JSON/)).toBeInTheDocument();
    expect(screen.getByLabelText('Original JSON')).toHaveValue('{"keep": true}');
    expect(screen.queryByText('bad.json')).not.toBeInTheDocument();
  });

  it('rejects empty files and unsupported types', async () => {
    render(<App />);
    drop(screen.getByTestId('original-panel'), [jsonFile('', 'empty.json')]);
    expect(await screen.findByText(/“empty.json” is empty/)).toBeInTheDocument();
    drop(screen.getByTestId('original-panel'), [jsonFile('hello', 'notes.txt', 'text/plain')]);
    expect(await screen.findByText(/“notes.txt” isn't a JSON file/)).toBeInTheDocument();
  });

  it('shows when an imported file has been edited, and clears it independently', async () => {
    render(<App />);
    drop(screen.getByTestId('original-panel'), [jsonFile('{"a": 1}', 'left.json')]);
    drop(screen.getByTestId('modified-panel'), [jsonFile('{"a": 2}', 'right.json')]);
    expect(await screen.findByText('right.json')).toBeInTheDocument();
    expect(await screen.findByText('left.json')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Original JSON'), ' ');
    expect(screen.getByLabelText('edited since import')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Clear Original' }));
    expect(screen.queryByText('left.json')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Original JSON')).toHaveValue('');
    expect(screen.getByText('right.json')).toBeInTheDocument();
    expect(screen.getByLabelText('Modified JSON')).toHaveValue('{"a": 2}');
  });

  it('compares two imported files right away', async () => {
    render(<App />);
    drop(screen.getByTestId('original-panel'), [jsonFile('{"a": 1, "b": 2}', 'v1.json')]);
    drop(screen.getByTestId('modified-panel'), [jsonFile('{"a": 1, "b": 3, "c": 4}', 'v2.json')]);
    await screen.findByText('v2.json');
    await screen.findByText('v1.json');
    await compare();
    const summary = screen.getByRole('status', { name: 'Difference summary' });
    expect(summary).toHaveTextContent('1 added');
    expect(summary).toHaveTextContent('1 modified');
  });
});

describe('theme', () => {
  it('toggles between light and dark and persists the choice', async () => {
    render(<App />);
    const toggle = screen.getByRole('switch', { name: 'Dark appearance' });
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(toggle).toHaveAttribute('aria-checked', 'false');

    await userEvent.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    await userEvent.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('restores the saved theme on startup', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe('dark');
    act(() => {});
  });
});
