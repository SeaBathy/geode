package io.github.seabathy.geode.arcade

import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** A host and a client on this computer, talking over the loopback address. */
class LanTest {
    private fun <T> LinkedBlockingQueue<T>.next(): T = checkNotNull(poll(5, TimeUnit.SECONDS)) { "nothing arrived" }

    @Test fun hostAndClientTalkBothWays() {
        val hostEvents = LinkedBlockingQueue<Lan.Event>(); val clientEvents = LinkedBlockingQueue<Lan.Event>()
        val host = Lan { hostEvents.add(it) }; val client = Lan { clientEvents.add(it) }
        try {
            host.hostStart("""{"game":"test"}""")
            client.connect("127.0.0.1")
            assertEquals(Lan.Event.Connected, clientEvents.next())
            val join = hostEvents.next() as Lan.Event.Join
            // Long and non-ASCII messages arrive whole, in order.
            val long = "gem ".repeat(20000) + "💎"
            client.send(0, "hello"); client.send(0, long)
            assertEquals(Lan.Event.Message(join.peer, "hello"), hostEvents.next())
            assertEquals(Lan.Event.Message(join.peer, long), hostEvents.next())
            host.send(join.peer, "to you"); host.broadcast("to all")
            assertEquals(Lan.Event.Message(0, "to you"), clientEvents.next())
            assertEquals(Lan.Event.Message(0, "to all"), clientEvents.next())
            // The client leaving tells the host.
            client.disconnect()
            assertTrue(clientEvents.next() is Lan.Event.Closed)
            assertTrue(hostEvents.next() is Lan.Event.Leave)
        } finally { host.shutdown(); client.shutdown() }
    }

    @Test fun aBusyPortMovesToTheNextOne() {
        val first = Lan.openPort(Lan.GAME_PORT + 50); val second = Lan.openPort(Lan.GAME_PORT + 50)
        try { assertEquals(first.localPort + 1, second.localPort) } finally { first.close(); second.close() }
    }

    @Test fun theHostClosingTellsTheClient() {
        val clientEvents = LinkedBlockingQueue<Lan.Event>(); val host = Lan { }; val client = Lan { clientEvents.add(it) }
        try {
            host.hostStart("{}"); client.connect("127.0.0.1"); assertEquals(Lan.Event.Connected, clientEvents.next())
            Thread.sleep(200); host.stopHost()
            assertTrue(clientEvents.next() is Lan.Event.Closed)
        } finally { host.shutdown(); client.shutdown() }
    }
}
