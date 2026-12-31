package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.vector.ImageVector

/** A kind of what is on the page of a [NockerlFilterPill]: "Code". */
@Immutable
data class NockerlFilterKind(
    /** Its own name for the app. */
    val id: String,
    /** What it is called: "Infrastructure". */
    val label: String,
    /** Its sign. */
    val icon: ImageVector,
    /** A shorter word for a phone, where six of them stand beside each other: "Infra". */
    val short: String? = null,
    /** There is nothing of this kind for what is chosen besides it. It is pale, and somebody can still choose it. */
    val isEmpty: Boolean = false,
)

/** What the projects of an app belong to, like an organization. */
@Immutable
data class NockerlFilterGroup(
    val id: String,
    /** What it is called: "Garden". */
    val label: String,
)

/** Somebody can see only what belongs to it. */
@Immutable
data class NockerlFilterProject(
    /** Its own name for the app. When it stands on a [NockerlNavLine], it has the same one there. */
    val id: String,
    /** What it is called: "Garden Shop". */
    val name: String,
    /** Its name without the one of its group: "Shop". It stands beside its sign, where the group is clear already. */
    val short: String? = null,
    /** The [NockerlFilterGroup.id] of its group. */
    val group: String? = null,
    /**
     * The letters of its sign. Without them it has the same ones as on the line around it, or some are made out of its
     * name.
     */
    val letters: String? = null,
    /** When it began, as on the line. When several would get the same letters, the oldest one chooses first. */
    val since: Long? = null,
    /** A picture in place of letters: the sign of a product, 22dp large, or a photo that fills its place. */
    val picture: (@Composable () -> Unit)? = null,
    /** Something runs there right now. A ring turns around its sign. */
    val works: Boolean = false,
)

/** What is chosen. Nothing in it is "All". There is either a [group] or some [projects], and never both. */
@Immutable
data class NockerlFilterValue(
    /** The [NockerlFilterKind.id] of a kind. */
    val kind: String? = null,
    /** The [NockerlFilterGroup.id] of a group. It stands for all of its projects. */
    val group: String? = null,
    /** The [NockerlFilterProject.id] of each project. */
    val projects: List<String> = emptyList(),
)
