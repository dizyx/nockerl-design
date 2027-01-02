package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlHarness
import com.dizyx.nockerl.design.components.NockerlJumpToLatest
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom
import com.dizyx.nockerl.design.components.NockerlRunsOn
import com.dizyx.nockerl.design.components.NockerlSession
import com.dizyx.nockerl.design.components.NockerlSessionChip
import com.dizyx.nockerl.design.components.NockerlSessionChipsBar
import com.dizyx.nockerl.design.components.NockerlSessionState.ASKS
import com.dizyx.nockerl.design.components.NockerlSessionState.FAILED
import com.dizyx.nockerl.design.components.NockerlSessionState.NEW
import com.dizyx.nockerl.design.components.NockerlSessionState.RESTS
import com.dizyx.nockerl.design.components.NockerlSessionState.WORKS
import com.dizyx.nockerl.design.components.NockerlTool
import com.dizyx.nockerl.design.tokens.LocalNockerlColors

/** How a session can be doing, and how full its context can be. The rings stand still in a picture. */
@OptIn(ExperimentalLayoutApi::class)
@ShowkaseComposable(name = "SessionChip · States", group = GROUP)
@Preview
@Composable
fun GallerySessionChips() {
    GalleryGroupFullWidth {
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            for (session in GreenhouseSessions + Odd) {
                NockerlSessionChip(session, selected = session.id == "main", onClick = {})
            }
        }
    }
}

/**
 * On a phone it is as wide as it can be, and tasks and files are only signs. The hand says that somebody waits further
 * on. What the open one runs on stands in the lower edge.
 */
@ShowkaseComposable(name = "SessionChipsBar · 411dp", group = GROUP)
@Preview
@Composable
fun GallerySessionChipsBar() =
    OnTheGround {
        Bar(withLeft(0.8f))
        Bar(withLeft(0.12f).take(3), open = "pm", tool = "tasks")
        Bar(withLeft(0f).take(1))
        NockerlSessionChipsBar(GreenhouseSessions.take(2), "pm", {})
    }

/** With more room, tasks and files have their words. One of them is open. */
@ShowkaseComposable(name = "SessionChipsBar · 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GallerySessionChipsBarWide() =
    OnTheGround {
        Bar(withLeft(0.8f).take(3), tool = "tasks")
        Bar(withLeft(0.12f))
        Bar(GreenhouseSessions.take(1))
    }

/** Single short sessions whose pill widens to fit the edge label with 35dp on each side and centered chips. */
@ShowkaseComposable(name = "SessionChipsBar · Wide edge 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GallerySessionChipsBarWideEdge() = WideEdgeBars()

/** The same on a phone, where the pill is already full width. */
@ShowkaseComposable(name = "SessionChipsBar · Wide edge 411dp", group = GROUP)
@Preview
@Composable
fun GallerySessionChipsBarWideEdgePhone() = WideEdgeBars()

@Composable
private fun WideEdgeBars() =
    OnTheGround {
        NockerlSessionChipsBar(
            sessions =
                listOf(
                    NockerlSession(
                        "primary",
                        "Primary",
                        RESTS,
                        context = 0.25f,
                        runsOn = NockerlRunsOn("Large 2.1", "Personal 1", Star),
                    ),
                ),
            open = "primary",
            onOpen = {},
            onAdd = {},
            onHold = {},
        )
        NockerlSessionChipsBar(
            sessions =
                listOf(
                    NockerlSession(
                        "pm",
                        "PM",
                        RESTS,
                        context = 0.25f,
                        runsOn = NockerlRunsOn("Large 2.1", "Personal 1", Star),
                    ),
                ),
            open = "pm",
            onOpen = {},
            title = "Greenhouse",
            onTitle = {},
            onAdd = {},
            onHold = {},
        )
        NockerlSessionChipsBar(
            sessions =
                listOf(
                    NockerlSession(
                        "local",
                        "Local",
                        RESTS,
                        context = 0.25f,
                        runsOn = NockerlRunsOn("Mountain-Fast-4.1", "Personal 1", Star),
                    ),
                ),
            open = "local",
            onOpen = {},
            onAdd = {},
            onHold = {},
        )
    }

/** All five states with harness logos in the pill on a closed phone. */
@ShowkaseComposable(name = "SessionChipsBar · Harness 443dp", group = GROUP, widthDp = 443)
@Preview(widthDp = 443)
@Composable
fun GallerySessionChipsBarHarness() =
    OnTheGround {
        val sessions = harnessSessions()
        Bar(sessions, open = "pm")
        NockerlSessionChipsBar(
            sessions = sessions,
            open = "pm",
            onOpen = {},
            title = "Greenhouse",
            onTitle = {},
            onAdd = {},
            onHold = {},
        )
    }

/** All five states with harness logos in the pill with more room. */
@ShowkaseComposable(name = "SessionChipsBar · Harness 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GallerySessionChipsBarHarnessWide() =
    OnTheGround {
        val sessions = harnessSessions()
        Bar(sessions, open = "pm")
        NockerlSessionChipsBar(
            sessions = sessions,
            open = "pm",
            onOpen = {},
            title = "Greenhouse",
            onTitle = {},
            onAdd = {},
            onHold = {},
        )
    }

/** The way back to the newest message, above the end of a chat, and with letters twice as large. */
@ShowkaseComposable(name = "JumpToLatest", group = GROUP)
@Preview
@Composable
fun GalleryJumpToLatest() =
    OnTheGround {
        Box(contentAlignment = Alignment.BottomCenter) {
            NockerlMessage(from = NockerlMessageFrom.AGENT) { Text(READ_AGAIN) }
            NockerlJumpToLatest(onClick = {}, Modifier.padding(bottom = 16.dp), count = 3)
        }
        val density = LocalDensity.current
        for (scale in listOf(1f, 2f)) {
            CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale = scale)) {
                Row(horizontalArrangement = Arrangement.spacedBy(24.dp)) {
                    for (count in listOf(0, 1, 28, 100)) NockerlJumpToLatest(onClick = {}, count = count)
                }
            }
        }
    }

private const val READ_AGAIN =
    "The seeds want about 18 degrees, day and night, and they don’t like it when the ground dries out in between. " +
        "The first leaves come after ten days. From then on, the lamp belongs a little higher every evening."

/** All of them run on the same account, and so much of its budget is left. */
internal fun withLeft(left: Float) =
    GreenhouseSessions.map { it.copy(runsOn = NockerlRunsOn("Large 2.1", "Personal 2", Cloud, left, until = "7 AM")) }

private val Cloud = drawing("M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z", thick = 1.75f)
private val Star = drawing("M12 6v12M17.2 9 6.8 15M6.8 9l10.4 6", thick = 2f)

@Composable
private fun OnTheGround(content: @Composable () -> Unit) =
    NockerlFacetedBackground(animate = false) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 20.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) { content() }
    }

@Composable
internal fun Bar(
    sessions: List<NockerlSession>,
    modifier: Modifier = Modifier,
    open: String = "main",
    tool: String? = null,
) = NockerlSessionChipsBar(
    sessions = sessions,
    open = open,
    onOpen = {},
    modifier = modifier,
    title = "Greenhouse",
    onTitle = {},
    onAdd = {},
    onHold = {},
    tools = GreenhouseTools,
    tool = tool,
)

internal val GreenhouseSessions =
    listOf(
        NockerlSession("main", "Main", WORKS, context = 0.34f),
        NockerlSession("pm", "PM", NEW, context = 0.22f),
        NockerlSession("b1", "Builder 1", WORKS, context = 0.72f, subagents = 2),
        NockerlSession("b2", "Builder 2", ASKS, context = 0.12f),
        NockerlSession("review", "Review", RESTS, context = 0.91f),
        NockerlSession("night", "Night", FAILED, context = 0.5f),
    )

/** Nobody knows how full the first one is, and the other one has a name that is too long. */
private val Odd =
    listOf(
        NockerlSession("old", "An old one"),
        NockerlSession("long", "Everything about the rain of last summer", WORKS, context = 0.6f, subagents = 12),
    )

internal val GreenhouseTools =
    listOf(
        NockerlTool(
            "tasks",
            "Tasks",
            drawing("m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8", thick = 1.5f),
            count = 5,
        ),
        NockerlTool(
            id = "files",
            label = "Files",
            icon =
                drawing(
                    "M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4" +
                        "a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z",
                    thick = 1.5f,
                ),
        ),
    )

internal val FlakeLogo: ImageVector =
    coloredDrawing(
        "M8 1.5v13M2.4 4.75l11.2 6.5M13.6 4.75l-11.2 6.5M6.2 3.2 8 4.8l1.8-1.6M6.2 12.8 8 11.2l1.8 1.6",
        color = Color(0xFF5B9BD5),
        thick = 1.5f,
    )

internal val LeafLogo: ImageVector =
    coloredDrawing(
        "M3 13 4.5 6.5 13 3 9.5 11.5 3 13ZM3 13 10.5 5.5",
        color = Color(0xFF5AA678),
        thick = 1.6f,
    )

@Composable
internal fun peaksLogo(): ImageVector {
    val colors = LocalNockerlColors.current
    val dark = colors.canvas.luminance() < 0.5f
    val left = if (dark) Color(0xFFD4DAE2) else Color(0xFF4B5563)
    val center = if (dark) Color(0xFFF3F6FA) else Color(0xFF1F2937)
    val right = if (dark) Color(0xFFA0AABB) else Color(0xFF6B7280)
    return ImageVector
        .Builder(defaultWidth = 16.dp, defaultHeight = 16.dp, viewportWidth = 16f, viewportHeight = 16f)
        .addPath(PathParser().parsePathString("M1 12 L5 5 L9 12 Z").toNodes(), fill = SolidColor(left))
        .addPath(PathParser().parsePathString("M4 12 L8.5 3 L13 12 Z").toNodes(), fill = SolidColor(center))
        .addPath(PathParser().parsePathString("M8.5 12 L12 6 L15 12 Z").toNodes(), fill = SolidColor(right))
        .addPath(
            PathParser().parsePathString("M1 13.5 H15").toNodes(),
            stroke = SolidColor(colors.accentPrimary),
            strokeLineWidth = 1.5f,
            strokeLineCap = StrokeCap.Round,
        ).build()
}

@Composable
internal fun harnessSessions(): List<NockerlSession> {
    val runsOn = NockerlRunsOn("Large 2.1", "Personal 2", Cloud, left = 0.7f, until = "7 AM")
    val flake = NockerlHarness("Flake", FlakeLogo)
    val leaf = NockerlHarness("Leaf", LeafLogo)
    val peaks = NockerlHarness("Nockerl", peaksLogo())
    return listOf(
        NockerlSession("pm", "PM", WORKS, context = 0.34f, runsOn = runsOn, harness = flake),
        NockerlSession("b1", "Builder 1", WORKS, context = 0.72f, subagents = 2, runsOn = runsOn, harness = leaf),
        NockerlSession("b2", "Builder 2", ASKS, context = 0.12f, runsOn = runsOn, harness = leaf),
        NockerlSession("local", "Local", NEW, context = 0.5f, runsOn = runsOn, harness = peaks),
        NockerlSession("review", "Review", RESTS, context = 0.2f, runsOn = runsOn, harness = flake),
        NockerlSession("night", "Night", FAILED, context = 0.5f, runsOn = runsOn, harness = leaf),
    )
}

internal fun coloredDrawing(
    path: String,
    color: Color,
    thick: Float = 1.8f,
): ImageVector =
    ImageVector
        .Builder(defaultWidth = 16.dp, defaultHeight = 16.dp, viewportWidth = 16f, viewportHeight = 16f)
        .addPath(
            pathData = PathParser().parsePathString(path).toNodes(),
            stroke = SolidColor(color),
            strokeLineWidth = thick,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        ).build()
