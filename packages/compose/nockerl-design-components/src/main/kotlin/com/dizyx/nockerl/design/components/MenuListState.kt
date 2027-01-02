package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEvent
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.LayoutCoordinates

/** Which entries of a menu have a check in front of them. */
@Immutable
internal data class MenuChecks(
    val on: Set<String>,
    val radio: String?,
    val current: String?,
) {
    fun isOn(item: NockerlMenuItem): Boolean =
        when (item.kind) {
            NockerlMenuItemKind.ACTION -> item.id == current
            NockerlMenuItemKind.CHECKBOX -> item.id in on
            NockerlMenuItemKind.RADIO -> item.id == radio
        }

    /** The words of all entries stand in line, also when only some of them have a check. */
    fun haveRoomIn(items: List<NockerlMenuItem>): Boolean =
        current != null || items.any { it.kind != NockerlMenuItemKind.ACTION }
}

/** An entry that one sees, and the way to it: the entries whose lists it stands in, and then itself. */
internal class MenuRow(
    val item: NockerlMenuItem,
    val way: List<String>,
) {
    /** What somebody types to get here. Nobody can choose an entry without one. */
    val name: String? get() = item.label.takeIf { item.enabled }
}

/** Which lists of a menu are open, and where the keyboard is. */
@Stable
internal class MenuListState {
    /** The way to the list that is open. Each list on that way is open, too, and no other one. */
    private var open by mutableStateOf<List<String>>(emptyList())

    /** The entry that the keyboard is on. */
    private var reached: List<String>? = null

    /** The one that it should be on. It can only go there when the list around that one is open. */
    private var wanted by mutableStateOf<List<String>?>(null)

    private val focuses = HashMap<List<String>, FocusRequester>()

    /** How far the menu is scrolled, when it has too little room, and all of its entries together. */
    val scroll = ScrollState(0)
    var content: LayoutCoordinates? = null
    private val typed = TypedLetters()

    /** For the menu itself. It has the focus until the keyboard is on an entry, so that it hears the first key. */
    val focus = FocusRequester()

    fun focusOf(way: List<String>): FocusRequester = focuses.getOrPut(way) { FocusRequester() }

    fun isOpen(way: List<String>): Boolean = open.take(way.size) == way

    fun change(way: List<String>) {
        open = if (isOpen(way)) way.dropLast(1) else way
    }

    fun reaches(
        way: List<String>,
        isThere: Boolean,
    ) {
        if (isThere) {
            reached = way
        } else if (reached == way) {
            reached = null
        }
    }

    /** Closes the list that has opened last. When there is none, it says `false`, and the menu itself closes. */
    fun goBack(): Boolean {
        val last = open.ifEmpty { return false }
        if (reached?.take(last.size) == last) wanted = last
        open = last.dropLast(1)
        return true
    }

    /**
     * With a key, the keyboard begins on the entry of [firstId], or on the first one. Otherwise nothing is marked yet. The
     * menu may still have been on its way out when somebody has opened it again.
     */
    fun begin(
        items: List<NockerlMenuItem>,
        isByKey: Boolean,
        firstId: String? = null,
    ) {
        open = emptyList()
        val all = seen(items)
        val first = all.firstOrNull { it.item.id == firstId && it.item.enabled } ?: all.firstOrNull { it.item.enabled }
        if (isByKey && first != null) wanted = first.way else focus.requestFocus()
    }

    /**
     * A [list] has got higher. When its end is out of sight, the menu goes up, but never so far that the entry above it is gone,
     * which is [entry] high.
     */
    fun keepsInSight(
        list: LayoutCoordinates,
        entry: Float,
    ) {
        val top = content?.takeIf { it.isAttached }?.localPositionOf(list)?.y ?: return
        val missing = top + list.size.height - (scroll.value + scroll.viewportSize)
        val most = top - entry - scroll.value
        if (missing > 0 && most > 0) scroll.dispatchRawDelta(minOf(missing, most))
    }

    /** Brings the keyboard to where it should be. */
    @Composable
    fun GoesWhereItShould() {
        val goal = wanted ?: return
        LaunchedEffect(goal) {
            focusOf(goal).requestFocus()
            wanted = null
        }
    }

    fun seen(
        items: List<NockerlMenuItem>,
        before: List<String> = emptyList(),
    ): List<MenuRow> =
        items.flatMap { item ->
            val way = before + item.id
            listOf(MenuRow(item, way)) + if (isOpen(way)) seen(item.submenu, way) else emptyList()
        }

    /** Whether the menu has done something with this key. */
    fun hears(
        event: KeyEvent,
        items: List<NockerlMenuItem>,
        isMirrored: Boolean,
        now: Long,
    ): Boolean {
        val rows = seen(items)
        val at = rows.indexOfFirst { it.way == reached }
        val letter = event.letter ?: " ".takeIf { event.key == Key.Spacebar && typed.goOn(now) }
        val move = event.menuMove(isMirrored)
        if (move == null && letter == null) return false
        if (event.type != KeyEventType.KeyDown) return true
        when {
            letter != null -> go(rows, typed.add(letter, rows.map { it.name }, at, now))
            move == MenuMove.NEXT -> go(rows, rows.next(at, 1))
            move == MenuMove.BEFORE -> go(rows, rows.next(maxOf(at, 0), -1))
            move == MenuMove.FIRST -> go(rows, rows.next(-1, 1))
            move == MenuMove.LAST -> go(rows, rows.next(0, -1))
            move == MenuMove.INTO -> rows.getOrNull(at)?.let(::goInto)
            move == MenuMove.OUT -> rows.getOrNull(at)?.let(::goOut)
        }
        return true
    }

    private fun go(
        rows: List<MenuRow>,
        to: Int,
    ) {
        rows.getOrNull(to)?.let { wanted = it.way }
    }

    private fun goInto(row: MenuRow) {
        if (row.item.submenu.isEmpty()) return
        open = row.way
        wanted =
            row.item.submenu
                .firstOrNull { it.enabled }
                ?.let { row.way + it.id }
    }

    private fun goOut(row: MenuRow) {
        if (isOpen(row.way) && row.item.submenu.isNotEmpty()) {
            change(row.way)
        } else if (row.way.size > 1) {
            goBack()
        }
    }

    /** The next one in that direction that somebody can choose. After the last one comes the first one again. */
    private fun List<MenuRow>.next(
        from: Int,
        by: Int,
    ): Int = (1..size).map { (from + by * it).mod(size) }.firstOrNull { this[it].item.enabled } ?: -1
}
