package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.ime
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import kotlinx.coroutines.flow.first

/** What an entry of a [NockerlMenu] is. */
enum class NockerlMenuItemKind {
    /** It does something, and the menu closes. */
    ACTION,

    /** It can be on or off. The menu stays open, so that somebody can change several of them. */
    CHECKBOX,

    /** Only one of them is on. The menu closes. */
    RADIO,
}

/**
 * An entry of a [NockerlMenu].
 *
 * @property id names the entry.
 * @property label the words of the entry.
 * @property icon a sign before them.
 * @property shortcut the keys that do the same, at the end of the entry. They are only words: the app listens for them by
 *   itself.
 * @property kind [CHECKBOX][NockerlMenuItemKind.CHECKBOX] and [RADIO][NockerlMenuItemKind.RADIO] have a check in front of them.
 * @property danger red, for something that takes something away.
 * @property enabled with `false` one sees the entry, but nobody can choose it.
 * @property submenu more entries, in a list that this one opens below itself.
 * @property sectionAbove a heading above it.
 * @property dividerAbove a line above it.
 * @property count how many there are, in cyan at its end: "Only new" with a 4.
 */
@Immutable
data class NockerlMenuItem(
    val id: String,
    val label: String,
    val icon: ImageVector? = null,
    val shortcut: String? = null,
    val kind: NockerlMenuItemKind = NockerlMenuItemKind.ACTION,
    val danger: Boolean = false,
    val enabled: Boolean = true,
    val submenu: List<NockerlMenuItem> = emptyList(),
    val sectionAbove: String? = null,
    val dividerAbove: Boolean = false,
    val count: Int? = null,
)

/**
 * What opens at a button that has more to do: its entries, with signs, checks, headings, and lists that open below an entry.
 *
 * ```
 * var isOpen by remember { mutableStateOf(false) }
 *
 * NockerlMenu(
 *     expanded = isOpen,
 *     onDismissRequest = { isOpen = false },
 *     items = actions,
 *     onActivate = { run(it.id) },
 * ) {
 *     NockerlIconButton(Icons.Filled.MoreVert, "Session actions", onClick = { isOpen = true })
 * }
 * ```
 *
 * - **It stands below its button,** or above it when it has more room there. It never leaves the part of the screen that one
 *   sees, and scrolls when it has too little room. When the button moves, the menu goes along: at a message box above the
 *   keyboard, for example, which goes down when the keyboard does.
 * - **For something large that somebody presses for a moment,** like a message, take [atFinger].
 * - **"Back" closes one thing after the other:** first the list of an entry, then the menu. A touch beside it closes all of it,
 *   and does nothing else.
 * - **With a keyboard,** the arrows, Home, End, Tab and the first letters of an entry go through the entries. The arrow to the
 *   right opens the list of one, and the arrow to the left closes it. When the text runs from right to left, it is the other
 *   way around.
 *
 * It is raised, with a hard shadow and a light edge at the top. The marked entry has a soft cyan ground, a check is cyan, and
 * what takes something away is red. It grows from the corner at its button. With the animations of the system off, it is there
 * at once.
 *
 * For choosing a value there is [NockerlSelect].
 *
 * @param expanded whether it is open.
 * @param onDismissRequest somebody wants to close it, or has chosen an entry. Set [expanded] to `false` here.
 * @param items the entries.
 * @param onActivate somebody has chosen an entry. The menu is on its way out by then, so the app can open a window or go
 *   to a field. Only after a [checkbox][NockerlMenuItemKind.CHECKBOX] it stays.
 * @param modifier for the button and its menu together.
 * @param checks the `id` of each checkbox that is on.
 * @param radio the `id` of the chosen radio entry.
 * @param current the `id` of an entry that gets a check in front of it, because it is the current one.
 * @param atFinger opens it where the finger is, and not below all of the [content].
 * @param content the button that it belongs to.
 */
@Composable
fun NockerlMenu(
    expanded: Boolean,
    onDismissRequest: () -> Unit,
    items: List<NockerlMenuItem>,
    onActivate: (NockerlMenuItem) -> Unit,
    modifier: Modifier = Modifier,
    checks: Set<String> = emptySet(),
    radio: String? = null,
    current: String? = null,
    atFinger: Boolean = false,
    content: @Composable () -> Unit,
) {
    val placing = rememberMenuPlacing()
    SideEffect { placing.isAtFinger = atFinger }
    NockerlMenu(
        expanded = expanded,
        onDismissRequest = onDismissRequest,
        items = items,
        onActivate = onActivate,
        placing = placing,
        modifier = modifier,
        checks = checks,
        radio = radio,
        current = current,
        content = content,
    )
}

/** Same menu with a caller-owned [placing], for containers that open a menu at a chosen point or card. */
@Composable
internal fun NockerlMenu(
    expanded: Boolean,
    onDismissRequest: () -> Unit,
    items: List<NockerlMenuItem>,
    onActivate: (NockerlMenuItem) -> Unit,
    placing: MenuPlacing,
    modifier: Modifier = Modifier,
    checks: Set<String> = emptySet(),
    radio: String? = null,
    current: String? = null,
    tracksTouch: Boolean = true,
    content: @Composable () -> Unit,
) {
    OpensAtButton(expanded, placing, modifier, content, tracksTouch = tracksTouch) { shown ->
        val use =
            MenuUse(
                state = remember { MenuListState() },
                checks = MenuChecks(checks, radio, current),
                choose = { item ->
                    if (item.kind != NockerlMenuItemKind.CHECKBOX) onDismissRequest()
                    onActivate(item)
                },
                isThere = expanded,
            )
        MenuWindow(items, use, placing, shown, onLeave = { if (expanded) onDismissRequest() })
    }
}

/**
 * What opens at a button, in a window of its own: a menu, or the list of a select. It grows out of its button, and goes back
 * there.
 *
 * @param window what is in it. It gets how much of the window is there, from 0 to 1.
 */
@Composable
internal fun OpensAtButton(
    expanded: Boolean,
    placing: MenuPlacing,
    modifier: Modifier,
    button: @Composable () -> Unit,
    tracksTouch: Boolean = true,
    window: @Composable (shown: () -> Float) -> Unit,
) {
    val shown = remember { Animatable(0f) }
    val isSeen by remember { derivedStateOf { shown.value > 0f } }
    LaunchedEffect(expanded) {
        // It only comes when it knows where it belongs. Otherwise one would miss the beginning.
        if (expanded) snapshotFlow { placing.high }.first { it > 0 }
        shown.animateTo(if (expanded) 1f else 0f, SMALL_WINDOW)
        if (!expanded) placing.forget()
    }
    val area = if (tracksTouch) modifier.menuArea(placing) else modifier.onGloballyPositioned { placing.area = it }
    Box(modifier = area, propagateMinConstraints = true) {
        CompositionLocalProvider(LocalHasOpened provides expanded, button)
        if (expanded || isSeen) {
            val keyboard = WindowInsets.ime
            SideEffect { placing.keyboard = keyboard }
            window { shown.value }
        }
    }
}

/** @param isOfField for a list that belongs to a field. */
@Composable
internal fun rememberMenuPlacing(isOfField: Boolean = false): MenuPlacing {
    val view = LocalView.current
    val density = LocalDensity.current
    return remember(view, density, isOfField) { MenuPlacing(view, density, isOfField) }
}

/** Remembers where the button is, and what has touched it last. It takes nothing away from the button. */
private fun Modifier.menuArea(placing: MenuPlacing): Modifier =
    onGloballyPositioned { placing.area = it }
        .onPreviewKeyEvent {
            placing.finger = null
            placing.isByKey = true
            false
        }.pointerInput(placing) {
            awaitPointerEventScope {
                while (true) {
                    val touch = awaitPointerEvent(PointerEventPass.Initial).changes.first()
                    if (touch.pressed) {
                        placing.finger = touch.position
                        placing.isByKey = false
                    }
                }
            }
        }
