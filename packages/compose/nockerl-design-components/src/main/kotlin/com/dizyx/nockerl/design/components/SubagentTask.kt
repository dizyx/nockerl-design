package com.dizyx.nockerl.design.components

import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlPanelShape
import com.dizyx.nockerl.design.tokens.Space

/**
 * What a subagent was asked to do: one line in a frame. A tap shows all of it, and the first line stays where it is.
 *
 * It is closed at first, also where every step stands in full, because it is often long. It has an arrow only when
 * there is something to see.
 *
 * @param word in front of the text: "Task".
 * @param onCopy copies it. The button for that comes with the rest of the text, and goes with it.
 */
@Composable
internal fun SubagentTask(
    word: String,
    text: CharSequence,
    modifier: Modifier,
    onCopy: (() -> Unit)? = null,
) {
    val colors = LocalNockerlColors.current
    var isOpen by rememberSaveable { mutableStateOf(false) }
    var isCutOff by rememberSaveable { mutableStateOf(false) }
    val (first, whole) = remember(text) { firstLineOf(text, dots = "") to text.annotated().trimmed().asShown() }
    val place = rememberKeepsItsPlace()
    val opening = rememberOpening(isOpen)
    val canOpen = isOpen || isCutOff || first.goesOn
    val line = InCardStyle.lineInDp()
    Box(
        modifier =
            modifier
                .fillMaxWidth()
                .then(place.modifier)
                .clip(NockerlPanelShape)
                .border(EDGE, colors.cardHairline, NockerlPanelShape),
    ) {
        if (canOpen) {
            TaskButton(word, isOpen, Modifier.matchParentSize()) {
                place.willChange()
                isOpen = !isOpen
            }
        }
        Row(
            // A finger needs 48, and the first line stands in the middle of that.
            modifier = Modifier.padding(horizontal = EDGE + 10.dp, vertical = maxOf((48.dp - line) / 2, EDGE + 6.dp)),
            horizontalArrangement = Arrangement.spacedBy(Space.space2),
        ) {
            Text(
                text = word,
                modifier = if (canOpen) Modifier.clearAndSetSemantics {} else Modifier,
                style = InCardStyle,
                fontWeight = NockerlLabelWeight,
                color = colors.onCard,
            )
            Box(modifier = Modifier.weight(1f)) {
                OpensBelow(
                    isOpen = isOpen,
                    place = place,
                    closed = { TaskText(first.shown, maxLines = 1) { isCutOff = it } },
                    opening = opening,
                ) { TaskText(whole) }
            }
            if (onCopy != null && (isOpen || opening.isSeen)) {
                CopyInRow(word, line, Modifier.graphicsLayer { alpha = opening.part }, onCopy)
            }
            if (canOpen) TaskArrow(isOpen, line)
        }
    }
}

@Composable
private fun TaskText(
    text: AnnotatedString,
    maxLines: Int = Int.MAX_VALUE,
    onCutOff: (Boolean) -> Unit = {},
) = TextWithCode(
    text = text,
    modifier = Modifier.sayingLabels(text),
    style = InCardStyle,
    color = LocalNockerlColors.current.onCardMuted,
    inlineContent = labelsIn(text),
    maxLines = maxLines,
    isOneRow = maxLines == 1,
    onTextLayout = { onCutOff(it.isCutOff()) },
)

/** It lies behind the words. So somebody can select them when they are open, and use a link in them. */
@Composable
private fun TaskButton(
    word: String,
    isOpen: Boolean,
    modifier: Modifier,
    onToggle: () -> Unit,
) {
    Box(
        modifier =
            modifier
                .semantics {
                    contentDescription = word
                    stateDescription = if (isOpen) "Expanded" else "Collapsed"
                }.clickable(role = Role.Button, onClick = onToggle),
    )
}

/** @param line as high as the first line, so that it stands beside that one. */
@Composable
private fun TaskArrow(
    isOpen: Boolean,
    line: Dp,
) {
    val turn by arrowTurn(isOpen)
    Box(modifier = Modifier.height(line), contentAlignment = Alignment.Center) {
        Icon(
            imageVector = ChevronSign,
            contentDescription = null,
            modifier = Modifier.size(16.dp.grownWith(12.sp)).rotate(turn),
            tint = LocalNockerlColors.current.onCardMuted,
        )
    }
}
