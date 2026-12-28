package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space

/**
 * **Several subagents that were started together:** a title, what is known about all of them, and a card for each. The
 * cards know that they stand in it, and are smaller.
 *
 * @param title what was started: "Spawning 3 subagents".
 * @param modifier outer modifier.
 * @param label stands beside the title: "interactive".
 * @param facts what is known about all of them, ready to read: "2m 5s · 12.9k tok".
 * @param cards a [NockerlSubagentCard] for each. As long as there is none, pass `null`. Then a line says that nobody
 *   has said anything yet.
 */
@Composable
fun NockerlSubagentGroup(
    title: String,
    modifier: Modifier = Modifier,
    label: String? = null,
    facts: String? = null,
    cards: (@Composable ColumnScope.() -> Unit)? = null,
) {
    val colors = LocalNockerlColors.current
    val said = listOfNotNull(title, label, facts?.let(::spokenTime)).joinToString()
    CardGround(liftedCard(colors), modifier.asWideAsCard()) {
        Column {
            CardHead(
                behind = { CardSentence(said, isNews = false) },
                tile = { CardTile(colors.family.agent, BranchSign) },
                title = {
                    HeadTitle(title)
                    if (label != null) FactPill(label)
                },
                second = {},
                end = { FactRow { if (facts != null) GrayFact(facts) } },
                kind = HeadKind.TITLE,
            )
            if (cards == null) {
                WaitsForTheFirst()
            } else {
                CompositionLocalProvider(LocalInSubagentGroup provides true) {
                    Column(
                        modifier =
                            Modifier
                                .fillMaxWidth()
                                .padding(horizontal = Space.space2)
                                .padding(bottom = Space.space2),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                        content = cards,
                    )
                }
            }
        }
    }
}

@Composable
private fun WaitsForTheFirst() {
    val colors = LocalNockerlColors.current
    val small = MaterialTheme.typography.bodySmall
    Row(
        modifier = Modifier.padding(horizontal = Space.space3).padding(bottom = Space.space3),
        horizontalArrangement = Arrangement.spacedBy(Space.space2),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val dot = 7.dp.grownWith(12.sp)
        NockerlStatusDot(color = colors.accentPrimary, contentDescription = null, size = dot, pulse = true)
        Text(
            text = "Waiting for the first sign of life",
            style = small.copy(lineHeight = 20.sp).withFullLines(),
            color = colors.onCardMuted,
        )
    }
}
