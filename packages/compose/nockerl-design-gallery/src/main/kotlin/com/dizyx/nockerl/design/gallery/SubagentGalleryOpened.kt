package com.dizyx.nockerl.design.gallery

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.SLIM
import com.dizyx.nockerl.design.components.NockerlKeyValue
import com.dizyx.nockerl.design.components.NockerlKeyValueItem
import com.dizyx.nockerl.design.components.NockerlKeyValueSize.COMPACT
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageAction
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlProseDensity
import com.dizyx.nockerl.design.components.NockerlProseTable
import com.dizyx.nockerl.design.components.NockerlSubagentCall
import com.dizyx.nockerl.design.components.NockerlSubagentCard
import com.dizyx.nockerl.design.components.NockerlSubagentGroup
import com.dizyx.nockerl.design.components.NockerlSubagentStatus
import com.dizyx.nockerl.design.components.NockerlSubagentStep
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.STATE
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.TASK
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.THOUGHT
import com.dizyx.nockerl.design.components.NockerlSubagentTool
import com.dizyx.nockerl.design.components.NockerlToolStatus.DONE
import com.dizyx.nockerl.design.components.NockerlToolStatus.FAILED
import com.dizyx.nockerl.design.components.NockerlToolStatus.RUNNING
import com.dizyx.nockerl.design.components.nockerlProseStyle
import com.dizyx.nockerl.design.tokens.nockerlMono

/** Everything that the two rows of a card open. They are closed at first, so a test opens them for its picture. */
@Composable
internal fun SubagentWithEverything() {
    ChatStage {
        NockerlMessage(from = AGENT) {
            NockerlSubagentGroup(title = "Spawned 1 subagent", facts = "2m 5s · 8.4k tok") {
                val mono = MaterialTheme.typography.bodySmall.nockerlMono()
                NockerlSubagentCard(
                    title = "Find all uses of the storage",
                    type = "code-explore",
                    model = "coder-small",
                    place = "local",
                    status = NockerlSubagentStatus.RUNNING,
                    time = "2m 5s",
                    tokens = "8.4k tok",
                    stepsFact =
                        buildAnnotatedString {
                            append("2 tool calls · 30 words · ")
                            withStyle(mono.toSpanStyle()) { append("agent:a-steps") }
                        },
                    onStop = {},
                    latest = {
                        NockerlSubagentStep(
                            kind = THOUGHT,
                            text = "The theme already has a safe way to write, so I can use the same one here.",
                        )
                    },
                    steps = { AllSteps() },
                    stepsActions = listOf(Refresh),
                    calls = { ModelCalls() },
                    callsActions = listOf(NockerlMessageAction("Load more") {}, Refresh),
                )
            }
        }
    }
}

private val Refresh = NockerlMessageAction("Refresh", icon = RefreshIcon) {}

/** The task, every step with its tools, and the end of steps that were cut off. */
@Composable
private fun AllSteps() {
    val code = nockerlProseStyle(NockerlProseDensity.COMPACT).code
    NockerlSubagentStep(
        kind = TASK,
        text =
            buildAnnotatedString {
                append("Find every place that reads or writes ")
                withStyle(code) { append("localStorage") }
                append(".\nSay for each one which key it uses.")
            },
    )
    NockerlSubagentStep(kind = THOUGHT, text = "First the direct calls, then the functions around them.")
    Text("Two files use the storage directly. I look at both.")
    NockerlSubagentTool(
        name = "grep",
        icon = SearchIcon,
        input = "{\n  \"pattern\": \"localStorage\"\n}",
        result = "src/lib/theme.ts:12:  localStorage.setItem(KEY, theme);",
        status = DONE,
    )
    NockerlSubagentTool(
        name = "read",
        icon = FileIcon,
        input = "{\n  \"path\": \"src/lib/unit.ts\"\n}",
        result = "No such file: src/lib/unit.ts",
        status = FAILED,
    )
    NockerlSubagentTool(
        name = "read",
        icon = FileIcon,
        input = "{\n  \"path\": \"src/lib/theme.ts\"\n}",
        note = "no result recorded",
    )
    NockerlSubagentStep(
        kind = STATE,
        icon = StopIcon,
        text =
            "Aborted. The parent turn was cancelled, and the text above is only a part of what it wanted to say.",
    )
}

@Composable
private fun ModelCalls() {
    NockerlSubagentCall(
        name = "coder-small",
        line = "local · iteration 4",
        status = RUNNING,
        at = "2:04:55 PM",
        facts = "first output 700ms · 5.2s so far",
    ) {}
    NockerlSubagentCall(
        name = "coder-small",
        line = "local · iteration 3",
        status = DONE,
        statusText = "OK",
        at = "2:03:41 PM",
        facts = "first output 640ms · 8.4s · 12.1k in · 412 out · tool_calls · 2 tool calls: grep, read",
        defaultExpanded = true,
        record = { NockerlCodeBlock("{ \"messages\": [] }", size = SLIM) },
        recordLabel = "What was sent to the model",
    ) {
        NockerlKeyValue(
            items =
                listOf(
                    NockerlKeyValueItem("call", "call-3", mono = true),
                    NockerlKeyValueItem("endpoint", "/v1/chat/completions", mono = true),
                    NockerlKeyValueItem("request", "9 messages · 6 tools · 48.2k bytes", mono = true),
                ),
            size = COMPACT,
        )
        NockerlProseTable(
            head = listOf("Setting", "Value", "Wire", "Source"),
            rows =
                listOf(
                    listOf("temperature", "0.6", "sent", "registry-default"),
                    listOf("reasoning_effort", "low", "sent", "client"),
                ),
            label = "Settings",
            plain = true,
        )
    }
    NockerlSubagentCall(
        name = "coder-small",
        line = "local · iteration 2",
        status = FAILED,
        statusText = "Error",
        at = "2:03:00 PM",
        facts = "12.3s",
        error = "The model server closed the connection.",
    )
}
