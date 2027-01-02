package com.dizyx.nockerl.design.components

import androidx.compose.foundation.focusGroup
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics

/**
 * **Things in things,** like files in folders: a row for each, and what an open folder has below it. A tap on a folder
 * opens or closes it, and a tap on a file chooses it. Tab comes to the tree once, and the arrows, Home and End go from
 * row to row.
 *
 * On Android it is always the quiet one: gray and thin, without a card and without a color for a type of file. It
 * stands below something that has more to say, like a [NockerlChanges], and a row of it is 48 high.
 *
 * @param nodes the first rows, with everything in them.
 * @param expandedIds the ids of the folders that are open. The app keeps them, so it also says which ones are open in
 *   the beginning.
 * @param onToggleExpand called with the ids of all open folders when somebody opens or closes one.
 * @param contentDescription what the tree is, for a screen reader.
 * @param modifier outer modifier.
 * @param selectedId the id of the chosen row. A thin cyan line stands around it.
 * @param onSelect called on a tap on a file, with its id and with the [NockerlPlace] of its row, so that a
 *   [NockerlFileViewer] can grow out of it.
 */
@Composable
fun NockerlTree(
    nodes: List<NockerlTreeNode>,
    expandedIds: Set<String>,
    onToggleExpand: (Set<String>) -> Unit,
    contentDescription: String,
    modifier: Modifier = Modifier,
    selectedId: String? = null,
    onSelect: ((id: String, place: NockerlPlace) -> Unit)? = null,
) {
    val rows = remember(nodes, expandedIds) { visibleRows(nodes, expandedIds) }
    val isStill = animationsAreOff()
    val keys = remember { TreeKeys() }
    keys.rows = rows
    keys.expandedIds = expandedIds
    val toggle: (String) -> Unit = { id ->
        onToggleExpand(if (id in expandedIds) expandedIds - id else expandedIds + id)
    }
    Column(
        modifier =
            modifier
                .semantics { this.contentDescription = contentDescription }
                .focusGroup(),
    ) {
        TreeLevel(nodes, depth = 0, expandedIds, selectedId, toggle, onSelect, keys, isStill)
    }
}

/** What a row of a tree is. */
enum class NockerlTreeKind {
    /** It opens, and its rows stand below it. */
    FOLDER,

    /** It does not open, and has no rows below it. */
    FILE,
}

/** One row of a tree, and what is below it. */
@Immutable
data class NockerlTreeNode(
    /** Names the row, in the sets of the open folders and of the chosen one. */
    val id: String,
    /** Its words. */
    val name: String,
    /** What is in it. `null` is a file, and an empty list an empty folder. */
    val children: List<NockerlTreeNode>? = null,
    /** Whether somebody can open it. Without one of your own, a row with `children` is a folder. */
    val kind: NockerlTreeKind = if (children == null) NockerlTreeKind.FILE else NockerlTreeKind.FOLDER,
    /** While it loads, an open folder shows a small ring where the signs of its files would stand. */
    val isLoading: Boolean = false,
    /** Nobody can open it, close it or choose it. It is half as strong. */
    val enabled: Boolean = true,
)

/** Whether a row opens, and has rows below it. */
internal val NockerlTreeNode.isFolder: Boolean
    get() = kind == NockerlTreeKind.FOLDER

/** One level of the tree: the rows of these [nodes], below each other, and what each open folder has in it. */
@Composable
private fun TreeLevel(
    nodes: List<NockerlTreeNode>,
    depth: Int,
    expandedIds: Set<String>,
    selectedId: String?,
    onToggle: (String) -> Unit,
    onSelect: ((String, NockerlPlace) -> Unit)?,
    keys: TreeKeys,
    isStill: Boolean,
) {
    Column(modifier = Modifier.fillMaxWidth()) {
        for (node in nodes) {
            key(node.id) {
                val isFolder = node.isFolder
                val isOpen = isFolder && node.id in expandedIds
                // The row and what it opens are one thing to the list, so that the row stays below the finger.
                val keeps = rememberKeepsItsPlace()
                val closes: () -> Unit = {
                    if (node.enabled) {
                        keeps.willChange()
                        onToggle(node.id)
                    }
                }
                Column(modifier = Modifier.fillMaxWidth().then(if (isFolder) keeps.modifier else Modifier)) {
                    TreeRowView(
                        node = node,
                        depth = depth,
                        isOpen = isOpen,
                        isSelected = selectedId == node.id,
                        isStill = isStill,
                        keys = keys,
                        onTap = { place ->
                            if (node.enabled) {
                                if (isFolder) closes() else onSelect?.invoke(node.id, place)
                            }
                        },
                        onToggle = closes,
                    )
                    if (isFolder) {
                        val inside: @Composable () -> Unit = {
                            when {
                                node.isLoading -> TreeNoteView(TreeNote.LOADING, depth + 1)
                                node.children.isNullOrEmpty() -> TreeNoteView(TreeNote.EMPTY, depth + 1)
                                else -> {
                                    TreeLevel(
                                        node.children,
                                        depth + 1,
                                        expandedIds,
                                        selectedId,
                                        onToggle,
                                        onSelect,
                                        keys,
                                        isStill,
                                    )
                                }
                            }
                        }
                        // With less motion in the system there is nothing to open: the rows of an open folder are
                        // there with the next picture.
                        if (isStill) {
                            if (isOpen) inside()
                        } else {
                            OpensBelow(isOpen = isOpen, place = keeps, content = inside)
                        }
                    }
                }
            }
        }
    }
}
