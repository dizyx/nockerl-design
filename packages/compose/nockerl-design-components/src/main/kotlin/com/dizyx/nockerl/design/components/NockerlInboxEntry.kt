package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable

/** What somebody has done with a message so far. */
enum class NockerlInboxState {
    /** It needs an answer. */
    WAITS,

    /** Nobody has opened it yet. */
    NEW,

    /** Somebody has opened it, or marked it as read. */
    READ,

    /** It lies in the archive. */
    ARCHIVED,
}

/** What a message is about, when it has a sign of its own. */
enum class NockerlInboxKind {
    /** Something has failed: a red x. */
    FAILED,

    /** A timer: an alarm clock. */
    TIMER,
}

/**
 * For a message that matters more than others. The flag and its word keep their color when somebody has read it.
 *
 * @property label the word beside the flag.
 */
enum class NockerlInboxFlag(
    val label: String,
) {
    /** Cyan. */
    IMPORTANT("Important"),

    /** Red. */
    URGENT("Urgent"),
}

/**
 * Which messages the inbox shows.
 *
 * @property label what the menu behind the three dots calls it, and the head when it is another one than usual.
 */
enum class NockerlInboxShow(
    val label: String,
) {
    /** Everything that is not in the archive. */
    OPEN("New and read"),

    /** What waits, and what is new. */
    NEW("Only new"),

    /** What lies in the archive. */
    ARCHIVED("Archived"),

    /** All of it. */
    ALL("Everything"),
}

/**
 * What one can do about a message: the one cyan button below its words.
 *
 * @property label what the button says.
 * @property onClick called when somebody presses it.
 */
@Immutable
data class NockerlInboxAction(
    val label: String,
    val onClick: () -> Unit,
)

/**
 * One of several messages that share a row.
 *
 * @property id `onOpenEach` of the [NockerlInbox] is called with it.
 * @property name what this one is about, like the branch or the file. The row has said the rest.
 * @property ago how long ago it came, as the app writes it: "2 hours".
 * @property time the moment in milliseconds, for the line above the list. Only when all of them have one, there is a line.
 * @property isNew nobody has seen it yet. It has white words and a cyan dot until somebody folds up the row.
 * @property hasWords `false` when there is nothing more to say about it. Then nobody can open it.
 * @property action what one can do about it.
 * @property words what is in it. While the app still loads it, it stays away, and three gray lines stand there.
 */
@Immutable
data class NockerlInboxOne(
    val id: String,
    val name: String,
    val ago: String,
    val time: Long? = null,
    val isNew: Boolean = false,
    val hasWords: Boolean = true,
    val action: NockerlInboxAction? = null,
    val words: (@Composable () -> Unit)? = null,
)

/**
 * One message in a [NockerlInbox], or a row for several of them.
 *
 * @property id the [NockerlInbox] says with it which one somebody has opened, read or archived.
 * @property name what it is about, in a few words.
 * @property state whether it waits for an answer, is new, has been read, or lies in the archive. The sign before the name
 *   shows it.
 * @property from who it is from.
 * @property ago how long ago it came, as the app writes it: "14 hours".
 * @property at when exactly, for the one that is open: "Today, 12:20 AM".
 * @property kind changes its sign, for something that has failed and for a timer.
 * @property flag for one that matters more than others. `IMPORTANT` is cyan, and `URGENT` is red.
 * @property fresh how many are new in a row for several, when somebody has read the others already: "1 new".
 * @property outcome what has become of a question: "Allowed".
 * @property found for a search whose words are not in the [name]: the piece of the text around them.
 * @property each for a row that stands for several messages: each of them, the newest first. They stand in place of its own
 *   [words] and [action].
 * @property action what one can do about it.
 * @property words what is in it. While the app still loads it, it stays away, and three gray lines stand there.
 */
@Immutable
data class NockerlInboxEntry(
    val id: String,
    val name: String,
    val state: NockerlInboxState,
    val from: String,
    val ago: String,
    val at: String,
    val kind: NockerlInboxKind? = null,
    val flag: NockerlInboxFlag? = null,
    val fresh: String? = null,
    val outcome: String? = null,
    val found: String? = null,
    val each: List<NockerlInboxOne>? = null,
    val action: NockerlInboxAction? = null,
    val words: (@Composable () -> Unit)? = null,
)

/** Something that somebody can choose, like one project of several. */
@Immutable
data class NockerlInboxChoice(
    val id: String,
    val name: String,
)

/**
 * Something to search by, like a project. It stands below the field.
 *
 * @property id `onFilter` of the [NockerlInbox] is called with it.
 * @property name what it says as long as nothing is chosen: "Project".
 * @property choices what one can choose.
 * @property chosen the `id` of the one that is chosen.
 */
@Immutable
data class NockerlInboxFilter(
    val id: String,
    val name: String,
    val choices: List<NockerlInboxChoice>,
    val chosen: String? = null,
)
