package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorder
import com.dizyx.nockerl.design.tokens.NockerlControlShape

/**
 * The ground of a flat tile, and the edge around it. Several of them stand beside each other, and one of them is chosen:
 * then its edge is thicker.
 */
@Composable
internal fun Modifier.flatTile(
    isChosen: Boolean,
    edge: Color = LocalNockerlColors.current.run { if (isChosen) accentPrimary else chromeHairline },
): Modifier =
    clip(NockerlControlShape)
        .background(LocalNockerlColors.current.canvasAlt)
        .border(if (isChosen) NockerlBorder.widthFloating else 1.dp, edge, NockerlControlShape)

/** How round a flat tile is, for the ring of the keyboard. */
internal val FLAT_TILE_CORNER = 12.dp
