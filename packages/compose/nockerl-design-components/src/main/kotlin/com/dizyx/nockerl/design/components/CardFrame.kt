package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.LocalNockerlOnTriangles
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlPanelShape
import com.dizyx.nockerl.design.tokens.NockerlSize
import com.dizyx.nockerl.design.tokens.NockerlSurface
import com.dizyx.nockerl.design.tokens.Space

/** What a card is made of. */
@Immutable
internal data class CardLook(
    val ground: Color,
    val edge: Color,
    /** Whether it lies on what is around it, with a shadow and a light edge at the top. If not, it is flat. */
    val isLifted: Boolean = false,
)

/** The look of the cards that stand between the words of a reply. */
internal fun liftedCard(colors: NockerlColors): CardLook =
    CardLook(ground = colors.cardSurface1, edge = colors.cardHairline, isLifted = true)

/**
 * A card that opens: its frame, the row at the top, and what stands below it.
 *
 * @param canOpen whether there is something to open right now.
 * @param expanded whether it is open, when the app keeps track of it.
 * @param head the row. It gets whether the card is open, and what a tap does.
 * @param inside only exists while the card is open.
 */
@Composable
internal fun CardFrame(
    look: CardLook,
    canOpen: () -> Boolean,
    expanded: Boolean?,
    defaultExpanded: Boolean,
    onExpandedChange: ((Boolean) -> Unit)?,
    modifier: Modifier,
    head: @Composable (isOpen: Boolean, onToggle: () -> Unit) -> Unit,
    inside: @Composable ColumnScope.() -> Unit,
) {
    var isOpenHere by rememberSaveable { mutableStateOf(defaultExpanded) }
    val isOpen = expanded ?: isOpenHere
    val place = rememberKeepsItsPlace()
    CardGround(look, modifier.asWideAsCard().then(place.modifier)) {
        Column {
            head(isOpen) {
                place.willChange()
                isOpenHere = !isOpen
                onExpandedChange?.invoke(!isOpen)
            }
            if (canOpen()) OpensBelow(isOpen, place) { CardBody(look.edge, inside) }
        }
    }
}

/** In a message a card is as wide as the message. Alone it does not get wider than its words can be read. */
@Composable
internal fun Modifier.asWideAsCard(): Modifier {
    val most = if (LocalInMessage.current) Modifier else Modifier.atMostWide(NockerlSize.chatToolCardMax)
    return then(most).fillMaxWidth()
}

/**
 * The ground of a card and its edge. The content begins inside of the edge, as on the web. A screen reader stays in the
 * card until it has read all of it.
 */
@Composable
internal fun CardGround(
    look: CardLook,
    modifier: Modifier,
    content: @Composable () -> Unit,
) {
    val shape = NockerlPanelShape
    val group = modifier.semantics { isTraversalGroup = true }
    if (look.isLifted) {
        NockerlSurface(group, shape, look.ground, elevation = NockerlElevation.Level1, border = look.edge) {
            Box(Modifier.padding(EDGE)) { content() }
        }
    } else {
        val ink = LocalNockerlColors.current.onCard
        CompositionLocalProvider(LocalContentColor provides ink, LocalNockerlOnTriangles provides false) {
            val flat = group.clip(shape).background(look.ground)
            Box(flat.border(EDGE, look.edge, shape).padding(EDGE)) { content() }
        }
    }
}

/** The letters of a text inside of a card. */
internal val InCardStyle: TextStyle
    @Composable get() {
        val small = MaterialTheme.typography.bodySmall
        return small.copy(lineHeight = 18.sp).withFullLines()
    }

/** What stands in an open card, below a thin [line]. */
@Composable
private fun CardBody(
    line: Color,
    content: @Composable ColumnScope.() -> Unit,
) {
    CompositionLocalProvider(LocalTextStyle provides InCardStyle, LocalInCard provides true) {
        Column(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .line(line, atTop = true)
                    .padding(top = EDGE)
                    .padding(start = Space.space3, top = 10.dp, end = Space.space3, bottom = Space.space3),
            verticalArrangement = Arrangement.spacedBy(Space.space2),
            content = content,
        )
    }
}

/** Whether this is inside of a message. There, a card is as wide as the message. */
internal val LocalInMessage = staticCompositionLocalOf { false }

/** Whether this is inside of a card. There, the words are smaller than in a message. */
internal val LocalInCard = staticCompositionLocalOf { false }
