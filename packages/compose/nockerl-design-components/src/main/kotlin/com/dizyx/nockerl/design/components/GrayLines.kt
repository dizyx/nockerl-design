package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space

/** Three gray lines, as high as three lines of words that are not there yet. The last one is shorter, as in a real text. */
@Composable
internal fun GrayLines(
    said: String,
    modifier: Modifier = Modifier,
) = Column(
    modifier = modifier.fillMaxWidth().clearAndSetSemantics { contentDescription = said }.padding(vertical = 6.dp),
    verticalArrangement = Arrangement.spacedBy(Space.space3),
) { for (wide in listOf(1f, 1f, 0.58f)) GrayLine(Modifier.fillMaxWidth(wide)) }

/** The gray place of a sign. */
@Composable
internal fun GrayDot() = Gray(Modifier.size(20.dp), CircleShape)

@Composable
internal fun GrayLine(
    modifier: Modifier = Modifier,
    high: Dp = 12.dp,
) = Gray(modifier.height(high), RoundedCornerShape(Radius.track))

/** One of them, a little sunken. It gets paler and stronger again, and stands still for somebody who wants less motion. */
@Composable
private fun Gray(
    modifier: Modifier,
    shape: Shape,
) {
    val colors = LocalNockerlColors.current
    val ground = colors.cardSurface1.copy(alpha = 0.62f).compositeOver(colors.canvas)
    val pale =
        rememberInfiniteTransition(label = "nockerlGrayLine").animateFloat(
            initialValue = 1f,
            targetValue = 0.55f,
            animationSpec = infiniteRepeatable(tween(durationMillis = 800), RepeatMode.Reverse),
            label = "nockerlGrayLinePale",
        )
    val isStill = animationsAreOff()
    Spacer(
        modifier
            .graphicsLayer { alpha = if (isStill) 0.85f else pale.value }
            .background(ground, shape)
            .sunkenShade(shape, strength = 0.4f),
    )
}
