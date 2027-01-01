package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSession
import com.dizyx.nockerl.design.components.NockerlSessionChipsBar
import com.dizyx.nockerl.design.components.NockerlSessionPanel
import com.dizyx.nockerl.design.components.NockerlSessionState
import com.dizyx.nockerl.design.components.NockerlTextArea
import com.dizyx.nockerl.design.components.NockerlTool
import com.dizyx.nockerl.design.components.nockerlPanelRow
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.ThemeMode
import kotlin.math.abs

internal data class ForkRowDef(
    val id: String,
    val name: String,
    val text: String,
)

internal val FORK_THREE_ROWS =
    listOf(
        ForkRowDef("one", "South Ridge", "Check the rain gauge along the south ridge"),
        ForkRowDef("two", "East Fence", "Read the soil sensors by the east fence"),
        ForkRowDef("three", "Cistern", "Check the valve on the lower cistern"),
    )

internal val FORK_FOUR_ROWS =
    listOf(
        ForkRowDef("r1", "North Meadow", "Check north meadow sensors"),
        ForkRowDef("r2", "South Ridge", "Check south ridge rain gauge"),
        ForkRowDef("r3", "West Cistern", "Check west cistern level"),
        ForkRowDef("r4", "East Fence", "Check east fence moisture"),
    )

internal fun forkBaseSessions(): List<NockerlSession> =
    listOf(
        NockerlSession("main", "Main", NockerlSessionState.WORKS, context = 0.44f),
        NockerlSession("meadow", "Meadow", NockerlSessionState.NEW, context = 0.31f),
        NockerlSession("hut", "North Hut", NockerlSessionState.RESTS, context = 0.22f),
    )

@Composable
internal fun ForkFieldRow(
    row: ForkRowDef,
    modifier: Modifier = Modifier,
) {
    NockerlTextArea(
        value = row.text,
        onValueChange = {},
        label = row.name,
        showLabel = false,
        minLines = 1,
        maxLines = 4,
        restLines = 2,
        onMic = {},
        modifier = modifier.testTag("row-${row.id}").nockerlPanelRow(row.id),
    )
}

@Composable
internal fun ForkTestStage(
    sessions: List<NockerlSession>,
    open: String = "meadow",
    onOpen: (String) -> Unit = {},
    panelOpen: Boolean,
    panelAbout: String? = if (panelOpen) open else null,
    onPanelClose: () -> Unit = {},
    rows: List<ForkRowDef> = FORK_THREE_ROWS.take(2),
    isWide: Boolean = false,
    tools: List<NockerlTool> = emptyList(),
    panelFreeBelow: Dp = 96.dp,
    panelContent: (@Composable () -> Unit)? = null,
) {
    NockerlTheme(mode = ThemeMode.DARK) {
        Box(
            Modifier
                .fillMaxSize()
                .background(LocalNockerlColors.current.chatBg)
                .padding(12.dp),
            contentAlignment = Alignment.TopCenter,
        ) {
            NockerlSessionChipsBar(
                sessions = sessions,
                open = open,
                onOpen = onOpen,
                title = "Greenhouse",
                onAdd = {},
                tools = tools,
                modifier = Modifier.testTag("bar"),
                panelAbout = panelAbout,
                onPanelClose = onPanelClose,
                panelFreeBelow = panelFreeBelow,
                panel =
                    if (panelOpen) {
                        {
                            if (panelContent != null) {
                                panelContent()
                            } else {
                                NockerlSessionPanel(title = "Fork", onStart = {}, page = "fork") {
                                    if (isWide && rows.size >= 2) {
                                        Row(
                                            Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(Space.space3),
                                        ) {
                                            for (r in rows.take(2)) ForkFieldRow(r, Modifier.weight(1f))
                                        }
                                        for (r in rows.drop(2)) ForkFieldRow(r, Modifier.fillMaxWidth())
                                    } else {
                                        for (r in rows) ForkFieldRow(r, Modifier.fillMaxWidth())
                                    }
                                }
                            }
                        }
                    } else {
                        null
                    },
            )
        }
    }
}

internal fun countDiffPixels(
    a: Bitmap,
    b: Bitmap,
    area: Rect,
    tolerance: Int,
): Int {
    val x0 = area.left.toInt().coerceIn(0, a.width - 1)
    val y0 = area.top.toInt().coerceIn(0, a.height - 1)
    val x1 = area.right.toInt().coerceIn(x0, a.width)
    val y1 = area.bottom.toInt().coerceIn(y0, a.height)
    var diffs = 0
    for (y in y0 until y1) {
        for (x in x0 until x1) {
            val pa = a.getPixel(x, y)
            val pb = b.getPixel(x, y)
            val d =
                maxOf(
                    abs(((pa shr 16) and 0xFF) - ((pb shr 16) and 0xFF)),
                    abs(((pa shr 8) and 0xFF) - ((pb shr 8) and 0xFF)),
                    abs((pa and 0xFF) - (pb and 0xFF)),
                )
            if (d > tolerance) diffs++
        }
    }
    return diffs
}

internal fun isColorClose(
    a: Int,
    b: Int,
    tol: Int,
): Boolean =
    abs(((a shr 16) and 0xFF) - ((b shr 16) and 0xFF)) <= tol &&
        abs(((a shr 8) and 0xFF) - ((b shr 8) and 0xFF)) <= tol &&
        abs((a and 0xFF) - (b and 0xFF)) <= tol
