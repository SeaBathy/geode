package geode.core

import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * A fixed list of boards that the web tests deal again and compare. If this fails, boards have changed
 * for everyone part-way through a level; only then delete the file and run the test to write a new one.
 */
class SharedBoardsTest {
    @Test fun `boards match the shared list`() {
        val lines = (1..60).map { Game.journey(it) }.plus((20_790L..20_830L).map { Game.daily(it) }).joinToString("\n") { b ->
            val s = b.shuffle()
            "${b.mode} ${b.number} ${b.layoutId} ${b.faces.joinToString(",")} ${b.slots.joinToString(",") { "${it.x}.${it.y}.${it.z}" }} ${b.crystals.sorted().joinToString(",")} ${s.faces.joinToString(",")}"
        } + "\n"
        val f = File("../web/test/boards.txt")
        if (!f.exists()) { f.parentFile.mkdirs(); f.writeText(lines) }
        assertEquals(f.readText().replace("\r\n", "\n"), lines)
    }
}
