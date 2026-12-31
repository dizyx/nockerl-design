package com.dizyx.nockerl.design.components

import androidx.compose.runtime.saveable.listSaver
import com.dizyx.nockerl.design.components.NockerlInboxState.ARCHIVED
import com.dizyx.nockerl.design.components.NockerlInboxState.READ
import com.dizyx.nockerl.design.components.NockerlInboxState.WAITS

/** Which entries an inbox shows. Without [show], somebody searches in all of them. */
internal data class InboxList(
    val show: NockerlInboxShow?,
    val words: List<String> = emptyList(),
    val chosen: Map<String, String> = emptyMap(),
) {
    val isSearch: Boolean get() = show == null

    companion object {
        /** As long as somebody who searches has typed nothing and chosen nothing, it is the same list. */
        fun of(
            show: NockerlInboxShow,
            search: String?,
            filters: List<NockerlInboxFilter> = emptyList(),
        ): InboxList {
            if (search == null) return InboxList(show)
            val words = wordsOf(search)
            val chosen = filters.mapNotNull { one -> one.chosen?.let { one.id to it } }.toMap()
            return if (words.isEmpty() && chosen.isEmpty()) InboxList(show) else InboxList(null, words, chosen)
        }
    }
}

/**
 * What stands on the screen of an inbox. The app says what there is, and here is what somebody sees of it: which one is
 * open, which ones keep their place although they have been read, and which ones have something new.
 *
 * @property entries what the app had the last time.
 * @property list which list that was.
 * @property first the one that a notification has led to.
 * @property isFirstAwaited whether [first] still has to be opened, because the app does not have it yet.
 * @property back before a search: which list it was, and which one was open in it.
 * @property held the ones that stay where they were.
 * @property read what somebody has read here. The app may take it out of its list a moment later.
 * @property archived the same for what he has archived.
 * @property news the rows into which something new has come, each time with another number.
 * @property turn with another number, all rows are simply there, as at the beginning.
 * @property again which one was open before the screen was made anew, as when somebody opens his Fold.
 * @property led the open one, when nobody has touched it here. So it has to come into view by itself.
 */
internal data class InboxView(
    val entries: List<NockerlInboxEntry>? = null,
    val list: InboxList? = null,
    val shown: List<NockerlInboxEntry> = emptyList(),
    val open: String? = null,
    val first: String? = null,
    val isFirstAwaited: Boolean = false,
    val back: Pair<InboxList?, String?>? = null,
    val held: Set<String> = emptySet(),
    val read: Set<String> = emptySet(),
    val archived: Set<String> = emptySet(),
    val news: Map<String, Int> = emptyMap(),
    val turn: Int = 0,
    val again: Again? = null,
    val led: Led? = null,
) {
    /** The rows that stood [above] the open one count, because by now the app has it below all the new ones. */
    data class Again(
        val open: String?,
        val above: List<String> = emptyList(),
    ) {
        fun rowsOf(entries: List<NockerlInboxEntry>): InPlace {
            val byId = entries.associateBy { it.id }
            return InPlace((above + open).mapNotNull { byId[it] }, held = setOfNotNull(open))
        }
    }

    /** One that begins in the upper [part] of the list can stay where it is. Each time is another one, also for the same row. */
    class Led(
        val id: String,
        val part: Float,
    )

    /**
     * Whether there is something else than the last time. Another choice alone is nothing yet: the old rows stay until the
     * app has the new ones.
     */
    fun isOther(
        entries: List<NockerlInboxEntry>,
        first: String?,
    ): Boolean = this.entries !== entries || this.first != first

    /**
     * Something has come from the app.
     *
     * @param first the one that a notification has led to.
     * @param isScrolled somebody has scrolled into the list that was there.
     */
    fun arrives(
        entries: List<NockerlInboxEntry>,
        list: InboxList,
        first: String? = this.first,
        isScrolled: Boolean = false,
    ): InboxView {
        val isAwaited = if (first == this.first) isFirstAwaited else first != null
        val next =
            if (this.entries != null && this.list == list) {
                copy(first = first, isFirstAwaited = isAwaited).goesOn(entries)
            } else {
                anew(entries, list, first, isAwaited, isScrolled)
            }
        if (first == null || !isAwaited || first !in entries) return next
        return next.opens(first).copy(isFirstAwaited = false, led = Led(first, UPPER_HALF))
    }

    private fun anew(
        entries: List<NockerlInboxEntry>,
        list: InboxList,
        first: String?,
        isAwaited: Boolean,
        isScrolled: Boolean,
    ): InboxView {
        val before = back?.takeIf { it.first == list }
        val isThere = this.entries != null && (isScrolled || before != null)
        // The first one that waits is open by itself, when nobody wants to see another one.
        val open =
            when {
                before != null -> before.second
                again != null -> again.open
                this.entries != null || isAwaited -> null
                else -> entries.firstOrNull { it.state == WAITS }?.id
            }?.takeIf { it in entries }
        val now = if (again != null && open != null) inPlace(entries, again.rowsOf(entries)) else InPlace(entries)
        return InboxView(
            entries = entries,
            list = list,
            shown = now.entries,
            held = now.held,
            open = open,
            first = first,
            isFirstAwaited = isAwaited,
            back = if (list.isSearch) back ?: (this.list to this.open) else null,
            turn = turn + if (isThere) 1 else 0,
            led = open?.takeIf { again != null }?.let { Led(it, NEARLY_ALL) },
        )
    }

    /** What an app has taken out of its list, and somebody still looks at: the open one, and among the new ones each he read. */
    private fun kept(entries: List<NockerlInboxEntry>): List<NockerlInboxEntry> {
        val isNew = list?.show == NockerlInboxShow.NEW
        return shown
            .filter { it.id !in entries && it.id !in archived && (it.id == open || isNew && it.id in read) }
            .map { it.copy(state = if (isNew) READ else ARCHIVED) }
    }

    /** The same list, a moment later. */
    private fun goesOn(entries: List<NockerlInboxEntry> = this.entries.orEmpty()): InboxView {
        val now = inPlace(entries + kept(entries), InPlace(shown, held))
        val were = shown.associateBy { it.id }
        val new = now.entries.filter { one -> were[one.id]?.let { hasNews(it, one) } ?: false }
        // Whoever archives the open one in a list with everything is done with it.
        val isDone = now.entries.any { it.id == open && it.state == ARCHIVED && it.id in archived }
        return copy(
            entries = entries,
            shown = now.entries,
            held = now.held,
            open = open?.takeIf { !isDone && it in now.entries },
            news = news + new.map { it.id to (news[it.id] ?: 0) + 1 },
        )
    }

    /** One is opened, and the one that was open closes. */
    fun opens(id: String?): InboxView = copy(open = id, read = if (id == null) read else read + id).goesOn()

    /** Somebody has read these. The app does it, and this only knows whose doing it was. */
    fun reads(ids: Collection<String>): InboxView = copy(read = read + ids).goesOn()

    /** Somebody has put these into the archive. */
    fun archives(ids: Collection<String>): InboxView = copy(archived = archived + ids).goesOn()

    /** Nobody looks at it, so whatever has been read goes where the app has it. Only the open one waits where it was. */
    fun released(): InboxView {
        val isOld = shown.any { it.id != open && it.isQuiet && (it.id in held || it.id !in entries.orEmpty()) }
        if (!isOld) return this
        val only = held.filter { it == open }.toSet()
        return copy(held = only, read = only).goesOn()
    }

    companion object {
        /**
         * After the screen has been made anew, the same one is open, and between the same rows. Whatever a notification has
         * led to was seen before.
         */
        val Saved =
            listSaver<InboxView, String?>(
                save = { listOf(it.open, it.first.takeIf { _ -> !it.isFirstAwaited }) + it.aboveOpen() },
                restore = { InboxView(first = it[1], again = Again(it[0], it.drop(2).filterNotNull())) },
            )

        /** The nearest ones are enough to find its place again. */
        private fun InboxView.aboveOpen(): List<String> =
            if (open == null) emptyList() else shown.takeWhile { it.id != open }.takeLast(100).map { it.id }

        /** Where the one that a notification has led to, or that was open before, can stay where it is. */
        private const val UPPER_HALF = 0.5f
        private const val NEARLY_ALL = 0.85f
    }
}

private operator fun List<NockerlInboxEntry>.contains(id: String?): Boolean = any { it.id == id }
