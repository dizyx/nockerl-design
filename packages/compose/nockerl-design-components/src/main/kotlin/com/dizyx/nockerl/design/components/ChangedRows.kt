package com.dizyx.nockerl.design.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusGroup
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isAltPressed
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.isMetaPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorder
import com.dizyx.nockerl.design.tokens.NockerlBorderOpacity
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space

/**
 * Keyboard navigation for [NockerlChanges]: one stop for Tab (the focused row, or the open one, or the first), and the
 * arrow keys, Home and End go from row to row across all visible rows.
 */
@Stable
internal class ChangedKeys {
    private var at by mutableStateOf<String?>(null)
    private val requesters = mutableMapOf<String, FocusRequester>()
    var visible: List<String> = emptyList()
    var open: String? = null

    fun requester(id: String): FocusRequester = requesters.getOrPut(id) { FocusRequester() }

    fun stop(): String? = listOfNotNull(at, open).firstOrNull { it in visible } ?: visible.firstOrNull()

    fun isStop(id: String): Boolean = id == stop()

    fun focused(id: String) {
        at = id
    }

    fun moveFrom(
        id: String,
        key: Key,
    ): Boolean {
        val now = visible.indexOf(id)
        if (now < 0 || visible.isEmpty()) return false
        val to =
            when (key) {
                Key.DirectionDown -> (now + 1).coerceAtMost(visible.lastIndex)
                Key.DirectionUp -> (now - 1).coerceAtLeast(0)
                Key.MoveHome -> 0
                Key.MoveEnd -> visible.lastIndex
                else -> return false
            }
        val next = visible[to]
        at = next
        requesters[next]?.requestFocus()
        return true
    }
}

/**
 * A row for each file that has changed: its sign, its name, its folder, and how many lines are new and gone in it. A
 * new row unfolds, one that gets another place slides there, and one that is gone folds up.
 */
@Composable
internal fun ChangedRows(
    label: String,
    files: List<NockerlChangedFile>,
    open: String?,
    keys: ChangedKeys,
    isLive: Boolean,
    onOpen: (id: String, from: NockerlPlace) -> Unit,
) {
    val rows = rememberComesAndGoes(files, most = 10) { it.key }
    val opens by rememberUpdatedState(onOpen)
    val said =
        Modifier.semantics {
            contentDescription = label
            collectionInfo = CollectionInfo(rowCount = files.size, columnCount = 1)
        }
    SlidingRows(rows.seen, idOf = { it.id }, said.focusGroup()) { row ->
        rows.Moves(row)
        ChangedRow(
            file = row.item,
            isOpen = row.id == open,
            isLive = isLive && row.isWanted,
            keys = keys,
            onOpen = { from -> opens(row.id, from) },
            modifier = Modifier.comesDown(row),
        )
    }
}

@Composable
private fun ChangedRow(
    file: NockerlChangedFile,
    isOpen: Boolean,
    isLive: Boolean,
    keys: ChangedKeys,
    onOpen: (from: NockerlPlace) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    val place = rememberNockerlPlace()
    val signTint by animateColorAsState(
        targetValue = if (file.isWriting) colors.accentPrimary else colors.onCardMuted,
        animationSpec = TURNS,
        label = "nockerlChangedSign",
    )
    val nameTint by animateColorAsState(
        targetValue =
            when {
                file.isWriting -> colors.accentPrimary
                file.state == NockerlChangedFileState.GONE -> colors.onCardMuted
                else -> colors.onCard
            },
        animationSpec = TURNS,
        label = "nockerlChangedName",
    )
    val said = remember(file) { AnnotatedString(fileSaid(file)).withLabels().said() }
    val name = remember(file.path) { file.path.substringAfterLast('/') }
    val folder =
        remember(file.path, name) {
            if (file.path.length > name.length) file.path.substring(0, file.path.length - name.length - 1) else ""
        }
    val below = file.from ?: folder
    val hasCounts = (file.added ?: 0) > 0 || (file.removed ?: 0) > 0
    val openEdge = colors.accentPrimary.copy(alpha = NockerlBorderOpacity.selection)
    val rowModifier =
        modifier
            .fillMaxWidth()
            .nockerlPlace(place)
            .feelsFinger(touches, beside = { 0f })
            .drawBehind {
                if (!isOpen) return@drawBehind
                val line = NockerlBorder.widthSelection.toPx()
                val corner = Radius.control.toPx()
                drawRoundRect(
                    color = openEdge,
                    topLeft = Offset(line / 2, line / 2),
                    size = Size(size.width - line, size.height - line),
                    cornerRadius = CornerRadius(maxOf(0f, corner - line / 2)),
                    style = Stroke(line),
                )
            }.focusRequester(keys.requester(file.key))
            .onFocusChanged { if (it.isFocused) keys.focused(file.key) }
            .focusProperties { canFocus = isLive && keys.isStop(file.key) }
            .onKeyEvent { event ->
                if (!isLive || event.isAltPressed || event.isCtrlPressed || event.isMetaPressed) {
                    return@onKeyEvent false
                }
                val isMove =
                    event.key == Key.DirectionDown ||
                        event.key == Key.DirectionUp ||
                        event.key == Key.MoveHome ||
                        event.key == Key.MoveEnd
                if (!isMove) return@onKeyEvent false
                if (event.type == KeyEventType.KeyDown) keys.moveFrom(file.key, event.key) else true
            }.semantics {
                contentDescription = said
                if (isOpen) selected = true
            }.clickable(
                interactionSource = touches,
                indication = null,
                enabled = isLive,
                role = Role.Button,
                onClick = { onOpen(place) },
            )
    val signSize = 20.dp.grownWith(14.sp)
    val ringSize = NockerlSpinnerSize.XS.diameter
    Layout(
        contents =
            listOf(
                {
                    Icon(
                        imageVector = fileSign(file.path),
                        contentDescription = null,
                        modifier = Modifier.size(signSize).padding(1.dp),
                        tint = signTint,
                    )
                },
                {
                    Column(Modifier.clearAndSetSemantics {}) {
                        ChangedName(
                            name = name,
                            style =
                                letters(size = 14, line = 20).copy(
                                    textDecoration =
                                        if (file.state == NockerlChangedFileState.GONE) {
                                            TextDecoration.LineThrough
                                        } else {
                                            TextDecoration.None
                                        },
                                ),
                            color = nameTint,
                        )
                        if (below.isNotEmpty()) {
                            ChangedBelow(below, isMoved = file.from != null, colors.onCardMuted)
                        }
                    }
                },
                {
                    if (hasCounts) {
                        LineCounts(file.added ?: 0, file.removed ?: 0, isSaid = true)
                    }
                },
                {
                    // Its place is always free, so the numbers of all rows stand below each other.
                    Box(Modifier.size(ringSize), contentAlignment = Alignment.Center) {
                        if (file.isWriting) {
                            TurningRing(colors.accentPrimary, ringSize, line = NockerlSpinnerSize.XS.line)
                        }
                    }
                },
            ),
        modifier = rowModifier,
        measurePolicy = ChangedRowLayout,
    )
}

/** The name of a file, cut in front of its ending. Always laid out left-to-right so `.ts` stays at the end in RTL. */
@Composable
private fun ChangedName(
    name: String,
    style: TextStyle,
    color: Color,
) {
    val ltr = style.copy(textDirection = TextDirection.Ltr)
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Row {
            val (stem, ending) = remember(name) { stemAndEnding(name) }
            val stemText = remember(stem) { AnnotatedString(stem).withLabels() }
            Text(
                text = stemText,
                modifier = Modifier.weight(1f, fill = false).alignByBaseline(),
                color = color,
                style = ltr,
                overflow = TextOverflow.Ellipsis,
                softWrap = false,
                maxLines = 1,
                inlineContent = labelsIn(stemText),
            )
            if (ending.isNotEmpty()) {
                Text(
                    text = ending,
                    modifier = Modifier.alignByBaseline(),
                    color = color,
                    style = ltr,
                    overflow = TextOverflow.Clip,
                    softWrap = false,
                    maxLines = 1,
                )
            }
        }
    }
}

/** The folder of a file, or where it was before. Its last part stays when there is no room for all of it. */
@Composable
private fun ChangedBelow(
    path: String,
    isMoved: Boolean,
    color: Color,
) {
    val style = letters(size = 12, line = 16).copy(textDirection = TextDirection.Ltr)
    val at = remember(path) { path.lastIndexOf('/') }
    val head = remember(path, at) { AnnotatedString(path.substring(0, maxOf(0, at))).withLabels() }
    val tail = remember(path, at) { AnnotatedString(path.substring(maxOf(0, at))).withLabels() }
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Layout(
            contents =
                listOf(
                    {
                        if (head.isNotEmpty()) {
                            Text(
                                text = head,
                                color = color,
                                style = style,
                                overflow = TextOverflow.Ellipsis,
                                softWrap = false,
                                maxLines = 1,
                                inlineContent = labelsIn(head),
                            )
                        }
                    },
                    {
                        Text(
                            text = tail,
                            color = color,
                            style = style,
                            overflow = TextOverflow.Ellipsis,
                            softWrap = false,
                            maxLines = 1,
                            inlineContent = labelsIn(tail),
                        )
                    },
                    {
                        if (isMoved) {
                            Icon(
                                imageVector = ArrowRightSign,
                                contentDescription = null,
                                modifier = Modifier.size(14.dp.grownWith(12.sp)),
                                tint = color,
                            )
                        }
                    },
                ),
            measurePolicy = CutInMiddleLayout,
        )
    }
}

/** Measures the arrow and the last path segment first, so the leading folders ellipsize before the last segment. */
private object CutInMiddleLayout : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (heads, tails, arrows) = parts
        val arrowGap = Space.space1.roundToPx()
        val arrow = arrows.singleOrNull()?.fit(Constraints.Infinity)
        val arrowRoom = arrow?.let { it.width + arrowGap } ?: 0
        val tail = tails.single().fit(width.without(arrowRoom))
        val headRoom = width.without(arrowRoom + tail.width)
        val head = if (headRoom > 0) heads.singleOrNull()?.fit(headRoom) else null
        val headWide = head?.width ?: 0
        val high = maxOf(head?.height ?: 0, tail.height, arrow?.height ?: 0)
        head?.at(0, (high - head.height) / 2)
        tail.at(headWide, (high - tail.height) / 2)
        arrow?.at(headWide + tail.width + arrowGap, (high - arrow.height) / 2)
        return IntSize(headWide + tail.width + arrowRoom, high)
    }
}

/**
 * Arranges a changed-file row: sign, name+folder, line counts, and the reserved ring slot. When there is too little
 * room beside the numbers (narrow width with large letters), the numbers move below the folder so they stay whole.
 */
private object ChangedRowLayout : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (signs, saysList, countsList, rings) = parts
        val side = CHANGED_ROW_SIDE.roundToPx()
        val gap = CHANGED_ROW_GAP.roundToPx()
        val vert = Space.space1.roundToPx()
        val minHigh = MIN_ROW_HEIGHT.roundToPx()
        val sign = signs.single().fit(Constraints.Infinity)
        val ring = rings.single().fit(Constraints.Infinity)
        val start = side + sign.width + gap
        val end = side + ring.width + gap
        val maxCounts = width.without(start + end)
        val counts = countsList.singleOrNull()?.fit(maxCounts)
        val countsRoom = counts?.let { it.width + gap } ?: 0
        val beside = width.without(start + end + countsRoom)
        val minName = (MIN_NAME_WIDTH.toPx() * fontScale).toInt()
        val drops = counts != null && width != Constraints.Infinity && beside < minName
        val says = saysList.single()
        if (!drops) {
            says.across(beside)
            val contentHigh = maxOf(sign.height, says.height, counts?.height ?: 0, ring.height)
            val high = maxOf(minHigh, contentHigh + 2 * vert)
            val wide =
                if (width == Constraints.Infinity) start + maxOf(says.width, minName) + countsRoom + end else width
            sign.at(side, (high - sign.height) / 2)
            says.at(start, (high - says.height) / 2)
            counts?.at(wide - side - ring.width - gap - counts.width, (high - counts.height) / 2)
            ring.at(wide - side - ring.width, (high - ring.height) / 2)
            return IntSize(wide, high)
        }
        val saysRoom = width.without(start + end)
        says.across(saysRoom)
        val countsGap = Space.space05.roundToPx()
        val stackHigh = says.height + countsGap + counts.height
        val contentHigh = maxOf(sign.height, stackHigh, ring.height)
        val high = maxOf(minHigh, contentHigh + 2 * vert)
        val top = (high - stackHigh) / 2
        sign.at(side, (high - sign.height) / 2)
        says.at(start, top)
        counts.at(start, top + says.height + countsGap)
        ring.at(width - side - ring.width, (high - ring.height) / 2)
        return IntSize(width, high)
    }
}

internal val CHANGED_ROW_SIDE = Space.space1 + Space.space05
internal val CHANGED_ROW_GAP = Space.space2 + Space.space05
private val MIN_ROW_HEIGHT = Space.space12
private val MIN_NAME_WIDTH = 80.dp
