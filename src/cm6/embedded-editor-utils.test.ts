// Unit tests for embedded editor detection
// Covers the editor Obsidian mounts for a table cell being edited in Live Preview

import { isEmbeddedEditor } from './embedded-editor-utils';

// Helper to build an element that only answers the selectors it is given
const createElement = (selectors: string[], parentElement: unknown = null) => ({
    closest: (selector: string) => (selectors.includes(selector) ? {} : null),
    parentElement,
});

// Helper to build a host view reporting the editor of the note
const createHostView = (cm: unknown) => ({ editor: { cm, activeCM: cm } });

describe('Embedded Editor Utils', () => {

    describe('isEmbeddedEditor', () => {

        test('should return false for the editor of the note', () => {
            // Arrange
            const view = { dom: createElement([]) };
            const hostView = createHostView(view);

            // Act
            const result = isEmbeddedEditor(view, hostView);

            // Assert
            expect(result).toBe(false);
        });

        test('should return true for an editor the host view does not report as its own', () => {
            // Arrange
            const noteEditor = { dom: createElement([]) };
            const cellEditor = { dom: createElement([]) };
            const hostView = createHostView(noteEditor);

            // Act
            const result = isEmbeddedEditor(cellEditor, hostView);

            // Assert
            expect(result).toBe(true);
        });

        test('should return false for the editor of the note while a cell editor holds focus', () => {
            // Arrange
            const noteEditor = { dom: createElement([]) };
            const cellEditor = { dom: createElement(['.table-cell-wrapper']) };
            // `activeCM` follows focus into the cell, `cm` does not
            const hostView = { editor: { cm: noteEditor, activeCM: cellEditor } };

            // Act
            const result = isEmbeddedEditor(noteEditor, hostView);

            // Assert
            expect(result).toBe(false);
        });

        test('should detect a cell editor from the element it is mounted into', () => {
            // Arrange
            const cellEditor = { dom: createElement(['.table-cell-wrapper']) };

            // Act
            const result = isEmbeddedEditor(cellEditor, {});

            // Assert
            expect(result).toBe(true);
        });

        test('should detect an editor mounted inside the content of another editor', () => {
            // Arrange
            const parentElement = createElement(['.cm-content']);
            const cellEditor = { dom: createElement([], parentElement) };

            // Act
            const result = isEmbeddedEditor(cellEditor, undefined);

            // Assert
            expect(result).toBe(true);
        });

        test('should return false for a top level editor when the host view is unavailable', () => {
            // Arrange
            const noteEditor = { dom: createElement([], createElement([])) };

            // Act
            const result = isEmbeddedEditor(noteEditor, null);

            // Assert
            expect(result).toBe(false);
        });

        test('should return false when there is no editor', () => {
            // Act & Assert
            expect(isEmbeddedEditor(undefined, createHostView({}))).toBe(false);
            expect(isEmbeddedEditor(null, null)).toBe(false);
        });

        test('should return false when the editor has no dom and the host view is unavailable', () => {
            // Act & Assert
            expect(isEmbeddedEditor({}, {})).toBe(false);
            expect(isEmbeddedEditor({ dom: null }, { editor: null })).toBe(false);
        });
    });
});
