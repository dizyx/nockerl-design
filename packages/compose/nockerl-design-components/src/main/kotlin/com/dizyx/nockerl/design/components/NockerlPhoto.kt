package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable

/** One photo, for [NockerlPhotos] and for a [NockerlPhotoViewer]. */
@Immutable
data class NockerlPhoto(
    /** The same one as long as it is the same photo. */
    val id: String,
    /** What it shows, for somebody who can't see it. */
    val contentDescription: String,
    /**
     * How wide it is in pixels. With both, nothing moves when the photo arrives. Without them, its place is square until
     * the app knows them.
     */
    val width: Int? = null,
    /** How high it is in pixels. */
    val height: Int? = null,
    /** It is still on its way. A gray shape stands in its place. */
    val isLoading: Boolean = false,
    /** It is no longer stored. Its place says so, and there is nothing to try again. */
    val isGone: Boolean = false,
    /**
     * It could not be loaded. Its place says so, and a tap there tries it again, with the `onRetry` of [NockerlPhotos].
     * As soon as it is on its way again, it [isLoading].
     */
    val hasFailed: Boolean = false,
    /**
     * The picture itself, as an `Image` with `ContentScale.Crop`, or in the same way with the part of a library that
     * loads it. It gets the size that it has to fill: a small one in its place, and a large one for the screen.
     */
    val content: @Composable () -> Unit,
) {
    /** It could still arrive, and nobody has tried it again yet. */
    internal val isNotLoaded: Boolean get() = hasFailed && !isGone && !isLoading

    /** Until somebody knows it, a square. */
    internal val size: Extent
        get() =
            if (width == null || height == null || width <= 0 || height <= 0) {
                Extent(UNKNOWN, UNKNOWN)
            } else {
                Extent(width.toDouble(), height.toDouble())
            }

    private companion object {
        const val UNKNOWN = 1000.0
    }
}
