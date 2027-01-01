package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space
import java.util.Locale

/**
 * **What has changed in the files of a project:** how many files and lines, a mountain for each of them, and below that
 * a row for each, the newest first. The file that is being written right now is the cyan peak. A tap on a row opens the
 * file.
 *
 * It has no card of its own, because it stands in a [NockerlPane] or in a sheet. Without files it is nothing at all.
 *
 * @param files the files, the newest first. Without any, there is nothing at all.
 * @param onOpen called on a tap on a file, with its `id`, or its `path` when it has none, and with its [NockerlPlace],
 *   so that a [NockerlFileViewer] can grow out of the row.
 * @param modifier outer modifier.
 * @param open the file that is open beside the list: its `id`, or its `path` when it has none. Its row has a thin cyan
 *   edge.
 */
@Composable
fun NockerlChanges(
    files: List<NockerlChangedFile>,
    onOpen: (id: String, from: NockerlPlace) -> Unit,
    modifier: Modifier = Modifier,
    open: String? = null,
) {
    // The first file unfolds all of it, and after the last one it folds up. Until then one still sees what was there.
    var last by remember { mutableStateOf(files) }
    if (files.isNotEmpty()) last = files
    val isLive = files.isNotEmpty()
    Unfolds(isOpen = isLive, modifier = modifier) {
        if (last.isEmpty()) return@Unfolds
        val holds = rememberHoldsStill()
        val rows = holds.itemsOf(last) { it.key }
        val first = remember(rows) { rows.take(MOST) }
        val more = remember(rows) { rows.drop(MOST) }
        var isAll by rememberSaveable { mutableStateOf(false) }
        val keys = remember { ChangedKeys() }
        val seen = if (isAll) rows else first
        keys.visible = remember(seen) { seen.map { it.key } }
        keys.open = open
        val sum = remember(last) { sumOf(last) }
        val clear = if (isLive) Modifier else Modifier.clearAndSetSemantics {}
        Column(Modifier.fillMaxWidth().then(clear)) {
            ChangesSum(sum)
            ChangedMountains(
                files = last,
                modifier =
                    Modifier.padding(
                        start = CHANGED_ROW_SIDE,
                        end = CHANGED_ROW_SIDE,
                        bottom =
                            Space.space2 + Space.space05,
                    ),
            )
            Column(Modifier.fillMaxWidth().watchesTouchAndScroll(holds)) {
                ChangedRows(
                    label = "Changed files",
                    files = first,
                    open = open,
                    keys = keys,
                    isLive = isLive,
                    onOpen = onOpen,
                )
                if (more.isNotEmpty()) {
                    Unfolds(isOpen = isAll) {
                        ChangedRows(
                            label = "More changed files",
                            files = more,
                            open = open,
                            keys = keys,
                            isLive = isLive && isAll,
                            onOpen = onOpen,
                        )
                    }
                    val indent = CHANGED_ROW_SIDE + 20.dp.grownWith(14.sp) + CHANGED_ROW_GAP
                    Box(
                        Modifier.padding(
                            start = indent,
                            top = Space.space2,
                            end = CHANGED_ROW_SIDE,
                            bottom = Space.space1,
                        ),
                    ) {
                        val words = if (isAll) "Less" else "All %,d files".format(Locale.US, rows.size)
                        MoreButton(
                            words = words,
                            said = if (isAll) "Fewer files" else words,
                            isOpen = isAll,
                            isLarge = true,
                        ) { isAll = !isAll }
                    }
                }
            }
        }
    }
}

/** The number of files, "files changed", and the line counts, baseline-aligned and wrapping when narrow. */
@Composable
private fun ChangesSum(sum: ChangedSum) {
    val colors = LocalNockerlColors.current
    val said = remember(sum) { sumSaid(sum) }
    val count = remember(sum.files) { "%,d".format(Locale.US, sum.files) }
    val label = if (sum.files == 1) "file changed" else "files changed"
    val hasCounts = sum.added > 0 || sum.removed > 0
    Layout(
        contents =
            listOf(
                {
                    Text(
                        text = count,
                        style = letters(size = 40, line = 44, weight = FontWeight.ExtraLight),
                        color = colors.onCard,
                        softWrap = false,
                        maxLines = 1,
                    )
                },
                {
                    Text(
                        text = label,
                        style = letters(size = 14, line = 20),
                        color = colors.onCardMuted,
                        softWrap = false,
                        maxLines = 1,
                    )
                },
                {
                    if (hasCounts) LineCounts(sum.added, sum.removed, isSaid = true)
                },
            ),
        modifier =
            Modifier
                .fillMaxWidth()
                .padding(start = CHANGED_ROW_SIDE, top = Space.space1, end = CHANGED_ROW_SIDE, bottom = Space.space2)
                .clearAndSetSemantics { contentDescription = said },
        measurePolicy = ChangesSumLayout,
    )
}

/** Baseline-aligned sum row. When narrow with large letters, the line counts wrap cleanly onto the next row. */
private object ChangesSumLayout : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val gap = Space.space2.roundToPx()
        val number = parts[0].single().fit(width)
        val label = parts[1].single().fit(width)
        val counts = parts[2].singleOrNull()?.fit(width)
        val all = listOfNotNull(number, label, counts)
        val rows = inRows(all, width, gap)
        val widest = rows.maxOf { row -> row.sumOf { it.width } + gap * (row.size - 1) }
        val wide = if (width == Constraints.Infinity) widest else width
        var y = 0
        for (row in rows) {
            val base = row.mapNotNull { it.feet }.maxOrNull()
            val rowHigh =
                if (base != null) {
                    row.maxOf { part ->
                        val feet = part.feet
                        if (feet != null) base - feet + part.height else part.height
                    }
                } else {
                    row.maxOf { it.height }
                }
            var x = 0
            for (part in row) {
                val atX = if (part === counts && wide >= x + part.width) wide - part.width else x
                val atY =
                    if (base != null && part.feet != null) {
                        y + base - part.feet!!
                    } else {
                        y + (rowHigh - part.height) / 2
                    }
                part.at(atX, atY)
                x = atX + part.width + gap
            }
            y += rowHigh
        }
        return IntSize(wide, y)
    }
}

/** So many files have a row at first. */
private const val MOST = 8
