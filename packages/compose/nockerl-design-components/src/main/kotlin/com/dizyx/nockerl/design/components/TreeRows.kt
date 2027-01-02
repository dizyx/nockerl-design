package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isAltPressed
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.isMetaPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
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
 * A row of the tree: the lines that say how deep it is, the arrow, the sign and the name. A tap on a folder opens or
 * closes it, and a tap on a file says which one somebody chose.
 */
@Composable
internal fun TreeRowView(
    node: NockerlTreeNode,
    depth: Int,
    isOpen: Boolean,
    isSelected: Boolean,
    isStill: Boolean,
    keys: TreeKeys,
    onTap: (NockerlPlace) -> Unit,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    val place = rememberNockerlPlace()
    val isMirrored = LocalLayoutDirection.current == LayoutDirection.Rtl
    // The arrow stands on its side while the folder is closed, and on the side of the words: to the end of its line.
    val side = if (isMirrored) TREE_TURN else -TREE_TURN
    val turn = arrowTurn(isOpen = isOpen, side = side, isStill = isStill)
    val box = TREE_BOX.grownWith(TREE_LETTERS)
    val glyph = TREE_GLYPH.grownWith(TREE_LETTERS)
    val rowModifier =
        modifier
            .fillMaxWidth()
            .graphicsLayer { alpha = if (node.enabled) 1f else TREE_FAINT }
            .nockerlPlace(place)
            .feelsFinger(touches, beside = { 0f }, active = node.enabled)
            .drawBehind {
                rails(depth, colors.divider)
                if (isSelected) chosenEdge(colors.accentPrimary)
            }.focusRequester(keys.requester(node.id))
            .onFocusChanged { if (it.isFocused) keys.focused(node.id) }
            .focusProperties { canFocus = keys.isStop(node.id) }
            .onKeyEvent { event ->
                if (event.isAltPressed || event.isCtrlPressed || event.isMetaPressed) return@onKeyEvent false
                // The keys of a tree stay in it, also when nothing moves. Tab goes on to whatever stands around it.
                if (event.key !in TREE_KEYS) return@onKeyEvent false
                val move = moveOf(event.key, node.id, keys.rows, keys.expandedIds, isMirrored)
                if (event.type == KeyEventType.KeyDown && move != null) {
                    when (move) {
                        is TreeMove.Goes -> keys.goTo(move.id)
                        is TreeMove.Toggles -> onToggle()
                        TreeMove.Presses -> onTap(place)
                    }
                }
                true
            }.semantics {
                // Its name is the words that stand in it. The arrow and the sign say nothing, so nobody hears them twice.
                if (node.isFolder) stateDescription = if (isOpen) SAID_OPEN else SAID_CLOSED
                if (isSelected) selected = true
                if (!node.enabled) disabled()
                // The keys come to this row, so it is a button of its own and no actionless thing.
                if (node.isFolder && node.enabled) {
                    customActions =
                        listOf(
                            CustomAccessibilityAction(if (isOpen) ACTION_COLLAPSE else ACTION_EXPAND) {
                                onToggle()
                                true
                            },
                        )
                }
            }.clickable(
                interactionSource = touches,
                indication = null,
                role = Role.Button,
                onClick = { onTap(place) },
            )
    Layout(
        contents =
            listOf(
                {
                    Box(Modifier.size(box), contentAlignment = Alignment.Center) {
                        if (node.isFolder) {
                            Icon(
                                imageVector = ChevronSign,
                                contentDescription = null,
                                modifier = Modifier.size(glyph).rotate(turn),
                                tint = colors.onCardMuted,
                            )
                        }
                    }
                },
                {
                    Box(Modifier.size(box), contentAlignment = Alignment.Center) {
                        val sign =
                            when {
                                node.isFolder -> if (isOpen) OpenFolderSign else FolderSign
                                else -> fileSign(node.name)
                            }
                        Icon(
                            imageVector = sign,
                            contentDescription = null,
                            modifier = Modifier.size(glyph),
                            tint = colors.onCardMuted,
                        )
                    }
                },
                {
                    Text(
                        text = node.name,
                        style = letters(size = 14, line = 20),
                        color = colors.onCardMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        softWrap = false,
                    )
                },
            ),
        modifier = rowModifier,
        measurePolicy = remember(depth, box) { TreeRowLayout(depth, box) },
    )
}

/**
 * How far the arrow of a folder is turned, in degrees. With less motion in the system it is where it belongs from the
 * first picture on.
 *
 * @param side how far it stands turned while the folder is closed.
 */
@Composable
private fun arrowTurn(
    isOpen: Boolean,
    side: Float,
    isStill: Boolean,
): Float {
    val to = if (isOpen) 0f else side
    if (isStill) return to
    val turn by animateFloatAsState(targetValue = to, animationSpec = OPENING, label = "nockerlTreeArrow")
    return turn
}

/** A row that only says something: what an open folder loads, or that it has nothing in it. */
@Composable
internal fun TreeNoteView(
    note: TreeNote,
    depth: Int,
) {
    val colors = LocalNockerlColors.current
    val box = TREE_BOX.grownWith(TREE_LETTERS)
    val glyph = TREE_GLYPH.grownWith(TREE_LETTERS)
    Layout(
        contents =
            listOf(
                { Box(Modifier.size(box)) },
                {
                    // The ring stands where the sign of a file of that folder would stand.
                    Box(Modifier.size(box), contentAlignment = Alignment.Center) {
                        if (note == TreeNote.LOADING) {
                            TurningRing(colors.onCardMuted, TREE_RING, NockerlSpinnerSize.XS.line)
                        }
                    }
                },
                {
                    Text(
                        text = if (note == TreeNote.LOADING) WORD_LOADING else WORD_EMPTY,
                        style =
                            letters(size = 14, line = 20).copy(
                                fontStyle = if (note == TreeNote.EMPTY) FontStyle.Italic else FontStyle.Normal,
                            ),
                        color = colors.onCardMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        softWrap = false,
                    )
                },
            ),
        modifier = Modifier.fillMaxWidth().drawBehind { rails(depth, colors.divider) },
        measurePolicy = remember(depth, box) { TreeRowLayout(depth, box) },
    )
}

/**
 * The lines that say how deep a row is: one in the middle of each 20 that a folder takes, as high as the row itself, so
 * that the lines of the rows below each other are one.
 */
private fun DrawScope.rails(
    depth: Int,
    color: Color,
) {
    if (depth <= 0) return
    val each = TREE_RAIL.toPx()
    val line = Space.spacePx.toPx()
    for (i in 0 until depth) {
        val middle = i * each + each / 2f
        val from = if (layoutDirection == LayoutDirection.Rtl) size.width - middle - line else middle
        drawRect(color, topLeft = Offset(from, 0f), size = Size(line, size.height))
    }
}

/** The thin cyan line around the row that somebody has chosen. It takes no room, so the row never moves. */
private fun DrawScope.chosenEdge(color: Color) {
    val line = NockerlBorder.widthSelection.toPx()
    val corner = Radius.control.toPx()
    drawRoundRect(
        color = color.copy(alpha = NockerlBorderOpacity.selection),
        topLeft = Offset(line / 2, line / 2),
        size = Size(size.width - line, size.height - line),
        cornerRadius = CornerRadius(maxOf(0f, corner - line / 2)),
        style = Stroke(line),
    )
}

/**
 * Arranges a row of the tree: the arrow, the sign and the name, so far in as the folders around it say. Between them
 * there are 8, and 6 stay free at the end.
 *
 * @param depth the number of folders that the row is in.
 * @param box how wide the arrow and the sign stand.
 */
internal class TreeRowLayout(
    private val depth: Int,
    private val box: Dp,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (arrows, signs, names) = parts
        val rail = TREE_RAIL.roundToPx()
        val gap = TREE_GAP.roundToPx()
        val end = TREE_END.roundToPx()
        val each = box.roundToPx()
        val arrow = arrows.single().fit(Constraints.Infinity)
        val sign = signs.single().fit(Constraints.Infinity)
        val name = names.single()
        val arrowAt = depth * rail
        val signAt = arrowAt + each + gap
        val nameAt = signAt + each + gap
        name.fit(width.without(nameAt + end))
        val high = maxOf(TREE_ROW_HEIGHT.roundToPx(), arrow.height, sign.height, name.height)
        arrow.at(arrowAt, (high - arrow.height) / 2)
        sign.at(signAt, (high - sign.height) / 2)
        name.at(nameAt, (high - name.height) / 2)
        return IntSize(if (width == Constraints.Infinity) nameAt + name.width + end else width, high)
    }
}

/** How far a row goes in for each folder that it is in. */
private val TREE_RAIL = Space.space5

/** How wide the arrow and the sign stand, and how large each of them is. */
private val TREE_BOX = 18.dp
private val TREE_GLYPH = 16.dp

/** Between the arrow, the sign and the name. */
private val TREE_GAP = Space.space2

/** What a row keeps free at its end. */
private val TREE_END = Space.space1 + Space.space05

/** How high a row is. */
private val TREE_ROW_HEIGHT = Space.space12

/** The ring that stands in an open folder while it loads. */
private val TREE_RING = 13.dp

/** The letters of a name. The arrow and the sign grow with them. */
private val TREE_LETTERS = 14.sp

/** A row that nobody can use is half as strong. */
private const val TREE_FAINT = 0.5f

/** The arrow turns down by so much when the folder opens. */
private const val TREE_TURN = 90f

/** What a screen reader says about the state of a folder. */
private const val SAID_OPEN = "Expanded"
private const val SAID_CLOSED = "Collapsed"

/** What a screen reader can do with a folder. */
private const val ACTION_EXPAND = "expand"
private const val ACTION_COLLAPSE = "collapse"

/** The words of the two rows that only say something. */
private const val WORD_LOADING = "Loading…"
private const val WORD_EMPTY = "empty"
