package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.max
import kotlin.math.min

/** A pair with multiple lines or a long text gets a full line of its own below the short ones. */
internal fun isLongDetail(detail: NockerlWidgetRowDetail): Boolean =
    '\n' in detail.value || detail.value.length > LONG_DETAIL_CHARS || detail.label.length > LONG_DETAIL_CHARS

/** What an open row reveals below its name: pairs of a value and its name, and one optional button with its live outcome. */
@Composable
internal fun WidgetRowPanel(
    details: List<NockerlWidgetRowDetail>,
    action: NockerlWidgetRowAction?,
    runState: NockerlWidgetRowActionState?,
    runResult: String?,
    onRun: (() -> Unit)?,
    isInteractive: Boolean,
    modifier: Modifier = Modifier,
) {
    val shortPairs = remember(details) { details.filterNot(::isLongDetail) }
    val longPairs = remember(details) { details.filter(::isLongDetail) }
    Column(
        modifier =
            modifier
                .fillMaxWidth()
                .padding(bottom = PANEL_BOTTOM)
                .then(if (isInteractive) Modifier else Modifier.focusProperties { canFocus = false }),
        verticalArrangement = Arrangement.spacedBy(PANEL_GAP),
    ) {
        if (shortPairs.isNotEmpty() || longPairs.isNotEmpty()) {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(Space.space3),
            ) {
                if (shortPairs.isNotEmpty()) {
                    InRows(ShortPairsLayout, modifier = Modifier.fillMaxWidth()) {
                        for (pair in shortPairs) DetailPair(pair, isLong = false)
                    }
                }
                for (pair in longPairs) DetailPair(pair, isLong = true)
            }
        }
        if (action != null) {
            RowActionBar(
                action = action,
                runState = runState,
                runResult = runResult,
                onRun = onRun,
                isInteractive = isInteractive,
            )
        }
    }
}

@Composable
private fun DetailPair(
    detail: NockerlWidgetRowDetail,
    isLong: Boolean,
) {
    val colors = LocalNockerlColors.current
    val valueStyle = if (isLong) cardWords() else pairValueStyle()
    Column(
        modifier =
            Modifier
                .then(if (isLong) Modifier.fillMaxWidth() else Modifier)
                .semantics(mergeDescendants = true) {},
    ) {
        Text(
            text = detail.value,
            color = colors.onCard,
            style = valueStyle,
        )
        Text(
            text = detail.label,
            color = colors.onCardMuted,
            style = cardSmall(),
        )
    }
}

@Composable
private fun RowActionBar(
    action: NockerlWidgetRowAction,
    runState: NockerlWidgetRowActionState?,
    runResult: String?,
    onRun: (() -> Unit)?,
    isInteractive: Boolean,
) {
    val colors = LocalNockerlColors.current
    val isRunning = runState == NockerlWidgetRowActionState.RUNS
    val hasResult =
        (runState == NockerlWidgetRowActionState.DONE || runState == NockerlWidgetRowActionState.FAILED) &&
            !runResult.isNullOrEmpty()
    val view = LocalView.current
    InRows(ActionBarLayout, modifier = Modifier.fillMaxWidth()) {
        CompositionLocalProvider(LocalInCardChrome provides view) {
            NockerlButton(
                text = action.label,
                onClick = { if (isInteractive) onRun?.invoke() },
                variant = NockerlButtonVariant.SECONDARY,
                size = NockerlButtonSize.SM,
                enabled = isInteractive && !isRunning,
                leadingContent = if (isRunning) ({ TurningRing(LocalContentColor.current, RING_SIZE) }) else null,
            )
        }
        Box(modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite }) {
            if (hasResult) {
                val state =
                    if (runState == NockerlWidgetRowActionState.FAILED) {
                        NockerlWidgetState.FAILED
                    } else {
                        NockerlWidgetState.DONE
                    }
                Row(
                    horizontalArrangement = Arrangement.spacedBy(STATUS_GAP),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    StateSign(state, STATUS_SIGN.grownWith(12.sp), SignLine.THIN)
                    Text(
                        text = runResult,
                        color = if (state == NockerlWidgetState.FAILED) colors.onCardError else colors.onCardMuted,
                        style = cardSmall(),
                    )
                }
            }
        }
    }
}

/** Scrolls the enclosing large card's scroll container just far enough to keep the open row in sight. */
internal fun scrollOpenRowIntoView(
    host: WidgetScrollHost?,
    rowCoords: LayoutCoordinates?,
    fadePx: Float,
) {
    if (host == null || rowCoords == null || !rowCoords.isAttached) return
    val viewport = host.viewport?.takeIf { it.isAttached } ?: return
    val scroll = host.state
    if (scroll.maxValue <= 0 || scroll.maxValue == Int.MAX_VALUE) return
    val bounds = viewport.localBoundingBoxOf(rowCoords, clipBounds = false)
    val viewTop = host.pinnedTopPx.toFloat()
    val viewBottom = viewport.size.height.toFloat()
    val viewH = (viewBottom - viewTop).coerceAtLeast(0f)
    val pad = min(fadePx, max(0f, (viewH - bounds.height) / 2f))
    if (bounds.bottom > viewBottom - pad) {
        val want = bounds.bottom - (viewBottom - pad)
        val maxUp = max(0f, bounds.top - (viewTop + pad))
        val by = min(want, maxUp)
        if (by > 0.5f) scroll.dispatchRawDelta(by)
    } else if (bounds.top < viewTop + pad) {
        scroll.dispatchRawDelta(bounds.top - (viewTop + pad))
    }
}

@Composable
private fun pairValueStyle(): TextStyle =
    cardWords().copy(
        fontSize = 16.sp,
        lineHeight = 20.sp,
        fontWeight = FontWeight.Light,
        fontFeatureSettings = "tnum",
    )

private val ShortPairsLayout = RowsLayout(gap = Space.space8, betweenRows = Space.space3, fills = true)
private val ActionBarLayout = RowsLayout(gap = Space.space3, betweenRows = Space.space2, fills = true)

private const val LONG_DETAIL_CHARS = 18
private val PANEL_GAP = Space.space1
private val PANEL_BOTTOM = Space.space1
private val RING_SIZE = 14.dp
private val STATUS_GAP = 6.dp
private val STATUS_SIGN = 14.dp
