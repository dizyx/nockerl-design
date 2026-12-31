package com.dizyx.nockerl.design.tokens

import androidx.compose.runtime.ProvidableCompositionLocal
import androidx.compose.runtime.staticCompositionLocalOf

/**
 * Whether something stands right on the triangles, with nothing solid between them. There a field is darker than they
 * are, so that it is sunken, and a button with an edge and a soft label are solid, so that no triangle shines through.
 *
 * Whatever has the triangles in it says `true` to everything on them, and every card says `false` again. So an app only
 * needs this for a card that it draws by itself:
 *
 * ```kotlin
 * CompositionLocalProvider(LocalNockerlOnTriangles provides false) { … }
 * ```
 */
val LocalNockerlOnTriangles: ProvidableCompositionLocal<Boolean> = staticCompositionLocalOf { false }
