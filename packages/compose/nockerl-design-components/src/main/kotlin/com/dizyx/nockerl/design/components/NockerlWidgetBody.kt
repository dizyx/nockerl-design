package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable

/**
 * What stands in a [NockerlWidget], as plain data. So a server can say it, once for every platform, and a new widget needs
 * no new version of the app. [nockerlWidgetBody] reads what a server has sent.
 *
 * A sign can be a word in it, [NockerlWidgetSign.Word], and the widget makes a picture out of it. Every time is a word, too,
 * and stands there as it is.
 *
 * All of them are as high as their card, and those that are lists say in a last line how many have no room.
 */
@Immutable
sealed interface NockerlWidgetBody {
    /**
     * A line with a peak for each value, and with more than ten of them mountains, as in a [NockerlPeakChart].
     *
     * @property max the value of a peak that is as high as it can be. Without it, that is the largest one.
     */
    data class Peaks(
        val peaks: List<NockerlPeak>,
        val max: Number? = null,
    ) : NockerlWidgetBody

    /**
     * The line of a day or of a month, with a red peak at each time when something was wrong, as in a [NockerlMarkLine].
     *
     * @property from the word below its beginning, such as "12 AM".
     * @property to the word below its end, such as "Now".
     */
    data class Marks(
        val marks: List<NockerlMark>,
        val from: String,
        val to: String,
    ) : NockerlWidgetBody

    /**
     * Names with a bar below each, as in a [NockerlBarList].
     *
     * @property max the value of a bar that is as wide as the card. Without it, that is the largest one.
     * @property more how many there are besides these.
     */
    data class Bars(
        val bars: List<NockerlBarRow>,
        val max: Number? = null,
        val more: Int = 0,
    ) : NockerlWidgetBody

    /**
     * A short list, as in a [NockerlWidgetRows].
     *
     * @property lines with 2, a name may take two lines.
     * @property more how many there are besides these.
     */
    data class Rows(
        val rows: List<NockerlWidgetRow>,
        val lines: Int = 1,
        val more: Int = 0,
    ) : NockerlWidgetBody

    /**
     * A small table, as in a [NockerlWidgetTable].
     *
     * @property more how many rows there are besides these.
     */
    data class Table(
        val rows: List<NockerlWidgetTableRow>,
        val columns: List<NockerlWidgetColumn> = emptyList(),
        val more: Int = 0,
    ) : NockerlWidgetBody

    /**
     * What has happened, with the newest one at the top: who said it and when, and below that what it was, in two lines at
     * most.
     *
     * @property more how many there are besides these.
     */
    data class Log(
        val lines: List<Line>,
        val more: Int = 0,
    ) : NockerlWidgetBody {
        /**
         * One of them.
         *
         * @property id what it is, different from all others.
         * @property of who has said it, such as "website".
         * @property at when, such as "9:41 PM".
         * @property text what it was.
         * @property state how that is doing. Its sign stands in front of [of].
         */
        @Immutable
        data class Line(
            val id: String,
            val of: String,
            val at: String,
            val text: String,
            val state: NockerlWidgetState? = null,
        )
    }

    /**
     * One sentence, such as the newest error. It has as many lines as have room.
     *
     * @property by one quiet line at the lower edge: who said it, and when.
     * @property state how it is doing. Its sign stands in front of [by].
     */
    data class Words(
        val text: String,
        val by: String? = null,
        val state: NockerlWidgetState? = null,
    ) : NockerlWidgetBody

    /**
     * The newest pictures, one below the other. The `picture` of the widget loads them.
     *
     * @property more how many there are besides these.
     */
    data class Pictures(
        val pictures: List<Picture>,
        val more: Int = 0,
    ) : NockerlWidgetBody {
        /**
         * One of them.
         *
         * @property id what it is, different from all others.
         * @property src its address.
         * @property of what it belongs to, such as "Website".
         * @property at when it was, such as "8:06 PM".
         */
        @Immutable
        data class Picture(
            val id: String,
            val src: String,
            val of: String,
            val at: String,
        )
    }
}

/**
 * One of the things that stand below each other in a [NockerlWidget] that somebody has made larger. With a [title], that
 * stands above it.
 *
 * @property body what it draws.
 * @property title a heading above it, such as "Backups".
 */
@Immutable
data class NockerlWidgetLargeBody(
    val body: NockerlWidgetBody,
    val title: String? = null,
)
