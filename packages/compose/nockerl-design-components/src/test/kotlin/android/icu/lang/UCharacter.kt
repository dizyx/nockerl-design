package android.icu.lang

/**
 * What Android knows about letters. These tests run without Android, where its own class only throws an
 * exception. For the letters in them, it is this simple.
 */
class UCharacter {
    companion object {
        /** How wide a letter is, for `EAST_ASIAN_WIDTH`. */
        @JvmStatic
        fun getIntPropertyValue(
            letter: Int,
            property: Int,
        ): Int = if (letter >= 0x2E80) WIDE else NEUTRAL

        /** Whether a letter is never shown, for `DEFAULT_IGNORABLE_CODE_POINT`. */
        @JvmStatic
        fun hasBinaryProperty(
            letter: Int,
            property: Int,
        ): Boolean = letter == 0x034F || letter in 0xFE00..0xFE0F || letter in 0xE0000..0xE0FFF

        private const val NEUTRAL = 0
        private const val WIDE = 5
    }
}
