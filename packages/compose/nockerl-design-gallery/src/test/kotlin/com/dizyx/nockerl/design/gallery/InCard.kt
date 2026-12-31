package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

/** So wide is what stands in one of two cards on a phone. */
internal const val IN_CARD = 171

/** What stands in a card: it is [high], or as high as it wants to be. */
@Composable
internal fun InCard(
    high: Int?,
    wide: Int = IN_CARD,
    content: @Composable () -> Unit,
) = Column(Modifier.verticalScroll(rememberScrollState())) {
    val place = Modifier.width(wide.dp)
    Box(if (high == null) place else place.height(high.dp), propagateMinConstraints = true) { content() }
}
