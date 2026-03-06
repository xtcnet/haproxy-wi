import os

CERT_DIR = "/etc/haproxy/certs"


def write_certificate(domain: str, cert_pem: str, key_pem: str, chain_pem: str | None = None) -> str:
    os.makedirs(CERT_DIR, exist_ok=True)
    pem_content = cert_pem.strip() + "\n" + key_pem.strip() + "\n"
    if chain_pem:
        pem_content += chain_pem.strip() + "\n"
    path = os.path.join(CERT_DIR, f"{domain}.pem")
    with open(path, "w") as f:
        f.write(pem_content)
    return path


def delete_certificate_file(domain: str) -> None:
    path = os.path.join(CERT_DIR, f"{domain}.pem")
    if os.path.exists(path):
        os.remove(path)
