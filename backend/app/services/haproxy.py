import asyncio
import logging

from app.config import settings

logger = logging.getLogger(__name__)


async def reload_haproxy() -> bool:
    try:
        proc = await asyncio.create_subprocess_exec(
            "socat", f"UNIX-CONNECT:{settings.haproxy_socket}", "STDIO",
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, stderr = await proc.communicate(b"show info\n")
        if proc.returncode != 0:
            logger.error("Failed to communicate with HAProxy socket: %s", stderr.decode())

        proc = await asyncio.create_subprocess_exec(
            "kill", "-s", "HUP", "1",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        await proc.communicate()
        return True
    except Exception as e:
        logger.error("Failed to reload HAProxy: %s", e)
        return False


async def get_haproxy_stats() -> dict:
    try:
        proc = await asyncio.create_subprocess_exec(
            "socat", f"UNIX-CONNECT:{settings.haproxy_socket}", "STDIO",
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, _ = await proc.communicate(b"show stat\n")
        lines = stdout.decode().strip().split("\n")
        if not lines:
            return {"frontends": [], "backends": [], "servers": []}

        headers = lines[0].lstrip("# ").split(",")
        entries = []
        for line in lines[1:]:
            if line.strip():
                values = line.split(",")
                entry = dict(zip(headers, values))
                entries.append(entry)

        frontends = [e for e in entries if e.get("svname") == "FRONTEND"]
        backends = [e for e in entries if e.get("svname") == "BACKEND"]
        servers = [e for e in entries if e.get("svname") not in ("FRONTEND", "BACKEND", "")]
        return {"frontends": frontends, "backends": backends, "servers": servers}
    except Exception as e:
        logger.error("Failed to get HAProxy stats: %s", e)
        return {"frontends": [], "backends": [], "servers": []}


async def get_haproxy_logs(lines: int = 100) -> list[str]:
    try:
        proc = await asyncio.create_subprocess_exec(
            "socat", f"UNIX-CONNECT:{settings.haproxy_socket}", "STDIO",
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, _ = await proc.communicate(b"show errors\n")
        return stdout.decode().strip().split("\n")[:lines]
    except Exception as e:
        logger.error("Failed to get HAProxy logs: %s", e)
        return []
