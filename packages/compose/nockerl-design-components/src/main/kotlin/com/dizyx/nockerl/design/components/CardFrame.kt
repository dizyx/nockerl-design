package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlPanelShape
import com.dizyx.nockerl.design.tokens.NockerlSize
import com.dizyx.nockerl.design.tokens.NockerlSurface
import com.dizyx.nockerl.design.tokens.Space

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
    val width = if (LocalInMessage.current) Modifier else Modifier.widthIn(max = NockerlSize.chatToolCardMax)
    NockerlSurface(
        modifier =
            modifier
                .then(width)
                .fillMaxWidth()
                .then(place.modifier)
                .semantics { isTraversalGroup = true },
        shape = NockerlPanelShape,
        elevation = NockerlElevation.Level1,
        border = LocalNockerlColors.current.cardHairline,
    ) {
        Column {
            head(isOpen) {
                place.willChange()
                isOpenHere = !isOpen
                onExpandedChange?.invoke(!isOpen)
            }
            if (canOpen()) OpensBelow(isOpen, place) { CardBody(inside) }
        }
    }
}

/** What stands in an open card, below a thin line. */
@Composable
private fun CardBody(content: @Composable ColumnScope.() -> Unit) {
    val small = MaterialTheme.typography.bodySmall.copy(lineHeight = 18.sp)
    CompositionLocalProvider(LocalTextStyle provides small.withFullLines(), LocalInCard provides true) {
        Column(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .line(LocalNockerlColors.current.cardHairline, atTop = true)
                    .padding(top = EDGE)
                    .padding(start = Space.space3, top = PARTS_GAP, end = Space.space3, bottom = Space.space3),
            verticalArrangement = Arrangement.spacedBy(PARTS_GAP),
            content = content,
        )
    }
}

/** Whether this is inside of a message. There, a card is as wide as the message. */
internal val LocalInMessage = staticCompositionLocalOf { false }

/** Whether this is inside of a card. There, the words are smaller than in a message. */
internal val LocalInCard = staticCompositionLocalOf { false }

/** Between two parts of a card. */
private val PARTS_GAP = 10.dp
