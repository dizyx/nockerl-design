package com.dizyx.nockerl.design.gallery

import androidx.compose.runtime.Composable
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.SLIM
import com.dizyx.nockerl.design.components.NockerlDiff
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlSubagentCard
import com.dizyx.nockerl.design.components.NockerlSubagentGroup
import com.dizyx.nockerl.design.components.NockerlSubagentStatus
import com.dizyx.nockerl.design.components.NockerlSubagentStep
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.SAID
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.TASK
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.TOOL
import com.dizyx.nockerl.design.components.NockerlSubagentStepStatus
import com.dizyx.nockerl.design.components.NockerlSubagentTool
import com.dizyx.nockerl.design.components.NockerlToolStatus

/** What can be copied, what a subagent says, and a change with its colors. A test opens some of it for its picture. */
@Composable
internal fun SubagentInside() {
    ChatStage {
        NockerlMessage(from = AGENT) {
            NockerlSubagentCard(
                title = "Find every link that leads nowhere",
                type = "Explore",
                status = NockerlSubagentStatus.RUNNING,
                time = "34s",
                prompt = LINKS,
                latest = {
                    NockerlSubagentStep(TOOL, name = "Read", line = "Footer.tsx")
                    NockerlSubagentStep(
                        kind = SAID,
                        text =
                            "The footer has one that is broken, because its page has moved below legal. Now the " +
                                "others, from the top of the page to its end.",
                        onCopy = {},
                    )
                    NockerlSubagentStep(
                        kind = TOOL,
                        name = "Bash",
                        line = "bun run check:links",
                        status = NockerlSubagentStepStatus.RUNNING,
                    )
                },
                steps = {},
                stepsLabel = "6 earlier steps",
                onCopy = {},
            )
            NockerlSubagentGroup(title = "Spawned 1 subagent", facts = "2m 5s") {
                NockerlSubagentCard(
                    title = "Mend every link that leads nowhere",
                    type = "code-write",
                    model = "coder-small",
                    place = "local",
                    status = NockerlSubagentStatus.DONE,
                    time = "2m 5s",
                    result = BROKEN,
                    steps = { MendingSteps() },
                    stepsLabel = "4 steps",
                    onCopy = {},
                )
            }
        }
    }
}

@Composable
private fun MendingSteps() {
    NockerlSubagentStep(TASK, text = LINKS, onCopy = {})
    NockerlSubagentStep(SAID, text = "The footer first.", onCopy = {})
    NockerlSubagentTool(
        name = "Edit",
        icon = PencilIcon,
        status = NockerlToolStatus.DONE,
        inputContent = {
            NockerlDiff(
                before = "<a href=\"/imprint\">\n  Imprint\n</a>\n",
                after = "<a href=\"/legal/imprint\">\n  Imprint\n</a>\n",
                path = "src/pages/Footer.tsx",
                size = SLIM,
            )
        },
    )
    NockerlSubagentTool(
        name = "Bash",
        icon = TerminalIcon,
        status = NockerlToolStatus.DONE,
        inputContent = {
            NockerlCodeBlock("bun run check:links --only \"src/pages\"", language = "bash", wrap = true, size = SLIM)
        },
        result = "All 214 links answer.",
    )
}

private const val LINKS =
    "Look at every page below src/pages, and follow each link. Report the file and the line of every one that does " +
        "not answer, and what it answered. Change nothing, and do not start the website."
private const val BROKEN =
    "Two links lead nowhere. Footer.tsx, line 41: the page of the imprint has moved below legal. Watering.tsx, " +
        "line 12: the address has one letter too many. All 212 others answer, and none of them takes longer than a second."
