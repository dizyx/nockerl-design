package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.Space

/**
 * What has happened, one below the other. The first one stands at the top of the card and the last one at its lower edge.
 *
 * @param canOpen whether one leads somewhere, by its id.
 */
@Composable
internal fun WidgetLog(
    log: NockerlWidgetBody.Log,
    onOpen: ((id: String) -> Unit)?,
    canOpen: (id: String) -> Boolean,
) = CardRows(
    ids = log.lines.map { it.id },
    more = log.more,
    above = Space.space2,
    look = RowsLook.Apart,
) { i, place ->
    val line = log.lines[i]
    LogLine(line, place.opensWhole(line.id, onOpen?.takeIf { canOpen(line.id) }, line.said()))
}

@Composable
private fun LogLine(
    line: NockerlWidgetBody.Log.Line,
    modifier: Modifier,
) = Column(
    modifier = modifier.padding(vertical = ROW_AROUND),
    verticalArrangement = Arrangement.spacedBy(1.dp),
) {
    WhoAndWhen(line.state, line.of, line.at, glideRow = line.text, glideSlot = line.id)
    val style = cardWords().copy(lineHeight = 18.sp)
    Text(
        text = line.text,
        modifier =
            Modifier.glideWord(
                "word ${line.text}",
                row = line.text,
                slot = "${line.id}:text",
                fontSize = style.fontSize,
                cut = true,
            ),
        color = LocalNockerlColors.current.onCard,
        overflow = TextOverflow.Ellipsis,
        maxLines = 2,
        style = style,
    )
}

/** One quiet line: how it is doing, who has said it, and at its end when. */
@Composable
internal fun WhoAndWhen(
    state: NockerlWidgetState?,
    who: String,
    at: String? = null,
    modifier: Modifier = Modifier,
    glideRow: String = "",
    glideSlot: String = "",
) = Row(modifier, Arrangement.spacedBy(Space.space1), Alignment.CenterVertically) {
    val ink = LocalNockerlColors.current.onCardMuted
    val style = cardSmall().copy(fontWeight = NockerlLabelWeight)
    state?.let {
        Row(Modifier.glideSign("state ${it.said}", row = glideRow, slot = "$glideSlot:state")) {
            StateSign(it, SIGN.grownWith(style.fontSize), SignLine.PLAIN)
        }
    }
    Text(
        text = who,
        modifier =
            Modifier
                .weight(1f)
                .glideWord("word $who", row = glideRow, slot = "$glideSlot:who", fontSize = style.fontSize, cut = true),
        color = ink,
        overflow = TextOverflow.Ellipsis,
        maxLines = 1,
        style = style,
    )
    at?.let {
        Text(
            text = it,
            modifier =
                Modifier.glideWord(
                    "word $it",
                    row = glideRow,
                    slot = "$glideSlot:at",
                    fontSize = style.fontSize,
                ),
            color = ink,
            softWrap = false,
            maxLines = 1,
            style = style,
        )
    }
}

/** "mail, failed, 9:38 PM, Could not reach the server." */
private fun NockerlWidgetBody.Log.Line.said(): String =
    listOfNotNull(of, state?.said, at, text).filter { it.isNotEmpty() }.joinToString()

private val SIGN = 13.dp
