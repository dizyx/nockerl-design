package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.FontSize
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space

/**
 * **The head of a page that has a few pages of its own**, like the machines and the domains of an infrastructure. A word
 * leads to each of them, and the open one is large. It stands right on the triangles. A page without any others takes it,
 * too: then its word is the title, and nobody can tap it.
 *
 * In a [NockerlNavLine] it knows whether the line lies across the top. There everything is a little smaller and further
 * down, because the peak comes from above. Without a line, that is so in a window that is narrower than 600dp.
 *
 * When there is no room for all words, they scroll sideways, and the open one is always in view.
 *
 * **With [onSearch] it has a magnifier.** A tap on that, and a field takes the place of everything in the head, as in a
 * [NockerlInbox]. The x, Escape and "Back" of the system end it.
 *
 * @param pages the pages, each with its word. A single one is the title.
 * @param open the `id` of the open one.
 * @param modifier outer modifier.
 * @param onOpen somebody goes to another one, with its `id`.
 * @param back something of the open page is open itself, like one machine. This word stands in place of all others then,
 *   and leads back: "Machines".
 * @param onBack a tap on that word, and "Back" of the system. Without it, the system does what it always does.
 * @param title the name of what is open on the page, on a line of its own below [back]. Without [back], it draws nothing.
 * @param search what somebody searches for on the open page. An empty text is the empty field, and without one nobody
 *   searches.
 * @param onSearch called with each letter, and with `null` when the search is over. With it, there is a magnifier before the
 *   [actions].
 * @param searchLabel what a screen reader calls the magnifier and the field, like "Search in all tasks".
 * @param actions buttons at its end, like a plus.
 */
@Composable
fun NockerlPageHead(
    pages: List<NockerlPageWord>,
    open: String,
    modifier: Modifier = Modifier,
    onOpen: (String) -> Unit = {},
    back: String? = null,
    onBack: (() -> Unit)? = null,
    title: String? = null,
    search: String? = null,
    onSearch: ((String?) -> Unit)? = null,
    searchLabel: String = "Search",
    actions: (@Composable RowScope.() -> Unit)? = null,
) {
    val isAcross = LocalNavFrame.current?.isAcross ?: isWindowNarrow()
    val colors = LocalNockerlColors.current
    val ink = WordsInk(title = colors.onCanvas, open = colors.accentPrimary, others = colors.onCanvasMuted)
    val look = if (isAcross) ACROSS else SIDE
    val searching = rememberHeadSearch(search.takeIf { onSearch != null }, searchLabel, onSearch)
    if (back == null || title.isNullOrEmpty()) {
        HeadOfPages(pages, open, look, ink, onOpen, back, onBack, modifier, search = searching, actions = actions)
        return
    }
    val rowLook = if (isAcross) look else SIDE_TITLED
    Column(
        modifier
            .fillMaxWidth()
            .then(searching.run { Modifier.holdsSearch().endsSearch(words, onSearch) }),
    ) {
        HeadOfPages(pages, open, rowLook, ink, onOpen, back, onBack, search = searching, actions = actions)
        Text(
            text = title,
            modifier =
                Modifier
                    .fillMaxWidth()
                    .padding(start = look.words.start, end = look.words.end, bottom = Space.space3)
                    .semantics { heading() },
            color = ink.title,
            style =
                MaterialTheme.typography.headlineMedium.copy(
                    fontSize = look.words.open,
                    lineHeight = if (isAcross) TITLE_LINE_ACROSS else WORDS_LINE,
                    fontWeight = FontWeight.ExtraLight,
                ),
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

/**
 * Beside the line, the page begins 32 from it, so that the peak has its room. The words stand 12 further in than a card
 * below them.
 */
private val SIDE =
    HeadLook(
        above = 30.dp,
        below = 18.dp,
        words =
            WordsLook(
                open = FontSize.size36,
                others = FontSize.size20,
                baseline = 35.sp,
                start = 36.dp,
                end = Space.space8,
                between = Space.space4,
            ),
    )

/** Beside the line with a title below the way back: the same top, and only 2dp before the title begins. */
private val SIDE_TITLED = HeadLook(above = SIDE.above, below = 2.dp, words = SIDE.words)

/** Line height of the title below the way back on a narrow screen. */
private val TITLE_LINE_ACROSS = 40.sp

/** Below the line, the peak comes from above. So the words stand further down, and begin at the edge. */
private val ACROSS =
    HeadLook(
        above = 38.dp,
        below = 2.dp,
        words =
            WordsLook(
                open = FontSize.size32,
                others = FontSize.size18,
                baseline = 34.sp,
                start = Space.space5,
                end = Space.space3,
                between = Space.space2,
            ),
    )
