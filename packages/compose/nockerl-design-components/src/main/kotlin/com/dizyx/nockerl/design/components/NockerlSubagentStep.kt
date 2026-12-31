package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono

/** What kind of step a [NockerlSubagentStep] is. It decides the sign. */
enum class NockerlSubagentStepKind {
    /** What it was asked to do. It has a frame instead of a sign, and stands above all others. */
    TASK,

    /** A tool it used. */
    TOOL,

    /** What it thought. */
    THOUGHT,

    /** What it says to somebody, in the color of a reply. */
    SAID,

    /** What it does right now. */
    STATE,
    ;

    /** What a screen reader hears before the words. For the eye, the sign says it. */
    internal val before: String?
        get() =
            when (this) {
                THOUGHT -> "Thought"
                SAID -> "Says"
                TASK, TOOL, STATE -> null
            }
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
 * **One thing that a subagent did, in one line:** a tool it used, what it thought, what it said, or what it does right now.
 *
 * What has no room in the line opens in full with a tap. In a row of the card that somebody has opened there is room
 * for all of it, so there every step stands in full from the beginning. Only the task stays closed there, because it is
 * often long. While steps move on, put a `key` around each one, so that an open one stays open.
 *
 * @param kind what kind of step it is. It decides the sign.
 * @param modifier outer modifier.
 * @param name in the letters for code: the name of the tool, or "running web_fetch · 4 tools". For a task, another word
 *   than "Task".
 * @param line stands behind the name of a tool: its command, or its file.
 * @param text what it was asked to do, what it thought or said, or a sentence beside what it does. An `AnnotatedString`
 *   brings its styles along.
 * @param status how the tool is doing.
 * @param icon another sign, in gray, for a line that only tells something: that the output was cut off, for example.
 * @param onCopy shows a button that copies, at the end of a step that is open, and in a row of the card that somebody has
 *   opened. Write to the clipboard here.
 */
@Composable
fun NockerlSubagentStep(
    kind: NockerlSubagentStepKind,
    modifier: Modifier = Modifier,
    name: String? = null,
    line: String? = null,
    text: CharSequence? = null,
    status: NockerlSubagentStepStatus = NockerlSubagentStepStatus.DONE,
    icon: ImageVector? = null,
    onCopy: (() -> Unit)? = null,
) {
    if (kind == NockerlSubagentStepKind.TASK) {
        SubagentTask(name ?: "Task", text ?: "", modifier, onCopy)
    } else {
        val about = name ?: if (kind == NockerlSubagentStepKind.SAID) "What it says" else kind.before ?: "Step"
        val copies = onCopy?.let { StepCopy(about, it) }
        StepLine(kind, remember(name, line, text) { StepWords(name, line, text) }, status, icon, copies, modifier)
    }
}

/** What copies a step, and what a screen reader calls that step. */
private class StepCopy(
    val about: String,
    val onCopy: () -> Unit,
)

@Composable
private fun StepLine(
    kind: NockerlSubagentStepKind,
    step: StepWords,
    status: NockerlSubagentStepStatus,
    icon: ImageVector?,
    copies: StepCopy?,
    modifier: Modifier,
) {
    val isInFull = LocalInOpened.current
    var isOpen by rememberSaveable { mutableStateOf(false) }
    var isCutOff by rememberSaveable { mutableStateOf(false) }
    val tool = status.takeIf { kind == NockerlSubagentStepKind.TOOL }
    val said = remember(step, kind, tool) { step.said(kind.before, tool) }
    val place = rememberKeepsItsPlace()
    val opening = rememberOpening(isOpen)
    val canOpen = !isInFull && (isOpen || isCutOff || step.goesOn)
    val ink = LocalNockerlColors.current.run { if (kind == NockerlSubagentStepKind.SAID) onCard else onCardMuted }
    // It comes with the rest of the words, and goes with it.
    val copy = copies?.takeIf { isInFull || isOpen || opening.isSeen }
    Box(modifier = modifier.fillMaxWidth().then(place.modifier)) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(vertical = Space.space05).clearAndSetSemantics {},
            horizontalArrangement = Arrangement.spacedBy(Space.space2),
        ) {
            StepSign(kind, tool, icon)
            Box(modifier = Modifier.weight(1f)) {
                if (isInFull) {
                    WordsOfStep(step, ink, isWhole = true)
                } else {
                    OpensBelow(
                        isOpen = isOpen,
                        place = place,
                        closed = { WordsOfStep(step, ink, isWhole = false) { isCutOff = it } },
                        opening = opening,
                    ) { WordsOfStep(step, ink, isWhole = true) }
                }
            }
            if (tool?.word != null) {
                Text(
                    text = tool.word.orEmpty(),
                    style = MaterialTheme.typography.bodySmall.withFullLines(),
                    color = LocalNockerlColors.current.onCardMuted,
                )
            }
            if (copy != null) Spacer(Modifier.width(copySign()))
        }
        StepButton(said, isOpen, canOpen, Modifier.matchParentSize()) {
            place.willChange()
            isOpen = !isOpen
        }
        if (copy != null) {
            CopyInRow(
                about = copy.about,
                line = MaterialTheme.typography.bodySmall.lineInDp(),
                modifier =
                    Modifier
                        .align(Alignment.TopEnd)
                        .padding(top = Space.space05)
                        .graphicsLayer { alpha = if (isInFull) 1f else opening.part },
                onCopy = copy.onCopy,
            )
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
    if (canOpen) {
        WordsButton(said, isOpen, modifier, onClick = onToggle)
    } else {
        Box(modifier = modifier.semantics { contentDescription = said })
    }
}

@Composable
private fun StepSign(
    kind: NockerlSubagentStepKind,
    tool: NockerlSubagentStepStatus?,
    icon: ImageVector?,
) {
    val colors = LocalNockerlColors.current
    val small = MaterialTheme.typography.bodySmall
    val size = 13.dp.grownWith(12.sp)
    Box(
        // As high as one line, so that the sign stays beside the first one.
        modifier = Modifier.size(width = size, height = small.lineInDp()),
        contentAlignment = Alignment.Center,
    ) {
        val sign = icon ?: signOf(kind, tool)
        val tone = if (icon != null) colors.onCardMuted else toneOf(kind, tool, colors)
        if (sign == null) RunningSign(size) else Icon(sign, contentDescription = null, Modifier.size(size), tint = tone)
    }
}

/** `null` for a tool that runs. A ring turns there. */
private fun signOf(
    kind: NockerlSubagentStepKind,
    tool: NockerlSubagentStepStatus?,
): ImageVector? =
    when (kind) {
        NockerlSubagentStepKind.THOUGHT -> BrainSign

        NockerlSubagentStepKind.SAID -> SpeechSign

        NockerlSubagentStepKind.STATE -> CogSign

        NockerlSubagentStepKind.TASK -> null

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
        kind.before != null || tool == NockerlSubagentStepStatus.DONE -> colors.onCardMuted
        tool == NockerlSubagentStepStatus.FAILED -> colors.statusError
        else -> colors.accentPrimary
    }

/** The words of a step, in one line and in full. */
@Immutable
internal class StepWords(
    name: String?,
    line: String?,
    text: CharSequence?,
) {
    private val name = name?.let { AnnotatedString(it).asShown() }
    private val line = line?.let(::Words)
    private val text = text?.let(::Words)

    /** Whether some of its words are in the letters for code. */
    val hasCode: Boolean = name != null || line != null

    /** Whether there is more than what can stand in one line. */
    val goesOn: Boolean = this.line?.first?.goesOn == true || this.text?.first?.goesOn == true

    /** @param before what a screen reader hears before the text: "Thought". */
    fun said(
        before: String?,
        tool: NockerlSubagentStepStatus?,
    ): String {
        val said = text?.whole?.said()
        val words = listOf(said?.let { "$before: $it" }.takeIf { before != null }, name?.said(), line?.whole?.said())
        return (words + said.takeIf { before == null } + tool?.label).filterNot { it.isNullOrBlank() }.joinToString()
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
        text: CharSequence,
    ) {
        val first = firstLineOf(text)
        val whole = text.annotated().trimmed().asShown()

        fun shown(isWhole: Boolean): AnnotatedString = if (isWhole) whole else first.shown
    }
}

@Composable
private fun WordsOfStep(
    step: StepWords,
    ink: Color,
    isWhole: Boolean,
    onCutOff: (Boolean) -> Unit = {},
) {
    val colors = LocalNockerlColors.current
    val small = MaterialTheme.typography.bodySmall
    val text = remember(step, isWhole, small, colors) { step.shown(isWhole, small.toSpanStyle(), colors.onCard) }
    TextWithCode(
        text = text,
        modifier = Modifier,
        style = if (step.hasCode) small.nockerlMono() else small.withFullLines(),
        color = ink,
        inlineContent = labelsIn(text),
        maxLines = if (isWhole) Int.MAX_VALUE else 1,
        softWrap = isWhole,
        onTextLayout = { onCutOff(it.isCutOff()) },
    )
}
