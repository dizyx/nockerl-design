package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.SLIM
import com.dizyx.nockerl.design.components.NockerlDiff
import com.dizyx.nockerl.design.components.NockerlDiffKind.ADDED
import com.dizyx.nockerl.design.components.NockerlDiffKind.REMOVED
import com.dizyx.nockerl.design.components.NockerlDiffKind.SAME
import com.dizyx.nockerl.design.components.NockerlDiffLine
import com.dizyx.nockerl.design.components.NockerlDiffView.SPLIT
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.components.NockerlToolFamily.SHELL_FS
import com.dizyx.nockerl.design.components.NockerlToolStatus.DONE

/** Gallery entries for **what has changed in a file**. The content is the same as in the pictures of the web. */

/** As it comes in a reply: a whole file, and what a tool has changed in another one. */
@ShowkaseComposable(name = "Diff · In a message", group = GROUP)
@Preview
@Composable
fun GalleryDiff() = DiffInAMessage()

@ShowkaseComposable(name = "Diff · In a message 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryDiffFoldable() = DiffInAMessage()

@ShowkaseComposable(name = "Diff · In a message 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET)
@Composable
fun GalleryDiffTablet() = DiffInAMessage()

@Composable
private fun DiffInAMessage() {
    ChatStage {
        NockerlMessage(from = AGENT) {
            NockerlDiff(before = BEFORE, after = AFTER, path = PATH, language = "kotlin")
            NockerlToolCard(
                name = "Edit",
                icon = PencilIcon,
                line = "stream.ts",
                family = SHELL_FS,
                status = DONE,
                time = "0.1s",
                defaultExpanded = true,
            ) {
                NockerlDiff(
                    before = "      await sse.writeSSE({ data: JSON.stringify(ev) });",
                    after = "      await sse.writeSSE({ event: ev.type, data: JSON.stringify(ev) });",
                    path = "stream.ts",
                    showLineNumbers = false,
                    wrap = true,
                )
            }
        }
    }
}

/** Two halves side by side, where there is room for them. */
@ShowkaseComposable(name = "Diff · Side by side", group = GROUP)
@Preview
@Composable
fun GalleryDiffSplit() = DiffSideBySide()

@ShowkaseComposable(name = "Diff · Side by side 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryDiffSplitFoldable() = DiffSideBySide()

@ShowkaseComposable(name = "Diff · Side by side 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET)
@Composable
fun GalleryDiffSplitTablet() = DiffSideBySide()

@Composable
private fun DiffSideBySide() {
    GalleryGroupFullWidth {
        NockerlDiff(before = BEFORE, after = AFTER, path = PATH, view = SPLIT)
        NockerlDiff(
            before = STREAM,
            after = STREAM.replace("{ data:", "{ event: ev.type, data:"),
            path = "src/gateway/stream.ts",
            language = "TypeScript",
            view = SPLIT,
        )
    }
}

/** A new file and one that is gone, a patch, a long one, and where only the ends of the lines are different. */
@ShowkaseComposable(name = "Diff · All kinds", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryDiffKinds() {
    GalleryGroupFullWidth {
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                NockerlDiff(before = "", after = "# Notes\n\nCap the wait.\n", path = "notes.md", isNew = true)
                NockerlDiff(before = "# Old\n", after = "", path = "old.md")
                NockerlDiff(lines = PATCH, path = "src/net/reconnect.ts")
                NockerlDiff(lines = PATCH, path = "src/net/reconnect.ts", language = "TypeScript", size = SLIM)
                NockerlDiff(before = "ok = \"\u202E\"", after = "ok = \"\u202E\" // \u200Byes", size = SLIM)
            }
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                NockerlDiff(before = LOG.joinToString("\n"), after = LATE.joinToString("\n"), path = "run.log")
                NockerlDiff(
                    before = LOG.joinToString("\n"),
                    after = LOG.joinToString("\n") { "$it." },
                    path = "install.sh",
                    showLineNumbers = false,
                    maxLines = 4,
                )
                NockerlDiff(before = "a,b\r\n1,2\r\n", after = "a,b\n1,2\n", path = "data.csv", size = SLIM)
                NockerlDiff(before = "", after = "0,\n".repeat(5_001), path = "big.json", size = SLIM, maxLines = 2)
            }
        }
    }
}

/** Twice as large. */
@ShowkaseComposable(name = "Diff · Large font", group = GROUP)
@Preview
@Composable
fun GalleryDiffLargeFont() {
    val density = LocalDensity.current
    CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale = 2f)) {
        ChatStage {
            NockerlMessage(from = AGENT) {
                NockerlDiff(
                    before = LOG.take(12).joinToString("\n"),
                    after = LATE.take(12).joinToString("\n"),
                    path = "src/net/run.log",
                    language = "text",
                )
            }
        }
    }
}

private const val PATH = "app/src/main/kotlin/com/nockerl/app/net/Backoff.kt"

private val BEFORE =
    """
    package com.nockerl.app.net

    /** Exponential backoff for SSE reconnects. */
    fun nextDelay(attempt: Int): Long {
        val base = minOf(15_000L, 1_000L shl attempt)
        return base
    }

    fun shouldRetry(code: Int): Boolean = code in 500..599
    """.trimIndent()

private val AFTER =
    """
    package com.nockerl.app.net

    import kotlin.random.Random

    /** Exponential backoff for SSE reconnects, capped + jittered. */
    fun nextDelay(attempt: Int): Long {
        val base = minOf(30_000L, 1_000L shl attempt)
        return base + Random.nextLong(250)
    }

    fun shouldRetry(code: Int): Boolean = code in 500..599
    """.trimIndent()

private val STREAM =
    """
    import { Hono } from 'hono';

    const app = new Hono();

    app.get('/stream', (c) => {
      const id = c.req.query('label');
      const since = Number(c.req.query('since') ?? 0);
      return streamSSE(c, async (sse) => {
        for await (const ev of bus.subscribe(id, since)) {
          await sse.writeSSE({ data: JSON.stringify(ev) });
        }
      });
    });

    export default app;
    """.trimIndent()

private val LOG = List(40) { "line ${it + 1}" }
private val LATE = LOG.mapIndexed { index, line -> if (index == 10 || index == 25) "$line, late" else line }

private val PATCH =
    listOf(
        NockerlDiffLine(SAME, "const wait = 1000;", before = 118, after = 118),
        NockerlDiffLine(REMOVED, "await sleep(wait);"),
        NockerlDiffLine(ADDED, "await sleep(Math.min(wait, 30_000));"),
        NockerlDiffLine(SAME, "return next();", before = 1204, after = 1204),
        NockerlDiffLine(ADDED, "// The server needs its rest."),
    )
