package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlProseDensity
import com.dizyx.nockerl.design.components.NockerlSubagentCard
import com.dizyx.nockerl.design.components.NockerlSubagentGroup
import com.dizyx.nockerl.design.components.NockerlSubagentStatus
import com.dizyx.nockerl.design.components.NockerlSubagentStep
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.STATE
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.THOUGHT
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.TOOL
import com.dizyx.nockerl.design.components.NockerlSubagentStepStatus
import com.dizyx.nockerl.design.components.nockerlProseStyle

/** Gallery entries for the **cards for subagents**. The content is the same as in the pictures of the web. */

/** Three that were started together, while they run. */
@ShowkaseComposable(name = "Subagents · Together", group = GROUP)
@Preview
@Composable
fun GallerySubagents() = SubagentsTogether()

@ShowkaseComposable(name = "Subagents · Together 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GallerySubagentsFoldable() = SubagentsTogether()

@ShowkaseComposable(name = "Subagents · Together 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET)
@Composable
fun GallerySubagentsTablet() = SubagentsTogether()

@Composable
private fun SubagentsTogether() {
    ChatStage {
        NockerlMessage(from = AGENT) {
            NockerlSubagentGroup(title = "Spawning 3 subagents", label = "interactive", facts = "42s") {
                NockerlSubagentCard(
                    title = "Find all uses of the storage",
                    type = "code-explore",
                    model = "coder-small",
                    place = "local",
                    status = NockerlSubagentStatus.RUNNING,
                    stepsLabel = "3 earlier steps",
                    onStop = {},
                    latest = { LastSteps() },
                    steps = {},
                    calls = {},
                )
                NockerlSubagentCard(
                    title = "Look how other apps keep the last query",
                    type = "web-research",
                    model = "example/writer",
                    place = "openrouter (not local)",
                    placeDiffers = true,
                    status = NockerlSubagentStatus.DONE,
                    time = "48s",
                    tokens = "4.5k tok",
                    result = FOUND,
                    trimmed = "Output trimmed (24k chars). The steps have the full text.",
                    stepsFact = "4 tool calls · 610 words",
                    steps = {},
                    calls = {},
                )
                NockerlSubagentCard(
                    title = "Write the tests",
                    type = "code-write",
                    model = "coder-small",
                    place = "local",
                    status = NockerlSubagentStatus.RUNNING,
                    onStop = {},
                    stopping = true,
                    latest = {
                        NockerlSubagentStep(
                            kind = STATE,
                            name = "running web_fetch · 4 tools",
                            text = "Reading a page about search boxes",
                        )
                    },
                    steps = {},
                )
            }
        }
    }
}

/** One that stands alone: while it runs, when it is done, and when it failed. */
@ShowkaseComposable(name = "Subagents · Alone", group = GROUP, heightDp = 1000)
@Preview
@Composable
fun GallerySubagentAlone() = SubagentsAlone()

@ShowkaseComposable(name = "Subagents · Alone 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GallerySubagentAloneFoldable() = SubagentsAlone()

@Composable
private fun SubagentsAlone() {
    ChatStage {
        NockerlMessage(from = AGENT) {
            NockerlSubagentCard(
                title = "Find all uses of the storage",
                type = "Explore",
                model = "haiku",
                id = "b41c7d20",
                status = NockerlSubagentStatus.RUNNING,
                time = "1m 12s",
                prompt = "Find every place that reads or writes localStorage.",
                stepsLabel = "3 earlier steps",
                onStop = {},
                latest = { LastSteps() },
                steps = {},
            )
            NockerlSubagentCard(
                title = "Find all uses of the storage",
                type = "Explore",
                model = "haiku",
                id = "b41c7d20",
                status = NockerlSubagentStatus.DONE,
                time = "2m 5s",
                prompt =
                    "Find every place that reads or writes localStorage.\nSay for each one which key it uses, and " +
                        "whether a full storage is caught. Do not change anything.",
                stepsFact = "2 tool calls",
                result = resultWithCode(),
                steps = {},
            )
            NockerlSubagentCard(
                title = "Find all uses of the storage",
                type = "Explore",
                id = "b41c7d20",
                status = NockerlSubagentStatus.FAILED,
                time = "31s",
                prompt = "Find every place that reads or writes localStorage.",
                error = "The subagent ended without an answer: the model is overloaded.",
            )
        }
    }
}

@Composable
private fun resultWithCode(): AnnotatedString {
    val code = nockerlProseStyle(NockerlProseDensity.COMPACT).code
    return buildAnnotatedString {
        append("Two files write to the storage: ")
        withStyle(code) { append("theme.ts") }
        append(" catches a full storage, ")
        withStyle(code) { append("units.ts") }
        append(
            " does not. The first one has a function for it, which the second one could use as well.\nI would move " +
                "that function to its own file, so that a third one finds it, too.",
        )
    }
}

/** It should have stopped, and goes on: why, in one red line, and "Stop" for another try. */
@ShowkaseComposable(name = "Subagents · Goes on", group = GROUP)
@Preview
@Composable
fun GallerySubagentGoesOn() = SubagentsGoOn()

@ShowkaseComposable(name = "Subagents · Goes on 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GallerySubagentGoesOnFoldable() = SubagentsGoOn()

@Composable
private fun SubagentsGoOn() {
    val why = "Could not be stopped. The gateway did not answer."
    val latest: @Composable ColumnScope.() -> Unit = {
        NockerlSubagentStep(
            kind = TOOL,
            name = "bash",
            line = "command: bun test src/search",
            status = NockerlSubagentStepStatus.RUNNING,
        )
    }
    ChatStage {
        NockerlMessage(from = AGENT) {
            NockerlSubagentGroup(title = "Spawned 1 subagent", facts = "2m 5s") {
                NockerlSubagentCard(
                    title = "Look at the flow of all pumps",
                    type = "code-explore",
                    model = "coder-small",
                    place = "local",
                    status = NockerlSubagentStatus.RUNNING,
                    time = "2m 5s",
                    tokens = "8.4k tok",
                    stepsFact = "12 tool calls",
                    onStop = {},
                    stopError = why,
                    latest = latest,
                    steps = {},
                )
            }
            NockerlSubagentCard(
                title = "Look at the flow of all pumps",
                type = "Explore",
                id = "b41c7d20",
                status = NockerlSubagentStatus.RUNNING,
                time = "1m 12s",
                prompt = "Find out which pump gives too little water.",
                onStop = {},
                stopError = why,
                latest = latest,
            )
        }
    }
}

/** Every way to end, and a group in which nobody has said anything yet. */
@ShowkaseComposable(name = "Subagents · Ends", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GallerySubagentEnds() {
    GalleryGroupFullWidth {
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            Column(modifier = Modifier.weight(1f)) {
                NockerlSubagentGroup(title = "Every way to end") { for (end in ENDS.take(5)) Ended(end) }
            }
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                NockerlSubagentGroup(title = "And the others") { for (end in ENDS.drop(5)) Ended(end) }
                NockerlSubagentGroup(title = "Spawning 1 subagent", label = "research")
            }
        }
    }
}

@Composable
private fun Ended(end: End) {
    NockerlSubagentCard(
        title = "Write the tests",
        model = "coder-small",
        place = "local",
        status = end.status,
        time = end.time,
        error = end.error,
        steps = if (end.status == NockerlSubagentStatus.QUEUED) null else ({}),
    )
}

private class End(
    val status: NockerlSubagentStatus,
    val time: String? = null,
    val error: String? = null,
)

private val ENDS =
    listOf(
        End(NockerlSubagentStatus.FAILED, "1m 1s", "The model did not answer within 60 s"),
        End(NockerlSubagentStatus.RATE_LIMITED, "0.9s", "Too many requests, try again in 30 s"),
        End(NockerlSubagentStatus.TIMED_OUT, "20m 0s", "Stopped after 20 minutes"),
        End(NockerlSubagentStatus.ABORTED, "8.0s", "The parent turn was cancelled"),
        End(NockerlSubagentStatus.STOPPED_BY_YOU, "12s"),
        End(NockerlSubagentStatus.TRUNCATED, "1m 34s"),
        End(NockerlSubagentStatus.DEPTH_GATE, error = "Subagents may not start subagents of their own"),
        End(NockerlSubagentStatus.INVALID_SPEC, error = "There is no type \"code-explorer\""),
        End(NockerlSubagentStatus.UNKNOWN),
        End(NockerlSubagentStatus.QUEUED),
    )

/** Twice as large. Everything breaks, and nothing is cut off. */
@ShowkaseComposable(name = "Subagents · Large font", group = GROUP)
@Preview
@Composable
fun GallerySubagentLargeFont() {
    val density = LocalDensity.current
    CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale = 2f)) {
        ChatStage {
            NockerlMessage(from = AGENT) {
                NockerlSubagentGroup(title = "Spawning 1 subagent", facts = "42s") {
                    NockerlSubagentCard(
                        title = "Find all uses of the storage",
                        type = "code-explore",
                        model = "coder-small",
                        place = "local",
                        status = NockerlSubagentStatus.RUNNING,
                        onStop = {},
                        latest = { LastSteps() },
                        steps = {},
                    )
                }
            }
        }
    }
}

@Composable
internal fun LastSteps() {
    NockerlSubagentStep(
        kind = TOOL,
        name = "bash",
        line = "command: bun test src/lib",
        status = NockerlSubagentStepStatus.FAILED,
    )
    NockerlSubagentStep(
        kind = THOUGHT,
        text = "The theme already has a safe way to write, so I can use the same one here.",
    )
    NockerlSubagentStep(
        kind = TOOL,
        name = "bash",
        line = "command: bun test src/search",
        status = NockerlSubagentStepStatus.RUNNING,
    )
}

private const val FOUND =
    "Most apps keep the query for one visit only. Three of eight keep it for longer, and all of these have a button " +
        "that clears it. A list of the pages is below, with a picture of each search box and a note about what is " +
        "good in it."
