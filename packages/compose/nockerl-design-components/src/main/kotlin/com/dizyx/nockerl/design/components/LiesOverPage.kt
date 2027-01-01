package com.dizyx.nockerl.design.components

import androidx.compose.runtime.staticCompositionLocalOf

/** Something that lies over the lower edge of a page, such as the pill of a filter. What moves the page has to know it. */
internal interface LiesOverPage {
    /** So much of the page is below its upper edge, in pixels. */
    val high: Float

    /** In here, the page scrolls by itself. Nobody has done that, so nothing falls off the page for it. */
    fun <T> whileItMoves(scroll: () -> T): T
}

/** What lies over the page around it. */
internal val LocalLiesOverPage = staticCompositionLocalOf<LiesOverPage?> { null }
