package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlGroundChoice
import com.dizyx.nockerl.design.tokens.FontSize
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlCard
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.NockerlGround
import com.dizyx.nockerl.design.tokens.Space

/** All eight geometric grounds on one sheet, each with its name, matching the web sheet. */
@ShowkaseComposable(name = "Ground · All eight", group = GROUP, widthDp = 612, heightDp = 1740)
@Preview
@Composable
fun GalleryGroundsAll() {
    val colors = LocalNockerlColors.current
    val grounds = NockerlGround.entries
    GalleryGroupFullWidth {
        Column(verticalArrangement = Arrangement.spacedBy(Space.space4)) {
            for (row in 0 until grounds.size step 2) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(Space.space4),
                ) {
                    for (col in 0 until 2) {
                        val ground = grounds[row + col]
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(Space.space2),
                        ) {
                            Box(
                                modifier =
                                    Modifier
                                        .fillMaxWidth()
                                        .height(380.dp)
                                        .clip(NockerlControlShape),
                            ) {
                                NockerlFacetedBackground(animate = false, ground = ground)
                            }
                            Text(
                                text = ground.title,
                                color = colors.onCanvas,
                                fontFamily = MaterialTheme.typography.bodyLarge.fontFamily,
                                fontWeight = FontWeight.Light,
                                fontSize = FontSize.size16,
                            )
                        }
                    }
                }
            }
        }
    }
}

/** The ground choice in its stacked phone form, inside a card as in settings. */
@ShowkaseComposable(name = "Ground · Choice (narrow)", group = GROUP, widthDp = 411, heightDp = 720)
@Preview
@Composable
fun GalleryGroundChoiceNarrow() {
    GalleryGroupFullWidth {
        NockerlCard(modifier = Modifier.fillMaxWidth()) {
            Box(modifier = Modifier.padding(Space.space6)) {
                NockerlGroundChoice(value = NockerlGround.PLATES, onChange = {})
            }
        }
    }
}

/** The ground choice in its side-by-side form (from 560 dp wide), inside a card as in settings. */
@ShowkaseComposable(name = "Ground · Choice (wide)", group = GROUP, widthDp = 792, heightDp = 320)
@Preview
@Composable
fun GalleryGroundChoiceWide() {
    GalleryGroupFullWidth {
        NockerlCard(modifier = Modifier.fillMaxWidth()) {
            Box(modifier = Modifier.padding(Space.space6)) {
                NockerlGroundChoice(value = NockerlGround.PLATES, onChange = {})
            }
        }
    }
}
