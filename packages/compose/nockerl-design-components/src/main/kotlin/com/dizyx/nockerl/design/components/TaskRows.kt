package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics

/**
 * A few tasks below each other, in something else that scrolls. A new one unfolds, one that is gone folds up, and one that gets
 * another place slides there.
 *
 * @param label what a screen reader calls them.
 */
@Composable
internal fun TaskRows(
    label: String,
    tasks: List<NockerlTask>,
    onOpen: ((id: String) -> Unit)?,
    onHold: ((id: String) -> Unit)?,
) {
    val rows = rememberComesAndGoes(tasks, most = 10) { it.id }
    val said =
        Modifier.semantics {
            contentDescription = label
            collectionInfo = CollectionInfo(rowCount = tasks.size, columnCount = 1)
        }
    SlidingRows(rows.seen, idOf = { it.id }, said) { row ->
        rows.Moves(row)
        NockerlTaskRow(row.item, Modifier.comesDown(row), onOpen = onOpen, onHold = onHold)
    }
}
