package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.FontSize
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
 * @param pages the pages, each with its word. A single one is the title.
 * @param open the `id` of the open one.
 * @param modifier outer modifier.
 * @param onOpen somebody goes to another one, with its `id`.
 * @param back something of the open page is open itself, like one machine. This word stands in place of all others then,
 *   and leads back: "Machines".
 * @param onBack a tap on that word, and "Back" of the system. Without it, the system does what it always does.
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
    actions: (@Composable RowScope.() -> Unit)? = null,
) {
    val isAcross = LocalNavFrame.current?.isAcross ?: isWindowNarrow()
    val look = if (isAcross) ACROSS else SIDE
    Row(
        modifier =
            modifier
                .fillMaxWidth()
                .padding(top = look.above, bottom = look.below)
                .height(WORDS_LINE.inDp()),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (back == null) {
            PageWords(pages, open, look.words, onOpen, Modifier.weight(1f))
        } else {
            WayBack(back, look.words, onBack, Modifier.weight(1f))
        }
        if (actions != null) {
            // A button is higher than the line of the words, and lies around its middle.
            Row(
                modifier = Modifier.wrapContentHeight(unbounded = true).padding(end = look.words.end - IN_BUTTON),
                verticalAlignment = Alignment.CenterVertically,
                content = actions,
            )
        }
    }
}

/** Where the words of a head stand, and what they look like. */
private class HeadLook(
    val above: Dp,
    val below: Dp,
    val words: WordsLook,
)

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

/** A finger hits a button on 48, and it is drawn for 44. */
private val IN_BUTTON = 2.dp
