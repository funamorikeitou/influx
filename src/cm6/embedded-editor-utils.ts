// Utilities for telling the editor of the note apart from the embedded editors
// Obsidian mounts for sub-documents of that note.
//
// In Live Preview, clicking into a table cell makes Obsidian mount a second,
// embedded CodeMirror editor inside that cell, holding only the cell's text.
// Editor extensions registered by plugins are loaded into that editor too, so
// anything anchored to `doc.length` ends up rendered inside the cell being
// edited, on top of the copy rendered at the end of the note itself.

/** Structural types only, so these helpers stay testable without a DOM or a running Obsidian. */
interface ElementLike {
    closest?(selector: string): unknown;
    parentElement?: ElementLike | null;
}

interface EditorViewLike {
    dom?: ElementLike | null;
}

/** Obsidian wraps the cell being edited in this element, and mounts the embedded editor inside it. */
const EMBEDDED_EDITOR_SELECTOR = '.table-cell-wrapper';

/** The content element of the editor an embedded editor is mounted into. */
const HOST_CONTENT_SELECTOR = '.cm-content';

/** Reads the primary editor off the view hosting this editor, without relying on its type. */
function getPrimaryEditor(hostView: unknown): unknown {
    if (!hostView || typeof hostView !== 'object') return undefined;

    const editor = (hostView as { editor?: unknown }).editor;
    if (!editor || typeof editor !== 'object') return undefined;

    // `editor.cm` stays the editor of the note; it is `editor.activeCM` that
    // switches to the embedded editor while a table cell is being edited.
    return (editor as { cm?: unknown }).cm;
}

function matchesSelector(element: ElementLike | null | undefined, selector: string): boolean {
    return Boolean(element && typeof element.closest === 'function' && element.closest(selector));
}

/**
 * True if `view` is an editor Obsidian embedded in a sub-document of the note,
 * rather than the editor of the note itself.
 *
 * Two independent signals, so that neither Obsidian moving the editor it reports
 * nor Obsidian renaming the element it mounts a cell editor into can let an
 * embedded editor pass as the editor of the note.
 */
export function isEmbeddedEditor(view: EditorViewLike | null | undefined, hostView: unknown): boolean {
    if (!view) return false;

    // An embedded editor is rendered inside the content of the editor hosting it.
    const dom = view.dom;
    if (matchesSelector(dom, EMBEDDED_EDITOR_SELECTOR) || matchesSelector(dom?.parentElement, HOST_CONTENT_SELECTOR)) {
        return true;
    }

    // The host view keeps reporting the editor of the note, whichever editor has focus.
    const primaryEditor = getPrimaryEditor(hostView);
    return Boolean(primaryEditor) && primaryEditor !== view;
}
