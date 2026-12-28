package com.dizyx.nockerl.design.gallery

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.SLIM
import com.dizyx.nockerl.design.components.NockerlCodeBlockTone.ERROR
import com.dizyx.nockerl.design.components.NockerlCodeKind
import com.dizyx.nockerl.design.components.NockerlCodePiece
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT

/** Gallery entries for **code**. The content is the same as in the pictures of the web. */

/** A file, an output that is cut, and a command that breaks, in a reply. */
@ShowkaseComposable(name = "CodeBlock · In a message", group = GROUP)
@Preview
@Composable
fun GalleryCode() = CodeInAMessage()

@ShowkaseComposable(name = "CodeBlock · In a message 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryCodeFoldable() = CodeInAMessage()

@ShowkaseComposable(name = "CodeBlock · In a message 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET)
@Composable
fun GalleryCodeTablet() = CodeInAMessage()

/** Numbers, lines to point out, long lines, no bar at the top, an error, and the slim size for cards. */
@ShowkaseComposable(name = "CodeBlock · All kinds", group = GROUP, heightDp = 1600)
@Preview
@Composable
fun GalleryCodeKinds() {
    ChatStage {
        NockerlMessage(from = AGENT) {
            NockerlCodeBlock(
                PATH_CODE,
                filename = PATH,
                language = "TypeScript",
                showLineNumbers = true,
                highlightLines = listOf(4),
            )
            NockerlCodeBlock(
                code = PATH_CODE,
                language = "TypeScript",
                showLineNumbers = true,
                firstLine = 97,
                highlightLines = listOf(100),
                wrap = true,
            )
            NockerlCodeBlock("bun add @dizyx/nockerl-react")
            NockerlCodeBlock(PATH_CODE, highlightLines = listOf(4))
            NockerlCodeBlock(
                OUTPUT.lines().take(4).joinToString("\n"),
                filename = "Output",
                maxLines = 2,
                expanded = true,
            )
            NockerlCodeBlock(TABLE, filename = "Table")
            NockerlCodeBlock(
                code = "e: Backoff.kt:14:18 unresolved reference: Random\nBUILD FAILED in 3s",
                filename = "Result",
                tone = ERROR,
            )
            NockerlCodeBlock("{\n  \"pattern\": \"localStorage\"\n}", filename = "Input", size = SLIM)
            NockerlCodeBlock(
                code = PATH_CODE,
                filename = "Result",
                language = "TypeScript",
                showLineNumbers = true,
                highlightLines = listOf(4),
                maxLines = 5,
                size = SLIM,
            )
            NockerlCodeBlock(COMMAND, wrap = true, size = SLIM)
            NockerlCodeBlock("No such file: src/lib/unit.ts", filename = "Result", size = SLIM, tone = ERROR)
        }
    }
}

/** With a font twice as large, everything grows and nothing is cut off. */
@ShowkaseComposable(name = "CodeBlock · Large font", group = GROUP)
@Preview
@Composable
fun GalleryCodeLargeFont() {
    val density = LocalDensity.current
    CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale = 2f)) {
        ChatStage {
            NockerlMessage(from = AGENT) {
                NockerlCodeBlock(KOTLIN, filename = "Backoff.kt", language = "Kotlin", maxLines = 2)
                NockerlCodeBlock(COMMAND, filename = "Command", wrap = true, size = SLIM)
            }
        }
    }
}

@Composable
private fun CodeInAMessage() {
    ChatStage {
        NockerlMessage(from = AGENT, onCopy = {}, meta = listOf("10:26 AM")) {
            Text(
                "The reconnect loop has no limit, so it hammers the gateway when the network is down. I cap " +
                    "the wait at 30 seconds and add a little randomness, so that not every client comes " +
                    "back at the same moment.",
            )
            NockerlCodeBlock(KOTLIN, filename = "SseClient.kt", language = "Kotlin")
            NockerlCodeBlock(OUTPUT, filename = "Output", maxLines = 2)
            NockerlCodeBlock(COMMAND, filename = "Command", wrap = true)
        }
    }
}

/** Words between two bars have the color of the letter in front of them, like the ones that a highlighter finds. */
private fun colored(code: String): List<List<NockerlCodePiece>> =
    code.lines().map { line ->
        Regex("""([kfsntc])\|([^|]*)\||([^|]+?)(?=[kfsntc]\||$)""")
            .findAll(line)
            .map { found ->
                val (letter, words, plain) = found.destructured
                if (letter.isEmpty()) NockerlCodePiece(plain) else NockerlCodePiece(words, KINDS.getValue(letter))
            }.toList()
    }

private val KINDS =
    mapOf(
        "k" to NockerlCodeKind.KEYWORD,
        "f" to NockerlCodeKind.FUNCTION,
        "s" to NockerlCodeKind.STRING,
        "n" to NockerlCodeKind.NUMBER,
        "t" to NockerlCodeKind.TYPE,
        "c" to NockerlCodeKind.COMMENT,
    )

internal val KOTLIN =
    colored(
        """
        k|suspend| k|fun| f|reconnect|(attempt: t|Int|) {
          delay(nextDelay(attempt)) c|// at most 30 s|
        }
        """.trimIndent(),
    )

private val PATH_CODE =
    colored(
        """
        k|import| { nextDelay } k|from| s|'./backoff'|;

        k|export async function| f|reconnect|(attempt: t|number|) {
          k|await| f|sleep|(f|nextDelay|(attempt)); c|// at most 30 s, and a little randomness, so that not every client comes back at once|
          k|if| (attempt > n|12|) k|throw new| t|Error|(s|'The gateway does not answer'|);
        }
        """.trimIndent(),
    )

private val OUTPUT =
    List(214) { if (it == 0) "> Task :app:testDebugUnitTest" else "$it tests completed" }.joinToString("\n")

/** The lines, the signs and the emojis come from other fonts of the phone. They have the room of one or two letters. */
private val TABLE =
    """
    ┌─────────────────┬─────────┬────────┐
    │ test            │ time    │ result │
    ├─────────────────┼─────────┼────────┤
    │ waits 30 s      │ 12 ms   │ ✓      │
    │ Größe, 漢字     │ 3 ms    │ ✅     │
    └─────────────────┴─────────┴────────┘
    """.trimIndent()

private const val COMMAND =
    "./gradlew :app:testDebugUnitTest --tests \"com.nockerl.app.chat.*\" --no-daemon --stacktrace"

private const val PATH =
    "packages/compose/nockerl-design-components/src/main/kotlin/com/dizyx/nockerl/design/components/NockerlMessage.kt"
