import { editorViewField } from "obsidian";
import { EditorView, Decoration, DecorationSet } from "@codemirror/view";
import { EditorState, Range } from "@codemirror/state";
import InfluxFile from '../InfluxFile';
import { influxDecoration } from "./InfluxWidget";
import { statefulDecorations } from "./helpers";
import { isEmbeddedEditor } from "./embedded-editor-utils";


export class StatefulDecorationSet {
    editor: EditorView;
    decoCache: { [cls: string]: Decoration } = Object.create(null);

    constructor(editor: EditorView) {
        this.editor = editor;
    }

    async computeAsyncDecorations(state: EditorState, show: boolean): Promise<DecorationSet | null> {
        const hostView = state.field(editorViewField, false);
        if (!hostView) return null; // If not yet loaded.

        // Obsidian mounts an editor of its own for the table cell being edited in
        // Live Preview, and loads this extension into it. Anchoring to that editor's
        // doc would render the influx inside the cell, so leave it alone.
        if (isEmbeddedEditor(this.editor, hostView)) return Decoration.none;

        const { file } = hostView;
        if (!file) return null; // If no file is loaded

        // Access plugin through global window reference since app.plugins doesn't work in CodeMirror context
        const plugin = (window as any).influxPlugin

        if (!plugin) {
            return null;
        }

        // Reuse plugin's api instance instead of creating new one (preserves cache)
        const apiAdapter = plugin.api

        const influxFile = await InfluxFile.create(file.path, apiAdapter, plugin)
        await influxFile.makeInfluxList()
        await influxFile.renderAllMarkdownBlocks()

        const decorations: Range<Decoration>[] = []
        if (show && influxFile.show) {
            const settings = influxFile.influx.data.settings;

            // Determine anchor position based on influxAtTopOfPage setting
            let anchorPosition: number;
            let side: number;

            if (settings.influxAtTopOfPage) {
                // Show at top of page (before content)
                // Try to find position after frontmatter (if exists)
                anchorPosition = this.findPositionAfterFrontmatter(state);
                side = 1; // After the position (places it at the start of the content)
            } else {
                // Show at bottom of page (after all content)
                anchorPosition = state.doc.length;
                side = -1; // Before the position (places it at the end of the content)
            }

            decorations.push(influxDecoration({ influxFile, show: influxFile.show, side }).range(anchorPosition))
        }

        return Decoration.set(decorations, true);

    }

    private findPositionAfterFrontmatter(state: EditorState): number {
        const doc = state.doc;

        // Check if document has at least one line and starts with frontmatter
        if (doc.lines === 0) return 0;

        const firstLine = doc.line(1);
        if (firstLine.text.trim() !== '---') return 0;

        // Scan lines without converting entire doc to string - O(n) instead of O(n²)
        for (let i = 2; i <= doc.lines; i++) {
            const line = doc.line(i);
            if (line.text.trim() === '---') {
                return line.to; // Position after closing ---
            }
        }

        return 0;
    }


    async updateAsyncDecorations(state: EditorState, show: boolean): Promise<void> {
        const decorations = await this.computeAsyncDecorations(state, show);

        // Check if editor is still valid before proceeding
        if (!this.editor || !this.editor.state) {
            return;
        }

        // Safely check if we need to update decorations
        let hasExistingDecorations = false;
        try {
            hasExistingDecorations = this.editor.state.field(statefulDecorations.field).size > 0;
        } catch {
            // Field is not present in state (view being destroyed, plugin unloaded, etc.)
            // If we have new decorations, try to apply them. Otherwise, silently exit.
            if (decorations) {
                try {
                    this.editor.dispatch({ effects: statefulDecorations.update.of(decorations) });
                } catch {
                    // Dispatch failed - editor is being destroyed, ignore
                }
            }
            return;
        }

        // Update decorations if we have new ones or need to clear existing ones
        if (decorations || hasExistingDecorations) {
            try {
                this.editor.dispatch({ effects: statefulDecorations.update.of(decorations || Decoration.none) });
            } catch {
                // Dispatch failed - editor is being destroyed, ignore
            }
        }
    }
}