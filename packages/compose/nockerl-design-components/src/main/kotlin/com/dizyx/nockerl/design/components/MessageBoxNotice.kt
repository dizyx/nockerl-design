package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.node.Ref
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space

/**
 * All of a notice in the box: what has happened, and what somebody can do now. Like the list, it hangs on the lower
 * shoulder and comes out behind the message row. Without room it scrolls. There is nothing to answer, so nothing in it is
 * a button.
 *
 * @param isLive whether somebody can read it. A screen reader does not find it while it closes.
 */
@Composable
internal fun NoticeInBox(
    state: MessageBoxState,
    isLive: Boolean,
) {
    // It keeps its words until it is closed, also when the app has only the few on the tag left.
    val last = remember { Ref<NockerlNotice>() }
    state.notice.says
        ?.takeIf { it.saysMore }
        ?.let { last.value = it }
    val says = last.value ?: return
    val text = remember(says.fullText) { AnnotatedString(says.fullText.orEmpty().trim()).asShown() }
    val lines = remember { LinesInside() }
    CompositionLocalProvider(LocalLinesInside provides lines) {
        Row(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .passesFocusOn(state, state.notice, isLive)
                    .then(if (isLive) Modifier else Modifier.clearAndSetSemantics {})
                    .hangs(state, state.told)
                    .cutThrough(lines)
                    .verticalScroll(rememberScrollState())
                    .then(lines.place)
                    .padding(start = BESIDE_LIST, top = Space.space5, end = BESIDE_LIST, bottom = Space.space3),
            horizontalArrangement = Arrangement.spacedBy(9.dp),
        ) {
            NoticeCoin(says)
            // Its first line stands beside the middle of the coin.
            val beside = Modifier.weight(1f).padding(top = Space.space05.grownWith(LETTERS))
            TextWithCode(
                text = text,
                modifier = beside.sayingLabels(text),
                style = MaterialTheme.typography.bodyMedium.withFullLines(),
                color = LocalNockerlColors.current.onChrome,
                inlineContent = labelsIn(text),
                maxLines = Int.MAX_VALUE,
            )
        }
    }
}

/** As large as the one of a question. An error is red. */
@Composable
private fun NoticeCoin(says: NockerlNotice) {
    val colors = LocalNockerlColors.current
    val sign = if (says.isError) MarkSign else says.icon ?: return
    val ground = if (says.isError) colors.statusError else colors.onChrome.copy(alpha = COIN)
    Box(
        modifier = Modifier.size(24.dp.grownWith(LETTERS)).background(ground, CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        val ink = if (says.isError) SignOnTile else colors.onChrome
        Icon(sign, contentDescription = null, Modifier.size(14.dp.grownWith(LETTERS)), tint = ink)
    }
}

/** How much of the ink lies on the ground of a gray coin. */
private const val COIN = 0.14f

/** The letters of the text. */
private val LETTERS = 14.sp
