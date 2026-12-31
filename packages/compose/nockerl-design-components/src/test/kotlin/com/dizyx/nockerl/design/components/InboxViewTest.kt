package com.dizyx.nockerl.design.components

import androidx.compose.runtime.saveable.SaverScope
import com.dizyx.nockerl.design.components.NockerlInboxState.ARCHIVED
import com.dizyx.nockerl.design.components.NockerlInboxState.NEW
import com.dizyx.nockerl.design.components.NockerlInboxState.READ
import com.dizyx.nockerl.design.components.NockerlInboxState.WAITS
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

/** What stands in an inbox while its app and somebody change it, in the same words as the test for the web. */
class InboxViewTest {
    /**
     * "*b" is a new one with the name "b", "?" waits, "-" is read, and "=" lies in the archive. A number behind it says how
     * many are new in it.
     */
    private fun list(short: String): List<NockerlInboxEntry> =
        short.split(' ').filter { it.isNotEmpty() }.map { one ->
            val name = one[1].toString()
            val fresh = one.drop(2).takeIf { it.isNotEmpty() }?.let { "$it new" }
            NockerlInboxEntry(
                name,
                name,
                STATES.getValue(one[0]),
                from = "Hut",
                ago = "now",
                at = "Today",
                fresh = fresh,
            )
        }

    /** What one sees, with the open one in brackets. */
    private fun InboxView.seen(): String =
        shown.joinToString(" ") { one ->
            val sign = STATES.entries.first { it.value == one.state }.key
            if (open == one.id) "$sign[${one.id}]" else "$sign${one.id}"
        }

    private fun InboxView.comes(
        short: String,
        list: InboxList = this.list ?: OPEN,
        first: String? = this.first,
        isScrolled: Boolean = false,
    ) = arrives(list(short), list, first, isScrolled)

    private fun begin(
        short: String,
        list: InboxList = OPEN,
        first: String? = null,
    ) = InboxView().comes(short, list, first)

    @Test
    fun `the first one that waits is open by itself, also when the app had to load it first`() {
        assertEquals("?[v] ?w *a -r", begin("?v ?w *a -r").seen())
        assertEquals("*a -r", begin("*a -r").seen())
        assertEquals("a question that comes later opens nothing", "?w *a -r", begin("*a -r").comes("?w *a -r").seen())
    }

    @Test
    fun `the one that a notification has led to is open as soon as it is there`() {
        val view = begin("?w *a *b", first = "b")
        assertEquals("?w *a *[b]", view.seen())
        val later = begin("?w *a", first = "b")
        assertEquals("?w *a", later.seen())
        assertEquals("?w *[b] *a", later.comes("?w *b *a").seen())
        assertEquals("closed again, it stays closed", "?w *a *b", view.opens(null).comes("?w *a *b").seen())
        assertTrue("a second notification leads to another one", view.isOther(view.entries!!, "a"))
        assertEquals("?w *[a] *b", view.arrives(view.entries, OPEN, "a").seen())
    }

    @Test
    fun `one at a time is open, also when it turns gray, and when the app has taken it out in between`() {
        assertEquals("*a *b *[c]", begin("*a *b *c").opens("a").opens("c").seen())
        val open = begin("*a *b -r").opens("a")
        assertEquals("-[a] *b -r", open.comes("*b -a -r").seen())
        val gone = open.comes("*b -r")
        assertEquals("=[a] *b -r", gone.seen())
        assertEquals("*b -r", gone.opens(null).seen())
        assertEquals("*[b] -r", gone.opens("b").seen())
    }

    @Test
    fun `whoever archives the open one is done with it`() {
        val open = begin("*a *b").opens("a").archives(listOf("a"))
        assertEquals("*[a] *b", open.seen())
        assertEquals("*b", open.comes("*b").seen())
        val all = open.copy(list = InboxList(NockerlInboxShow.ALL))
        assertEquals("in a list with everything it stays, with the box", "=a *b", all.comes("*b =a").seen())
    }

    @Test
    fun `what has been read keeps its place until nobody looks at it`() {
        val read = begin("*a *b *c -r").opens("b").comes("*a *c -b -r")
        assertEquals("*a -[b] *c -r", read.seen())
        assertSame("the open one waits until it is closed", read, read.released())
        val closed = read.opens(null)
        assertEquals("*a -b *c -r", closed.seen())
        val rested = closed.released()
        assertEquals("*a *c -b -r", rested.seen())
        assertSame("there is nothing more to do then", rested, rested.released())
    }

    @Test
    fun `so it does in the list of the new ones, where the app has only new ones`() {
        val view = begin("*a *b *c", NEW_ONES).opens("b").comes("*a *c")
        assertEquals("*a -[b] *c", view.seen())
        assertEquals("*a -b *[c]", view.opens("c").seen())
        assertEquals("*a *c", view.opens(null).released().seen())
        assertEquals("-a -b", begin("*a *b", NEW_ONES).reads(listOf("a", "b")).comes("").seen())
        assertEquals("what he has archived is gone", "*a *c", view.opens(null).archives(listOf("b")).seen())
        assertEquals("and what somebody has read on another device", "*b", begin("*a *b", NEW_ONES).comes("*b").seen())
    }

    @Test
    fun `one that something new has brought up is no neighbor any more`() {
        val read = begin("*a *b *c -d").opens("b").comes("*a *c -b -d").opens(null)
        assertEquals("*d *a -b *c", read.comes("*d1 *a *c -b").seen())
        val last = begin("*a *b -c").opens("b").comes("*a -b -c").opens(null)
        assertEquals("*c *a -b", last.comes("*c1 *a -b").seen())
    }

    @Test
    fun `a row has news when something has come into it, each time another one`() {
        val view = begin("*a -c").comes("*c1 *a")
        assertEquals(mapOf("c" to 1), view.news)
        assertEquals(mapOf("c" to 2), view.comes("*c1 *a").comes("*c2 *a").news)
    }

    @Test
    fun `another list has a name of its own as soon as somebody has typed or chosen something`() {
        val chosen =
            listOf(NockerlInboxFilter("project", "Project", listOf(NockerlInboxChoice("hut", "Mountain hut")), "hut"))
        assertEquals(OPEN, InboxList.of(NockerlInboxShow.OPEN, null))
        assertEquals(NEW_ONES, InboxList.of(NockerlInboxShow.NEW, ""))
        assertEquals(OPEN, InboxList.of(NockerlInboxShow.OPEN, " "))
        assertEquals("nobody searches", OPEN, InboxList.of(NockerlInboxShow.OPEN, null, chosen))
        val keys = InboxList.of(NockerlInboxShow.OPEN, "keys ")
        assertEquals("it looks in all of them", keys, InboxList.of(NockerlInboxShow.ARCHIVED, "keys"))
        assertTrue(keys.isSearch && InboxList.of(NockerlInboxShow.OPEN, "", chosen).isSearch)
    }

    @Test
    fun `nothing is open in another list, and what has been read goes to its place`() {
        val read = begin("*a *b *c -r").opens("b").comes("*a *c -b -r")
        val other = read.comes("*a *c", NEW_ONES)
        assertEquals("*a *c", other.seen())
        assertEquals("*a *c -b -r", other.comes("*a *c -b -r", OPEN).seen())
    }

    @Test
    fun `after a search all of it is there again, and the same one is open`() {
        val view = begin("*a *b *c -r").opens("c")
        val found = view.comes("*b =z", InboxList.of(NockerlInboxShow.OPEN, "b"))
        assertEquals("*b =z", found.seen())
        val more = found.opens("z").comes("=z", InboxList.of(NockerlInboxShow.OPEN, "bz"))
        val back = more.comes("*a *b *c -r", OPEN)
        assertEquals("*a *b *[c] -r", back.seen())
        assertEquals(null to 1, back.back to back.turn - more.turn)
    }

    @Test
    fun `the rows of another list come and go one by one, but not when somebody has scrolled`() {
        val view = begin("*a *b *c")
        assertEquals(view.turn, view.comes("*a", NEW_ONES).turn)
        assertEquals(view.turn + 1, view.comes("*a", NEW_ONES, isScrolled = true).turn)
    }

    @Test
    fun `it finds each word of a search, whatever its capitals are, and the longest one first`() {
        fun found(
            text: String,
            search: String,
        ) = placesOf(text, wordsOf(search)).map { text.substring(it) }
        assertEquals(listOf("Keys", "key"), found("Keys for the key store", "key keys"))
        assertEquals(listOf("a+b", "(c)"), found("a+b and (c)", " (C)  A+B "))
        assertEquals(emptyList<String>(), found("nothing", "  "))
    }

    @Test
    fun `a row says first what one sees at its sign`() {
        val one =
            NockerlInboxEntry(
                id = "a",
                name = "The roof is dry",
                state = NEW,
                from = "Hut",
                ago = "3 hours",
                at = "Today, 9:20 AM",
                flag = NockerlInboxFlag.IMPORTANT,
            )
        assertEquals("New, The roof is dry, Important, Hut, 3 hours", saidOf(one, isOpen = false))
        assertEquals("New, The roof is dry, Important, Hut, Today, 9:20 AM", saidOf(one, isOpen = true))
        val says =
            mapOf(
                "Waits for you" to one.copy(state = WAITS),
                "Failed" to one.copy(kind = NockerlInboxKind.FAILED),
                "Archived" to one.copy(state = ARCHIVED, kind = NockerlInboxKind.FAILED),
                "The roof is dry" to one.copy(state = READ, kind = NockerlInboxKind.FAILED),
            )
        for ((first, entry) in says) assertTrue(first, saidOf(entry, isOpen = false).startsWith("$first, "))
        val asked = one.copy(state = READ, flag = null, outcome = "Allowed", fresh = "1 new")
        assertEquals("The roof is dry, Allowed, Hut, 3 hours, 1 new", saidOf(asked, isOpen = false))
    }

    /** As when somebody opens his Fold: only what can be saved is left, and the app says once more what there is. */
    private fun InboxView.madeAnew(says: String = "?w *a *b"): String {
        val saved = with(InboxView.Saved) { SaverScope { true }.save(this@madeAnew) }
        val anew = checkNotNull(InboxView.Saved.restore(checkNotNull(saved)))
        return anew.comes(says, first = first).seen()
    }

    @Test
    fun `made anew, the open one stands between the same rows, also when the app has it below the new ones by now`() {
        val view = begin("?w *a *b *c -r").opens("a")
        assertEquals("?w -[a] *b *c -r", view.madeAnew("?w *b *c -a -r"))
        assertEquals("the nearest one that is left counts", "?w -[c] *n -r", view.opens("c").madeAnew("?w *n -c -r"))
        assertEquals("closed, the app says where it is", "?w *b *c -a -r", view.opens(null).madeAnew("?w *b *c -a -r"))
        assertEquals("it is gone", "?w *b", view.madeAnew("?w *b"))
    }

    @Test
    fun `whatever is open without a touch has to come into view`() {
        val view = begin("?w *a *b", first = "b")
        assertEquals("b", view.led?.id)
        assertEquals("a", view.arrives(checkNotNull(view.entries), OPEN, "a").led?.id)
        assertNull("he sees what he touches", begin("?w *a *b").opens("a").led)
        assertNull("another list begins at its beginning", view.comes("*b", NEW_ONES).led)
    }

    @Test
    fun `made anew, the same one is open, and a notification does not open its own a second time`() {
        val view = begin("?w *a *b")
        assertEquals("?w *a *[b]", view.opens("b").madeAnew())
        assertEquals("closed, it stays closed", "?w *a *b", view.opens(null).madeAnew())
        val led = begin("?w *a *b", first = "a")
        assertEquals("?w *[a] *b", led.madeAnew())
        assertEquals("?w *a *b", led.opens(null).madeAnew())
        val waits = begin("?w *b", first = "a")
        assertEquals("it still waits for that one", "?w *[a] *b", waits.madeAnew())
    }

    @Test
    fun `a sign that takes the place of another one begins with nothing, before any effect has run`() {
        assertEquals("it was there from the beginning", 1f, InboxSignNow(InboxSign.NEW).part.value)
        assertEquals(0f, InboxSignNow(InboxSign.READ, before = InboxSign.NEW).part.value)
    }

    @Test
    fun `an empty list says why it is empty`() {
        assertEquals("Nothing new", nothingOf(NockerlInboxShow.OPEN, null))
        assertEquals("Nothing archived", nothingOf(NockerlInboxShow.ARCHIVED, null))
        assertEquals("Nothing with \"keys\"", nothingOf(NockerlInboxShow.OPEN, " keys "))
        assertEquals("Nothing found", nothingOf(NockerlInboxShow.OPEN, ""))
    }

    private companion object {
        val STATES = mapOf('?' to WAITS, '*' to NEW, '-' to READ, '=' to ARCHIVED)
        val OPEN = InboxList(NockerlInboxShow.OPEN)
        val NEW_ONES = InboxList(NockerlInboxShow.NEW)
    }
}
