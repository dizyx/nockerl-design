package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.lerp
import androidx.compose.ui.unit.offset
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorder
import com.dizyx.nockerl.design.tokens.NockerlBorderOpacity
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.NockerlPillShape
import com.dizyx.nockerl.design.tokens.NockerlSurface
import com.dizyx.nockerl.design.tokens.Space

/**
 * All **sessions of a project in one floating pill**, for the upper end of a chat. The chat goes by below it.
 *
 * Behind the last session stands a plus for a new one, and at the end of the pill what belongs to the whole project, like
 * its tasks and its files. On a narrow screen those are only signs, and the pill is as wide as it can be.
 *
 * One that comes grows into the row, and one that goes makes room for the others. With another [title] it is another project,
 * and all of its sessions are simply there.
 *
 * With more sessions than have room, they scroll. The open one never leaves: it stays at the edge, and the others go by
 * behind it. When somebody waits for an answer who is out of view, a yellow hand stands at that edge, and a tap on it
 * brings him to the middle.
 *
 * In the lower edge stands what the open session runs on, see [NockerlSession.runsOn]. It is gray, yellow when 15 percent
 * of the budget are left, and red when that is empty. On a narrow screen it is only there when it is yellow or red.
 *
 * @param sessions all of them, in the order in which they stand there. Each `id` only once.
 * @param open the `id` of the open one.
 * @param onOpen somebody wants to go to another one.
 * @param modifier outer modifier.
 * @param title the name of the project. It stands in the upper edge of the pill.
 * @param onTitle a tap on that name, for a list with all projects. In a [NockerlNavLine], a tap brings the names of the line
 *   by itself, and nothing has to be said here. The name is gone while all of them stand beside the page.
 * @param onAdd the plus, for a new session. Without it, there is none.
 * @param onHold a long press on a session, for what one can do with it, or a tap on what the open one runs on.
 * @param tools what stands at the end of the pill, two or three at most. They stay where they are when the sessions scroll.
 * @param tool the `id` of the one of them that is open.
 * @param onTool a tap on one of them, also on the open one.
 */
@Composable
fun NockerlSessionChipsBar(
    sessions: List<NockerlSession>,
    open: String,
    onOpen: (String) -> Unit,
    modifier: Modifier = Modifier,
    title: String? = null,
    onTitle: (() -> Unit)? = null,
    onAdd: (() -> Unit)? = null,
    onHold: ((String) -> Unit)? = null,
    tools: List<NockerlTool> = emptyList(),
    tool: String? = null,
    onTool: (String) -> Unit = {},
) {
    val colors = LocalNockerlColors.current
    // The window decides, and not the room that is left. So nothing changes when something opens beside the chat.
    val isNarrow = isWindowNarrow()
    val runsOn = sessions.firstOrNull { it.id == open }?.runsOn?.takeIf { !isNarrow || it.isLow }
    val frame = LocalNavFrame.current
    val hasNames = frame?.hasNames == true
    val name = rememberNameInEdge(title, isAway = hasNames)
    Layout(
        content = {
            NockerlSurface(
                shape = NockerlPillShape,
                color = colors.chromeSurface,
                elevation = NockerlElevation.Level3,
                border = colors.accentPrimary,
                borderWidth = NockerlFloatingBorderWidth,
            ) {
                Row(
                    modifier =
                        Modifier.below(name.above).padding(
                            start = INSIDE - AROUND_CHIPS,
                            end = if (tools.isEmpty()) INSIDE - AROUND_CHIPS else INSIDE,
                            bottom = (if (runsOn == null) INSIDE else AT_LABEL) - AROUND_CHIPS,
                        ),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    // In another project all of them are other ones, and those are simply there.
                    key(title) {
                        SessionChips(
                            sessions = sessions,
                            open = open,
                            onOpen = onOpen,
                            onHold = onHold,
                            onAdd = onAdd,
                            isTight = isNarrow,
                            modifier = Modifier.weight(1f, fill = isNarrow),
                        )
                    }
                    if (tools.isNotEmpty()) Tools(tools, tool, onTool, isNarrow)
                }
            }
            if (title != null) {
                val opens = onTitle ?: frame?.let { { it.toggleNames() } }
                TagInEdge(
                    colors.accentPrimary,
                    opens.takeUnless { hasNames },
                    Modifier.layoutId(BarEdge.UPPER).then(name.seen),
                ) {
                    WordsInTag(AnnotatedString(title), colors.onChrome)
                }
            }
            if (runsOn != null) RunsOnInEdge(runsOn, onHold?.let { { it(open) } }, Modifier.layoutId(BarEdge.LOWER))
        },
        modifier = modifier,
        measurePolicy = if (isNarrow) NARROW_BAR else WIDE_BAR,
    )
}

/** How much room the name of the project takes in the pill, and how much one sees of it. */
private class NameInEdge(
    val above: () -> Dp,
    val seen: Modifier,
)

/** The name fades while it stands somewhere else, and the pill gets a little lower. Its edge stays where it is. */
@Composable
private fun rememberNameInEdge(
    title: String?,
    isAway: Boolean,
): NameInEdge {
    val isThere = title != null && !isAway
    val takes = tween<Float>(NockerlMotionDuration.baseMs, easing = NockerlMotionEasing.standard)
    val part = animateFloatAsState(if (isThere) 1f else 0f, takes, label = "name")
    return remember(part, isThere) {
        val said = if (isThere) Modifier else Modifier.clearAndSetSemantics {}
        NameInEdge(
            above = { lerp(INSIDE, AT_LABEL, part.value) - AROUND_CHIPS },
            seen = said.graphicsLayer { alpha = part.value },
        )
    }
}

/** A padding at the top that moves without anybody composing again. */
private fun Modifier.below(room: () -> Dp): Modifier =
    layout { measurable, constraints ->
        val above = room().roundToPx()
        val what = measurable.measure(constraints.offset(vertical = -above))
        layout(what.width, above + what.height) { what.placeRelative(0, above) }
    }

private enum class BarEdge { UPPER, LOWER }

/** The pill, and in the middle of its upper and its lower edge a small label. */
private class BarLayout(
    private val isNarrow: Boolean,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val most = if (isNarrow) constraints.maxWidth else minOf(constraints.maxWidth, WIDEST.roundToPx())
        val least = if (isNarrow && constraints.hasBoundedWidth) most else 0
        val pill = measurables.first().measure(Constraints(minWidth = least, maxWidth = most))
        val free = Constraints(maxWidth = (pill.width - 2 * SHOULDER.roundToPx()).coerceAtLeast(0))
        val (upper, lower) =
            BarEdge.entries.map { edge ->
                measurables.firstOrNull { it.layoutId == edge }?.measure(free)
            }
        val above = (upper?.height ?: 0) / 2
        val below = (lower?.height ?: 0) / 2
        return layout(pill.width, above + pill.height + below) {
            pill.placeRelative(0, above)
            upper?.placeRelative((pill.width - upper.width) / 2, 0)
            lower?.placeRelative((pill.width - lower.width) / 2, above + pill.height + below - lower.height)
        }
    }
}

private val NARROW_BAR = BarLayout(isNarrow = true)
private val WIDE_BAR = BarLayout(isNarrow = false)

/** A small label that lies on the edge of the pill, like the ones on the message box. */
@Composable
private fun TagInEdge(
    edge: Color,
    onClick: (() -> Unit)?,
    modifier: Modifier,
    content: @Composable RowScope.() -> Unit,
) = Row(
    modifier =
        modifier
            .heightIn(min = 22.dp)
            .clip(NockerlPillShape)
            .background(LocalNockerlColors.current.chromeSurface)
            .border(NockerlFloatingBorderWidth, edge, NockerlPillShape)
            .then(if (onClick == null) Modifier else Modifier.clickable(role = Role.Button, onClick = onClick))
            .padding(horizontal = FROM_EDGE, vertical = 2.dp),
    horizontalArrangement = Arrangement.spacedBy(6.dp),
    verticalAlignment = Alignment.CenterVertically,
    content = content,
)

@Composable
private fun WordsInTag(
    words: AnnotatedString,
    ink: Color,
) = Text(words, color = ink, style = TagStyle, maxLines = 1, overflow = TextOverflow.Ellipsis)

/** The model and the account of the open session. When the budget runs low, the edge says it, and how much is left. */
@Composable
private fun RunsOnInEdge(
    runsOn: NockerlRunsOn,
    onClick: (() -> Unit)?,
    modifier: Modifier,
) {
    val colors = LocalNockerlColors.current
    val tone =
        when {
            runsOn.isEmpty -> colors.statusError
            runsOn.isLow -> colors.statusWarning
            else -> null
        }
    TagInEdge(tone ?: colors.accentPrimary, onClick, modifier) {
        val size = 14.dp.grownWith(12.sp)
        runsOn.icon?.let { Icon(it, null, Modifier.size(size), tint = tone ?: colors.onChromeMuted) }
        val words =
            buildAnnotatedString {
                append(listOfNotNull(runsOn.model, runsOn.account).joinToString(" · "))
                runsOn.warning?.let {
                    append(" · ")
                    withStyle(SpanStyle(color = colors.onChrome)) { append(it) }
                }
            }
        WordsInTag(words, colors.onChromeMuted)
    }
}

@Composable
private fun RowScope.Tools(
    tools: List<NockerlTool>,
    open: String?,
    onTool: (String) -> Unit,
    isNarrow: Boolean,
) {
    val colors = LocalNockerlColors.current
    Spacer(
        Modifier
            .padding(start = if (isNarrow) 3.dp else Space.space2, end = if (isNarrow) 3.dp else Space.space2)
            .size(1.dp, Space.space6)
            .background(colors.divider),
    )
    for (tool in tools) {
        val isOpen = tool.id == open
        val ink = if (isOpen) colors.accentPrimary else colors.onChrome
        if (isNarrow) {
            NockerlIconButton(
                tool.icon,
                tool.said,
                { onTool(tool.id) },
                Modifier.size(38.dp, Space.space10),
                tint = ink,
            )
        } else {
            WideTool(tool, isOpen) { onTool(tool.id) }
        }
    }
}

/** Its sign, its name and its number. The open one has an outline, as whatever is chosen. */
@Composable
private fun WideTool(
    tool: NockerlTool,
    isOpen: Boolean,
    onClick: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val ink = if (isOpen) colors.accentPrimary else colors.onChrome
    val edge = if (isOpen) colors.accentPrimary.copy(alpha = NockerlBorderOpacity.selection) else colors.chromeSurface
    val words = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Light)
    Row(
        modifier =
            Modifier
                .heightIn(min = Space.space10)
                .clip(NockerlPillShape)
                .border(NockerlBorder.widthSelection, edge, NockerlPillShape)
                .selectable(isOpen, role = Role.Button, onClick = onClick)
                .semantics(mergeDescendants = true) { contentDescription = tool.said }
                .padding(horizontal = Space.space3),
        horizontalArrangement = Arrangement.spacedBy(Space.space2),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(tool.icon, null, Modifier.size(Space.space5.grownWith(14.sp)), tint = ink)
        Text(tool.label, color = ink, style = words, maxLines = 1)
        if (tool.count > 0) {
            Text("${tool.count}", color = if (isOpen) ink else colors.onChromeMuted, style = words, maxLines = 1)
        }
    }
}

/** The pill never gets wider, so that one sees all of it at once. */
private val WIDEST = 680.dp

/** So much is free around the sessions, with the edge that lies in it, and more where a label hangs into the pill. */
private val INSIDE = Space.space2 + NockerlFloatingBorderWidth
private val AT_LABEL = 14.dp + NockerlFloatingBorderWidth

/** A label stays on the straight part of the edge. */
private val SHOULDER = 34.dp
