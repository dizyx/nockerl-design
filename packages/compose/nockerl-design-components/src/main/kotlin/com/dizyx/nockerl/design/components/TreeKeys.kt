package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.input.key.Key

/** One row of a tree as somebody sees it now: a folder, a file, or a row that only says something. */
internal data class TreeRow(
    /** The folder or the file. It is `null` in a row that only says something. */
    val node: NockerlTreeNode?,
    /** How many folders it is in. A row at the top is 0. */
    val depth: Int,
    /** The folder that it is in, or `null` at the top. */
    val parentId: String?,
    /** What a row without a node says. */
    val note: TreeNote? = null,
)

/** The one thing a row can say without being a folder or a file. */
internal enum class TreeNote {
    /** A folder that is open and still loads. */
    LOADING,

    /** A folder that is open and has nothing in it. */
    EMPTY,
}

/**
 * Every row that somebody can see with these [expandedIds], from the top down. What an open folder holds comes directly
 * after it, so the rows of one depth stand below each other.
 */
internal fun visibleRows(
    nodes: List<NockerlTreeNode>,
    expandedIds: Set<String>,
): List<TreeRow> = visibleRows(nodes, expandedIds, mutableListOf(), depth = 0, parentId = null)

private fun visibleRows(
    nodes: List<NockerlTreeNode>,
    expandedIds: Set<String>,
    into: MutableList<TreeRow>,
    depth: Int,
    parentId: String?,
): List<TreeRow> {
    for (node in nodes) {
        into += TreeRow(node, depth, parentId)
        if (!node.isFolder || node.id !in expandedIds) continue
        when {
            node.isLoading -> into += TreeRow(null, depth + 1, node.id, TreeNote.LOADING)
            node.children.isNullOrEmpty() -> into += TreeRow(null, depth + 1, node.id, TreeNote.EMPTY)
            else -> visibleRows(node.children, expandedIds, into, depth + 1, node.id)
        }
    }
    return into
}

/** The keys that the tree takes. The other keys belong to whatever stands around it. */
internal val TREE_KEYS: Set<Key> =
    setOf(
        Key.DirectionDown,
        Key.DirectionUp,
        Key.DirectionLeft,
        Key.DirectionRight,
        Key.MoveHome,
        Key.MoveEnd,
        Key.Enter,
        Key.Spacebar,
    )

/** What a key on a row of a tree does. */
internal sealed interface TreeMove {
    /** The keyboard goes to this row. */
    data class Goes(
        val id: String,
    ) : TreeMove

    /** This folder opens or closes. */
    data class Toggles(
        val id: String,
    ) : TreeMove

    /** The row does what a tap does. */
    data object Presses : TreeMove
}

/**
 * What [key] does on the row [at], or `null` when it does nothing there. The rows that a key can go to are the [rows]
 * that one can see, but never a row that only says something.
 *
 * @param isMirrored whether the words run from the right to the left. Then the two arrows that go sideways are swapped.
 */
internal fun moveOf(
    key: Key,
    at: String,
    rows: List<TreeRow>,
    expandedIds: Set<String>,
    isMirrored: Boolean = false,
): TreeMove? {
    val row = rows.firstOrNull { it.node?.id == at } ?: return null
    val node = row.node!!
    val stops = rows.mapNotNull { it.node }
    val now = stops.indexOfFirst { it.id == at }
    val isOpen = node.isFolder && node.id in expandedIds
    val into = if (isMirrored) Key.DirectionLeft else Key.DirectionRight
    val out = if (isMirrored) Key.DirectionRight else Key.DirectionLeft
    return when (key) {
        Key.DirectionDown -> stops.getOrNull(now + 1)?.let { TreeMove.Goes(it.id) }
        Key.DirectionUp -> stops.getOrNull(now - 1)?.let { TreeMove.Goes(it.id) }
        into ->
            when {
                // An open folder takes the keyboard into itself, and a closed one opens. A file has nothing in it.
                !node.isFolder -> null
                isOpen -> if (node.isLoading) null else node.children?.firstOrNull()?.let { TreeMove.Goes(it.id) }
                node.enabled -> TreeMove.Toggles(node.id)
                else -> null
            }
        out ->
            when {
                isOpen && node.enabled -> TreeMove.Toggles(node.id)
                row.parentId != null -> TreeMove.Goes(row.parentId)
                else -> null
            }
        Key.MoveHome -> stops.firstOrNull()?.let { TreeMove.Goes(it.id) }
        Key.MoveEnd -> stops.lastOrNull()?.let { TreeMove.Goes(it.id) }
        Key.Enter, Key.Spacebar -> TreeMove.Presses
        else -> null
    }
}

/**
 * Keyboard navigation for [NockerlTree]: one stop for Tab (the row that had the keyboard, or the first), and the
 * arrow keys, Home and End go from row to row across all rows that one can see.
 */
@Stable
internal class TreeKeys {
    private var at by mutableStateOf<String?>(null)
    private val requesters = mutableMapOf<String, FocusRequester>()

    /** The rows that one can see now, in the order in which they stand. */
    var rows: List<TreeRow> = emptyList()
        set(value) {
            field = value
            stops = value.mapNotNull { it.node?.id }
        }

    /** The ids of the folders that are open now. */
    var expandedIds: Set<String> = emptySet()

    /** The rows that a key can go to. A row that only says something is none of them. */
    private var stops: List<String> = emptyList()

    fun requester(id: String): FocusRequester = requesters.getOrPut(id) { FocusRequester() }

    /** The row where Tab arrives, and the only one of the tree that can take the keyboard. */
    fun stop(): String? = at?.takeIf { it in stops } ?: stops.firstOrNull()

    fun isStop(id: String): Boolean = id == stop()

    fun focused(id: String) {
        at = id
    }

    /** Sends the keyboard to [id], also when another row has it at that moment. */
    fun goTo(id: String) {
        at = id
        requesters[id]?.requestFocus()
    }
}
