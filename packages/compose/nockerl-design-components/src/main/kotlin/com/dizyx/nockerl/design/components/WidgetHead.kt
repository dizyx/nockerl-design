package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NockerlWidgetState.FAILED
import com.dizyx.nockerl.design.components.NockerlWidgetState.WAITS

/**
 * What the upper part of a [NockerlWidget] says. An empty text is none.
 *
 * @param hasMore something else stands in the card, below the number.
 */
internal class WidgetHead(
    title: String,
    value: String?,
    says: String?,
    about: String?,
    state: NockerlWidgetState?,
    isLoading: Boolean,
    hasFailed: Boolean,
    asOf: String?,
    hasMore: Boolean,
) {
    /** The number that counts. */
    val number = value.orNothing()

    private val isEmpty = number == null && !hasMore

    /** It could not load, and nothing old is there. */
    val isWrong = isEmpty && hasFailed

    /** Nothing is known yet. */
    val isQuiet = isEmpty && isLoading && !hasFailed

    /** The words beside the number. Without one, they would mean nothing. */
    val says = says.orNothing().takeIf { number != null }

    /** One quiet line below all of this. */
    val line =
        when {
            isWrong || isQuiet -> null
            !hasFailed -> about.orNothing()
            else -> asOf.orNothing()?.let { "from $it" } ?: COULD_NOT_LOAD
        }

    /** The sign in front of the number. Nothing is wrong with none, so that needs no sign. */
    val mark = state?.takeIf { (it == FAILED || it == WAITS) && number != null && !isNothing(number) }

    /** "Errors, 3 today, failed, from 6:40 PM" */
    val said: String =
        when {
            isQuiet -> listOf(title, "loading")
            isWrong -> listOf(title, "could not load")
            else -> listOf(title, listOfNotNull(number, this.says).joinToString(" "), mark?.said, line)
        }.filterNot { it.isNullOrEmpty() }.joinToString()

    private fun String?.orNothing() = this?.ifEmpty { null }
}

/** Such as "0", "0 %" or "€ 0.00". */
internal fun isNothing(value: String): Boolean = '0' in value && value.none { it in '1'..'9' }

internal const val COULD_NOT_LOAD = "Could not load."
