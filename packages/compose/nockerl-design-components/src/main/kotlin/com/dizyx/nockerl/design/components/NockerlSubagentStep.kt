package com.dizyx.nockerl.design.components

import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono

/** What kind of step a [NockerlSubagentStep] is. It decides the sign. */
enum class NockerlSubagentStepKind {
    /** A tool it used. */
    TOOL,

    /** What it thought. */
    THOUGHT,

    /** What it does right now. */
    STATE,
}

/** How a tool in a [NockerlSubagentStep] is doing. */
enum class NockerlSubagentStepStatus(
    /** What a screen reader says for it. */
    val label: String,
) {
    /** It worked. */
    DONE("Done"),

    /** It did not work. */
    FAILED("Failed"),

    /** It runs right now. */
    RUNNING("Running"),

    /** What it should do is still being written. */
    WRITING("Writing"),
    ;

    /** At the end of the line, while something is going on. */
    internal val word: String? get() = if (this == RUNNING || this == WRITING) label.lowercase() else null
}

/**
 * **One thing that a subagent did, in one line:** a tool it used, what it thought, or what it does right now.
 *
 * What has no room in the line opens in full with a tap. In a row of the card that somebody has opened there is room
 * for all of it, so there every step stands in full from the beginning. While steps move on, put a `key` around each
 * one, so that an open one stays open.
 *
 * @param kind what kind of step it is. It decides the sign.
 * @param modifier outer modifier.
 * @param name in the letters for code: the name of the tool, or "running web_fetch · 4 tools".
 * @param line stands behind the name of a tool: its command, or its file.
 * @param text what it thought, or a sentence beside what it does.
 * @param status how the tool is doing.
 * @param icon another sign, in gray, for a line that only tells something: that the output was cut off, for example.
 */
@Composable
fun NockerlSubagentStep(
    kind: NockerlSubagentStepKind,
    modifier: Modifier = Modifier,
    name: String? = null,
    line: String? = null,
    text: String? = null,
    status: NockerlSubagentStepStatus = NockerlSubagentStepStatus.DONE,
    icon: ImageVector? = null,
) {
    val isInFull = LocalInOpened.current
    var isOpen by rememberSaveable { mutableStateOf(false) }
    var isCutOff by rememberSaveable { mutableStateOf(false) }
    val tool = status.takeIf { kind == NockerlSubagentStepKind.TOOL }
    val step = remember(name, line, text) { StepWords(name, line, text) }
    val said = remember(step, kind, tool) { step.said(isThought = kind == NockerlSubagentStepKind.THOUGHT, tool) }
    val place = rememberKeepsItsPlace()
    val canOpen = !isInFull && (isOpen || isCutOff || step.goesOn)
    Box(modifier = modifier.fillMaxWidth().then(place.modifier)) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(vertical = Space.space05).clearAndSetSemantics {},
            horizontalArrangement = Arrangement.spacedBy(Space.space2),
        ) {
            StepSign(kind, tool, icon)
            Box(modifier = Modifier.weight(1f)) {
                if (isInFull) {
                    WordsOfStep(step, isWhole = true)
                } else {
                    OpensBelow(
                        isOpen = isOpen,
                        place = place,
                        closed = { WordsOfStep(step, isWhole = false) { isCutOff = it } },
                    ) { WordsOfStep(step, isWhole = true) }
                }
            }
            if (tool?.word != null) {
                Text(
                    text = tool.word.orEmpty(),
                    style = MaterialTheme.typography.bodySmall.withFullLines(),
                    color = LocalNockerlColors.current.onCardMuted,
                )
            }
        }
        StepButton(said, isOpen, canOpen, Modifier.matchParentSize()) {
            place.willChange()
            isOpen = !isOpen
        }
    }
}

/** The whole step for a screen reader, in one sentence, and for a finger, when there is more of it. */
@Composable
private fun StepButton(
    said: String,
    isOpen: Boolean,
    canOpen: Boolean,
    modifier: Modifier,
    onToggle: () -> Unit,
) {
    val sentence = modifier.semantics { contentDescription = said }
    if (!canOpen) {
        Box(modifier = sentence)
        return
    }
    val touches = remember { MutableInteractionSource() }
    Box(
        modifier =
            sentence
                .semantics { stateDescription = if (isOpen) "Expanded" else "Collapsed" }
                .clickable(interactionSource = touches, indication = null, role = Role.Button, onClick = onToggle)
                .beyond(Space.space1, aboveAndBelow = 0.dp)
                .clip(RoundedCornerShape(Space.space1))
                .indication(touches, LocalIndication.current),
    )
}

@Composable
private fun StepSign(
    kind: NockerlSubagentStepKind,
    tool: NockerlSubagentStepStatus?,
    icon: ImageVector?,
) {
    val colors = LocalNockerlColors.current
    val small = MaterialTheme.typography.bodySmall
    Box(
        // As high as one line, so that the sign stays beside the first one.
        modifier = Modifier.size(width = 13.dp.grownWith(12.sp), height = small.lineInDp()),
        contentAlignment = Alignment.Center,
    ) {
        val sign = icon ?: signOf(kind, tool)
        val tone = if (icon != null) colors.onCardMuted else toneOf(kind, tool, colors)
        if (sign == null) {
            NockerlStatusDot(color = tone, contentDescription = null, size = 7.dp.grownWith(12.sp), pulse = true)
        } else {
            Icon(sign, contentDescription = null, Modifier.size(13.dp.grownWith(12.sp)), tint = tone)
        }
    }
}

/** `null` for a tool that runs. It has a dot, because something is going on. */
private fun signOf(
    kind: NockerlSubagentStepKind,
    tool: NockerlSubagentStepStatus?,
): ImageVector? =
    when (kind) {
        NockerlSubagentStepKind.THOUGHT -> BrainSign

        NockerlSubagentStepKind.STATE -> CogSign

        NockerlSubagentStepKind.TOOL ->
            when (tool) {
                NockerlSubagentStepStatus.DONE -> CheckSign
                NockerlSubagentStepStatus.FAILED -> CrossSign
                NockerlSubagentStepStatus.RUNNING, NockerlSubagentStepStatus.WRITING, null -> null
            }
    }

private fun toneOf(
    kind: NockerlSubagentStepKind,
    tool: NockerlSubagentStepStatus?,
    colors: NockerlColors,
): Color =
    when {
        kind == NockerlSubagentStepKind.THOUGHT -> signInk(colors.thinking, part = 0.6f, colors)
        tool == NockerlSubagentStepStatus.DONE -> colors.statusSuccess
        tool == NockerlSubagentStepStatus.FAILED -> colors.statusError
        else -> colors.accentPrimary
    }

/** The words of a step, in one line and in full. */
@Immutable
internal class StepWords(
    name: String?,
    line: String?,
    text: String?,
) {
    private val name = name?.let { AnnotatedString(it).asShown() }
    private val line = line?.let(::Words)
    private val text = text?.let(::Words)

    /** Whether some of its words are in the letters for code. */
    val hasCode: Boolean = name != null || line != null

    /** Whether there is more than what can stand in one line. */
    val goesOn: Boolean = this.line?.first?.goesOn == true || this.text?.first?.goesOn == true

    fun said(
        isThought: Boolean,
        tool: NockerlSubagentStepStatus?,
    ): String {
        val said = text?.whole?.said()
        val words = if (isThought && said != null) listOf("Thought: $said", name?.said()) else listOf(name?.said())
        return (words + line?.whole?.said() + said.takeUnless { isThought } + tool?.label)
            .filterNot { it.isNullOrBlank() }
            .joinToString()
    }

    /** @param words the letters for everything that is no code. */
    fun shown(
        isWhole: Boolean,
        words: SpanStyle,
        ink: Color,
    ): AnnotatedString =
        buildAnnotatedString {
            if (name != null) withStyle(SpanStyle(color = ink)) { append(name) }
            if (line != null) append(' ').append(line.shown(isWhole))
            if (text != null) {
                if (hasCode) append(' ')
                withStyle(words) { append(text.shown(isWhole)) }
            }
        }

    private class Words(
        text: String,
    ) {
        val first = firstLineOf(text)
        val whole = AnnotatedString(text.trim(' ', '\t', '\r', '\n')).asShown()

        fun shown(isWhole: Boolean): AnnotatedString = if (isWhole) whole else first.shown
    }
}

@Composable
private fun WordsOfStep(
    step: StepWords,
    isWhole: Boolean,
    onCutOff: (Boolean) -> Unit = {},
) {
    val colors = LocalNockerlColors.current
    val small = MaterialTheme.typography.bodySmall
    val text = remember(step, isWhole, small, colors) { step.shown(isWhole, small.toSpanStyle(), colors.onCard) }
    Text(
        text = text,
        style = if (step.hasCode) small.nockerlMono() else small.withFullLines(),
        color = colors.onCardMuted,
        maxLines = if (isWhole) Int.MAX_VALUE else 1,
        softWrap = isWhole,
        overflow = TextOverflow.Ellipsis,
        inlineContent = labelsIn(text),
        onTextLayout = { onCutOff(it.hasVisualOverflow || it.isLineEllipsized(it.lineCount - 1)) },
    )
}
