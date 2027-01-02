package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.collapse
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.expand
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import kotlin.math.roundToInt

/**
 * One of the [NockerlOpeningFields].
 *
 * @property id names the field.
 * @property label what it is, like "Model". One reads it as long as there is no [value], and a screen reader always says it.
 * @property value what is set there now, like "Opus 5.6".
 * @property icon a sign before the words, in the gray of all signs there.
 * @property logo a logo before the words, in its own colors. It takes the place of [icon].
 */
@Immutable
data class NockerlOpeningField(
    val id: String,
    val label: String,
    val value: String? = null,
    val icon: ImageVector? = null,
    val logo: ImageVector? = null,
)

/**
 * **A row of fields, and each one opens something below itself.** A field says in a word what is set there, like the model, and
 * what one can choose stands behind it. So a page shows everything at once and is still short. One of them is open at a time.
 *
 * @param fields the fields, in this order. They stand beside each other, and below each other where there is little room.
 * @param open the `id` of the open one, or `null`.
 * @param onOpenChange called with the `id` of the field that somebody opens, and with `null` when somebody closes the open one.
 * @param modifier outer modifier.
 * @param content what stands below the field with this `id` while it is open.
 */
@Composable
fun NockerlOpeningFields(
    fields: List<NockerlOpeningField>,
    open: String?,
    onOpenChange: (String?) -> Unit,
    modifier: Modifier = Modifier,
    content: @Composable (id: String) -> Unit,
) {
    if (fields.isEmpty()) return
    val now = open?.takeIf { fields.any { field -> field.id == it } }
    val rooms = remember { RoomsBelow(now) }.also { it.turn(now) }
    val row =
        @Composable {
            for (field in fields) {
                key(field.id) {
                    val isOpen = field.id == now
                    val room = rooms.of(field.id)
                    LaunchedEffect(isOpen) { room.goesTo(isOpen) }
                    OpeningField(field, isOpen, room) { onOpenChange(if (isOpen) null else field.id) }
                }
            }
        }
    val below =
        fields.map { field ->
            @Composable { Below(rooms.of(field.id), isOpen = field.id == now) { content(field.id) } }
        }
    val least = SIDES + LEAST_WORDS.grownWith(14.sp)
    Layout(
        contents = listOf(row) + below,
        modifier = modifier,
        measurePolicy = remember(least, fields) { FieldsLayout(least, fields.map { rooms.of(it.id) }) },
    )
}

@Composable
private fun OpeningField(
    field: NockerlOpeningField,
    isOpen: Boolean,
    room: RoomBelow,
    onClick: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val source = remember { MutableInteractionSource() }
    val large = 16.dp.grownWith(14.sp)
    val sign = Modifier.size(large)
    Row(
        modifier =
            Modifier
                .focusRequester(room.field)
                .ringForKeys(source, corner = FLAT_TILE_CORNER)
                .flatTile(isChosen = false, edge = if (isOpen) colors.accentPrimary else colors.chromeHairline)
                .clickable(source, LocalIndication.current, role = Role.Button, onClick = onClick)
                .semantics {
                    if (field.value != null) contentDescription = "${field.label}, ${field.value}"
                    val turns = { true.also { onClick() } }
                    if (isOpen) collapse(action = turns) else expand(action = turns)
                }.heightIn(min = 44.dp)
                .padding(horizontal = SIDE),
        horizontalArrangement = Arrangement.spacedBy(GAP),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        when {
            field.logo != null -> Logo(field.logo, large)
            field.icon != null -> Icon(field.icon, contentDescription = null, sign, tint = colors.onChromeMuted)
        }
        Text(
            text = field.value ?: field.label,
            modifier = Modifier.weight(1f),
            color = if (isOpen) colors.accentPrimary else colors.onChrome,
            style = lightStyle(14.sp, 20.sp).withFullLines(),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        val turns = Modifier.graphicsLayer { rotationZ = 180f * room.part.coerceIn(0f, 1f) }
        Icon(ChevronSign, contentDescription = null, sign.then(turns), tint = colors.onChromeMuted)
    }
}

/** What stands below a field. It is only there while one can see something of it. */
@Composable
private fun Below(
    room: RoomBelow,
    isOpen: Boolean,
    content: @Composable () -> Unit,
) {
    val isSeen by remember(room) { derivedStateOf { room.part > 0f } }
    if (!isOpen && !isSeen) return
    Box(
        modifier =
            Modifier
                .onFocusChanged { room.hasFocus = it.hasFocus }
                .then(if (isOpen) Modifier else Modifier.clearAndSetSemantics {})
                .drawWithContent {
                    // The ring of the keyboard reaches a little beyond it at both sides.
                    val ring = 4.dp.toPx()
                    if (room.part == 1f) {
                        drawContent()
                    } else {
                        clipRect(-ring, 0f, size.width + ring, room.seen) { this@drawWithContent.drawContent() }
                    }
                }.graphicsLayer { alpha = room.ink }
                .padding(top = 14.dp),
        propagateMinConstraints = true,
    ) { content() }
}

/** The room below one field. */
@Stable
private class RoomBelow(
    isOpen: Boolean,
) {
    private val move = Animatable(if (isOpen) 1f else 0f)

    /** So much of its height it has: nothing at 0, and all of it at 1. */
    val part: Float get() = move.value

    /** One sees nothing of it before this part of the way. */
    var from by mutableFloatStateOf(ALONE)
    val ink: Float get() = ((part - from) / (1 - from)).coerceIn(0f, 1f)

    /** So high is what one sees of it, in pixels. The one that makes room for it can stand there, too. */
    var seen = 0f

    val field = FocusRequester()
    var hasFocus by mutableStateOf(false)

    suspend fun goesTo(isOpen: Boolean) {
        // Whoever has chosen something in it is on the field again, and not lost.
        if (!isOpen && hasFocus) field.requestFocus()
        move.animateTo(if (isOpen) 1f else 0f, OPENS)
    }
}

/** The rooms of all fields. */
@Stable
private class RoomsBelow(
    private var open: String?,
) {
    private val all = mutableMapOf<String, RoomBelow>()

    fun of(id: String): RoomBelow = all.getOrPut(id) { RoomBelow(isOpen = id == open) }

    /** When one takes the place of another, the old one is gone before the new one appears. */
    fun turn(to: String?) {
        val from = open
        if (to == from) return
        if (from != null) of(from).from = if (to == null) ALONE else BEFORE_ANOTHER
        if (to != null) of(to).from = if (from == null) ALONE else AFTER_ANOTHER
        open = to
    }
}

/**
 * The fields beside each other, as many as have room, and below each row what its open one has. Two that stand beside each
 * other open in the same place. While one goes and the other comes, the room goes straight from the one height to the other.
 */
private class FieldsLayout(
    private val least: Dp,
    private val rooms: List<RoomBelow>,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val fields = parts.first()
        val gap = GAP.roundToPx()
        val places = EqualPlaces(width, fields.size, least.toPx().toInt(), gap)
        var y = 0
        for (row in fields.indices.chunked(places.beside)) {
            val high = row.maxOf { fields[it].heightIn(places.wide(it - row.first())) }
            for (i in row) {
                val place = i - row.first()
                fields[i].fill(IntSize(places.wide(place), high)).at(places.left(place), y)
            }
            y += high
            var more = 0f
            for (i in row) {
                val below = parts[i + 1].singleOrNull() ?: continue
                below.across(places.room).at(0, y)
                more += below.height * maxOf(0f, rooms[i].part)
            }
            if (fields.first().isReal) for (i in row) rooms[i].seen = more
            y += more.roundToInt() + gap
        }
        return IntSize(places.room, y - gap)
    }
}

/** From this part of its height on one sees something: when it comes or goes alone, after another one, and before one. */
private const val ALONE = 0.25f
private const val AFTER_ANOTHER = 0.4f
private const val BEFORE_ANOTHER = 2 / 3f

private val OPENS = spring(dampingRatio = 0.9f, stiffness = 380f, visibilityThreshold = 0.001f)

/** At both sides of a field, with its edge, and between two things in it. */
private val SIDE = 13.dp
private val GAP = 8.dp

/** Everything in a field besides its words: the sides, a sign, the arrow, and what is free between them. */
private val SIDES = SIDE * 2 + 16.dp * 2 + GAP * 2

/** With less than this, a field has only half a word. Then they stand below each other. */
private val LEAST_WORDS = 66.dp
