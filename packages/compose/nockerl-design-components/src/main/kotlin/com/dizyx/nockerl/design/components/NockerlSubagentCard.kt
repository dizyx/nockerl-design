package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.runtime.Composable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import com.dizyx.nockerl.design.tokens.NockerlColors

/** How a subagent is doing, or how it ended. */
enum class NockerlSubagentStatus(
    /** The word for it. */
    val label: String,
) {
    /** It is not its turn yet. */
    QUEUED("Queued"),

    /** It works right now. */
    RUNNING("Running"),

    /** It has done what it should. */
    DONE("Done"),

    /** It did not work. */
    FAILED("Failed"),

    /** The model got too many requests. */
    RATE_LIMITED("Rate-limited"),

    /** It took too long. */
    TIMED_OUT("Timed out"),

    /** It was cut off, for example together with the reply that started it. */
    ABORTED("Aborted"),

    /** Somebody has pressed "Stop". */
    STOPPED_BY_YOU("Stopped by you"),

    /** The model came to its limit. What it wrote until then is there. */
    TRUNCATED("Truncated"),

    /** It was never started, because subagents may not start others so deep. */
    DEPTH_GATE("Depth gate"),

    /** It was never started, because something about its order was wrong. */
    INVALID_SPEC("Invalid spec"),

    /** For everything that you do not know. */
    UNKNOWN("Unknown"),
    ;

    /** Whether something is broken. A screen reader says it at once then. */
    internal val isBroken: Boolean
        get() =
            when (this) {
                FAILED, RATE_LIMITED, TIMED_OUT, DEPTH_GATE, INVALID_SPEC -> true
                QUEUED, RUNNING, DONE, ABORTED, STOPPED_BY_YOU, TRUNCATED, UNKNOWN -> false
            }

    /** `null` for the one that has a ring, because it is going on, and for the one without any sign. */
    internal val sign: ImageVector?
        get() =
            when (this) {
                QUEUED -> ClockSign
                DONE -> CheckSign
                FAILED, RATE_LIMITED, TIMED_OUT, DEPTH_GATE, INVALID_SPEC -> CrossSign
                ABORTED, STOPPED_BY_YOU -> SquareSign
                TRUNCATED -> ScissorsSign
                RUNNING, UNKNOWN -> null
            }

    internal fun tone(colors: NockerlColors): Color =
        when (this) {
            RUNNING -> colors.accentPrimary
            FAILED, RATE_LIMITED, TIMED_OUT, DEPTH_GATE, INVALID_SPEC -> colors.statusError
            QUEUED, DONE, ABORTED, STOPPED_BY_YOU, TRUNCATED, UNKNOWN -> colors.onCardMuted
        }
}

/** What somebody can copy in a [NockerlSubagentCard]. */
enum class NockerlSubagentText(
    /** The word above it. */
    val label: String,
) {
    /** What it was asked to do. */
    PROMPT("Prompt"),

    /** What it found. */
    RESULT("Result"),

    /** Why it did not end well. */
    ERROR("Error"),
}

/**
 * **One subagent:** what it does, on which model and where, its last steps, and how it ended.
 *
 * Alone it is as large as the card of a tool, with its [id], its [prompt] and its [result]. In a
 * [NockerlSubagentGroup] it is smaller, and has no id and no prompt. It knows by itself where it is.
 *
 * What is long stands in two rows that open: all of its [steps], and its model [calls]. Their content only exists while
 * they are open.
 *
 * **Nothing is hidden.** The type, the model, the place and the tokens go into the next row when there is no room, and
 * a long prompt, result or error is cut after two lines, with a button that shows all of it. In a group, the text
 * itself is that button. "Stop" asks back first.
 *
 * When something goes wrong while the card is on the screen, a screen reader says so once. That goes for a [stopError],
 * too.
 *
 * @param title what it does: "Find all uses of the storage".
 * @param modifier outer modifier.
 * @param type what kind of subagent it is: "code-explore".
 * @param model the model it runs on.
 * @param place where the model runs: "local".
 * @param placeDiffers whether that is another place than usual. It is cyan then.
 * @param id its id, below the title. Only alone.
 * @param status how it is doing, as a sign, a word and a color.
 * @param statusText another word than ours for the status.
 * @param time how long it took, ready to read: "2m 5s".
 * @param tokens how much it used, ready to read: "8.4k tok".
 * @param prompt what it was asked to do. Only alone.
 * @param result what it found. An `AnnotatedString` brings its styles along.
 * @param error why it did not end well. It is red when something is broken, and gray when somebody has stopped it.
 * @param trimmed says that its output was shortened, and where all of it is.
 * @param promptContent the whole prompt as you show it, for example with lists and code. It stands there instead of
 *   [prompt] as soon as nothing is cut off.
 * @param resultContent the same for the [result].
 * @param errorContent the same for the [error].
 * @param latest its last steps, each a [NockerlSubagentStep].
 * @param steps all of its steps. Without anything to show, pass `null`, so that there is no row for them.
 * @param calls its model calls, each a [NockerlSubagentCall]. Without anything to show, pass `null`.
 * @param stepsLabel the word on the row for the [steps]: "3 earlier steps".
 * @param stepsFact stands beside that word, in gray: "2 tool calls · 30 words".
 * @param stepsActions what can be done about the steps, below them when they are open: "Refresh".
 * @param callsActions the same for the model calls: "Load more".
 * @param onStop shows "Stop". It is called after a "Yes".
 * @param stopping whether it is stopping already. Then there is nothing to tap.
 * @param stopError why it goes on although somebody has stopped it: "Could not be stopped. The gateway did not answer."
 *   It stands in one red line below the title, and "Stop" is there for another try.
 * @param onCopy shows a button that copies, at the end of the rows "Prompt", "Result" and "Error". It is called with the
 *   one that somebody has tapped, and writes to the clipboard. In a group, the button stands in the corner of a long
 *   result or error, and only while that is open.
 */
@Composable
fun NockerlSubagentCard(
    title: String,
    modifier: Modifier = Modifier,
    type: String? = null,
    model: String? = null,
    place: String? = null,
    placeDiffers: Boolean = false,
    id: String? = null,
    status: NockerlSubagentStatus = NockerlSubagentStatus.UNKNOWN,
    statusText: String? = null,
    time: String? = null,
    tokens: String? = null,
    prompt: CharSequence? = null,
    result: CharSequence? = null,
    error: CharSequence? = null,
    trimmed: String? = null,
    promptContent: (@Composable () -> Unit)? = null,
    resultContent: (@Composable () -> Unit)? = null,
    errorContent: (@Composable () -> Unit)? = null,
    latest: (@Composable ColumnScope.() -> Unit)? = null,
    steps: (@Composable ColumnScope.() -> Unit)? = null,
    calls: (@Composable ColumnScope.() -> Unit)? = null,
    stepsLabel: String = "Steps",
    stepsFact: CharSequence? = null,
    stepsActions: List<NockerlMessageAction> = emptyList(),
    callsActions: List<NockerlMessageAction> = emptyList(),
    onStop: (() -> Unit)? = null,
    stopping: Boolean = false,
    stopError: String? = null,
    onCopy: ((NockerlSubagentText) -> Unit)? = null,
) {
    val isSmall = LocalInSubagentGroup.current
    val subagent =
        Subagent(
            title = title,
            type = type,
            model = model,
            place = place,
            placeDiffers = placeDiffers,
            id = id.takeUnless { isSmall },
            status = status,
            word = statusText ?: status.label,
            time = time,
            tokens = tokens,
            trimmed = trimmed,
            // Somebody has tapped on "Stop" again when it is stopping, so the last reason is gone.
            goesOn = stopError.takeUnless { stopping || it.isNullOrBlank() },
        )
    val stop: @Composable () -> Unit = {
        if (onStop != null || stopping) StopButton(title, stopping) { onStop?.invoke() }
    }
    val texts =
        SubagentTexts(
            prompt = told(prompt, promptContent).takeUnless { isSmall },
            result = told(result, resultContent),
            error = told(error, errorContent),
            onCopy = onCopy,
        )
    val more = SubagentRows(latest, steps, stepsLabel, stepsFact, stepsActions, calls, callsActions)
    if (isSmall) {
        SmallSubagentCard(subagent, texts, more, stop, modifier)
    } else {
        SubagentCard(subagent, texts, more, stop, modifier)
    }
}

/** Whether a card stands in a [NockerlSubagentGroup]. */
internal val LocalInSubagentGroup = staticCompositionLocalOf { false }
