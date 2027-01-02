package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

/**
 * One value and its name in a row that opens in a large card.
 *
 * @property value what stands above: a number such as "12,300", words such as "Off", or several lines separated by newlines.
 * @property label what it is, small and gray below the value, such as "requests".
 */
@Immutable
data class NockerlWidgetRowDetail(
    val value: String,
    val label: String,
)

/** How the button of an open row is doing, or how its last run went. */
enum class NockerlWidgetRowActionState {
    /** It runs right now: the button shows the ring and cannot be pressed again. */
    RUNS,

    /** It finished: a gray check and the result stand beside the button. */
    DONE,

    /** It failed: a red cross and the error message stand beside the button. */
    FAILED,
}

/**
 * The one button in a row that opens in a large card.
 *
 * @property label what the button says, such as "Empty the cache".
 * @property state controlled state when the app tracks the run itself.
 * @property result words beside the button for a controlled [DONE][NockerlWidgetRowActionState.DONE] or
 *   [FAILED][NockerlWidgetRowActionState.FAILED] state, such as "Emptied just now".
 * @property onRun runs at once when pressed. Returns the words shown beside the button when done, or throws the error message.
 */
@Immutable
data class NockerlWidgetRowAction(
    val label: String,
    val state: NockerlWidgetRowActionState? = null,
    val result: String? = null,
    val onRun: (suspend () -> String?)? = null,
)

/**
 * One row of a [NockerlWidgetRows].
 *
 * Where the color of its [state] stands depends on what else is there. A row without a sign of its own begins with the one of
 * its state, one with a sign ends with it, and one that has a sign and an [end] gives both the color.
 *
 * @property id what it is, different from all others.
 * @property name what it is called. A long name ends with three dots.
 * @property sign what stands in front of it.
 * @property says a second line below the name, small and gray: where it belongs, or when it was.
 * @property end what stands at its end, small and gray, such as "4 min".
 * @property state how it is doing.
 * @property values small mountains, one for each number, from left to right. Behind a sign they take the place of the words, and
 *   only a screen reader hears the name. Without a sign they stand below the name.
 * @property canOpen with `false` it leads nowhere, and is no button when all others are.
 * @property external it leads to another website: the name gets a small sign behind it, and what `onOpen` opens is the page of
 *   that site. Without `onOpen` it draws nothing.
 * @property details pairs of a value and its name shown when the row opens in a large card. Ignored in smaller cards.
 * @property action one button shown below the pairs when the row opens in a large card. Ignored in smaller cards.
 */
@Immutable
data class NockerlWidgetRow(
    val id: String,
    val name: String,
    val sign: NockerlWidgetSign? = null,
    val says: String? = null,
    val end: String? = null,
    val state: NockerlWidgetState? = null,
    val values: List<Number>? = null,
    val canOpen: Boolean = true,
    val external: Boolean = false,
    val details: List<NockerlWidgetRowDetail> = emptyList(),
    val action: NockerlWidgetRowAction? = null,
)

/**
 * A short list in a card: a sign, a name, and what stands at its end. For who works, for what waits, for services, keys and
 * pull requests.
 *
 * With a height, such as the one of a card, the rows share it. Are there more than have room, the last line says how many, so
 * none is ever cut off. In a tall card with fewer than five, they begin at the top. Without a height, the list is as high as
 * its rows.
 *
 * In a large card, a row with [details][NockerlWidgetRow.details] or an [action][NockerlWidgetRow.action] ends in a small gray
 * arrow and opens in place with a tap, one at a time, while a graph above the list makes room.
 *
 * ```
 * NockerlWidgetRows(
 *     rows = listOf(
 *         NockerlWidgetRow("web", "Website", state = NockerlWidgetState.DONE, end = "5 hours"),
 *         NockerlWidgetRow("mail", "Mail", state = NockerlWidgetState.FAILED, end = "4 min"),
 *     ),
 *     contentDescription = "Services",
 * )
 * ```
 *
 * @param rows from the top to the bottom.
 * @param modifier for the list. It is as wide as its place. In a card, `Modifier.fillMaxHeight()` gives it all of the height.
 * @param lines with 2, a name may take two lines.
 * @param more how many there are besides these. The last line counts them with the ones that have no room.
 * @param onOpen makes every row a button, and is called with the [id][NockerlWidgetRow.id] of the one that somebody has tapped.
 *   Rows that open in place do not call this.
 * @param contentDescription what a screen reader calls the list, such as "Who works right now".
 * @param open controlled [id][NockerlWidgetRow.id] of the row that is open in a large card, or `null` when all are closed.
 *   Used when [onOpenChange] is non-null.
 * @param defaultOpen the row that starts open when uncontrolled.
 * @param onOpenChange called with the [id][NockerlWidgetRow.id] of the row that opened, or `null` when it closed.
 */
@Composable
fun NockerlWidgetRows(
    rows: List<NockerlWidgetRow>,
    modifier: Modifier = Modifier,
    lines: Int = 1,
    more: Int = 0,
    onOpen: ((id: String) -> Unit)? = null,
    contentDescription: String? = null,
    open: String? = null,
    defaultOpen: String? = null,
    onOpenChange: ((id: String?) -> Unit)? = null,
) {
    val its = rows.map { if (it.sign is NockerlWidgetSign.Word) it.copy(sign = it.sign.known()) else it }
    val hasValues = rows.any { it.values != null }
    val isLarge = LocalWidgetIsLarge.current
    val shape = LocalWidgetShape.current
    val canExpandRows = isLarge && (shape == null || shape == NockerlWidgetShape.LARGE)
    val hasExpandable = canExpandRows && rows.any { it.hasMore() }
    // With a second line below a name, or with mountains, everything is a little further apart.
    val isWide = hasValues || rows.any { it.says != null }

    val isControlled = onOpenChange != null
    var internalOpen by rememberSaveable { mutableStateOf(defaultOpen) }
    var wasExpandable by remember { mutableStateOf(canExpandRows) }
    LaunchedEffect(canExpandRows) {
        if (wasExpandable && !canExpandRows) internalOpen = null
        wasExpandable = canExpandRows
    }
    val rawOpen = if (isControlled) open else internalOpen
    val openId =
        rawOpen?.takeIf { id -> canExpandRows && rows.any { it.id == id && it.hasMore() } }
    val latestOpenId by rememberUpdatedState(openId)
    val latestRows by rememberUpdatedState(rows)
    val latestOnOpenChange by rememberUpdatedState(onOpenChange)

    // Action runs live here (outside the collapsible panel) so closing a row never cancels or loses an in-flight run.
    val scope = rememberCoroutineScope()
    val runs = remember { mutableStateMapOf<String, WidgetRowRun>() }
    val token = remember { mutableIntStateOf(0) }
    var closedNotice by remember { mutableStateOf<Pair<String, String>?>(null) }

    LaunchedEffect(openId) {
        if (openId != null && closedNotice?.first == openId) closedNotice = null
    }

    LaunchedEffect(rows) {
        val stale =
            runs.entries.mapNotNull { (id, entry) ->
                if (entry !is WidgetRowRun.Finished) return@mapNotNull null
                val row = rows.find { it.id == id }
                if (row == null || row.numbersFingerprint() != entry.numbers) id else null
            }
        for (id in stale) {
            runs.remove(id)
            if (closedNotice?.first == id) closedNotice = null
        }
    }

    fun triggerRun(rowId: String) {
        val row = latestRows.find { it.id == rowId } ?: return
        val action = row.action ?: return
        if (action.state != null) {
            if (action.state != NockerlWidgetRowActionState.RUNS && action.onRun != null) {
                scope.launch {
                    try {
                        action.onRun.invoke()
                    } catch (e: CancellationException) {
                        throw e
                    } catch (_: Exception) {
                        // The app controls the state and shows any error itself.
                    }
                }
            }
            return
        }
        if (runs[rowId] is WidgetRowRun.Runs) return
        val fn = action.onRun ?: return
        val myToken = ++token.intValue
        runs[rowId] = WidgetRowRun.Runs(myToken)
        if (closedNotice?.first == rowId) closedNotice = null
        scope.launch {
            val outcome: Pair<NockerlWidgetRowActionState, String> =
                try {
                    NockerlWidgetRowActionState.DONE to (fn() ?: "")
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    val message = e.message?.takeIf { it.isNotEmpty() } ?: "That did not work."
                    NockerlWidgetRowActionState.FAILED to message
                }
            val current = runs[rowId]
            if (current !is WidgetRowRun.Runs || current.token != myToken) return@launch
            val latest = latestRows.find { it.id == rowId }
            val (state, message) = outcome
            if (latest == null || (state == NockerlWidgetRowActionState.DONE && message.isEmpty())) {
                runs.remove(rowId)
            } else {
                runs[rowId] = WidgetRowRun.Finished(state, message, latest.numbersFingerprint())
            }
            if (latest != null && message.isNotEmpty() && latestOpenId != rowId) {
                closedNotice = rowId to message
            }
        }
    }

    CardRows(
        ids = rows.map { it.id },
        modifier = modifier.listOf(contentDescription),
        more = more,
        above = if (hasValues) ABOVE_VALUES else ABOVE,
        look = if (hasValues) RowsLook.Grows(its.map { it.most() }, beyond = VALUES_AROUND) else RowsLook.Words,
    ) { i, place ->
        val row = its[i]
        val rowExpands = canExpandRows && row.hasMore()
        val own = runs[row.id]
        val controlled = row.action?.state != null
        val runState =
            when {
                controlled -> row.action.state
                own is WidgetRowRun.Runs -> NockerlWidgetRowActionState.RUNS
                own is WidgetRowRun.Finished && own.numbers == row.numbersFingerprint() -> own.state
                else -> null
            }
        val runResult =
            when {
                controlled -> row.action.result
                own is WidgetRowRun.Finished && own.numbers == row.numbersFingerprint() -> own.result
                else -> null
            }
        val isOpen = rowExpands && openId == row.id
        WidgetRow(
            row = row,
            lines = lines,
            hasValues = hasValues,
            isWide = isWide,
            isLarge = isLarge,
            hasHairline = isLarge && i > 0,
            onOpen = onOpen?.takeIf { !rowExpands && rows[i].canOpen },
            modifier = place,
            canExpand = rowExpands,
            reserveChevron = hasExpandable,
            isOpen = isOpen,
            onToggle =
                if (rowExpands) {
                    {
                        val next = if (latestOpenId == row.id) null else row.id
                        if (!isControlled) internalOpen = next
                        latestOnOpenChange?.invoke(next)
                    }
                } else {
                    null
                },
            runState = runState,
            runResult = runResult,
            onRun = if (rowExpands && row.action != null) ({ triggerRun(row.id) }) else null,
            closedNotice = if (!isOpen && closedNotice?.first == row.id) closedNotice?.second else null,
        )
    }
}

private sealed interface WidgetRowRun {
    data class Runs(
        val token: Int,
    ) : WidgetRowRun

    data class Finished(
        val state: NockerlWidgetRowActionState,
        val result: String,
        val numbers: String,
    ) : WidgetRowRun
}

private fun NockerlWidgetRow.hasMore(): Boolean = details.isNotEmpty() || action != null

private fun NockerlWidgetRow.numbersFingerprint(): String =
    (listOf(says.orEmpty(), end.orEmpty()) + details.map { it.value }).joinToString("\u0000")

/** What a screen reader calls a list, before it comes to what is in it. */
internal fun Modifier.listOf(name: String?): Modifier =
    semantics {
        isTraversalGroup = true
        if (name != null) contentDescription = name
    }

/** How high a row with mountains may be. Below a name they need more room. */
private fun NockerlWidgetRow.most() = if (values != null && sign == null) 96.dp else 76.dp

/** Free above the first row. The mountains have the room around them already. */
private val ABOVE = 6.dp
private val ABOVE_VALUES = 2.dp
