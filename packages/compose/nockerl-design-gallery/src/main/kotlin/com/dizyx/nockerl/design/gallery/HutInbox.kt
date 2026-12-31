package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlInboxAction
import com.dizyx.nockerl.design.components.NockerlInboxChoice
import com.dizyx.nockerl.design.components.NockerlInboxEntry
import com.dizyx.nockerl.design.components.NockerlInboxFilter
import com.dizyx.nockerl.design.components.NockerlInboxFlag
import com.dizyx.nockerl.design.components.NockerlInboxKind
import com.dizyx.nockerl.design.components.NockerlInboxOne
import com.dizyx.nockerl.design.components.NockerlInboxState

private fun words(vararg all: String): @Composable () -> Unit =
    { Column(verticalArrangement = Arrangement.spacedBy(16.dp)) { for (one in all) Text(one) } }

private fun entry(
    id: String,
    name: String,
    state: NockerlInboxState,
    from: String,
    ago: String,
    at: String,
    vararg words: String,
) = NockerlInboxEntry(id, name, state, from, ago, at, words = if (words.isEmpty()) null else words(*words))

/** What stands in the inbox of a mountain hut. */
internal object HutInbox {
    private val stove =
        entry(
            "stove",
            "A question about the old stove",
            NockerlInboxState.WAITS,
            "Keeper",
            "5 minutes",
            "Today, 2:55 PM",
            "May it go? The new one stands in the hall already, and it warms the room under the roof, too.",
        ).copy(action = NockerlInboxAction("Open it") {})
    private val wood =
        entry(
            "wood",
            "The wood runs out tonight",
            NockerlInboxState.NEW,
            "Mountain hut",
            "3 hours",
            "Today, 11:48 AM",
            "There is enough until about nine. The next load comes tomorrow at ten.",
        ).copy(flag = NockerlInboxFlag.IMPORTANT)
    val snow =
        entry(
            "snow",
            "Half a meter of snow lies on the path to the lake",
            NockerlInboxState.NEW,
            "Lake hut",
            "14 hours",
            "Today, 12:20 AM",
            "From the second bend on, there is no path any more. Whoever walks there sinks in up to the knee, and " +
                "the marks on the stones are below the snow.",
            "Both guests from yesterday are back, and they have had soup.",
            "The plough comes on Friday. Until then there is a pole with a red ribbon every twenty steps, and a " +
                "rope at the steep place behind the bridge.",
            "Whoever has to go takes the long way through the forest. It needs forty minutes more, and there is a " +
                "lamp in the box beside the door.",
        ).copy(action = NockerlInboxAction("Open the chat") {})
    private val map =
        entry(
            "map",
            "The new map is there, with all paths",
            NockerlInboxState.NEW,
            "Trail map",
            "last night",
            "Yesterday, 10:31 PM",
            "The last one was the path along the lake.",
        )
    private val bridge =
        entry(
            "bridge",
            "The bridge stays closed until Sunday, there is ice on it",
            NockerlInboxState.READ,
            "Lake hut",
            "16 hours",
            "Yesterday, 10:40 PM",
            "A new one hangs there from May on.",
        )
    private val school =
        entry(
            "school",
            "A school class wants to sleep in the room under the roof",
            NockerlInboxState.READ,
            "Lake hut",
            "yesterday",
            "Yesterday, 5:02 PM",
            "Nineteen children and two teachers, from Tuesday to Thursday.",
        )
    private val weather =
        entry(
            "weather",
            "Clear and cold until Saturday",
            NockerlInboxState.READ,
            "Weather",
            "yesterday",
            "Yesterday, 7:00 AM",
            "In the night it goes down to twelve below zero.",
        )
    private val car =
        entry(
            "car",
            "The first car goes at eight",
            NockerlInboxState.READ,
            "Cable car",
            "yesterday",
            "Yesterday, 6:15 AM",
            "It was nine until now.",
        )
    val messages = listOf(stove, wood, snow, map, bridge, school, weather, car)

    private val places =
        listOf(
            "The upper station",
            "The middle station, where the small car hangs",
            "The bridge behind the second pole, on which the wind blows from both sides at once",
            "The lake",
            "The forest",
        )
    private val hours = listOf(0.1, 1.2, 1.7, 3.2, 5.4, 9.1, 9.3, 9.6, 12.5, 13.1, 13.4, 15.2, 20.1, 20.6, 23.9)

    private fun agoOf(hours: Double): String =
        when {
            hours < 1 -> "now"
            hours > 20 -> "yesterday"
            else -> "${hours.toInt()} ${if (hours < 2) "hour" else "hours"}"
        }

    /** So many reports that came during the last day, the newest first. Two of them are new. */
    fun reports(many: Int): List<NockerlInboxOne> {
        val now = System.currentTimeMillis()
        return hours.take(many).mapIndexed { at, one ->
            val says = at % 4 != 3
            NockerlInboxOne(
                id = "report $at",
                name = places[at % places.size],
                ago = agoOf(one),
                time = now - (one * 3_600_000).toLong(),
                isNew = at < 2,
                hasWords = says,
                action = NockerlInboxAction("Open the report") {}.takeIf { says },
                words =
                    words(
                        "No number came from there. The one from before still stands on the board in the valley.",
                    ),
            )
        }
    }

    val failed get() =
        NockerlInboxEntry(
            id = "reports",
            name = "The snow report has failed 15 times",
            state = NockerlInboxState.NEW,
            from = "Cable car",
            ago = "now",
            at = "Today, 2:54 PM",
            kind = NockerlInboxKind.FAILED,
            fresh = "2 new",
            each = reports(15),
        )

    /** What a search for "snow" finds. In the last one, the word is only in the text. */
    val found =
        listOf(
            snow,
            entry(
                "first",
                "The first snow of this winter",
                NockerlInboxState.READ,
                "Lake hut",
                "3 days",
                "December 26, 9:41 AM",
                "It came in the night.",
            ),
            entry(
                "roof",
                "The snow has come off the roof",
                NockerlInboxState.ARCHIVED,
                "Lake hut",
                "December 12",
                "December 12, 9:41 AM",
                "All of it at once, and nobody stood below.",
            ),
            entry(
                "door",
                "The back door stays closed",
                NockerlInboxState.ARCHIVED,
                "Lake hut",
                "November 2",
                "November 2, 8:00 AM",
            ).copy(
                found =
                    "until the last snow is gone. Whoever wants to go into the cellar takes the stairs in the hall",
            ),
        )

    val filters =
        listOf(
            NockerlInboxFilter(
                id = "project",
                name = "Project",
                choices = listOf(NockerlInboxChoice("lake", "Lake hut"), NockerlInboxChoice("hut", "Mountain hut")),
                chosen = "lake",
            ),
            NockerlInboxFilter("from", "From", listOf(NockerlInboxChoice("keeper", "Keeper"))),
            NockerlInboxFilter("priority", "Priority", listOf(NockerlInboxChoice("urgent", "Urgent"))),
        )

    private fun sign(
        name: String,
        state: NockerlInboxState = NockerlInboxState.NEW,
        from: String = "Cable car",
        ago: String = "30 minutes",
    ) = entry(name, name, state, from, ago, "Today, 2:30 PM")

    /** One row for each sign, and for each word that can stand in the small line. */
    val signs =
        listOf(
            sign("A question about the old stove", NockerlInboxState.WAITS, "Keeper"),
            sign("The snow report has failed 6 times", ago = "now")
                .copy(kind = NockerlInboxKind.FAILED, fresh = "1 new"),
            sign("The bell rings in ten minutes", from = "Keeper, every evening").copy(kind = NockerlInboxKind.TIMER),
            sign("The last car goes in ten minutes").copy(flag = NockerlInboxFlag.URGENT),
            sign("The wood runs out tonight", from = "Mountain hut").copy(flag = NockerlInboxFlag.IMPORTANT),
            sign("A school class wants to sleep in the room under the roof", NockerlInboxState.READ, "Lake hut")
                .copy(outcome = "Allowed"),
            sign("The snow report has failed", NockerlInboxState.READ).copy(kind = NockerlInboxKind.FAILED),
            sign("The bread is done in an hour", NockerlInboxState.READ).copy(kind = NockerlInboxKind.TIMER),
            sign("The first car goes at eight", NockerlInboxState.ARCHIVED, ago = "December 4"),
        )
}
