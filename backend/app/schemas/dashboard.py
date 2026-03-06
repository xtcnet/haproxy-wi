from pydantic import BaseModel


class DashboardStats(BaseModel):
    total_proxies: int
    active_proxies: int
    total_servers: int
    active_servers: int
    total_certificates: int
    expiring_certificates: int
    total_nodes: int
    active_nodes: int
