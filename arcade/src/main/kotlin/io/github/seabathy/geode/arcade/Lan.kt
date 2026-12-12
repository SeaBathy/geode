package io.github.seabathy.geode.arcade

import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.IOException
import java.net.BindException
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.net.SocketTimeoutException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

/**
 * Play between phones on the same Wi-Fi or a phone's hotspot. Nothing here reaches the internet.
 * The host listens on a TCP port and says so once a second with a UDP broadcast on the local network; phones looking
 * for games hear it and connect straight to the host. Messages are a 4-byte length and then UTF-8 text (JSON, made and
 * read by the page). Peer 0 is the host; the host numbers its clients 1, 2, ... (After the design used in Shatterline.)
 *
 * Plain JVM code, so the tests can run it on a computer. Events go to [out].
 */
class Lan(private val out: (Event) -> Unit) {
    sealed interface Event {
        data class Join(val peer: Int) : Event
        data class Leave(val peer: Int, val reason: String) : Event
        data class Message(val peer: Int, val data: String) : Event
        data class Closed(val reason: String) : Event
        data class Beacon(val ip: String, val data: String) : Event
        data object Connected : Event
        data class ConnectFailed(val reason: String) : Event
    }

    private var server: ServerSocket? = null
    private val clients = ConcurrentHashMap<Int, Conn>()
    private val nextPeer = AtomicInteger(1)
    @Volatile private var hostConn: Conn? = null
    @Volatile private var beacon: String? = null
    private var beaconTimer: ScheduledExecutorService? = null
    private var beaconOut: DatagramSocket? = null
    @Volatile private var finder: DatagramSocket? = null
    private val connector = Executors.newSingleThreadExecutor()

    /** One connection: a reader thread, and one writer thread so sending never blocks the page. */
    private inner class Conn(val peer: Int, val socket: Socket) {
        private val output = DataOutputStream(BufferedOutputStream(socket.getOutputStream(), 16384))
        private val writer: ExecutorService = Executors.newSingleThreadExecutor()
        @Volatile var closed = false

        init { socket.tcpNoDelay = true; socket.keepAlive = true }

        fun start() {
            Thread({
                var reason = "connection closed"
                try {
                    val input = DataInputStream(BufferedInputStream(socket.getInputStream(), 16384))
                    while (!closed) {
                        val len = input.readInt()
                        if (len < 0 || len > MAX_MESSAGE) { reason = "bad message"; break }
                        val buf = ByteArray(len)
                        input.readFully(buf)
                        out(Event.Message(if (peer == HOST) 0 else peer, String(buf, Charsets.UTF_8)))
                    }
                } catch (_: IOException) { reason = if (closed) "closed" else "connection lost" }
                close(reason)
            }, "lan-read-$peer").apply { isDaemon = true }.start()
        }

        fun send(data: String) {
            if (closed) return
            val b = data.toByteArray(Charsets.UTF_8)
            runCatching { writer.execute { try { output.writeInt(b.size); output.write(b); output.flush() } catch (_: IOException) { close("send failed") } } }
        }

        fun close(reason: String) {
            synchronized(this) { if (closed) return; closed = true }
            runCatching { socket.close() }
            writer.shutdownNow()
            if (peer == HOST) { if (hostConn === this) hostConn = null; out(Event.Closed(reason)) }
            else { clients.remove(peer); out(Event.Leave(peer, reason)) }
        }
    }

    /** Starts hosting; returns this phone's local addresses. Tries the usual port, then a few next to it. */
    fun hostStart(beaconText: String): List<String> {
        stopHost()
        beacon = beaconText
        val ss = openPort(GAME_PORT)
        server = ss
        Thread({
            while (!ss.isClosed) {
                try {
                    val s = ss.accept()
                    val id = nextPeer.getAndIncrement()
                    val c = Conn(id, s)
                    clients[id] = c
                    out(Event.Join(id))
                    c.start()
                } catch (_: IOException) { if (ss.isClosed) break }
            }
        }, "lan-accept").apply { isDaemon = true }.start()
        startBeacon()
        return addresses()
    }

    fun setBeacon(text: String) { beacon = text }
    fun broadcast(data: String) { clients.values.forEach { it.send(data) } }
    /** Host: to client [peer]. Client: to the host. */
    fun send(peer: Int, data: String) { val h = hostConn; if (h != null) h.send(data) else clients[peer]?.send(data) }

    fun stopHost() {
        stopBeacon()
        runCatching { server?.close() }
        server = null
        clients.values.toList().forEach { it.close("host closed") }
        clients.clear()
    }

    private fun startBeacon() {
        stopBeacon()
        val sock = runCatching { DatagramSocket().apply { broadcast = true } }.getOrNull() ?: return
        beaconOut = sock
        beaconTimer = Executors.newSingleThreadScheduledExecutor().also { it.scheduleWithFixedDelay({ sendBeacon(sock) }, 0, 1, TimeUnit.SECONDS) }
    }

    private fun sendBeacon(sock: DatagramSocket) {
        val b = beacon ?: return
        val data = b.toByteArray(Charsets.UTF_8)
        val targets = mutableSetOf<InetAddress>()
        runCatching { for (ni in NetworkInterface.getNetworkInterfaces()) if (ni.isUp && !ni.isLoopback) for (ia in ni.interfaceAddresses) ia.broadcast?.let { targets += it } }
        runCatching { targets += InetAddress.getByName("255.255.255.255") }
        for (a in targets) runCatching { sock.send(DatagramPacket(data, data.size, a, BEACON_PORT)) }
    }

    private fun stopBeacon() {
        beaconTimer?.shutdownNow(); beaconTimer = null
        beaconOut?.close(); beaconOut = null
    }

    /** Client: connects to the host at [host]; answers with Connected or ConnectFailed. */
    fun connect(host: String, port: Int = GAME_PORT) {
        disconnect("reconnecting")
        connector.execute {
            // The host may have moved to a port next to the usual one: try those too.
            var last = "no answer"
            for (p in port until port + PORT_TRIES) {
                val s = Socket()
                try {
                    s.connect(InetSocketAddress(host, p), 2500)
                    val c = Conn(HOST, s)
                    hostConn = c
                    c.start()
                    out(Event.Connected)
                    return@execute
                } catch (e: IOException) { runCatching { s.close() }; last = e.message ?: "no answer" }
            }
            out(Event.ConnectFailed("Could not reach $host: $last"))
        }
    }

    fun disconnect(reason: String = "left") { val h = hostConn; hostConn = null; h?.close(reason) }

    /** Listens for hosts' beacons until [findStop]. */
    fun findStart() {
        findStop()
        val ds = runCatching { DatagramSocket(null).apply { reuseAddress = true; broadcast = true; soTimeout = 500; bind(InetSocketAddress(BEACON_PORT)) } }.getOrNull() ?: return
        finder = ds
        Thread({
            val buf = ByteArray(4096)
            while (!ds.isClosed) {
                try {
                    val p = DatagramPacket(buf, buf.size)
                    ds.receive(p)
                    out(Event.Beacon(p.address.hostAddress ?: "", String(p.data, p.offset, p.length, Charsets.UTF_8)))
                } catch (_: SocketTimeoutException) {
                } catch (_: IOException) { if (ds.isClosed) break }
            }
        }, "lan-find").apply { isDaemon = true }.start()
    }

    fun findStop() { val d = finder; finder = null; d?.close() }

    fun shutdown() { findStop(); stopHost(); disconnect("app closed"); connector.shutdownNow() }

    companion object {
        const val GAME_PORT = 47830
        const val BEACON_PORT = 47831
        const val PORT_TRIES = 4
        const val MAX_MESSAGE = 1 shl 20
        private const val HOST = -1

        /** The usual port, or the next free one if another app (or an old copy of the page) holds it. */
        fun openPort(port: Int): ServerSocket {
            var last: IOException? = null
            for (p in port until port + PORT_TRIES) {
                try { return ServerSocket().apply { reuseAddress = true; bind(InetSocketAddress(p)) } } catch (e: BindException) { last = e }
            }
            throw IOException("The game port is busy. Close other games and try again.", last)
        }

        /** This phone's IPv4 addresses on local networks (Wi-Fi, hotspot), not loopback. */
        fun addresses(): List<String> = runCatching {
            NetworkInterface.getNetworkInterfaces().toList().filter { it.isUp && !it.isLoopback }
                .flatMap { it.inetAddresses.toList() }.filterIsInstance<Inet4Address>().filter { !it.isLoopbackAddress }.mapNotNull { it.hostAddress }
        }.getOrDefault(emptyList())
    }
}
