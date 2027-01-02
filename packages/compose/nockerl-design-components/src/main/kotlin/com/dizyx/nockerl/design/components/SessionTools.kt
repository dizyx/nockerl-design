package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.selectable
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorder
import com.dizyx.nockerl.design.tokens.NockerlBorderOpacity
import com.dizyx.nockerl.design.tokens.NockerlPillShape
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.roundToInt

/** Something behind the sessions in their pill: a thin line, then the tools, and the rest of the room at its round end. */
@Immutable
private data class BehindSessions(
    val id: String,
    val tool: NockerlTool? = null,
)

private val Rule = BehindSessions("rule")
private val RoomAtEnd = BehindSessions("room")

/**
 * What belongs to the whole project, at the end of the pill with its sessions. When all of that goes, because it stands
 * somewhere else now, the pill gets narrower and does not jump.
 *
 * @param isNarrow then they are only signs.
 */
@Composable
internal fun SessionTools(
    tools: List<NockerlTool>,
    open: String?,
    onTool: (String) -> Unit,
    isNarrow: Boolean,
) {
    val wanted =
        remember(tools) {
            if (tools.isEmpty()) {
                emptyList()
            } else {
                listOf(Rule) + tools.map { BehindSessions("tool ${it.id}", it) } + RoomAtEnd
            }
        }
    val row = rememberComesAndGoes(wanted) { it.id }
    for (entry in row.seen) {
        key(entry.id) {
            row.Moves(entry)
            Box(Modifier.takesItsPart(entry).comesAndGoes(entry, gap = 0.dp, around = 0.dp)) {
                val tool = entry.item.tool
                when {
                    tool != null -> Tool(tool, tool.id == open, isNarrow) { if (entry.isWanted) onTool(tool.id) }
                    entry.item == Rule -> ThinRule(isNarrow)
                    else -> Spacer(Modifier.width(AROUND_CHIPS))
                }
            }
        }
    }
}

/** While it comes or goes, it only has a part of its room in the row. */
private fun Modifier.takesItsPart(entry: RowEntry<*>): Modifier =
    if (entry.isWhole) {
        this
    } else {
        layout { measurable, space ->
            val one = measurable.measure(space)
            layout((one.width * entry.part).roundToInt(), one.height) { one.placeRelative(0, 0) }
        }
    }

@Composable
private fun ThinRule(isNarrow: Boolean) {
    val beside = if (isNarrow) 3.dp else Space.space2
    Spacer(
        Modifier
            .padding(horizontal = beside)
            .size(1.dp, Space.space6)
            .background(LocalNockerlColors.current.divider),
    )
}

@Composable
private fun Tool(
    tool: NockerlTool,
    isOpen: Boolean,
    isNarrow: Boolean,
    onClick: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val focus = LocalToolKeys.current?.let { Modifier.focusRequester(it.of(tool.id)) } ?: Modifier
    if (isNarrow) {
        val ink = if (isOpen) colors.accentPrimary else colors.onChrome
        NockerlIconButton(tool.icon, tool.said, onClick, focus.size(38.dp, Space.space10), tint = ink)
    } else {
        WideTool(tool, isOpen, onClick, focus)
    }
}

/** Its sign, its name and its number. The open one has an outline, as whatever is chosen. */
@Composable
private fun WideTool(
    tool: NockerlTool,
    isOpen: Boolean,
    onClick: () -> Unit,
    modifier: Modifier,
) {
    val colors = LocalNockerlColors.current
    val ink = if (isOpen) colors.accentPrimary else colors.onChrome
    val edge = if (isOpen) colors.accentPrimary.copy(alpha = NockerlBorderOpacity.selection) else colors.chromeSurface
    val words = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Light)
    Row(
        modifier =
            modifier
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

/** For a page around the pill: its keyboard can go to a tool that has come back into it. */
internal class ToolKeys {
    private val all = mutableMapOf<String, FocusRequester>()

    /** The name of the project in the pill, where the keyboard goes when the tool that says what it is closes. */
    val title = FocusRequester()

    fun of(id: String): FocusRequester = all.getOrPut(id) { FocusRequester() }
}

internal val LocalToolKeys = staticCompositionLocalOf<ToolKeys?> { null }
