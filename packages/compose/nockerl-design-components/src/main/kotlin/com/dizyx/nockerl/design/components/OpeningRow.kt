package com.dizyx.nockerl.design.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space

/**
 * A row in the card of a subagent that opens something below itself: all of its steps, or its model calls. What is
 * inside only exists while the row is open.
 *
 * @param fact stands beside the word, in gray.
 * @param hasLine whether a thin line separates the row from what is above it.
 * @param actions what can be done about what stands inside. They stand below it, at the right.
 */
@Composable
internal fun OpeningRow(
    sign: ImageVector,
    word: String,
    fact: CharSequence?,
    hasLine: Boolean,
    actions: List<NockerlMessageAction>,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = LocalNockerlColors.current
    val small = MaterialTheme.typography.bodySmall.withFullLines()
    var isOpen by rememberSaveable { mutableStateOf(false) }
    val place = rememberKeepsItsPlace()
    val turn by arrowTurn(isOpen)
    val line = if (hasLine) Modifier.line(colors.cardHairline, atTop = true) else Modifier
    Column(modifier = place.modifier.then(line)) {
        Row(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .semantics { stateDescription = if (isOpen) "Expanded" else "Collapsed" }
                    .clickable(role = Role.Button) {
                        place.willChange()
                        isOpen = !isOpen
                    }.heightIn(min = 48.dp)
                    .padding(vertical = Space.space1),
            horizontalArrangement = Arrangement.spacedBy(Space.space2),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                imageVector = sign,
                contentDescription = null,
                modifier = Modifier.size(14.dp.grownWith(LETTERS)),
                tint = signInk(colors.family.agent, part = 0.65f, colors),
            )
            Text(text = word, style = small, fontWeight = FontWeight.Normal, color = colors.onCard)
            if (fact == null) {
                Spacer(modifier = Modifier.weight(1f))
            } else {
                Text(
                    text = fact.annotated(),
                    modifier = Modifier.weight(1f),
                    style = small,
                    color = colors.onCardMuted,
                )
            }
            Icon(
                imageVector = ChevronSign,
                contentDescription = null,
                modifier = Modifier.size(16.dp.grownWith(LETTERS)).rotate(turn),
                tint = colors.onCardMuted,
            )
        }
        OpensBelow(isOpen, place) {
            Opened {
                content()
                if (actions.isNotEmpty()) InRows(ActionRows) { for (action in actions) ActionButton(action) }
            }
        }
    }
}

private val ActionRows = RowsLayout(gap = Space.space2, betweenRows = Space.space2, side = Alignment.End)

@Composable
private fun ActionButton(action: NockerlMessageAction) =
    SmallButton(action.label, sign = action.icon, isEnabled = action.enabled, onClick = action.onClick)

/** What belongs to the row is set in, with a thin line beside it. */
@Composable
private fun Opened(content: @Composable ColumnScope.() -> Unit) {
    val colors = LocalNockerlColors.current
    CompositionLocalProvider(
        LocalContentColor provides colors.onCard,
        LocalTextStyle provides InCardStyle,
        LocalInCard provides true,
        LocalInOpened provides true,
    ) {
        Column(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .padding(bottom = Space.space2)
                    .lineAtStart(colors.divider)
                    .padding(start = EDGE + 14.dp, top = Space.space05, bottom = Space.space05),
            verticalArrangement = Arrangement.spacedBy(6.dp),
            content = content,
        )
    }
}

private fun Modifier.lineAtStart(color: Color): Modifier =
    drawBehind {
        val wide = EDGE.roundToPx().toFloat()
        val left = if (layoutDirection == LayoutDirection.Rtl) size.width - wide else 0f
        drawRect(color, topLeft = Offset(left, 0f), size = Size(wide, size.height))
    }

/** Whether this is inside of a row that somebody has opened. There is room for all of it then. */
internal val LocalInOpened = staticCompositionLocalOf { false }

private val LETTERS = 12.sp
