package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import com.dizyx.nockerl.design.tokens.LocalNockerlColors

/**
 * **What an agent thinks before it answers:** a quiet card in a reply. The answer comes first, so the card is closed, and
 * whoever wants to know why can open it.
 *
 * The [text] may still be growing. An open card grows with it, and a closed one stays closed. Without a text there is
 * nothing to open, and no arrow.
 *
 * It is as gray as the card of a tool. A brain and the title say what it is, so nobody takes it for the answer.
 *
 * In a [NockerlMessage] it is as wide as the message, and alone `NockerlSize.chatToolCardMax` at most.
 *
 * @param label the title. Your model may call it "Reasoning".
 * @param modifier outer modifier.
 * @param detail stands behind the title, in gray and ready to read: "42 words".
 * @param text what it thinks, as plain text.
 * @param expanded whether the card is open, when the app keeps track of it.
 * @param defaultExpanded whether the card is open in the beginning.
 * @param onExpandedChange called when somebody opens or closes the card.
 * @param onCopy shows a button at the top end in the open card, and is called after a tap on it. Write to the clipboard
 *   there.
 */
@Composable
fun NockerlThinking(
    label: String = "Thinking",
    modifier: Modifier = Modifier,
    detail: String? = null,
    text: String? = null,
    expanded: Boolean? = null,
    defaultExpanded: Boolean = false,
    onExpandedChange: ((Boolean) -> Unit)? = null,
    onCopy: (() -> Unit)? = null,
) = ThinkingCard(
    label = label,
    modifier = modifier,
    detail = detail,
    text = text,
    hasArrow = !text.isNullOrBlank(),
    expanded = expanded,
    defaultExpanded = defaultExpanded,
    onExpandedChange = onExpandedChange,
    onCopy = onCopy,
)

/** The call until 2.5.0. It works until 3.0. A screen reader says "Expanded" or "Collapsed" now. */
@Deprecated("The text is called text now. Whoever keeps track of the card uses onExpandedChange.")
@Composable
fun NockerlThinking(
    label: String = "Thinking",
    modifier: Modifier = Modifier,
    reasoning: String?,
    expanded: Boolean = false,
    onToggle: (() -> Unit)? = null,
    toggleDescription: (expanded: Boolean) -> String = { if (it) "Collapse" else "Expand" },
) = ThinkingCard(
    label = label,
    modifier = modifier,
    text = reasoning,
    hasArrow = onToggle != null,
    expanded = expanded,
    onExpandedChange = { onToggle?.invoke() },
)

/** The call until 2.5.0, for an app that shows the text by itself. It works until 3.0. */
@Deprecated("Give the card its text. Whoever keeps track of the card uses onExpandedChange.")
@Composable
fun NockerlThinking(
    label: String = "Thinking",
    modifier: Modifier = Modifier,
    expanded: Boolean = false,
    onToggle: (() -> Unit)?,
    toggleDescription: (expanded: Boolean) -> String = { if (it) "Collapse" else "Expand" },
) = ThinkingCard(
    label = label,
    modifier = modifier,
    hasArrow = onToggle != null,
    expanded = expanded,
    onExpandedChange = { onToggle?.invoke() },
)

@Composable
private fun ThinkingCard(
    label: String,
    modifier: Modifier,
    detail: String? = null,
    text: String? = null,
    hasArrow: Boolean,
    expanded: Boolean?,
    defaultExpanded: Boolean = false,
    onExpandedChange: ((Boolean) -> Unit)?,
    onCopy: (() -> Unit)? = null,
) {
    val colors = LocalNockerlColors.current
    CardFrame(
        look = CardLook(ground = colors.cardAlt, edge = colors.cardHairline),
        canOpen = { !text.isNullOrBlank() },
        expanded = expanded,
        defaultExpanded = defaultExpanded,
        onExpandedChange = onExpandedChange,
        modifier = modifier,
        head = { isOpen, onToggle ->
            val said = listOfNotNull(label, detail).joinToString()
            CardHead(
                behind = { CardButton(said, isNews = false, isOpen, canOpen = hasArrow, onToggle) },
                tile = { CardTile(BrainSign) },
                title = { Title(label, detail) },
                second = {},
                end = { CardEnd(isOpen, canOpen = { hasArrow }) {} },
            )
        },
    ) {
        WordsToMark {
            // Most of it stays as it is while the text is growing, and only the last part has to be laid out again.
            Column {
                partsOf(text.orEmpty().trim()).forEachIndexed { index, part ->
                    if (index == 0 && onCopy != null) {
                        val (style, ink) = LocalTextStyle.current to LocalContentColor.current
                        WordsAround(remember(part) { AnnotatedString(part) }, style, ink) { CopyCorner(label, onCopy) }
                    } else {
                        Text(part)
                    }
                }
            }
        }
    }
}

/** The text in parts of whole lines. Below each other they look like one text. */
internal fun partsOf(text: String): List<String> {
    val parts = mutableListOf<String>()
    var from = 0
    while (true) {
        val end = text.indexOf('\n', from + PART)
        if (end == -1) return parts + text.substring(from)
        parts += text.substring(from, end)
        from = end + 1
    }
}

/** So many letters are laid out in much less than a frame. */
private const val PART = 1_500

/** It is a sentence, so it breaks when it has no room. */
@Composable
private fun Title(
    label: String,
    detail: String?,
) {
    val type = MaterialTheme.typography
    val small = SpanStyle(color = LocalNockerlColors.current.onCardMuted, fontSize = type.bodySmall.fontSize)
    Text(
        text =
            buildAnnotatedString {
                append(label)
                if (detail != null) withStyle(small) { append(" · $detail") }
            },
        modifier = Modifier.clearAndSetSemantics {},
        style = type.bodyMedium.withFullLines(),
    )
}
