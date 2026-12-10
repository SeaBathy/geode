package geode.core

/** SplitMix64. Written out here so a daily board is the same on every phone and every Kotlin version. */
class Rng(seed: Long) {
    private var s = seed

    fun nextLong(): Long {
        s += -7046029254386353131L
        var z = s
        z = (z xor (z ushr 30)) * -4658895280553007687L
        z = (z xor (z ushr 27)) * -7723592293110705685L
        return z xor (z ushr 31)
    }

    fun nextInt(bound: Int): Int {
        require(bound > 0)
        return ((nextLong() ushr 33) % bound).toInt()
    }

    fun nextFloat(): Float = (nextLong() ushr 40).toFloat() / (1L shl 24)
    fun chance(p: Float) = nextFloat() < p

    fun <T> shuffle(list: MutableList<T>) {
        for (i in list.size - 1 downTo 1) {
            val j = nextInt(i + 1)
            val t = list[i]; list[i] = list[j]; list[j] = t
        }
    }
}
