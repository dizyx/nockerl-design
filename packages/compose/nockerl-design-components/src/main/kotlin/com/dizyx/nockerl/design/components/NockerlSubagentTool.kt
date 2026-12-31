package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.components.NockerlToolStatus.RUNNING
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono

/**
 * **A tool in the opened steps of a subagent,** with everything that it was given and that came back. For a tool of the
 * agent itself there is [NockerlToolCard].
 *
 * Long lines break, so that nobody has to scroll sideways. A long input or result shows its first lines, and a button
 * below them shows the others.
 *
 * @param name the name of the tool: "grep".
 * @param icon its sign.
 * @param modifier outer modifier.
 * @param input what it was given. It stands in a box of its own.
 * @param result what came back.
 * @param status how the call is doing. One that failed has a thin red edge.
 * @param note stands there instead of a status, when there is none: "no result recorded".
 * @param inputContent what it was given, as you show it: a slim [NockerlDiff] for a change with its colors, or a slim
 *   [NockerlCodeBlock] with a language. It stands there instead of [input].
 * @param resultContent the same for the [result].
 */
@Composable
fun NockerlSubagentTool(
    name: String,
    icon: ImageVector,
    modifier: Modifier = Modifier,
    input: String? = null,
    result: String? = null,
    status: NockerlToolStatus = NockerlToolStatus.UNKNOWN,
    note: String? = null,
    inputContent: (@Composable () -> Unit)? = null,
    resultContent: (@Composable () -> Unit)? = null,
) {
    val colors = LocalNockerlColors.current
    val hasFailed = status == NockerlToolStatus.FAILED
    val red = colors.statusError.copy(alpha = 0.3f).compositeOver(colors.cardHairline)
    CardGround(CardLook(colors.cardSurface1, if (hasFailed) red else colors.cardHairline), modifier.fillMaxWidth()) {
        Column(
            modifier =
                Modifier
                    .padding(horizontal = Space.space2)
                    .padding(top = 6.dp, bottom = Space.space2),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            ToolRow(name, icon, status, note)
            inputContent?.invoke() ?: input?.let { StepCode(it, "Input") }
            resultContent?.invoke() ?: result?.let { StepCode(it, "Result") }
        }
    }
}

@Composable
private fun ToolRow(
    name: String,
    icon: ImageVector,
    status: NockerlToolStatus,
    note: String?,
) {
    val colors = LocalNockerlColors.current
    val mono = MaterialTheme.typography.bodySmall.nockerlMono()
    val text = remember(name) { AnnotatedString(name).asShown() }
    val said = listOf(text.said(), note ?: status.label).joinToString()
    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                .clearAndSetSemantics { contentDescription = said }
                .padding(horizontal = Space.space1),
        horizontalArrangement = Arrangement.spacedBy(Space.space2),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, contentDescription = null, Modifier.size(14.dp.grownWith(12.sp)), tint = colors.onCardMuted)
        Text(
            text = text,
            modifier = Modifier.weight(1f),
            style = mono,
            color = colors.onCard,
            inlineContent = labelsIn(text),
        )
        if (note != null) {
            Text(text = note, style = mono, color = colors.onCardMuted)
        } else if (status != NockerlToolStatus.UNKNOWN) {
            // In a row of its own, so that it only takes the room that it needs.
            Row { SignChip(status.tone(colors), status.sign, status == RUNNING, status.word, time = null) }
        }
    }
}

/** The slim [NockerlCodeBlock], with a little more room, because several of them stand below each other here. */
@Composable
private fun StepCode(
    code: String,
    name: String,
) = CodeBox(
    head = remember(name) { CodeHead(name, language = null, NockerlCodeBlockSize.SLIM, isAiry = true) },
    code = remember(code) { codeLines(code) },
    firstNumber = null,
    marked = emptySet(),
    wrap = true,
    maxLines = LINES,
    expanded = null,
    onExpandedChange = null,
    copyText = { code },
    modifier = Modifier,
)

/** So many lines of an input or a result are shown at first. */
private const val LINES = 12
